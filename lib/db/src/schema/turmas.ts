import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const turmasTable = pgTable("turmas", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Turma = typeof turmasTable.$inferSelect;
