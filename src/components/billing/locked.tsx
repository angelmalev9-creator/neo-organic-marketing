import type { Access } from "@/lib/plans";
import { ChoosePlan, day } from "./choose-plan";

/** Shown in place of the running plan when there is no trial and no subscription: everything is kept, and one click brings it back. */
export function LockedPlan({ businessId, access, timezone, ready = 0, images = [] }: { businessId: string; access: Access; timezone: string; ready?: number; images?: string[] }) {
  const paid = !!access.sub && !access.sub.status.startsWith("incomplete");
  const end = paid ? (access.sub!.cancelAt ?? access.sub!.periodEnd) : access.trialEndsAt;
  const when = end && end <= new Date() ? ` на ${day(end, timezone)}` : "";
  return (
    <section className="mb-9">
      <div className="mb-4 rounded-[16px] border border-primary/25 bg-primary-soft p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-7">
          <div className="min-w-0 max-w-xl flex-1 basis-72">
            <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[26px]">{paid ? `Абонаментът свърши${when}` : `Пробният период свърши${when}`}</h2>
            <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">
              {ready > 0 ? `${ready === 1 ? "Една готова публикация чака" : `${ready} готови публикации чакат`} да тръгнат. ` : ""}
              Нищо не е изтрито. Изберете план и продължаваме оттам, докъдето стигнахме.
            </p>
          </div>
          {images.length > 0 && (
            <div className="flex shrink-0" aria-hidden="true">
              {images.slice(0, 4).map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" className="-ml-7 aspect-[4/5] w-[68px] rounded-[9px] border-2 border-white object-cover first:ml-0 sm:w-[78px]" style={{ zIndex: 4 - i }} />
              ))}
            </div>
          )}
        </div>
      </div>
      <ChoosePlan businessId={businessId} access={access} timezone={timezone} />
    </section>
  );
}
