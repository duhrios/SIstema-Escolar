import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { studentsTable } from "./students";
import { usersTable } from "./users";

export const incidentsTable = pgTable("incidents", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull().references(() => studentsTable.id, { onDelete: "cascade" }),
  reportedBy: integer("reported_by").notNull().references(() => usersTable.id),
  description: text("description").notNull(),
  severity: text("severity").notNull().default("baixa"),
  status: text("status").notNull().default("aberta"),
  notificationSent: boolean("notification_sent").notNull().default(false),
  parentObservation: text("parent_observation"),
  parentReadAt: timestamp("parent_read_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at"),
});

export const insertIncidentSchema = createInsertSchema(incidentsTable).omit({ id: true, createdAt: true, updatedAt: true, notificationSent: true, parentReadAt: true });
export type InsertIncident = z.infer<typeof insertIncidentSchema>;
export type Incident = typeof incidentsTable.$inferSelect;
