import Link from "next/link";
import { toggleAutopilot } from "@/app/actions/plan";
import { NetworkLogo } from "@/components/network-logo";
import { IconChevron } from "@/components/icons";
import { panelCls, Switch } from "@/components/ui";

/** Whether the plan runs, what goes out next and where: the first thing on the page. */
export function Autopilot({ businessId, active, next, timezone, targets }: { businessId: string; active: boolean; next: { id: string; at: Date; topic: string } | null; timezone: string; targets: { kind: string; name: string }[] }) {
  const when = next ? new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(next.at) : "";
  return (
    <section className={`${panelCls} mb-4 divide-y divide-edge`}>
      <div className="flex items-center gap-4 px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Автопилот</h2>
          <p className="mt-0.5 text-[14.5px] leading-snug text-muted">{!active ? "На пауза. Нищо не излиза." : next ? "Одобрените публикации излизат сами." : "Одобрете публикации и ще излизат сами."}</p>
        </div>
        <form action={toggleAutopilot} className="flex">
          <input type="hidden" name="businessId" value={businessId} />
          <input type="hidden" name="on" value={active ? "0" : "1"} />
          <Switch on={active} label={active ? "Спри автопилота" : "Пусни автопилота"} />
        </form>
      </div>
      {next && active && (
        <Link href={`/dashboard/plan/${next.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas/60 active:bg-canvas">
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] text-muted">Следваща публикация</span>
            <span className="block text-[15px] font-medium leading-snug text-ink first-letter:uppercase">{when}</span>
            <span className="block truncate text-[14px] text-muted">{next.topic}</span>
          </span>
          <IconChevron size={18} className="shrink-0 text-subtle" />
        </Link>
      )}
      <Link href="/dashboard/channels" className="flex items-center gap-3 px-4 py-3 hover:bg-canvas/60 active:bg-canvas">
        {targets.length ? (
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
            {targets.map((t) => (
              <span key={t.kind + t.name} className="inline-flex min-w-0 items-center gap-2 text-[14.5px] text-ink">
                <NetworkLogo kind={t.kind} size={20} />
                <span className="truncate">{t.name}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium text-danger">Няма свързан канал</span>
            <span className="block text-[14px] leading-snug text-muted">Свържете Facebook страницата си, за да излизат публикациите.</span>
          </span>
        )}
        <IconChevron size={18} className="shrink-0 text-subtle" />
      </Link>
    </section>
  );
}
