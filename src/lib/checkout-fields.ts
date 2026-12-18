/**
 * Ordem da etapa 1 do checkout e quando e-mail, nome e celular aparecem (18/12, aprovado pelo dono): o CPF vem primeiro,
 * em destaque; com ele completo e válido, os outros três aparecem logo abaixo. Também aparecem se já têm algo (dados
 * guardados no aparelho ou preenchimento automático) ou um erro a mostrar, para nada ficar escondido.
 * Sem dependência de navegador: o teste (npm run test:checkout) usa as mesmas regras.
 */
export const STEP1_FIELDS = ["document", "email", "name", "phone"] as const;

type Contact = { document: string; email: string; name: string; phone: string };

export function showContactFields(
  form: Contact,
  errors: Partial<Record<"email" | "name" | "phone", string>>,
  isValidCpf: (cpf: string) => boolean,
): boolean {
  if (isValidCpf(form.document)) return true;
  if (form.email.trim() || form.name.trim() || form.phone.trim()) return true;
  return Boolean(errors.email || errors.name || errors.phone);
}
