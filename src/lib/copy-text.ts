/**
 * Copia um texto para a área de transferência. Navegadores de dentro de aplicativos (Instagram, TikTok) às vezes negam o
 * caminho novo: aí vale o antigo, com o texto selecionado. false = nenhum dos dois deixou; a tela mostra o texto para copiar à mão.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // sem permissão ou sem suporte: tenta do jeito antigo
  }
  const el = document.createElement("textarea");
  el.value = text;
  el.readOnly = true; // no iPhone, não abre o teclado
  el.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  const focused = document.activeElement;
  document.body.appendChild(el);
  try {
    el.select();
    el.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    el.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}
