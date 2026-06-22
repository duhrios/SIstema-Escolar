import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateUserBody, UpdateUserBody } from "@workspace/api-zod";

const router = Router();

router.get("/users", async (req, res) => {
  const { role } = req.query;
  let rows;
  if (role && typeof role === "string") {
    rows = await db.select().from(usersTable).where(eq(usersTable.role, role));
  } else {
    rows = await db.select().from(usersTable);
  }
  res.json(rows.map(u => ({
    ...u,
    createdAt: u.createdAt.toISOString(),
  })));
});

router.post("/users", async (req, res) => {
  const parsed = CreateUserBody.parse(req.body);
  const [user] = await db.insert(usersTable).values({
    name: parsed.name,
    email: parsed.email,
    role: parsed.role ?? "professor",
    phone: parsed.phone ?? null,
    whatsapp: parsed.whatsapp ?? null,
    subjects: parsed.subjects ?? null,
    years: parsed.years ?? null,
    canViewIncidents: parsed.canViewIncidents ?? false,
    password: parsed.password ?? null,
  }).returning();
  res.status(201).json({ ...user, createdAt: user.createdAt.toISOString() });
});

router.get("/users/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) return res.status(404).json({ error: "Usuário não encontrado" });
  res.json({ ...user, createdAt: user.createdAt.toISOString() });
});

router.patch("/users/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const parsed = UpdateUserBody.parse(req.body);
  const [user] = await db.update(usersTable).set({
    ...(parsed.name !== undefined && { name: parsed.name }),
    ...(parsed.email !== undefined && { email: parsed.email }),
    ...(parsed.role !== undefined && { role: parsed.role }),
    ...(parsed.phone !== undefined && { phone: parsed.phone }),
    ...(parsed.whatsapp !== undefined && { whatsapp: parsed.whatsapp }),
    ...(parsed.subjects !== undefined && { subjects: parsed.subjects }),
    ...(parsed.years !== undefined && { years: parsed.years }),
    ...(parsed.canViewIncidents !== undefined && { canViewIncidents: parsed.canViewIncidents }),
    ...(parsed.active !== undefined && { active: parsed.active }),
    ...(parsed.password !== undefined && { password: parsed.password }),
  }).where(eq(usersTable.id, id)).returning();
  if (!user) return res.status(404).json({ error: "Usuário não encontrado" });
  res.json({ ...user, createdAt: user.createdAt.toISOString() });
});

router.delete("/users/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(usersTable).where(eq(usersTable.id, id));
  res.status(204).send();
});

export default router;
