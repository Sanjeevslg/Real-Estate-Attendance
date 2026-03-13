import { pgTable, serial, integer, timestamp, doublePrecision, text, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const locationTypeEnum = pgEnum("location_type", ["office", "field"]);

export const checkinsTable = pgTable("checkins", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  checkinTime: timestamp("checkin_time", { withTimezone: true }).notNull().defaultNow(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  locationType: locationTypeEnum("location_type").notNull(),
  reason: text("reason"),
});

export const insertCheckinSchema = createInsertSchema(checkinsTable).omit({ id: true, checkinTime: true });
export type InsertCheckin = z.infer<typeof insertCheckinSchema>;
export type Checkin = typeof checkinsTable.$inferSelect;
