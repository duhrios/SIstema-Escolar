import { pgTable, serial, text, boolean, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { studentsTable } from "./students";

export const responsaveisTable = pgTable("responsaveis", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  cpf: text("cpf"),
  phone: text("phone").notNull(),
  whatsapp: text("whatsapp"),
  email: text("email"),
  relationship: text("relationship"),
  isFinancialResponsible: boolean("is_financial_responsible").notNull().default(true),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const responsavelStudentsTable = pgTable("responsavel_students", {
  id: serial("id").primaryKey(),
  responsavelId: integer("responsavel_id").notNull().references(() => responsaveisTable.id, { onDelete: "cascade" }),
  studentId: integer("student_id").notNull().references(() => studentsTable.id, { onDelete: "cascade" }),
});

export const insertResponsavelSchema = createInsertSchema(responsaveisTable).omit({ id: true, createdAt: true });
export type InsertResponsavel = z.infer<typeof insertResponsavelSchema>;
export type Responsavel = typeof responsaveisTable.$inferSelect;
export type ResponsavelStudent = typeof responsavelStudentsTable.$inferSelect;
