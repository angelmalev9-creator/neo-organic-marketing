import { IconBubble, IconHeart, IconSend, IconSparkles } from "@/components/icons";

/** How the post will look in the Instagram feed: the brand, the visual, the first lines of the text. */
export function PhonePreview({
  name,
  logoUrl,
  accent = "#fe5f04",
  imageUrl,
  videoUrl,
  caption,
  when,
  className = "",
}: {
  name: string;
  logoUrl?: string | null;
  accent?: string;
  imageUrl?: string | null;
  videoUrl?: string | null;
  caption: string;
  when?: string;
  className?: string;
}) {
  const handle = name
    .toLowerCase()
    .replace(/[^a-z0-9а-я]+/gi, "")
    .slice(0, 22);
  return (
    <div className={`relative mx-auto w-full max-w-[340px] rounded-[46px] bg-[#0b0b0d] p-[11px] shadow-[0_2px_4px_rgb(0_0_0/0.1),0_40px_80px_-30px_rgb(0_0_0/0.5)] ring-1 ring-black/40 ${className}`}>
      <div className="overflow-hidden rounded-[36px] bg-white">
        <div className="flex items-center justify-between px-6 pb-1 pt-3 text-[11px] font-semibold text-ink">
          <span>9:41</span>
          <span className="h-[22px] w-[84px] rounded-full bg-black" />
          <span className="flex items-center gap-1">
            <span className="h-2 w-3.5 rounded-[3px] border border-ink" />
          </span>
        </div>
        <div className="flex items-center gap-2.5 px-3 py-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full p-[2px]" style={{ background: "linear-gradient(45deg,#FEDA75,#FA7E1E,#D62976,#962FBF,#4F5BD5)" }}>
            <span className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-white ring-2 ring-white">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="" className="h-[78%] w-[78%] object-contain" />
              ) : (
                <span className="grid h-full w-full place-items-center text-[11px] font-bold text-white" style={{ background: accent }}>
                  {name.slice(0, 1).toUpperCase()}
                </span>
              )}
            </span>
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[12.5px] font-semibold text-ink">{handle || "brand"}</div>
            {when && <div className="truncate text-[10.5px] text-subtle">{when}</div>}
          </div>
          <span className="text-[18px] leading-none text-ink">···</span>
        </div>
        <div className={`relative bg-canvas ${videoUrl ? "aspect-[9/14]" : "aspect-[4/5]"}`}>
          {videoUrl ? (
            <video src={videoUrl} poster={imageUrl ?? undefined} autoPlay muted loop playsInline className="h-full w-full object-cover" />
          ) : imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 grid place-items-center">
              <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-canvas via-white to-canvas" />
              <div className="relative flex flex-col items-center gap-2 text-xs font-medium text-ink-2">
                <IconSparkles size={22} className="text-primary" />
                AI рисува визията…
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 px-3 pb-1.5 pt-2.5 text-ink">
          <IconHeart size={22} />
          <IconBubble size={22} />
          <IconSend size={21} />
          <span className="ml-auto h-[20px] w-[16px] rounded-[2px] border-[1.8px] border-ink [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]" />
        </div>
        <div className="px-3 pb-5">
          <p className="line-clamp-3 text-[12.5px] leading-snug text-ink">
            <span className="font-semibold">{handle || "brand"} </span>
            {caption}
          </p>
        </div>
      </div>
    </div>
  );
}
