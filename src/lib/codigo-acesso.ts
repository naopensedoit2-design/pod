import "server-only";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { SignJWT } from "jose";
import { cookies } from "next/headers";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminLoginCodes, adminUsers } from "@/db/schema";
import { emailsDoDono, mascarar } from "./aviso-seguranca";
import { sendEmail } from "./email";
import { isRevoked, readSignedId, secretKey } from "./session-token";

/**
 * Segunda chave do painel: no primeiro acesso de cada aparelho, além da senha, a loja pede um código de 6 números mandado ao e-mail
 * do dono. O aparelho confirmado fica liberado por 90 dias (cookie assinado com uma chave própria: não serve de sessão).
 * Emergência (e-mail fora do ar): ADMIN_SEM_CODIGO=1 na Vercel e publicar de novo; apagar depois.
 */
const DEVICE_COOKIE = "loja_aparelho";
const PENDING_COOKIE = "loja_codigo";
const DEVICE_DAYS = 90;
const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;

const segredo = () => Buffer.from(secretKey()).toString("base64");
const deviceKey = () => new Uint8Array(createHmac("sha256", segredo()).update("aparelho-confirmado").digest());
const hash = (id: string, code: string) => createHmac("sha256", segredo()).update(`codigo:${id}:${code}`).digest("hex");
const base = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin" } as const;

export const codigoDesligado = () => process.env.ADMIN_SEM_CODIGO === "1";

export async function aparelhoConfirmado(adminId: number): Promise<boolean> {
  const d = await readSignedId((await cookies()).get(DEVICE_COOKIE)?.value, deviceKey);
  if (!d || d.id !== adminId) return false;
  const u = await db.query.adminUsers.findFirst({ where: eq(adminUsers.id, adminId), columns: { sessionsAfter: true } });
  return Boolean(u) && !isRevoked(d.at, u!.sessionsAfter);
}

export async function confirmarAparelho(adminId: number) {
  const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(String(adminId)).setIssuedAt().setExpirationTime(`${DEVICE_DAYS}d`).sign(deviceKey());
  (await cookies()).set(DEVICE_COOKIE, token, { ...base, maxAge: DEVICE_DAYS * 86_400 });
}

/** Cria o código e manda ao dono. Devolve os e-mails mascarados, ou null se não deu para mandar. */
export async function mandarCodigo(adminId: number): Promise<string | null> {
  const to = await emailsDoDono();
  if (!to) return null;
  const id = randomBytes(24).toString("base64url");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.delete(adminLoginCodes).where(lt(adminLoginCodes.expiresAt, new Date()));
  await db.insert(adminLoginCodes).values({ id, adminId, codeHash: hash(id, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) });
  const sent = await sendEmail({
    to,
    // Sem o código no assunto: o assunto vai para o registro quando o envio falha
    subject: "Código para entrar no painel da LENTO",
    html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:480px"><p style="font-size:32px;font-weight:bold;letter-spacing:.2em;margin:16px 0">${code}</p><p>Alguém entrou com a senha certa no painel da loja, em um aparelho novo. Se foi você, digite este código. Vale por ${CODE_MINUTES} minutos. Não passe para ninguém: a LENTO nunca pede este código.</p>
<p><strong>Não foi você?</strong> Então alguém tem a sua senha. Ninguém entra sem o código, mas troque a senha em Minha conta.</p></div>`,
  });
  if (!sent.ok) {
    await db.delete(adminLoginCodes).where(eq(adminLoginCodes.id, id));
    return null;
  }
  (await cookies()).set(PENDING_COOKIE, id, { ...base, maxAge: CODE_MINUTES * 60 });
  return mascarar(to);
}

/** Confere o código digitado. Cada código aceita 5 tentativas, vale 10 minutos e só entra uma vez. */
export async function conferirCodigo(digitado: string): Promise<{ adminId: number } | { erro: string; acabou: boolean }> {
  const jar = await cookies();
  const id = jar.get(PENDING_COOKIE)?.value ?? "";
  const code = digitado.replace(/\D/g, "");
  const recomeca = { erro: "O código venceu. Entre com a senha de novo para receber outro.", acabou: true };
  if (!id || id.length > 64) return recomeca;
  const [row] = await db
    .update(adminLoginCodes)
    .set({ attempts: sql`${adminLoginCodes.attempts} + 1` })
    .where(and(eq(adminLoginCodes.id, id), gt(adminLoginCodes.expiresAt, new Date()), lt(adminLoginCodes.attempts, MAX_ATTEMPTS)))
    .returning();
  if (!row) return recomeca;
  if (code.length !== 6 || !timingSafeEqual(Buffer.from(hash(id, code)), Buffer.from(row.codeHash))) return { erro: "Código errado. Confira os 6 números do e-mail.", acabou: false };
  const usado = await db.delete(adminLoginCodes).where(eq(adminLoginCodes.id, id)).returning({ id: adminLoginCodes.id });
  if (!usado.length) return recomeca;
  jar.delete({ name: PENDING_COOKIE, path: "/admin" });
  return { adminId: row.adminId };
}
