// Funções puras da sincronização do catálogo (usadas por scripts/migrate.mjs).
// Espelham a importação do painel (src/app/admin/(panel)/produtos/actions.ts: importOne e variantsFromYd),
// porque no deploy não há sessão de admin para clicar em "Importar da YouDraw".

/** Mesma regra de slugify (src/lib/format.ts). */
export function slugify(input) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Mesma regra de variantsFromYd (actions.ts): só variações com SKU. */
export function variantsFromYd(yd) {
  return (yd.variants ?? [])
    .filter((v) => v.sku)
    .map((v) => ({
      option1: v.color?.name ?? "",
      option1Hex: v.color?.hex ?? null,
      option2: v.size ?? "",
      sku: v.sku ?? "",
      ydSku: v.sku,
      productionCostCents: v.production_cost?.amount_cents ?? null,
      weightGrams: v.weight_grams ?? null,
      images: v.images ?? [],
    }));
}

/** Fotos preparadas em src/data/product-photos.json (mesma regra de productPhotosFor em src/lib/product-photos.ts). */
export function productPhotosFor(photosManifest, ydProductId) {
  if (ydProductId.startsWith("_")) return null;
  const entry = photosManifest[ydProductId];
  if (!entry?.images?.length) return null;
  return { ...entry, patchId: `product-photos:${ydProductId}:${entry.version}` };
}

/**
 * Produto da YouDraw pronto para entrar na loja? (status Ativo e mockup pronto).
 * Devolve o motivo quando não está, para o log do deploy.
 */
export function importBlocker(yd, { hasOwnPhotos = false } = {}) {
  if (!yd || typeof yd !== "object" || !yd.id) return "resposta inesperada da YouDraw";
  if (String(yd.status ?? "").toLowerCase() !== "ativo") return `status "${yd.status}" na YouDraw (precisa ser Ativo)`;
  // com fotos próprias (product-photos.json) o mockup da YouDraw não é usado na loja
  if (!hasOwnPhotos && yd.media?.status !== "ready") return `mockup "${yd.media?.status ?? "ausente"}" (precisa ser ready)`;
  if (!variantsFromYd(yd).length) return "sem variações com SKU na YouDraw";
  return null;
}

/**
 * Monta tudo o que importOne grava: produto (ativo, com preço, "de" e descrição), variações e fotos.
 * - descrição: a de src/data/product-fixes.json (quando houver) no lugar da que vem da YouDraw;
 * - fotos: as de product-photos.json (costas primeiro) ou, sem entrada, os mockups da YouDraw com as costas na frente;
 * - bolinha de cor: a de product-photos.json quando existir, senão a da YouDraw.
 */
export function buildImport(yd, { priceCents, compareAtCents, fix, photosManifest }) {
  const vs = variantsFromYd(yd);
  const photos = productPhotosFor(photosManifest, yd.id);

  const variants = vs.map((v, i) => ({
    option1: v.option1,
    option1Hex: photos?.colors?.[v.option1] ?? v.option1Hex,
    option2: v.option2,
    sku: v.sku,
    ydSku: v.ydSku,
    productionCostCents: v.productionCostCents,
    weightGrams: v.weightGrams,
    sortOrder: i,
  }));

  let images;
  if (photos) {
    images = photos.images.map((img, i) => ({ url: img.url, alt: img.alt ?? "", color: img.color ?? "", sortOrder: i }));
  } else {
    // A YouDraw manda [frente, costas, ...]: as costas vêm primeiro, porque são a estampa principal e a capa da vitrine.
    const queue = [];
    const seen = new Set();
    for (const v of vs) {
      const ordered = v.images.length > 1 ? [v.images[1], v.images[0], ...v.images.slice(2)] : v.images;
      for (const url of ordered.slice(0, 3)) {
        if (seen.has(url)) continue;
        seen.add(url);
        queue.push({ url, color: v.option1 });
      }
    }
    for (const url of yd.images ?? []) if (!seen.has(url)) queue.push({ url, color: "" });
    images = queue.slice(0, 12).map((img, i) => ({ url: img.url, alt: `${yd.name} ${img.color}`.trim(), color: img.color, sortOrder: i }));
  }

  const description = fix?.description ? fix.description : (yd.description ?? "");
  return {
    product: {
      title: yd.name,
      description,
      status: "active",
      priceCents,
      compareAtCents: compareAtCents && compareAtCents > priceCents ? compareAtCents : null,
      ydProductId: yd.id,
      option1Name: "Cor",
      option2Name: "Tamanho",
    },
    variants,
    images,
    photosPatchId: photos?.patchId ?? null,
  };
}
