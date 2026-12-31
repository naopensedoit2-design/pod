import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      // Uploads de imagem do painel (as imagens são reduzidas no navegador antes do envio).
      bodySizeLimit: "6mb",
    },
  },
  serverExternalPackages: ["sharp"],
  poweredByHeader: false,
  // A coleção/categoria da Black saiu da loja (04/12/2026): links antigos vão para todos os produtos.
  redirects() {
    return [
      { source: "/colecao/:slug(black.*)", destination: "/produtos", permanent: false },
      // Endereço antigo da Vercel (campo "Site" da Página do Facebook, e-mails e links antigos): as páginas vão para o
      // domínio próprio (10/12/2026). Ficam de fora /api (webhooks da YouDraw e da InfinitePay, feed do catálogo da Meta,
      // cron) e os arquivos do Next, que continuam respondendo no .vercel.app.
      {
        source: "/:path((?!api/|_next/).*)",
        has: [{ type: "host", value: "lento-social-club.vercel.app" }],
        destination: "https://lentoclub.com.br/:path",
        permanent: true,
      },
    ];
  },
  // Fotos e banners têm a versão no endereço (pasta v1, v2… ou ?v=), então o navegador pode guardar: sem isto, cada página
  // perguntava de novo por cada foto. 30 dias.
  headers() {
    const value = "public, max-age=2592000";
    const seguranca = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" }, // ninguém põe a loja ou o painel dentro de outra página
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "geolocation=(), microphone=(), display-capture=()" },
    ];
    const fotos = ["/products/:path*", "/products-640/:path*", "/banners/:file(.*\\.avif)"].map((source) => ({ source, headers: [{ key: "Cache-Control", value }] }));
    // Fora /media, que tem a política própria dela para SVG
    const politica = [{ key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'" }];
    return [{ source: "/:path*", headers: seguranca }, { source: "/:path((?!media/).*)", headers: politica }, ...fotos];
  },
  images: {
    // 24/12: a conta Hobby estourou o limite grátis de Image Optimization (transformação nova volta 402 e a foto quebra).
    // Nada é transformado: os originais de /public/products já são WebP de ~1500 px e 70 a 160 KB. As opções abaixo
    // ficam para quando voltar a otimizar (tirar esta linha).
    unoptimized: true,
    // Fotos de produto: 75 nas grades, miniaturas e fotos secundárias; 90 só na foto principal da página do produto.
    qualities: [75, 90],
    // Poucas larguras (23/12, a conta Hobby chegou a 96% das transformações): cada largura a mais é uma transformação a
    // mais por foto. Os originais têm 1500 px, então nada acima de 1200 faz sentido. 640 cobre o card no celular (1x a 3x)
    // e no desktop 1x; 828, o card no desktop 2x e a foto do produto em celular 2x; 1200, a foto do produto em celular 3x.
    deviceSizes: [640, 828, 1200],
    // Sem larguras pequenas: a miniatura da sacola usa a mesma de 640 do card (já transformada), não uma nova.
    imageSizes: [],
    // As fotos não mudam de conteúdo no mesmo endereço (versão no caminho ou id novo).
    minimumCacheTTL: 2678400,
    localPatterns: [
      { pathname: "/media/**", search: "" },
      { pathname: "/products/**", search: "" },
      { pathname: "/demo/**", search: "" },
    ],
    remotePatterns: [{ protocol: "https", hostname: "cdn.youdraw.com.br", pathname: "/**", search: "" }],
  },
};

export default nextConfig;
