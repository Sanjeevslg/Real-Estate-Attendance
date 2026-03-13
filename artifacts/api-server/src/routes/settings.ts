import { Router } from "express";
import { db, settingsTable } from "@workspace/db";
import { requireAdmin } from "../middlewares/auth.js";

const router = Router();

const DEFAULT_SETTINGS = {
  defaultDailyRate: 500,
  officeLatitude: 26.727142192199516,
  officeLongitude: 88.4315087027602,
  geofenceRadiusMeters: 50,
};

router.get("/", async (_req, res) => {
  try {
    let [settings] = await db.select().from(settingsTable).limit(1);
    if (!settings) {
      [settings] = await db.insert(settingsTable).values(DEFAULT_SETTINGS).returning();
    }
    res.json({
      defaultDailyRate: settings.defaultDailyRate,
      officeLatitude: settings.officeLatitude,
      officeLongitude: settings.officeLongitude,
      geofenceRadiusMeters: settings.geofenceRadiusMeters,
    });
  } catch (err) {
    console.error("Get settings error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/", requireAdmin, async (req, res) => {
  try {
    const { defaultDailyRate, officeLatitude, officeLongitude, geofenceRadiusMeters } = req.body;

    let [settings] = await db.select().from(settingsTable).limit(1);
    if (!settings) {
      [settings] = await db.insert(settingsTable).values(DEFAULT_SETTINGS).returning();
    }

    const updateData: Record<string, unknown> = {};
    if (defaultDailyRate !== undefined) updateData.defaultDailyRate = defaultDailyRate;
    if (officeLatitude !== undefined) updateData.officeLatitude = officeLatitude;
    if (officeLongitude !== undefined) updateData.officeLongitude = officeLongitude;
    if (geofenceRadiusMeters !== undefined) updateData.geofenceRadiusMeters = geofenceRadiusMeters;

    const { eq } = await import("drizzle-orm");
    const [updated] = await db
      .update(settingsTable)
      .set(updateData)
      .where(eq(settingsTable.id, settings.id))
      .returning();

    res.json({
      defaultDailyRate: updated.defaultDailyRate,
      officeLatitude: updated.officeLatitude,
      officeLongitude: updated.officeLongitude,
      geofenceRadiusMeters: updated.geofenceRadiusMeters,
    });
  } catch (err) {
    console.error("Update settings error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
