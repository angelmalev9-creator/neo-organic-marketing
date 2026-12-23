import { IconBubble, IconHeart } from "@/components/icons";

/** Likes, comments and views in one quiet line. */
export function Counts({ likes, comments, views = 0, known = true, className = "" }: { likes: number; comments: number; views?: number; known?: boolean; className?: string }) {
  if (!known) return <span className={`block text-[13.5px] text-muted ${className}`}>Резултатите идват до няколко часа</span>;
  const f = (n: number) => n.toLocaleString("bg-BG");
  return (
    <span className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13.5px] tabular-nums text-ink-2 ${className}`}>
      <span className="inline-flex items-center gap-1" title="Харесвания">
        <IconHeart size={14} className="text-muted" /> {f(likes)}
      </span>
      <span className="inline-flex items-center gap-1" title="Коментари">
        <IconBubble size={14} className="text-muted" /> {f(comments)}
      </span>
      {views > 0 && <span className="text-muted">{views === 1 ? "1 гледане" : `${f(views)} гледания`}</span>}
    </span>
  );
}
