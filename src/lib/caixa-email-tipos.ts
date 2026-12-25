import type { Pasta, Pessoa } from "./caixa-email-texto";

/** O que o servidor manda para a tela de e-mails (/admin/emails). Só tipos: pode ser importado dos dois lados. */

/** Por que não deu certo. */
export type Motivo =
  | "sessao" // a sessão do painel acabou
  | "sem-chave" // nenhuma chave na Vercel
  | "so-envio" // a chave só envia: a Resend não deixa ler as caixas com ela
  | "chave-invalida"
  | "nao-encontrada"
  | "limite" // muitas chamadas no mesmo segundo
  | "cota" // limite do plano grátis (100 por dia, 3.000 por mês, somando recebidos)
  | "cota-busca"
  | "repetida" // a mesma mensagem já saiu
  | "recusada" // a Resend recusou o conteúdo ou o endereço
  | "fora-do-ar";

export type Falha = { ok: false; motivo: Motivo; texto: string };

export type Caixa = {
  id: string;
  email: string;
  rotulo: string;
  /** Nome que o cliente vê no remetente; null = só o endereço aparece. */
  nome: string | null;
  naoLidas: number;
  assinatura: string;
};

export type RespostaCaixas = { ok: true; caixas: Caixa[]; /** E-mails de hoje (enviados + recebidos), quando a Resend informa. */ usoHoje: number | null } | Falha;

/** Pedido mais recente de quem escreveu, para o selo da lista. */
export type SeloPedido = { id: number; numero: number; status: string; nome: string };

export type Conversa = {
  id: string;
  assunto: string;
  de: Pessoa;
  para: Pessoa[];
  mensagens: number;
  anexo: boolean;
  lida: boolean;
  em: string;
  pasta: Pasta;
};

export type RespostaConversas = { ok: true; conversas: Conversa[]; mais: boolean; pedidos: Record<string, SeloPedido> } | Falha;

export type Anexo = { id: string; nome: string; tamanho: number | null };

export type Mensagem = {
  id: string;
  /** true = saiu desta caixa; false = chegou nela. */
  minha: boolean;
  de: Pessoa;
  para: Pessoa[];
  cc: Pessoa[];
  /** Para onde vai uma resposta a esta mensagem (Reply-To, quando existe). */
  responderPara: Pessoa[];
  html: string | null;
  texto: string | null;
  /** Foto grande demais para vir junto com o texto: está nos anexos. */
  fotoGrande: boolean;
  anexos: Anexo[];
  lida: boolean;
  em: string;
};

export type PedidoCliente = {
  id: number;
  numero: number;
  status: string;
  pago: boolean;
  valorCents: number;
  em: string;
  itens: string;
  /** Texto pronto para colar na resposta (link de pagamento, acompanhamento ou rastreio). */
  colar: { rotulo: string; texto: string } | null;
};

export type Cliente = {
  nome: string;
  email: string;
  pedidos: PedidoCliente[];
  /** Carrinho parado no checkout, sem pedido depois. */
  carrinho: { itens: string; em: string; colar: { rotulo: string; texto: string } } | null;
};

export type RespostaConversa =
  | {
      ok: true;
      id: string;
      assunto: string;
      pasta: Pasta;
      mensagens: Mensagem[];
      /** Conversa com mais de 100 mensagens: vieram as 100 primeiras. */
      cortada: boolean;
      cliente: Cliente | null;
    }
  | Falha;

/** O servidor que recebeu o e-mail conferiu se o remetente é mesmo do domínio que diz ser. */
export type RespostaRemetente = { ok: true; confianca: "confirmado" | "suspeito" | "sem-prova" } | Falha;

export type ResultadoEnvio = { ok: true; texto: string } | Falha;
