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
  images: {
    // Fotos de produto: 75 nas grades, 90 na página do produto.
    qualities: [75, 90],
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
