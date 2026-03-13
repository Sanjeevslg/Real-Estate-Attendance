import { pgTable, serial, doublePrecision, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  defaultDailyRate: doublePrecision("default_daily_rate").notNull().default(500),
  officeLatitude: doublePrecision("office_latitude").notNull().default(26.727142192199516),
  officeLongitude: doublePrecision("office_longitude").notNull().default(88.4315087027602),
  geofenceRadiusMeters: integer("geofence_radius_meters").notNull().default(50),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
