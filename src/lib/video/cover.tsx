import "server-only";
import { ImageResponse } from "next/og";
import { Lines } from "../design/poster";
import { fit } from "../design/fit";
import { fonts } from "../design/render";
import { decodePng, isPng } from "../design/png";
import { encodeJpeg } from "../design/jpeg";
import { hexOk, lum } from "../design/style";
import { H, W } from "./compose";

// Instagram and Facebook show a Reel's cover cut to 4:5 (or 3:4) in grids and calendars, so the
// words stay inside the middle of the frame.
// The words end well above the 4:5 cut's bottom edge, where calendars put their own marks.
const SAFE_BOTTOM = 1500;

/**
 * The Reel's cover, the way a person would make one: the first scene full frame, a dark fade
 * at the bottom, and the Reel's headline big and bold with the brand's colour on the key words.
 */
export async function reelCoverJpeg(opts: { scene: Buffer; headline: string; brand: string; accent: string }) {
  const mime = isPng(opts.scene) ? "image/png" : "image/jpeg";
  const src = `data:${mime};base64,${opts.scene.toString("base64")}`;
  const accent = hexOk(opts.accent) ? opts.accent : "#2f6fed";
  // The key words stand in the brand colour when it is light enough to read on the dark fade.
  const em = lum(accent) > 0.25 ? accent : "#FFD84D";
  // A headline without marked key words gets its last word in colour, as a designer would.
  const words = opts.headline.trim();
  const marked = words.includes("*") ? words : words.replace(/(\S+)$/, "*$1*");
  const head = fit(marked, { font: "d900", start: 140, min: 76, maxWidth: 940, maxLines: 4, letterSpacing: -0.035, upper: true, balance: true });
  const brand = opts.brand.trim();
  const res = new ImageResponse(
    (
      <div style={{ display: "flex", width: W, height: H, position: "relative", backgroundColor: "#0b0c10" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={W} height={H} alt="" style={{ position: "absolute", left: 0, top: 0, width: W, height: H, objectFit: "cover" }} />
        <div
          style={{
            display: "flex",
            position: "absolute",
            left: 0,
            top: 0,
            width: W,
            height: H,
            backgroundImage: "linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,.28) 48%, rgba(0,0,0,.78) 70%, rgba(0,0,0,.9) 100%)",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", position: "absolute", left: 70, right: 70, bottom: H - SAFE_BOTTOM }}>
          {brand ? (
            <div style={{ display: "flex", alignItems: "center", marginBottom: 34, color: "rgba(255,255,255,.92)", fontSize: 36, fontFamily: "Text", fontWeight: 600, letterSpacing: 0.5 }}>
              <div style={{ display: "flex", width: 16, height: 16, borderRadius: 16, backgroundColor: em, marginRight: 16 }} />
              {brand}
            </div>
          ) : null}
          <Lines f={head} o={{ font: "d900", lh: 1.02, ls: -0.035, color: "#FFFFFF", em, shadow: "0 6px 30px rgba(0,0,0,.45)" }} />
          <div style={{ display: "flex", width: 140, height: 12, borderRadius: 12, backgroundColor: em, marginTop: 40 }} />
        </div>
      </div>
    ),
    { width: W, height: H, fonts: await fonts() },
  );
  return encodeJpeg(decodePng(Buffer.from(await res.arrayBuffer())), 88);
}
