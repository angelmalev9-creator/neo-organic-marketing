import "server-only";
import { ImageResponse } from "next/og";
import { Cta, Lines } from "../design/poster";
import { fit } from "../design/fit";
import { fonts, logoPixels } from "../design/render";
import { outline, outlineReads, plateFor, PLATE, READS } from "../design/legible";
import { hexOk, hostOf, hsl, inkOn, lum, toHsl } from "../design/style";
import { H, W } from "./compose";

/** The Reel's last frame: the brand's logo, one line, the button and the contacts, on the brand colour. */
export async function endCardPng(opts: { name: string; headline: string; cta: string; accent: string; website: string; phone: string; logo?: { src: string; w: number; h: number } | null }) {
  const [h, s] = toHsl(hexOk(opts.accent) ? opts.accent : "#2f6fed");
  const bg = hsl(h, Math.max(s, 0.55), 0.16);
  const glow = hsl(h, Math.max(s, 0.7), 0.45);
  const btn = hexOk(opts.accent) ? opts.accent : "#2f6fed";
  const head = fit(opts.headline || opts.name, { font: "d900", start: 120, min: 64, maxWidth: 900, maxLines: 4, letterSpacing: -0.035 });
  const site = hostOf(opts.website);
  const logoBox = opts.logo
    ? (() => {
        const ratio = opts.logo.w / opts.logo.h;
        let lh = Math.sqrt(90_000 / ratio),
          lw = lh * ratio;
        if (lw > 640) {
          lw = 640;
          lh = lw / ratio;
        }
        if (lh > 300) {
          lh = 300;
          lw = lh * ratio;
        }
        return { w: Math.round(lw), h: Math.round(lh) };
      })()
    : null;
  // The logo stands free on the brand colour when it reads there, else on a plate it reads on.
  const plate = opts.logo && logoBox ? await endCardPlate(opts.logo.src, logoBox.w, logoBox.h, [lum(bg), lum(glow)]).catch(() => "light" as const) : null;
  const res = new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: W, height: H, backgroundColor: bg, position: "relative" }}>
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: H, backgroundImage: `radial-gradient(circle at 50% 38%, ${glow} 0%, ${bg} 62%)` }} />
        {opts.logo && logoBox ? (
          <div
            style={{
              display: "flex",
              padding: plate ? 34 : 0,
              borderRadius: 40,
              backgroundColor: plate === "dark" ? PLATE.dark : plate === "light" ? PLATE.light : "transparent",
              border: plate === "dark" ? "2px solid rgba(255,255,255,.14)" : "none",
              marginBottom: 70,
              boxShadow: plate ? "0 30px 60px -30px rgba(0,0,0,.6)" : "none",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={opts.logo.src} width={logoBox.w} height={logoBox.h} alt="" style={{ width: logoBox.w, height: logoBox.h }} />
          </div>
        ) : null}
        <Lines f={head} o={{ font: "d900", lh: 1, ls: -0.035, color: "#FFFFFF", em: hsl(h, 0.9, 0.72), align: "center" }} />
        <div style={{ display: "flex", marginTop: 64 }}>
          <Cta text={opts.cta || "Пишете ни"} bg={btn} ink={inkOn(btn)} size={44} />
        </div>
        {opts.phone || site ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 56, color: "rgba(255,255,255,.85)", fontSize: 40, lineHeight: 1.35, fontFamily: "Text", fontWeight: 600 }}>
            {opts.phone ? <span>{opts.phone}</span> : null}
            {site ? <span>{site}</span> : null}
          </div>
        ) : null}
      </div>
    ),
    { width: W, height: H, fonts: await fonts() },
  );
  return Buffer.from(await res.arrayBuffer());
}

/** null: the logo reads on the card as it is; else the plate tone it reads on. */
async function endCardPlate(src: string, w: number, h: number, behind: number[]): Promise<"light" | "dark" | null> {
  const px = await logoPixels(src, w, h);
  const edge = outline(px);
  if (behind.every((l) => outlineReads(px, edge, () => l) >= READS)) return null;
  return plateFor(px, edge).tone;
}
