import type { Order } from "@/db/schema";
import { formatCep, formatCpf, formatPhone, onlyDigits } from "./format";

/**
 * Texto para o boletim de ocorrência, montado com os pedidos de um mesmo comprador (painel → pedido → "Registro para boletim").
 * Só fatos que a loja registrou. Quem fez não está provado: CPF e e-mail digitados num pedido podem ser de outra pessoa, e o texto diz isso.
 */
export type PedidoDoBoletim = Pick<
  Order,
  "number" | "createdAt" | "name" | "email" | "phone" | "document" | "cep" | "street" | "streetNumber" | "complement" | "neighborhood" | "city" | "state" | "clientIp" | "clientUserAgent" | "adminNote"
>;

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...o });
const dia = (d: Date) => fmt({ day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
const hora = (d: Date) => fmt({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(d);
export const diaHora = (d: Date) => `${dia(d)} às ${hora(d)}`;

const unicos = (v: (string | null | undefined)[]) => [...new Set(v.map((x) => (x ?? "").trim()).filter(Boolean))];
const lista = (v: string[]) => (v.length ? v.join("; ") : "não registrado");
export const enderecoDe = (o: PedidoDoBoletim) =>
  `${o.street}, ${o.streetNumber}${o.complement ? `, ${o.complement}` : ""}, ${o.neighborhood}, ${o.city}/${o.state}, CEP ${formatCep(o.cep)}`;

export function textoDoBoletim(pedidos: PedidoDoBoletim[], loja: { nome: string; site: string }): string {
  const ps = [...pedidos].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  if (!ps.length) return "";
  const [a, z] = [ps[0].createdAt, ps[ps.length - 1].createdAt];
  const quando =
    ps.length === 1 ? `No dia ${dia(a)}, às ${hora(a)}` : dia(a) === dia(z) ? `No dia ${dia(a)}, das ${hora(a)} às ${hora(z)}` : `Entre ${diaHora(a)} e ${diaHora(z)}`;
  const um = ps.length === 1;
  const comCodigo = ps.filter((p) => /[<>{}]/.test(p.name));
  const notas = unicos(ps.map((p) => p.adminNote));
  const linhas = [
    `Sou responsável pela loja virtual ${loja.nome} (${loja.site}). ${quando} (horário de Brasília), uma pessoa não identificada fez ${um ? "1 pedido falso" : `${ps.length} pedidos falsos`} na loja, sem pagar ${um ? "" : "nenhum"}`.trim() + ".",
    ...comCodigo.map(
      (p) =>
        `No pedido #${p.number}, às ${hora(p.createdAt)}, a pessoa digitou no campo do nome um trecho de código de programação: "${p.name}". Esse tipo de texto é usado para testar se um site tem falhas que permitam invasão.`,
    ),
    ...notas,
    "Não houve pagamento nem envio de mercadoria.",
    `DADOS DIGITADOS NOS PEDIDOS (podem ser falsos ou de terceiros)
CPF: ${lista(unicos(ps.map((p) => formatCpf(onlyDigits(p.document)))))}
Nomes: ${lista(unicos(ps.map((p) => p.name)))}
E-mails: ${lista(unicos(ps.map((p) => p.email.toLowerCase())))}
Celulares: ${lista(unicos(ps.map((p) => formatPhone(p.phone))))}
Endereços: ${lista(unicos(ps.map(enderecoDe)))}`,
    `REGISTROS DO SERVIDOR (horário de Brasília, UTC-3)
${ps.map((p) => `Pedido #${p.number}: ${diaHora(p.createdAt)}, IP ${p.clientIp || "não registrado"}`).join("\n")}
Navegador e aparelho: ${lista(unicos(ps.map((p) => p.clientUserAgent)))}`,
    "Peço o registro do fato e a apuração da autoria. Peço também que os provedores de internet e de e-mail sejam acionados para guardar os registros de acesso ligados aos IPs e e-mails acima, nessas datas e horários.",
    "Não afirmo que o titular do CPF ou dos e-mails seja o autor, porque os dados podem ter sido usados sem autorização. Tenho interesse em representar criminalmente contra o autor, depois de identificado.",
  ];
  return linhas.join("\n\n");
}
