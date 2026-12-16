import { cookies } from "next/headers";
import { createBusiness } from "@/app/actions/app";
import { ActionForm } from "@/components/action-form";
import { IconGlobe, IconSparkles } from "@/components/icons";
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
    <div className="mx-auto max-w-xl">
      <div className="mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#e6f0ff] to-[#e9f9ee] text-primary shadow-card">
        <IconSparkles size={26} />
      </div>
      <PageHeader title="Добавете бизнеса си" subtitle="Въведете сайта си. AI ще научи бизнеса ви и ще направи план за месеца: публикации с визии, които излизат сами във Facebook и Instagram." />
      <Card>
        <ActionForm action={createBusiness} submit="Направи моя план" className="space-y-4">
          <input name="name" placeholder="Име на бизнеса" defaultValue={site.name} className={inputCls} required />
          <div className="relative">
            <IconGlobe size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
            <input name="websiteUrl" placeholder="https://вашият-сайт.bg" defaultValue={site.url} className={`${inputCls} pl-10!`} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 text-[13px] font-medium text-muted">
              Език на съдържанието
              <select name="language" defaultValue="bg" className={inputCls}>
                <option value="bg">Български</option>
                <option value="en">English</option>
                <option value="de">Deutsch</option>
                <option value="ro">Română</option>
                <option value="el">Ελληνικά</option>
              </select>
            </label>
            <label className="space-y-1.5 text-[13px] font-medium text-muted">
              Часова зона
              <select name="timezone" defaultValue="Europe/Sofia" className={inputCls}>
                <option>Europe/Sofia</option>
                <option>Europe/London</option>
                <option>Europe/Berlin</option>
                <option>Europe/Bucharest</option>
                <option>Europe/Athens</option>
                <option>America/New_York</option>
              </select>
            </label>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
