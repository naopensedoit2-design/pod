import Link from "next/link";
import type { StoreSettings } from "@/lib/settings-schema";
import { cn } from "@/lib/format";
import { CartButton, MobileMenu, SearchButton } from "./header-client";
import { MessageBar, PromoBar } from "./top-bars";
import { PromoTopBar } from "./promo-bar";

export function StoreHeader({ settings }: { settings: StoreSettings }) {
  const { bars, brand, menu } = settings;
  return (
    // store-chrome: no checkout o CSS esconde tudo isto (globals.css) e entra o cabeçalho próprio da página.
    // display: contents não cria caixa, então o cabeçalho continua grudando no topo como antes.
    <div className="store-chrome contents">
      {bars.utilityLinks.length > 0 && (
        <div className="hidden bg-white lg:block">
          <div className="mx-auto flex h-[22px] max-w-[1600px] items-center gap-5 px-12 text-[12px] text-neutral-800">
            {bars.utilityLinks.map((l) => (
              <Link key={l.href + l.label} href={l.href} className="hover:underline">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      )}
      {/* Com promoção em vigor (src/lib/promo.ts) só a faixa dela; sem promoção, as faixas configuradas no painel. */}
      <PromoTopBar freeShippingFromCents={settings.sales.freeShippingThresholdCents}>
        {bars.promoEnabled && <PromoBar text={bars.promoText} href={bars.promoHref} endsAt={bars.promoEndsAt} />}
        <MessageBar messages={bars.messages} />
      </PromoTopBar>

      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/90">
        <div className="mx-auto grid h-[68px] max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center px-4 lg:flex lg:h-[82px] lg:px-12">
          <div className="lg:hidden">
            <MobileMenu menu={menu} utilityLinks={bars.utilityLinks} />
          </div>
          <Link href="/" className="justify-self-center lg:mr-10 lg:shrink-0" aria-label={`${brand.name} — página inicial`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={brand.logoUrl} alt={brand.name} style={{ height: brand.logoHeight }} className="w-auto max-w-[180px] object-contain" />
          </Link>
          <nav className="hidden flex-1 items-center justify-center gap-5 lg:flex xl:gap-7" aria-label="Menu principal">
            {menu.map((item) => (
              <Link
                key={item.href + item.label}
                href={item.href}
                className={cn(
                  "font-wide whitespace-nowrap text-[11.5px] tracking-[0.14em] uppercase transition-opacity hover:opacity-60",
                  item.highlight ? "font-bold" : "font-normal",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          {/* ícones com alvo de toque de 44 px: o -mr-1.5 e o gap menor mantêm o desenho no lugar de antes */}
          <div className="-mr-1.5 flex items-center justify-end gap-0 sm:gap-2 lg:mr-0 lg:ml-6 lg:gap-5">
            <SearchButton />
            <Link
              href="/rastreio"
              aria-label="Meus pedidos"
              className="hidden h-11 w-11 items-center justify-center transition-opacity hover:opacity-60 sm:flex lg:h-8 lg:w-8"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
              </svg>
            </Link>
            <CartButton />
          </div>
        </div>
      </header>
    </div>
  );
}
