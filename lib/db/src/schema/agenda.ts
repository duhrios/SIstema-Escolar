import { pgTable, serial, text, integer, date, time, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const agendaTable = pgTable("agenda", {
  id: serial("id").primaryKey(),
  professorId: integer("professor_id").notNull().references(() => usersTable.id),
  title: text("title").notNull(),
  description: text("description"),
  date: date("date").notNull(),
  time: time("time"),
  turma: text("turma"),
  type: text("type").notNull().default("atividade"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Agenda = typeof agendaTable.$inferSelect;
