import { pgTable, serial, text, integer, date, timestamp } from "drizzle-orm/pg-core";
import { studentsTable } from "./students";
import { usersTable } from "./users";

export const chamadasTable = pgTable("chamadas", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull().references(() => studentsTable.id, { onDelete: "cascade" }),
  professorId: integer("professor_id").notNull().references(() => usersTable.id),
  date: date("date").notNull(),
  status: text("status").notNull().default("presente"),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Chamada = typeof chamadasTable.$inferSelect;
