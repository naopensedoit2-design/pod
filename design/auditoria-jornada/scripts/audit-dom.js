// Função executada DENTRO da página: mede alvos de toque, texto cortado, campos e barras fixas.
module.exports = function auditDom() {
  const vis = (el) => {
    try {
      return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    } catch {
      return !!(el.offsetWidth || el.offsetHeight);
    }
  };
  const label = (el) =>
    (el.getAttribute("aria-label") || el.innerText || el.getAttribute("placeholder") || el.getAttribute("title") || el.getAttribute("name") || el.id || el.tagName)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 48);
  const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link]';
  const targets = [];
  for (const el of document.querySelectorAll(sel)) {
    if (!vis(el)) continue;
    // elementos dentro de contêiner invisível (gaveta fechada) já saem de checkVisibility; ignora os "aria-hidden" fora da tela
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const inline = el.tagName === "A" && getComputedStyle(el).display === "inline";
    targets.push({
      tag: el.tagName.toLowerCase() + (el.type ? `[${el.type}]` : ""),
      text: label(el),
      w: Math.round(r.width),
      h: Math.round(r.height),
      top: Math.round(r.top + scrollY),
      inline,
      small: r.width < 44 || r.height < 44,
    });
  }
  const cut = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    const clipped = el.scrollWidth > el.clientWidth + 1 && ["hidden", "clip"].includes(cs.overflowX);
    if ((clipped || (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1)) && el.clientWidth > 0 && (el.innerText || "").trim()) {
      cut.push({ text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70), clientW: el.clientWidth, scrollW: el.scrollWidth });
    }
  }
  const fields = [];
  for (const el of document.querySelectorAll("input:not([type=hidden]), select, textarea")) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    fields.push({
      id: el.id || el.name || el.placeholder || "(sem id)",
      type: el.type,
      required: el.required,
      autocomplete: el.getAttribute("autocomplete"),
      inputmode: el.getAttribute("inputmode"),
      enterkeyhint: el.getAttribute("enterkeyhint"),
      fontPx: parseFloat(cs.fontSize),
      h: Math.round(el.getBoundingClientRect().height),
    });
  }
  const fixed = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.position === "fixed" && vis(el)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.height < innerHeight * 0.9)
        fixed.push({ text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60), top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) });
    }
  }
  return {
    viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
    pageHeight: document.documentElement.scrollHeight,
    scrollY: Math.round(scrollY),
    small: targets.filter((t) => t.small),
    targets: targets.length,
    cut,
    fields,
    fixed,
  };
};
