import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { isEmailConfigured } from "@/lib/email";
import { infinitePayHandleFromEnv } from "@/lib/infinitepay";
import { isMercadoPagoConfigured, mercadoPagoWebhookSecret } from "@/lib/mercadopago";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrl } from "@/lib/site-url";
import { isYouDrawConfigured } from "@/lib/youdraw";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  await requireAdmin();
  const [settings, baseUrl] = await Promise.all([getSettingsFresh(), getBaseUrl()]);
  return (
    <>
      <PageHeader title="Configurações" description="Marca, aparência, regras de venda e integrações. Mude a loja inteira daqui para testar uma ideia nova." />
      <SettingsForm
        initial={settings}
        env={{
          infinitepayApiKey: Boolean(process.env.INFINITEPAY_API_KEY),
          infinitepayHandleEnv: infinitePayHandleFromEnv(),
          mercadopago: isMercadoPagoConfigured(),
          mercadopagoWebhook: Boolean(mercadoPagoWebhookSecret()),
          youdraw: isYouDrawConfigured(),
          youdrawWebhook: Boolean(process.env.YOUDRAW_WEBHOOK_SECRET),
          email: isEmailConfigured(),
          cron: Boolean(process.env.CRON_SECRET),
          testMode: process.env.PAYMENTS_TEST_MODE === "true",
        }}
        baseUrl={baseUrl}
      />
    </>
  );
}
