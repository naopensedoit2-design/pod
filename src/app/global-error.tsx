"use client";

import { useRecuperacao } from "@/components/recuperar";

/**
 * Último recurso: a página inteira não abriu. É aqui que cai quem perde a internet no meio de uma troca de página. Recarrega
 * sozinha (o endereço já é o da página nova) e só mostra o aviso se insistir em falhar. Traz o próprio html e o próprio estilo.
 */
export default function ErroGeral() {
  const pedeAjuda = useRecuperacao();
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, fontFamily: "Helvetica, Arial, sans-serif", color: "#111", background: "#fff" }}>
        <title>LENTO</title>
        <div style={{ maxWidth: 420, margin: "0 auto", padding: "120px 24px", textAlign: "center" }}>
          {pedeAjuda ? (
            <>
              <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Esta página não abriu.</h1>
              <p style={{ fontSize: 16, lineHeight: 1.5, color: "#444", margin: "12px 0 0" }}>Pode ter sido a internet. O que estava no seu carrinho continua guardado.</p>
              <button type="button" onClick={() => window.location.reload()} style={{ marginTop: 24, width: "100%", minHeight: 56, border: 0, background: "#111", color: "#fff", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
                Tentar de novo
              </button>
              <a href="/produtos" style={{ display: "inline-block", marginTop: 20, padding: 8, color: "#111", fontSize: 16 }}>
                Ver todos os produtos
              </a>
            </>
          ) : (
            <p role="status" style={{ fontSize: 16, color: "#555" }}>
              Abrindo…
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
