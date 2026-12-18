// "Último passo" do checkout: até onde cada sessão chegou, SEM dado pessoal.
//
// Cada passo vira um evento na tabela que já existe (product_events, com o id anônimo da sessão e o produto do carrinho; o valor
// digitado nunca sai do navegador). Fica na ordem em que os campos aparecem na tela; "tocou em pagar" é o evento "checkout" de sempre.
// Este arquivo é JavaScript puro de propósito: o checkout (navegador), a API (/api/interesse) e o relatório do build
// (scripts/migrate.mjs, que roda em Node puro) usam a mesma lista.

/** @typedef {"email" | "nome" | "celular" | "cpf" | "cep" | "endereco"} CheckoutStepKey */

/** @type {readonly { key: CheckoutStepKey, type: string, label: string }[]} */
export const CHECKOUT_STEPS = [
  // Desde 18/12 o CPF é o primeiro campo do checkout.
  { key: "cpf", type: "checkout_passo_cpf", label: "CPF" },
  { key: "email", type: "checkout_passo_email", label: "e-mail" },
  { key: "nome", type: "checkout_passo_nome", label: "nome" },
  { key: "celular", type: "checkout_passo_celular", label: "celular" },
  { key: "cep", type: "checkout_passo_cep", label: "CEP" },
  { key: "endereco", type: "checkout_passo_endereco", label: "endereço" },
];

/** Tipos de evento dos passos (o que a API aceita). */
export const CHECKOUT_STEP_TYPES = CHECKOUT_STEPS.map((s) => s.type);

/** Último degrau: tocou em "Ir para o pagamento" (o evento "checkout" de sempre). */
export const STEP_PAGAR = { type: "checkout", label: "tocou em pagar" };

/** Passo de cada campo do formulário (pelo id do campo): o cursor chegou ali. */
const STEP_OF_FIELD = {
  email: "email",
  name: "nome",
  phone: "celular",
  document: "cpf",
  cep: "cep",
  street: "endereco",
  number: "endereco",
  complement: "endereco",
  neighborhood: "endereco",
  city: "endereco",
  state: "endereco",
};

/**
 * @param {string} fieldId id do campo (email, name, phone, document, cep, street, number...)
 * @returns {CheckoutStepKey | null}
 */
export function stepOfField(fieldId) {
  return /** @type {CheckoutStepKey | undefined} */ (STEP_OF_FIELD[/** @type {keyof typeof STEP_OF_FIELD} */ (fieldId)]) ?? null;
}

/**
 * Passos que o formulário já cumpre, mesmo sem o cursor ter passado (preenchimento automático do celular, dados que o
 * navegador devolveu). Só olha se o campo está bom; o conteúdo nunca é enviado.
 * @param {{ email: string; name: string; phone: string; document: string; cep: string; street: string; number: string }} form
 * @param {(cpf: string) => boolean} isValidCpf
 * @returns {CheckoutStepKey[]}
 */
export function stepsFromForm(form, isValidCpf) {
  const digits = (/** @type {string} */ s) => s.replace(/\D/g, "");
  /** @type {CheckoutStepKey[]} */
  const done = [];
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) done.push("email");
  if (form.name.trim().split(/\s+/).filter(Boolean).length >= 2) done.push("nome");
  if (digits(form.phone).length >= 10) done.push("celular");
  if (isValidCpf(form.document)) done.push("cpf");
  if (digits(form.cep).length === 8) done.push("cep");
  if (form.street.trim() && form.number.trim()) done.push("endereco");
  return done;
}
