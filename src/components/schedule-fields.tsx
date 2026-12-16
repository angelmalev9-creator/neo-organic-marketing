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
  const sel = "rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-sm text-white";
  const hours = Array.from({ length: 25 }, (_, h) => h);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <input type="radio" name="scheduleMode" value="per_day" checked={m === "per_day"} onChange={() => setM("per_day")} />
          <input name="perDay" type="number" min={1} max={24} defaultValue={perDay} className={`${sel} w-16`} disabled={m !== "per_day"} />
          пъти на ден
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="scheduleMode" value="interval" checked={m === "interval"} onChange={() => setM("interval")} />
          на всеки
          <input name="intervalHours" type="number" min={0.25} max={168} step={0.25} defaultValue={intervalHours} className={`${sel} w-20`} disabled={m !== "interval"} />
          часа
        </label>
        {/* disabled inputs are not submitted: keep the other value too */}
        {m !== "per_day" && <input type="hidden" name="perDay" value={perDay} />}
        {m !== "interval" && <input type="hidden" name="intervalHours" value={intervalHours} />}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-zinc-300">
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
      <label className="flex items-center gap-2 font-medium text-white">
        <input type="checkbox" name="active" defaultChecked={active} className="h-4 w-4 accent-emerald-500" />
        Публикувай автоматично по този график
      </label>
    </div>
  );
}
