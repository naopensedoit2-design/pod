import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { AdminNav } from "@/components/admin/nav";
import { OrderAlertBanners, OrderAlertsProvider } from "@/components/admin/order-alerts";

// Depende da sessão (cookie): pode bloquear no servidor.
export const instant = false;

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const [admin, settings] = await Promise.all([requireAdmin(), getSettings()]);
  return (
    // Aviso de pedido novo (vale em todas as telas do painel): consulta leve a cada 60 s só com a aba visível
    <OrderAlertsProvider>
      <div className="lg:flex">
        <AdminNav logoUrl={settings.brand.logoUrl} storeName={settings.brand.name} adminEmail={admin.email} />
        <main className="min-w-0 flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">
            <OrderAlertBanners />
            {children}
          </div>
        </main>
      </div>
    </OrderAlertsProvider>
  );
}
