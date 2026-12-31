import "server-only";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { isRevoked, readSignedId, secretKey, SESSION_COOKIE } from "./session-token";

export { SESSION_COOKIE };
const MAX_AGE = 60 * 60 * 24 * 7;

export type AdminSession = { id: number; email: string; name: string };

export async function createSession(admin: AdminSession) {
  const token = await new SignJWT({ email: admin.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(admin.id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getAdmin(): Promise<AdminSession | null> {
  const s = await readSignedId((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) return null;
  try {
    const admin = await db.query.adminUsers.findFirst({
      where: eq(adminUsers.id, s.id),
      columns: { id: true, email: true, name: true, sessionsAfter: true },
    });
    return admin && !isRevoked(s.at, admin.sessionsAfter) ? { id: admin.id, email: admin.email, name: admin.name } : null;
  } catch {
    return null;
  }
}

/** Use na primeira linha de TODA página e de TODA server action do painel (conferido por `npm run test:painel`). */
export async function requireAdmin(): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 11);
}

/**
 * Login. Enquanto não existir nenhum administrador, o primeiro acesso com
 * ADMIN_EMAIL + ADMIN_PASSWORD (variáveis de ambiente) cria a conta.
 */
export async function verifyLogin(emailRaw: string, password: string): Promise<AdminSession | null> {
  const email = emailRaw.trim().toLowerCase();
  const user = await db.query.adminUsers.findFirst({ where: eq(sql`lower(${adminUsers.email})`, email) });
  if (user) {
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return null;
    return { id: user.id, email: user.email, name: user.name };
  }

  // conta que não existe demora o mesmo que senha errada: o tempo não conta quais e-mails têm acesso
  await bcrypt.compare(password, "$2b$11$C6UzMDM.H6dfI/f/IKcEeO7uQ1rZk0iJcJH0t1vC0o4lTnVqYt1ZK");
  const [{ total }] = await db.select({ total: count() }).from(adminUsers);
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD;
  if (total === 0 && envEmail && envPassword && email === envEmail && password === envPassword) {
    const [created] = await db
      .insert(adminUsers)
      .values({ email, name: "Administrador", passwordHash: await hashPassword(password), lastLoginAt: new Date() })
      .returning({ id: adminUsers.id, email: adminUsers.email, name: adminUsers.name });
    return created;
  }
  return null;
}
