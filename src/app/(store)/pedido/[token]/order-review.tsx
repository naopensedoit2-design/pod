"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { CopyCode } from "@/components/store/copy-code";
import { cn } from "@/lib/format";
import { submitOrderReviewAction, type ReviewFormState } from "../../review-actions";
import { compressVideo } from "./compress-video";

type Product = { title: string; variant: string; imageUrl: string | null } | null;
type Existing = { status: string; video: "enviado" | "aprovado" | null; couponCode: string | null; pct: number; endsAt: string | null } | null;

const TIERS = [
  { t: "Escrever", d: "2 ou 3 frases sobre a peça", pct: 10 },
  { t: "Foto vestindo", d: "uma foto no espelho já vale", pct: 15 },
  { t: "Vídeo vestindo", d: "até 15 segundos, sem som", pct: 20, top: true },
];
const RULES = "Em compras acima de R$ 100, com qualquer nota. Um cupom por pedido, de uso único, válido por 60 dias, sem somar com outras promoções. Avaliações com cupom aparecem marcadas na loja.";

/** Reduz a foto no navegador (até 1600 px, JPEG) para o envio caber no limite do servidor e subir rápido no 4G. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 900_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.86));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** Escolher o vídeo: comprime no celular (até 15 s, sem som) e mostra a prévia do que vai ser enviado. */
function VideoPicker({ onReady, waVideo }: { onReady: (b: Blob | null, busy: boolean) => void; waVideo: string | null }) {
  const [pct, setPct] = useState<number | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [cut, setCut] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function pick(f: File) {
    setFailed(false);
    setPreview(null);
    setPct(0);
    onReady(null, true);
    try {
      const out = await compressVideo(f, setPct);
      setCut(out.cut);
      setPreview(URL.createObjectURL(out.blob));
      onReady(out.blob, false);
    } catch {
      setFailed(true);
      onReady(null, false);
    } finally {
      setPct(null);
    }
  }

  return (
    <div className="mt-3">
      <label className={cn("flex min-h-12 items-center justify-between gap-3 border border-dashed border-neutral-400 px-4 py-2 text-sm focus-within:border-black", pct === null && "cursor-pointer")}>
        <span>
          <strong>Vídeo vestindo</strong> <span className="text-neutral-500">(opcional, sobe pra 20%)</span>
          <span className="block text-[13px] text-neutral-500">Até 15 segundos, sem som</span>
        </span>
        <span className="shrink-0 text-xs font-bold tracking-wider uppercase underline">{preview ? "Trocar" : "Escolher"}</span>
        <input
          type="file"
          accept="video/*"
          disabled={pct !== null}
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void pick(f);
          }}
        />
      </label>
      <div role="status">
        {pct !== null && <p className="mt-2 text-[13px] text-neutral-700">Preparando o vídeo… {pct}%. Deixe esta página aberta.</p>}
        {preview && <p className="mt-2 text-[13px] text-emerald-700">Vídeo pronto.{cut ? " Usamos os primeiros 15 segundos." : ""}</p>}
        {failed && (
          <p className="mt-2 text-[13px] text-red-600">
            Não deu pra preparar esse vídeo neste celular. Tente de novo com a página aberta
            {waVideo ? (
              <>
                {" "}ou <a href={waVideo} target="_blank" rel="noreferrer" className="font-bold underline">mande pelo WhatsApp</a>.
              </>
            ) : (
              "."
            )}
          </p>
        )}
      </div>
      {preview && <video src={preview} controls muted playsInline className="mt-2 h-48 w-auto max-w-full bg-neutral-100" />}
    </div>
  );
}

async function uploadVideo(token: string, blob: Blob, consent: boolean): Promise<string | null> {
  try {
    const res = await fetch("/api/avaliacao/video", {
      method: "POST",
      headers: { "Content-Type": blob.type, "x-pedido": token, "x-autoriza": consent ? "1" : "0" },
      body: blob,
    });
    if (res.ok) return null;
    return ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Não foi possível enviar o vídeo.";
  } catch {
    return "A conexão caiu no envio do vídeo.";
  }
}

function Consent({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" name="consent" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-black" />
      <span>Autorizo a LENTO a mostrar minha foto e meu vídeo na página da peça. <span className="text-neutral-500">(opcional, o cupom não depende disso)</span></span>
    </label>
  );
}

function Tiers() {
  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-3">
      {TIERS.map((x) => (
        <div key={x.pct} className={cn("flex items-center justify-between gap-3 rounded-lg bg-neutral-50 px-4 py-3", x.top ? "border-2 border-brand" : "border border-neutral-200")}>
          <div className="min-w-0">
            <p className="text-[15px] leading-tight font-bold">{x.t}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-neutral-500">{x.d}</p>
          </div>
          <p className="shrink-0 text-2xl leading-none font-extrabold text-brand">{x.pct}%</p>
        </div>
      ))}
    </div>
  );
}

export function OrderReview({ token, product, nota, existing, waVideo }: { token: string; product: Product; nota: number; existing: Existing; waVideo: string | null }) {
  const [state, action, pending] = useActionState<ReviewFormState, FormData>(submitOrderReviewAction, null);
  const [rating, setRating] = useState(nota >= 1 && nota <= 5 ? nota : 0);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [video, setVideo] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoSent, setVideoSent] = useState(false);
  const autoSent = useRef(false);
  const router = useRouter();
  const onVideo = (b: Blob | null, working: boolean) => {
    setVideo(b);
    setBusy(working);
    setVideoError(null);
  };

  async function sendVideo() {
    if (!video) return;
    setSending(true);
    setVideoError(null);
    const error = await uploadVideo(token, video, consent);
    setSending(false);
    if (error) return setVideoError(error);
    setVideoSent(true);
    router.refresh();
  }

  // O texto é gravado primeiro; o vídeo escolhido no formulário sobe em seguida. Se falhar, a pessoa tenta só o vídeo.
  useEffect(() => {
    if (!state?.ok || !video || autoSent.current) return;
    autoSent.current = true;
    void sendVideo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Já avaliou: estado "valeu", com o cupom quando aprovado.
  if (existing || state?.ok) {
    const approved = existing?.status === "approved" && existing.couponCode;
    return (
      <section id="avaliar" className="mt-8 scroll-mt-24 border-2 border-brand p-5">
        <p className="text-[13px] font-bold text-emerald-700">Avaliação recebida</p>
        <h2 className="font-wide mt-1 text-lg font-extrabold tracking-[0.06em] uppercase">Valeu por avaliar!</h2>
        {approved ? (
          <>
            <p className="mt-2 text-sm text-neutral-700">
              Seu cupom de <strong>{existing.pct}%</strong> está pronto{existing.endsAt ? `, válido até ${existing.endsAt}` : ""}, em compras acima de R$ 100.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="font-wide border-2 border-dashed border-brand px-4 py-2 text-xl font-bold tracking-[0.12em] text-brand">{existing.couponCode}</p>
              <CopyCode code={existing.couponCode!} className="border-2 border-black px-4 py-2.5 text-xs font-bold tracking-[0.14em] uppercase" />
            </div>
          </>
        ) : (
          <p className="mt-2 text-sm text-neutral-700">
            {state?.ok && !existing ? state.message : "A gente revisa cada avaliação. O cupom chega no seu e-mail assim que ela for aprovada."}
          </p>
        )}
        {existing?.status !== "rejected" && existing?.video !== "aprovado" && (
          videoSent || existing?.video === "enviado" ? (
            <p role="status" className="mt-3 text-sm text-emerald-700">Vídeo recebido. Quando a gente aprovar, o cupom vale 20%.</p>
          ) : sending ? (
            <p role="status" className="mt-3 text-sm text-neutral-700">Enviando o vídeo… Deixe esta página aberta.</p>
          ) : (
            <div className="mt-3">
              {!video && <p className="text-sm text-neutral-700">Quer mais? Um vídeo vestindo sobe o cupom pra 20%, assim que a gente aprovar.</p>}
              {videoError ? (
                <p role="alert" className="text-sm text-red-600">
                  {videoError} Sua avaliação já está salva.
                  {waVideo && <> Se preferir, <a href={waVideo} target="_blank" rel="noreferrer" className="font-bold underline">mande pelo WhatsApp</a>.</>}
                </p>
              ) : null}
              <VideoPicker onReady={onVideo} waVideo={waVideo} />
              {video && (
                <>
                  <Consent checked={consent} onChange={setConsent} />
                  <button type="button" onClick={sendVideo} className="font-wide mt-3 flex h-12 w-full items-center justify-center bg-brand text-xs font-bold tracking-[0.18em] text-white uppercase sm:w-auto sm:px-10">
                    Enviar vídeo
                  </button>
                </>
              )}
            </div>
          )
        )}
      </section>
    );
  }

  return (
    <section id="avaliar" className="mt-8 scroll-mt-24 border-2 border-brand p-5">
      <div className="flex items-center gap-4">
        {product?.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt="" className="aspect-[3/4] w-16 shrink-0 bg-neutral-100 object-contain" />
        )}
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-emerald-700">Pedido entregue</p>
          <h2 className="font-wide mt-0.5 text-lg leading-tight font-extrabold tracking-[0.06em] uppercase">Chegou! Agora você é da LENTO.</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Conta como ficou e sua próxima peça sai com até <strong className="text-brand">20% off</strong>.
          </p>
        </div>
      </div>

      <form action={async (fd) => { if (photo) fd.set("photo", photo); else fd.delete("photo"); return action(fd); }} className="mt-4">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="rating" value={rating || ""} />
        <p className="text-sm font-bold">Como ficou {product ? <span className="font-normal text-neutral-600">a {product.title}</span> : "a peça"}?</p>
        <div className="mt-1 flex gap-1" role="radiogroup" aria-label="Nota">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
              onClick={() => setRating(n)}
              className={cn("h-11 w-11 text-[32px] leading-none", n <= rating ? "text-[#f2a900]" : "text-neutral-300")}
            >
              ★
            </button>
          ))}
        </div>

        <Tiers />

        <label htmlFor="review-body" className="mt-4 block text-sm font-bold">
          Sua avaliação
        </label>
        <textarea
          id="review-body"
          name="body"
          required
          minLength={10}
          maxLength={1000}
          rows={4}
          placeholder="Caimento, tecido, estampa, tamanho que você pegou…"
          className="mt-1 block w-full border border-neutral-300 p-3 text-base outline-none focus:border-black"
        />

        <label className="mt-3 flex min-h-12 cursor-pointer items-center justify-between gap-3 border border-dashed border-neutral-400 px-4 py-2 text-sm">
          <span>
            <strong>Foto vestindo</strong> <span className="text-neutral-500">(opcional, sobe pra 15%)</span>
            {photoName && <span className="block text-[13px] text-emerald-700">{photoName}</span>}
          </span>
          <span className="shrink-0 text-xs font-bold tracking-wider uppercase underline">{photoName ? "Trocar" : "Escolher"}</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setPhotoName(f.name || "foto");
              setPhoto(await shrink(f));
            }}
          />
        </label>

        <VideoPicker onReady={onVideo} waVideo={waVideo} />
        {(photo || video) && <Consent checked={consent} onChange={setConsent} />}

        {state && !state.ok && <p className="mt-3 text-sm text-red-600">{state.message}</p>}
        {!rating && <p className="mt-3 text-[13px] text-neutral-500">Toque numa estrela pra começar. Leva 1 minuto.</p>}

        <button
          disabled={pending || busy || !rating}
          className="font-wide mt-4 flex h-12 w-full items-center justify-center bg-brand text-xs font-bold tracking-[0.18em] text-white uppercase disabled:opacity-50 sm:w-auto sm:px-10"
        >
          {pending ? "Enviando…" : busy ? "Preparando o vídeo…" : "Avaliar minha peça"}
        </button>
      </form>
      <p className="mt-4 text-[12px] leading-relaxed text-neutral-500">
        {RULES} Foto e vídeo só aparecem na loja se você autorizar.
      </p>
    </section>
  );
}
