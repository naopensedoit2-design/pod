import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, isNotNull, like, or } from "drizzle-orm";
import { db } from "@/db";
import { coupons, orders, products, reviews } from "@/db/schema";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm } from "@/components/admin/form-state";
import { Card, EmptyState, Field, PageHeader, Pill, inputClass } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { cn, formatDate } from "@/lib/format";
import { addWhatsappReviewAction, deleteReviewAction, markReviewVideoAction, rejectReviewVideoAction, setReviewStatusAction } from "./actions";
import { rewardPercent } from "@/lib/review-reward";

export const metadata: Metadata = { title: "Avaliações" };

const FILTERS = [
  { key: "pending", label: "Pendentes" },
  { key: "approved", label: "Aprovadas" },
  { key: "rejected", label: "Rejeitadas" },
  { key: "all", label: "Todas" },
] as const;

const STATUS_LABEL: Record<string, string> = { pending: "pendente", approved: "aprovada", rejected: "rejeitada" };
const STATUS_TONE = { pending: "yellow", approved: "green", rejected: "red" } as const;

export default async function ReviewsPage({ searchParams }: PageProps<"/admin/avaliacoes">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = FILTERS.some((f) => f.key === sp.status) ? (sp.status as string) : "pending";
  const [rows, prods, cupons] = await Promise.all([
    db
      .select({ r: reviews, productTitle: products.title, productSlug: products.slug, orderNumber: orders.number })
      .from(reviews)
      .leftJoin(products, eq(reviews.productId, products.id))
      .leftJoin(orders, eq(reviews.orderId, orders.id))
      .where(
        status === "all"
          ? undefined
          : status === "pending"
            ? // vídeo que chegou depois da aprovação também espera decisão
              or(eq(reviews.status, "pending"), and(eq(reviews.status, "approved"), isNotNull(reviews.videoUrl), eq(reviews.hasVideo, false)))
            : eq(reviews.status, status),
      )
      .orderBy(desc(reviews.createdAt))
      .limit(200),
    db.select({ id: products.id, title: products.title }).from(products).orderBy(asc(products.title)),
    db.select({ code: coupons.code, value: coupons.value, used: coupons.usedCount, description: coupons.description }).from(coupons).where(like(coupons.code, "CLUBE-%")),
  ]);
  /** O que o cliente recebe ao aprovar: o cupom é um por pedido, então a segunda peça só pode subir o que já existe. */
  const efeitoNoCupom = (r: (typeof rows)[number]["r"], orderNumber: number | null) => {
    const pct = rewardPercent({ ...r, hasVideo: r.hasVideo || Boolean(r.videoUrl) });
    const c = cupons.find((x) => x.description?.startsWith(`Avaliação do pedido #${orderNumber} (`));
    if (!c) return `Ao aprovar, o cliente recebe por e-mail um cupom de ${pct}% (compras acima de R$ 100, 60 dias, uso único).`;
    const sobe = pct > c.value && !c.used;
    return `Este pedido já tem o cupom ${c.code} (${c.value}%${c.used ? ", já usado" : ""}). ${sobe ? `Ao aprovar, ele sobe para ${pct}% e o cliente é avisado.` : "Aprovar não gera outro."}`;
  };

  return (
    <>
      <PageHeader
        title="Avaliações"
        description="Avaliações enviadas na página do produto chegam como pendentes e só aparecem na loja depois de aprovadas."
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin/avaliacoes?status=${f.key}`}
            className={cn(
              "rounded-full px-3 py-1 text-sm ring-1",
              status === f.key ? "bg-neutral-900 text-white ring-neutral-900" : "text-neutral-700 ring-neutral-200 hover:bg-neutral-100",
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <div className="space-y-4">
        {rows.length === 0 && <EmptyState title="Nenhuma avaliação aqui." />}
        {rows.map(({ r, productTitle, productSlug, orderNumber }) => (
          <Card
            key={r.id}
            title={
              <span className="flex flex-wrap items-center gap-2">
                {"★".repeat(r.rating)}
                <span className="text-neutral-300">{"★".repeat(5 - r.rating)}</span>
                <Pill tone={STATUS_TONE[r.status as keyof typeof STATUS_TONE] ?? "gray"}>{STATUS_LABEL[r.status] ?? r.status}</Pill>
                {r.source === "whatsapp" && <Pill tone="blue">WhatsApp</Pill>}
                {r.source === "legado" && <Pill tone="gray">Antes do site</Pill>}
                {r.orderId && <Pill tone="blue">Compra verificada · pedido #{orderNumber}</Pill>}
                {r.photoUrl && <Pill tone="green">Com foto</Pill>}
                {r.hasVideo && <Pill tone="green">Com vídeo</Pill>}
                {r.videoUrl && !r.hasVideo && <Pill tone="yellow">Vídeo para aprovar</Pill>}
                {(r.photoUrl || r.videoUrl) && !r.mediaConsent && <Pill tone="gray">Não autorizou mostrar foto/vídeo na loja</Pill>}
              </span>
            }
          >
            <p className="text-sm">
              <strong>{r.name}</strong>
              {r.city && <span className="text-neutral-500"> · {r.city}</span>}
              <span className="text-neutral-500"> · {formatDate(r.createdAt)}</span>
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {productSlug ? (
                <a href={`/produto/${productSlug}`} target="_blank" className="underline">
                  {productTitle}
                </a>
              ) : (
                "Loja em geral"
              )}
            </p>
            <p className="mt-3 text-sm whitespace-pre-line text-neutral-800">{r.body}</p>
            {r.photoUrl && (
              <a href={r.photoUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.photoUrl} alt="Foto enviada pelo cliente" className="h-40 w-auto rounded border object-cover" />
              </a>
            )}
            {r.videoUrl && <video src={r.videoUrl} controls muted playsInline preload="metadata" className="mt-3 h-64 w-auto max-w-full rounded border bg-neutral-100" />}
            {r.orderId && (
              <p className="mt-3 text-xs text-neutral-600">
                {r.status === "approved" && !(r.videoUrl && !r.hasVideo) ? (r.couponCode ? `Cupom do pedido: ${r.couponCode}.` : "Sem cupom.") : efeitoNoCupom(r, orderNumber)}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {r.status !== "approved" && (
                <ActionButton
                  action={setReviewStatusAction.bind(null, r.id, "approved")}
                  variant="primary"
                  confirm={r.orderId ? `Aprovar? ${efeitoNoCupom(r, orderNumber)}` : undefined}
                >
                  Aprovar
                </ActionButton>
              )}
              {r.status !== "rejected" && (
                <ActionButton action={setReviewStatusAction.bind(null, r.id, "rejected")} variant="secondary" confirm={r.videoUrl ? "Rejeitar? O vídeo é apagado de vez." : undefined}>
                  Rejeitar
                </ActionButton>
              )}
              {r.videoUrl && !r.hasVideo && r.status === "approved" && (
                <ActionButton action={markReviewVideoAction.bind(null, r.id)} variant="primary" confirm="Aprovar o vídeo? O cupom do cliente sobe para 20%, se ainda não foi usado.">
                  Aprovar vídeo (20%)
                </ActionButton>
              )}
              {r.videoUrl && (
                <ActionButton action={rejectReviewVideoAction.bind(null, r.id)} variant="secondary" confirm="Recusar o vídeo? Ele é apagado de vez. O texto e a foto continuam.">
                  Recusar vídeo
                </ActionButton>
              )}
              {r.orderId && !r.hasVideo && !r.videoUrl && r.status !== "rejected" && (
                <ActionButton action={markReviewVideoAction.bind(null, r.id)} variant="secondary" confirm="Confirmar que o vídeo vestindo chegou pelo WhatsApp? O cupom sobe para 20%.">
                  Vídeo recebido pelo WhatsApp (20%)
                </ActionButton>
              )}
              <ActionButton action={deleteReviewAction.bind(null, r.id)} variant="danger" confirm="Excluir esta avaliação?">
                Excluir
              </ActionButton>
            </div>
          </Card>
        ))}

        <Card title="Adicionar avaliação de cliente (compra pelo WhatsApp)">
          <ActionForm action={addWhatsappReviewAction} submitLabel="Adicionar e publicar" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Produto">
                <select name="productId" defaultValue="" className={inputClass}>
                  <option value="">Loja em geral</option>
                  {prods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Estrelas">
                <select name="rating" defaultValue="5" className={inputClass}>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "estrela" : "estrelas"}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Nome do cliente" hint="Na loja aparece o primeiro nome e a inicial do sobrenome.">
                <input name="name" required className={inputClass} />
              </Field>
              <Field label="Cidade" hint="Opcional">
                <input name="city" className={inputClass} />
              </Field>
              <Field label="Data">
                <input name="date" type="date" className={inputClass} />
              </Field>
              <Field label="Texto da avaliação" className="sm:col-span-2">
                <textarea name="body" required rows={4} className={inputClass} />
              </Field>
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
