import { Router } from "express";
import { db, checkinsTable, usersTable } from "@workspace/db";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { requireAdmin } from "../middlewares/auth.js";

const router = Router();

router.get("/checkins", requireAdmin, async (req, res) => {
  try {
    const now = new Date();
    const month = req.query.month ? parseInt(req.query.month as string) : now.getMonth() + 1;
    const year = req.query.year ? parseInt(req.query.year as string) : now.getFullYear();
    const filterUserId = req.query.userId ? parseInt(req.query.userId as string) : undefined;

    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);

    const rows = await db
      .select({
        checkin: checkinsTable,
        user: usersTable,
      })
      .from(checkinsTable)
      .innerJoin(usersTable, eq(checkinsTable.userId, usersTable.id))
      .where(
        and(
          gte(checkinsTable.checkinTime, startDate),
          lte(checkinsTable.checkinTime, endDate),
          filterUserId ? eq(checkinsTable.userId, filterUserId) : undefined
        )
      )
      .orderBy(desc(checkinsTable.checkinTime));

    const checkins = rows.map(r => ({
      id: r.checkin.id,
      userId: r.checkin.userId,
      userName: r.user.name,
      userEmail: r.user.email,
      checkinTime: r.checkin.checkinTime,
      latitude: r.checkin.latitude,
      longitude: r.checkin.longitude,
      locationType: r.checkin.locationType,
      reason: r.checkin.reason,
    }));

    res.json({ checkins, total: checkins.length });
  } catch (err) {
    console.error("Admin get checkins error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users", requireAdmin, async (req, res) => {
  try {
    const users = await db.select().from(usersTable).orderBy(usersTable.name);
    res.json(users.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      dailyRate: u.dailyRate,
      createdAt: u.createdAt,
    })));
  } catch (err) {
    console.error("Admin get users error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/:userId", requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const { name, role, dailyRate } = req.body;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (role !== undefined) updateData.role = role;
    if (dailyRate !== undefined) updateData.dailyRate = dailyRate;

    const [updated] = await db
      .update(usersTable)
      .set(updateData)
      .where(eq(usersTable.id, userId))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      dailyRate: updated.dailyRate,
      createdAt: updated.createdAt,
    });
  } catch (err) {
    console.error("Admin update user error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
