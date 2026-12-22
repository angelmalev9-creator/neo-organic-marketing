import { NetworkLogo, networkLabel } from "@/components/network-logo";

/** The plan at a glance: whether the autopilot runs, the next post, where posts go, what AI learned. */
export function PlanStatus({
  active,
  drafts,
  next,
  timezone,
  published,
  total,
  targets,
  brand,
}: {
  active: boolean;
  drafts: number;
  next: { at: string; topic: string } | null;
  timezone: string;
  published: number;
  total: number;
  targets: { kind: string; name: string }[];
  brand: { industry: string; accent: string; city: string; logoUrl?: string } | null;
}) {
  const state = !active ? { label: "На пауза", dot: "bg-subtle", text: "Нищо не излиза, докато не пуснете плана." } : drafts && !next ? { label: "Чака одобрение", dot: "bg-warn", text: "Одобрете плана и публикациите тръгват сами." } : { label: "Автопилот", dot: "bg-success", text: "Публикациите излизат сами в своя час." };
  const when = next ? new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(next.at)) : "";
  const kinds = [...new Set(targets.map((t) => t.kind))];
  return (
    <div className="@container mb-6">
    <div className="grid gap-4 @2xl:grid-cols-[1.4fr_1fr]">
      <div className="relative overflow-hidden rounded-[22px] bg-ink p-6 text-white shadow-float">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full opacity-60 blur-3xl" style={{ background: brand?.accent ?? "#fe5f04" }} />
        <div className="relative">
          <div className="flex items-center gap-2 text-[13px] font-medium text-white/70">
            <span className="relative flex h-2.5 w-2.5">
              {active && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${state.dot}`} />}
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${state.dot}`} />
            </span>
            {state.label}
          </div>
          {next ? (
            <>
              <div className="mt-3 text-[13px] text-white/60">Следваща публикация</div>
              <div className="mt-1 text-[22px] font-semibold leading-tight tracking-tight first-letter:uppercase">{when}</div>
              <div className="mt-1 line-clamp-1 text-[15px] text-white/80">{next.topic}</div>
            </>
          ) : (
            <div className="mt-3 text-[18px] font-medium leading-snug">{state.text}</div>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] text-white/60">
            Излиза в:
            {kinds.length ? (
              kinds.map((k) => (
                <span key={k} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 py-0.5 pl-0.5 pr-2.5 text-white/85">
                  <NetworkLogo kind={k} size={18} /> {networkLabel(k)}
                </span>
              ))
            ) : (
              <span>няма свързан канал</span>
            )}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 @lg:grid-cols-3 @2xl:grid-cols-2">
        <div className="rounded-[22px] bg-surface p-5 shadow-card ring-1 ring-black/[0.04]">
          <div className="text-[13px] text-muted">Публикации в плана</div>
          <div className="mt-2 text-[30px] font-semibold tracking-tight text-ink">{total}</div>
        </div>
        <div className="rounded-[22px] bg-surface p-5 shadow-card ring-1 ring-black/[0.04]">
          <div className="text-[13px] text-muted">Публикувани</div>
          <div className="mt-2 text-[30px] font-semibold tracking-tight text-ink">{published}</div>
        </div>
        {brand && (
          <div className="col-span-2 flex items-center gap-3 @lg:col-span-1 @2xl:col-span-2 rounded-[22px] bg-surface p-5 shadow-card ring-1 ring-black/[0.04]">
            {brand.logoUrl ? (
              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white ring-1 ring-black/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={brand.logoUrl} alt="" className="h-[78%] w-[78%] object-contain" />
              </span>
            ) : (
              <span className="h-9 w-9 shrink-0 rounded-xl ring-1 ring-black/10" style={{ background: brand.accent }} />
            )}
            <div className="min-w-0">
              <div className="text-[13px] text-muted">AI научи бранда</div>
              <div className="line-clamp-2 text-[15px] font-medium leading-snug text-ink">{[brand.industry, brand.city].filter(Boolean).join(" · ") || "Профилът е готов"}</div>
            </div>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
