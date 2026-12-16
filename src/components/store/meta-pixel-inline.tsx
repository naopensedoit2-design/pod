/** Mesma regra de isInternalTraffic() em tracking.tsx (arquivo de cliente, por isso a cópia). */
const NOT_INTERNAL = "!navigator.webdriver&&location.hostname!=='localhost'";

/**
 * Pixel da Meta inline, logo no começo do corpo da página (componente de servidor): o navegador executa o código
 * assim que lê o HTML e já pede o fbevents.js em paralelo, sem esperar o JavaScript da loja carregar e hidratar.
 * Antes ele ficava como `afterInteractive` e, no celular lento ou no navegador do Instagram, o visitante saía antes
 * de o PageView disparar. Mesma regra de tráfego interno de tracking.tsx.
 */
export function MetaPixelInline({ pixelId }: { pixelId: string }) {
  const meta = pixelId.replace(/\D/g, "");
  if (!meta) return null;
  const code = `if(${NOT_INTERNAL}){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${meta}');fbq('track','PageView');}`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
