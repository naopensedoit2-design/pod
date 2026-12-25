import type { Metadata } from "next";
import { Suspense } from "react";
import { SWRConfig } from "swr";
import { unstable_serialize } from "swr/infinite";
import { requireAdmin } from "@/lib/auth";
import { falha, lerCaixas } from "@/lib/caixa-email";
import { CHAVE_CAIXAS, chaveConversa, chaveConversas, estadoDoEndereco } from "@/lib/caixa-email-chaves";
import { conversaComCliente, conversasComPedidos } from "@/lib/caixa-email-leituras";
import type { Falha } from "@/lib/caixa-email-tipos";
import { getBaseUrl } from "@/lib/site-url";
import { PaginaCarregando } from "./partes";
import { Tela } from "./tela";

export const metadata: Metadata = { title: "E-mails" };

const semQueda = <T,>(p: Promise<T>): Promise<T | Falha> => p.catch(() => falha("fora-do-ar"));

/**
 * As caixas de entrada da Resend dentro do painel. O servidor já começa a ler enquanto o celular baixa a página, e a tela
 * assume dali (atualiza sozinha a cada minuto). Nada fica gravado no banco: ver src/lib/caixa-email.ts.
 */
export default function EmailsPage({ searchParams }: PageProps<"/admin/emails">) {
  return (
    <Suspense fallback={<PaginaCarregando />}>
      <Emails searchParams={searchParams} />
    </Suspense>
  );
}

async function Emails({ searchParams }: Pick<PageProps<"/admin/emails">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const { caixa, pasta, conversa } = estadoDoEndereco((n) => (typeof sp[n] === "string" ? sp[n] : null));
  const filtro = { caixa, pasta, busca: "", soNaoLidas: false };
  const baseUrl = conversa ? await getBaseUrl() : "";
  const fallback = {
    // sem `await`: as leituras correm juntas e a tela aparece assim que a lista chega
    [CHAVE_CAIXAS]: semQueda(lerCaixas()),
    [unstable_serialize(() => chaveConversas(filtro))]: semQueda(conversasComPedidos(filtro)).then((r) => [r]),
    ...(conversa ? { [chaveConversa(caixa, conversa)]: semQueda(conversaComCliente(caixa, conversa, baseUrl)) } : {}),
  };
  return (
    <SWRConfig value={{ fallback }}>
      <Tela />
    </SWRConfig>
  );
}
