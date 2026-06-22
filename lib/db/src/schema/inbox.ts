import { pgTable, serial, text, boolean, timestamp, integer } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const inboxTable = pgTable("inbox_messages", {
  id: serial("id").primaryKey(),
  fromUserId: integer("from_user_id").notNull().references(() => usersTable.id),
  toUserId: integer("to_user_id"),
  department: text("department"),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  isGeneral: boolean("is_general").notNull().default(false),
  parentId: integer("parent_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type InboxMessage = typeof inboxTable.$inferSelect;
