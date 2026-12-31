import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm } from "@/components/admin/form-state";
import { Card, Field, PageHeader, inputClass } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { addAdminAction, changePasswordAction, removeAdminAction, signOutEverywhereAction } from "./actions";

export const metadata: Metadata = { title: "Minha conta" };

export default async function AccountPage() {
  const me = await requireAdmin();
  const admins = await db.query.adminUsers.findMany({ orderBy: [asc(adminUsers.id)], columns: { id: true, email: true, name: true, lastLoginAt: true } });
  return (
    <>
      <PageHeader title="Minha conta" description={me.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Trocar senha">
          <ActionForm action={changePasswordAction} submitLabel="Salvar nova senha" resetOnSuccess>
            <div className="space-y-3">
              <Field label="Senha atual">
                <input name="current" type="password" autoComplete="current-password" required className={inputClass} />
              </Field>
              <Field label="Nova senha (mín. 10 caracteres)">
                <input name="next" type="password" autoComplete="new-password" required minLength={10} maxLength={72} className={inputClass} />
              </Field>
            </div>
          </ActionForm>
          <div className="mt-6 border-t border-neutral-200 pt-4">
            <p className="mb-3 text-sm text-neutral-600">
              Aparelho novo pede, além da senha, um código que chega no seu e-mail. Perdeu o celular ou desconfia de alguém? Saia de todos.
            </p>
            <ActionButton action={signOutEverywhereAction} confirm="Sair de todos os aparelhos, inclusive deste? Para voltar, você vai precisar da senha e do código do e-mail.">
              Sair de todos os aparelhos
            </ActionButton>
          </div>
        </Card>
        <Card title="Administradores">
          <ul className="mb-5 divide-y text-sm">
            {admins.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="font-medium">{a.email}</p>
                  <p className="text-xs text-neutral-500">Último acesso: {formatDateTime(a.lastLoginAt)}</p>
                </div>
                {a.id !== me.id && (
                  <ActionButton action={removeAdminAction.bind(null, a.id)} variant="danger" confirm={`Remover o acesso de ${a.email}?`}>
                    Remover
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
          <ActionForm action={addAdminAction} submitLabel="Adicionar administrador" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="E-mail">
                <input name="email" type="email" required className={inputClass} />
              </Field>
              <Field label="Senha inicial">
                <input name="password" type="password" required minLength={10} maxLength={72} className={inputClass} />
              </Field>
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
