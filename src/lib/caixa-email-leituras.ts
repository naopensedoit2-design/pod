import "server-only";
import { enderecoDaCaixa, ehId, falha, lerConversa, lerConversas } from "./caixa-email";
import type { Filtro } from "./caixa-email-chaves";
import { clientePorEmail, pedidosPorEmail } from "./caixa-email-cliente";
import { clienteDaConversa, enderecosDeFora } from "./caixa-email-texto";
import type { RespostaConversa, RespostaConversas } from "./caixa-email-tipos";

/** O que a tela mostra = a Resend + o que a loja sabe de quem escreveu. Usado pelas rotas e pela página (primeiro carregamento). */

/** Lista de conversas de uma caixa e pasta (ou de uma busca), com o último pedido de cada pessoa. */
export async function conversasComPedidos(f: Filtro, depois?: string | null): Promise<RespostaConversas> {
  const caixa = enderecoDaCaixa(f.caixa);
  if (!caixa) return falha("nao-encontrada");
  const r = await lerConversas(caixa, { ...f, depois });
  return r.ok ? { ...r, pedidos: await pedidosPorEmail(enderecosDeFora(r.conversas)) } : r;
}

/** Uma conversa inteira, mais os pedidos e o carrinho parado de quem escreveu. */
export async function conversaComCliente(apelido: string | null, id: string | null, baseUrl: string): Promise<RespostaConversa> {
  const caixa = enderecoDaCaixa(apelido);
  if (!caixa || !ehId(id)) return falha("nao-encontrada");
  const r = await lerConversa(caixa, id);
  if (!r.ok) return r;
  const pessoa = clienteDaConversa(r.mensagens);
  return { ...r, cliente: pessoa ? await clientePorEmail(pessoa.email, baseUrl) : null };
}
