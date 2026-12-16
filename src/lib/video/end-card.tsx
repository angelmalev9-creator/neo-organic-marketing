import "server-only";
import { ImageResponse } from "next/og";
import { Cta, Lines } from "../design/poster";
import { fit } from "../design/fit";
import { fonts, logoPixels } from "../design/render";
import { logoReads, outline, READS } from "../design/legible";
import { hexOk, hostOf, hsl, inkOn, lum, toHsl } from "../design/style";
import { H, W } from "./compose";

/**
 * The Reel's last frame: the brand's logo, one line, the button and the contacts, on the brand
 * colour. The logo is shown as it is; when it would not read on the dark brand colour (a logo
 * made for a light header), the card is light instead.
 */
export async function endCardPng(opts: { name: string; headline: string; cta: string; accent: string; website: string; phone: string; logo?: { src: string; w: number; h: number } | null }) {
  const [h, s] = toHsl(hexOk(opts.accent) ? opts.accent : "#2f6fed");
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
  const darkCard = { bg: hsl(h, Math.max(s, 0.55), 0.16), glow: hsl(h, Math.max(s, 0.7), 0.45), ink: "#FFFFFF", em: hsl(h, 0.9, 0.72), muted: "rgba(255,255,255,.85)" };
  const lightCard = { bg: hsl(h, Math.min(Math.max(s, 0.3), 0.5), 0.95), glow: "#FFFFFF", ink: "#15131D", em: hsl(h, Math.max(s, 0.7), 0.42), muted: "rgba(21,19,29,.78)" };
  const light = opts.logo && logoBox ? await needsLightCard(opts.logo.src, logoBox.w, logoBox.h, [lum(darkCard.bg), lum(darkCard.glow)], [lum(lightCard.bg), lum(lightCard.glow)]).catch(() => false) : false;
  const { bg, glow, ink, em, muted } = light ? lightCard : darkCard;
  const logoSrc = opts.logo?.src ?? "";
  const res = new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: W, height: H, backgroundColor: bg, position: "relative" }}>
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: H, backgroundImage: `radial-gradient(circle at 50% 38%, ${glow} 0%, ${bg} 62%)` }} />
        {opts.logo && logoBox ? (
          <div style={{ display: "flex", marginBottom: 70 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} width={logoBox.w} height={logoBox.h} alt="" style={{ width: logoBox.w, height: logoBox.h }} />
          </div>
        ) : null}
        <Lines f={head} o={{ font: "d900", lh: 1, ls: -0.035, color: ink, em, align: "center" }} />
        <div style={{ display: "flex", marginTop: 64 }}>
          <Cta text={opts.cta || "Пишете ни"} bg={btn} ink={inkOn(btn)} size={44} />
        </div>
        {opts.phone || site ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 56, color: muted, fontSize: 40, lineHeight: 1.35, fontFamily: "Text", fontWeight: 600 }}>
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

/** Whether the logo, as it is, reads better on the light card than on the dark one. */
async function needsLightCard(src: string, w: number, h: number, dark: number[], light: number[]) {
  const px = await logoPixels(src, w, h);
  const edge = outline(px);
  // Half the rows are checked against the card's colour, half against its glow.
  const onDark = logoReads(px, (_x, y) => dark[y % 2], edge);
  if (onDark >= READS) return false;
  return logoReads(px, (_x, y) => light[y % 2], edge) > onDark;
}
