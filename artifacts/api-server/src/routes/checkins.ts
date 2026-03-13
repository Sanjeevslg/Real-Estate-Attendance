import { Router } from "express";
import { db, checkinsTable, usersTable, settingsTable } from "@workspace/db";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";
import { haversineDistanceMeters } from "../lib/geo.js";

const router = Router();

router.post("/", requireAuth, async (req, res) => {
  try {
    const { latitude, longitude, reason } = req.body;
    if (latitude === undefined || longitude === undefined) {
      res.status(400).json({ error: "Latitude and longitude are required" });
      return;
    }

    const settings = await db.select().from(settingsTable).limit(1);
    const config = settings[0] ?? {
      officeLatitude: 26.727142192199516,
      officeLongitude: 88.4315087027602,
      geofenceRadiusMeters: 50,
    };

    const distance = haversineDistanceMeters(
      latitude, longitude,
      config.officeLatitude, config.officeLongitude
    );

    const locationType: "office" | "field" = distance <= config.geofenceRadiusMeters ? "office" : "field";

    if (locationType === "field" && !reason) {
      res.status(400).json({ error: "A reason is required for field check-ins" });
      return;
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId!)).limit(1);
    if (!user) {
      res.status(401).json({ error: "User not found" });
      return;
    }

    const [checkin] = await db.insert(checkinsTable).values({
      userId: req.session.userId!,
      latitude,
      longitude,
      locationType,
      reason: reason || null,
    }).returning();

    res.status(201).json({
      id: checkin.id,
      userId: checkin.userId,
      userName: user.name,
      userEmail: user.email,
      checkinTime: checkin.checkinTime,
      latitude: checkin.latitude,
      longitude: checkin.longitude,
      locationType: checkin.locationType,
      reason: checkin.reason,
    });
  } catch (err) {
    console.error("Create checkin error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/", requireAuth, async (req, res) => {
  try {
    const now = new Date();
    const month = req.query.month ? parseInt(req.query.month as string) : now.getMonth() + 1;
    const year = req.query.year ? parseInt(req.query.year as string) : now.getFullYear();

    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId!)).limit(1);
    if (!user) {
      res.status(401).json({ error: "User not found" });
      return;
    }

    const rows = await db
      .select()
      .from(checkinsTable)
      .where(
        and(
          eq(checkinsTable.userId, req.session.userId!),
          gte(checkinsTable.checkinTime, startDate),
          lte(checkinsTable.checkinTime, endDate)
        )
      )
      .orderBy(desc(checkinsTable.checkinTime));

    const checkins = rows.map(c => ({
      id: c.id,
      userId: c.userId,
      userName: user.name,
      userEmail: user.email,
      checkinTime: c.checkinTime,
      latitude: c.latitude,
      longitude: c.longitude,
      locationType: c.locationType,
      reason: c.reason,
    }));

    const officeDays = checkins.filter(c => c.locationType === "office").length;
    const fieldDays = checkins.filter(c => c.locationType === "field").length;
    const totalDays = checkins.length;
    const estimatedSalary = totalDays * user.dailyRate;

    res.json({
      checkins,
      summary: {
        totalDays,
        officeDays,
        fieldDays,
        estimatedSalary,
        dailyRate: user.dailyRate,
      },
    });
  } catch (err) {
    console.error("Get checkins error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
