import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const studentsTable = pgTable("students", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  ra: text("ra").notNull().unique(),
  year: text("year").notNull(),
  turma: text("turma"),
  photo: text("photo"),
  guardianName: text("guardian_name"),
  guardianPhone: text("guardian_phone"),
  guardianWhatsapp: text("guardian_whatsapp"),
  responsavelUserId: integer("responsavel_user_id").references(() => usersTable.id),
  rg: text("rg"),
  cpf: text("cpf"),
  birthDate: text("birth_date"),
  address: text("address"),
  exitType: text("exit_type"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertStudentSchema = createInsertSchema(studentsTable).omit({ id: true, createdAt: true });
export type InsertStudent = z.infer<typeof insertStudentSchema>;
export type Student = typeof studentsTable.$inferSelect;
