import { pgTable, serial, text, boolean, timestamp, integer, numeric } from "drizzle-orm/pg-core";

export const financialRecordsTable = pgTable("financial_records", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull(),
  turma: text("turma"),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  dueDate: text("due_date").notNull(),
  status: text("status").notNull().default("pendente"),
  discount: numeric("discount", { precision: 10, scale: 2 }).notNull().default("0"),
  isScholarship: boolean("is_scholarship").notNull().default(false),
  paymentMethod: text("payment_method"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
