import { cookies } from "next/headers";
import { createBusiness } from "@/app/actions/app";
import { ActionForm } from "@/components/action-form";
import { LanguageSelect, TimezoneSelect } from "@/components/locale-fields";
import { Card, PageHeader, inputCls } from "@/components/ui";

/** Site typed on the landing page (kept in a short-lived cookie) to pre-fill this step. */
async function siteFromLanding() {
  const raw = (await cookies()).get("nom_site")?.value;
  if (!raw) return { url: "", name: "" };
  let url = "";
  try {
    url = decodeURIComponent(raw).slice(0, 200);
    const host = new URL(url).hostname.replace(/^www\./, "");
    const base = host.split(".")[0] ?? "";
    const name = base ? base.charAt(0).toUpperCase() + base.slice(1).replace(/-/g, " ") : "";
    return { url, name };
  } catch {
    return { url, name: "" };
  }
}

export default async function NewBusinessPage() {
  const site = await siteFromLanding();
  return (
    <div className="max-w-[560px]">
      <PageHeader title="Добавете бизнеса си" subtitle="Прочитаме сайта ви и подготвяме плана за месеца. Отнема няколко минути." />
      <Card>
        <ActionForm action={createBusiness} submit="Направи моя план" className="space-y-4">
          <Field label="Име на бизнеса">
            <input name="name" autoComplete="organization" defaultValue={site.name} className={inputCls} required />
          </Field>
          <Field label="Сайт">
            <input name="websiteUrl" type="url" inputMode="url" autoCapitalize="none" placeholder="https://вашият-сайт.bg" defaultValue={site.url} className={inputCls} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Език на публикациите">
              <LanguageSelect value="bg" />
            </Field>
            <Field label="Часова зона">
              <TimezoneSelect value="Europe/Sofia" />
            </Field>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-ink-2">{label}</span>
      {children}
    </label>
  );
}
