"use client";
import { useState } from "react";

export function ScheduleFields({
  mode,
  perDay,
  intervalHours,
  windowStart,
  windowEnd,
  active,
}: {
  mode: string;
  perDay: number;
  intervalHours: number;
  windowStart: number;
  windowEnd: number;
  active: boolean;
}) {
  const [m, setM] = useState(mode);
  const sel = "rounded-xl bg-white px-2.5 py-1.5 text-sm text-ink outline-none ring-1 ring-line-strong transition focus:ring-4 focus:ring-primary/20 disabled:opacity-40";
  const opt = (on: boolean) =>
    `flex cursor-pointer items-center gap-2 rounded-2xl px-3.5 py-2.5 transition-all duration-300 ${on ? "bg-info-soft text-ink ring-1 ring-primary/30" : "bg-canvas text-ink-2 hover:bg-black/[0.05]"}`;
  const hours = Array.from({ length: 25 }, (_, h) => h);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <label className={opt(m === "per_day")}>
          <input type="radio" name="scheduleMode" value="per_day" checked={m === "per_day"} onChange={() => setM("per_day")} />
          <input name="perDay" type="number" min={1} max={24} defaultValue={perDay} className={`${sel} w-16`} disabled={m !== "per_day"} />
          пъти на ден
        </label>
        <label className={opt(m === "interval")}>
          <input type="radio" name="scheduleMode" value="interval" checked={m === "interval"} onChange={() => setM("interval")} />
          на всеки
          <input name="intervalHours" type="number" min={0.25} max={168} step={0.25} defaultValue={intervalHours} className={`${sel} w-20`} disabled={m !== "interval"} />
          часа
        </label>
        {/* disabled inputs are not submitted: keep the other value too */}
        {m !== "per_day" && <input type="hidden" name="perDay" value={perDay} />}
        {m !== "interval" && <input type="hidden" name="intervalHours" value={intervalHours} />}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-ink-2">
        само между
        <select name="windowStart" defaultValue={windowStart} className={sel}>
          {hours.slice(0, 24).map((h) => (
            <option key={h} value={h}>{h}:00</option>
          ))}
        </select>
        и
        <select name="windowEnd" defaultValue={windowEnd} className={sel}>
          {hours.slice(1).map((h) => (
            <option key={h} value={h}>{h}:00</option>
          ))}
        </select>
        ч
      </div>
      <label className="flex w-fit cursor-pointer items-center gap-2.5 rounded-2xl bg-canvas px-3.5 py-2.5 font-medium text-ink">
        <input type="checkbox" name="active" defaultChecked={active} className="h-4 w-4 accent-primary" />
        Публикувай автоматично по този график
      </label>
    </div>
  );
}
