import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email/nome e senha são obrigatórios." });
  }

  const allUsers = await db.select().from(usersTable);
  const isEmailLike = email.includes("@");
  const user = isEmailLike
    ? allUsers.find(u => u.email.toLowerCase() === email.toLowerCase())
    : allUsers.find(u => u.name.toLowerCase() === email.toLowerCase());

  if (!user) {
    return res.status(401).json({ error: "Usuário ou senha incorretos." });
  }
  if (!user.active) {
    return res.status(401).json({ error: "Usuário inativo. Contate o administrador." });
  }
  if (user.password && user.password !== password) {
    return res.status(401).json({ error: "Usuário ou senha incorretos." });
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    canViewIncidents: user.canViewIncidents,
    createdAt: user.createdAt.toISOString(),
  });
});

export default router;
