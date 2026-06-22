import { pgTable, serial, text, integer, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { studentsTable } from "./students";

export const reportCardsTable = pgTable("report_cards", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull().references(() => studentsTable.id, { onDelete: "cascade" }),
  period: text("period").notNull(),
  year: text("year").notNull(),
  grades: text("grades"),
  average: numeric("average", { precision: 5, scale: 2 }),
  absences: integer("absences"),
  status: text("status").notNull().default("rascunho"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertReportCardSchema = createInsertSchema(reportCardsTable).omit({ id: true, createdAt: true, sentAt: true });
export type InsertReportCard = z.infer<typeof insertReportCardSchema>;
export type ReportCard = typeof reportCardsTable.$inferSelect;
