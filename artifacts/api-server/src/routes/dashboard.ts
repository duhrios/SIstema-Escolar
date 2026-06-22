import { Router } from "express";
import { db, usersTable, studentsTable, incidentsTable, reportCardsTable, messagesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/dashboard/stats", async (req, res) => {
  const users = await db.select().from(usersTable);
  const students = await db.select().from(studentsTable);
  const incidents = await db.select().from(incidentsTable);
  const reportCards = await db.select().from(reportCardsTable);
  const messages = await db.select().from(messagesTable);

  const studentsByYear: Record<string, number> = {};
  for (const s of students) {
    studentsByYear[s.year] = (studentsByYear[s.year] ?? 0) + 1;
  }

  const recentActivity = [
    ...incidents.slice(-3).map(i => ({
      type: "ocorrencia",
      description: `Ocorrência registrada`,
      createdAt: i.createdAt.toISOString(),
    })),
    ...reportCards.slice(-2).map(r => ({
      type: "boletim",
      description: `Boletim ${r.period} criado`,
      createdAt: r.createdAt.toISOString(),
    })),
    ...messages.slice(-2).map(m => ({
      type: "mensagem",
      description: `Mensagem: ${m.title}`,
      createdAt: m.createdAt.toISOString(),
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);

  res.json({
    totalStudents: students.length,
    totalUsers: users.length,
    totalIncidents: incidents.length,
    totalReportCards: reportCards.length,
    pendingReportCards: reportCards.filter(r => r.status === "rascunho").length,
    openIncidents: incidents.filter(i => i.status === "aberta").length,
    studentsByYear: Object.entries(studentsByYear).map(([year, count]) => ({ year, count })),
    recentActivity,
  });
});

router.get("/dashboard/recent-incidents", async (req, res) => {
  const rows = await db.select().from(incidentsTable);
  const recent = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 5);
  const enriched = await Promise.all(recent.map(async (incident) => {
    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, incident.studentId));
    const [reporter] = await db.select().from(usersTable).where(eq(usersTable.id, incident.reportedBy));
    return {
      ...incident,
      studentName: student?.name ?? null,
      reportedByName: reporter?.name ?? null,
      createdAt: incident.createdAt.toISOString(),
      updatedAt: incident.updatedAt?.toISOString() ?? null,
    };
  }));
  res.json(enriched);
});

router.get("/dashboard/recent-messages", async (req, res) => {
  const rows = await db.select().from(messagesTable);
  const recent = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 5);
  const enriched = await Promise.all(recent.map(async (msg) => {
    const [author] = await db.select().from(usersTable).where(eq(usersTable.id, msg.authorId));
    return {
      ...msg,
      authorName: author?.name ?? null,
      createdAt: msg.createdAt.toISOString(),
      sentAt: msg.sentAt?.toISOString() ?? null,
    };
  }));
  res.json(enriched);
});

export default router;
