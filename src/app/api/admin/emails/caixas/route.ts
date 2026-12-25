import { lerCaixas } from "@/lib/caixa-email";
import { leituraDoPainel } from "@/lib/caixa-email-rota";

/** As caixas de entrada com o número de não lidas: abas da tela de e-mails e balão do menu. */
export async function GET() {
  return leituraDoPainel(lerCaixas);
}
