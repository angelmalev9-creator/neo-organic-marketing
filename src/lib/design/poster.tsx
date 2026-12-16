// NEO designed post visuals, drawn for Satori (next/og) at 1080×1350 (4:5): one poster per
// post around one hero picture, with every word set in code so Bulgarian is always right.
// Layouts: promo (a photographed scene with the words on its calm side), spotlight (dark stage,
// lit hero), panel (light page, the hero in a rounded colour panel), editorial (full photo,
// title on a soft fade) and type (no photo: the brand colour and big words).
// Every element means something: the brand, the picture, the words, a real number or offer
// from the post, the button. No ornaments that say nothing.
import type { ReactNode } from "react";
import { fit, measure, blockHeight, type Fitted } from "./fit";
import type { FontKey } from "./widths";
import { POST_H as H, POST_W as W, cleanLook, colours, hostOf, rgba, sceneColours, type Palette, type PosterSpec } from "./style";

const FAMILY: Record<FontKey, [string, number]> = {
  d900: ["Display", 900],
  d800: ["Display", 800],
  d700: ["Display", 700],
  t600: ["Text", 600],
  t500: ["Text", 500],
};
const font = (k: FontKey) => ({ fontFamily: FAMILY[k][0], fontWeight: FAMILY[k][1] });

const ICON = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  phone: "M7 2.5h10v19H7zM11 18.5h2",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.6 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3z",
  arrow: "M5 12h14M13 6l6 6-6 6",
};
function Icon({ d, size, color, sw = 2 }: { d: string; size: number; color: string; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

type TextOpts = { font: FontKey; lh: number; ls?: number; color: string; em?: string; align?: "left" | "center" | "right"; shadow?: string };

/** Fitted lines, each drawn as its own row so the result is exactly what was measured. */
export function Lines({ f, o }: { f: Fitted; o: TextOpts }) {
  const ls = (o.ls ?? 0) * f.size;
  const space = measure(" ", o.font, f.size, o.ls ?? 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: o.align === "center" ? "center" : o.align === "right" ? "flex-end" : "flex-start" }}>
      {f.lines.map((line, i) => (
        <div
          key={i}
          style={{ display: "flex", height: Math.round(f.size * o.lh), alignItems: "center", whiteSpace: "nowrap", fontSize: f.size, lineHeight: 1, letterSpacing: ls, color: o.color, ...font(o.font), ...(o.shadow ? { textShadow: o.shadow } : {}) }}
        >
          {line.map((w, j) => (
            <span key={j} style={{ color: w.em && o.em ? o.em : o.color, marginRight: j < line.length - 1 ? space : 0 }}>
              {w.text}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Cta({ text, bg, ink, size = 30 }: { text: string; bg: string; ink: string; size?: number }) {
  if (!text) return null;
  const circle = Math.round(size * 1.93);
  return (
    <div style={{ display: "flex", alignItems: "center", padding: `12px 12px 12px ${Math.round(size * 1.27)}px`, borderRadius: 999, backgroundColor: bg, color: ink, fontSize: size, whiteSpace: "nowrap", boxShadow: "0 18px 40px -18px rgba(0,0,0,.45)", ...font("d800") }}>
      <span style={{ marginRight: 18 }}>{text}</span>
      <div style={{ display: "flex", width: circle, height: circle, borderRadius: circle, backgroundColor: ink, alignItems: "center", justifyContent: "center" }}>
        <Icon d={ICON.arrow} size={Math.round(size * 0.93)} color={bg} sw={2.6} />
      </div>
    </div>
  );
}
const ctaWidth = (text: string, size = 30) => (text ? measure(text, "d800", size, 0) + size * 1.27 + 18 + size * 1.93 + 12 : 0);

/** The brand's own logo as it will be drawn (already cleaned, sized and, when needed, recoloured). */
/** probe: a magenta frame in the logo's place, drawn once to measure what lies under the logo. */
/** ground: the top of the visual takes a colour the logo reads on (full width, fading out), like a site's header. */
export type LogoDraw = { src: string; w: number; h: number; plate: boolean; plateTone?: "light" | "dark"; probe?: boolean; inset?: number; ground?: { colour: string; solid: number; end: number } };

/** The visual's own top, in a colour the logo reads on: full width, fading into the rest. */
function Ground({ logo }: { logo?: LogoDraw | null }) {
  const g = logo?.ground;
  if (!g || logo?.probe) return null;
  const pct = (v: number) => `${Math.round((v / H) * 1000) / 10}%`;
  return <Fill style={{ backgroundImage: `linear-gradient(180deg, ${rgba(g.colour, 0.97)} 0%, ${rgba(g.colour, 0.94)} ${pct(g.solid)}, ${rgba(g.colour, 0)} ${pct(g.end)})` }} />;
}
const topH = (logo?: LogoDraw | null) => (logo ? logo.h - 2 * (logo.inset ?? 0) + (logo.plate ? 28 : 0) : 34);

function Brand({ name, color, size = 30, logo }: { name: string; color: string; size?: number; logo?: LogoDraw | null }) {
  if (logo) {
    if (logo.probe) return <div style={{ display: "flex", width: logo.w, height: logo.h, border: "4px solid #FF00FF" }} />;
    // eslint-disable-next-line @next/next/no-img-element
    const img = <img src={logo.src} width={logo.w} height={logo.h} alt="" style={{ width: logo.w, height: logo.h }} />;
    if (!logo.plate) return <div style={{ display: "flex", margin: logo.inset ? -logo.inset : 0 }}>{img}</div>;
    const dark = logo.plateTone === "dark";
    return (
      <div style={{ display: "flex", padding: 14, borderRadius: 18, backgroundColor: dark ? "rgba(18,19,24,.94)" : "rgba(255,255,255,.96)", border: dark ? "1.5px solid rgba(255,255,255,.14)" : "1.5px solid rgba(0,0,0,.06)", boxShadow: "0 12px 30px -14px rgba(0,0,0,.45)" }}>
        {img}
      </div>
    );
  }
  if (!name) return <div style={{ display: "flex" }} />;
  const f = fit(name, { font: "d800", start: size, min: 22, maxWidth: W * 0.62, maxLines: 1, letterSpacing: -0.01, balance: false });
  return <Lines f={f} o={{ font: "d800", lh: 1.1, ls: -0.01, color }} />;
}

function Kicker({ text, color, bg, border, dot }: { text: string; color: string; bg: string; border: string; dot: string }) {
  if (!text) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", padding: "14px 24px", borderRadius: 999, backgroundColor: bg, border: `1.5px solid ${border}`, color, fontSize: 24, letterSpacing: 24 * 0.14, textTransform: "uppercase", ...font("t600") }}>
      <div style={{ display: "flex", width: 10, height: 10, borderRadius: 10, backgroundColor: dot, marginRight: 12 }} />
      <span>{text}</span>
    </div>
  );
}

function Contact({ phone, site, color, align = "right", size = 26 }: { phone: string; site: string; color: string; align?: "left" | "right" | "center"; size?: number }) {
  if (!phone && !site) return <div style={{ display: "flex" }} />;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: align === "right" ? "flex-end" : align === "center" ? "center" : "flex-start", color, fontSize: size, lineHeight: 1.3, ...font("t600") }}>
      {phone ? <span>{phone}</span> : null}
      {site ? <span>{site}</span> : null}
    </div>
  );
}

function Fill({ style }: { style: Record<string, unknown> }) {
  return <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: H, ...style }} />;
}

// ------------------------------------------------------------------ type
function TypePoster({ sp, logo }: { sp: PosterSpec; logo?: LogoDraw | null }) {
  const c = colours("type", sp.accent, sp.look.tone);
  const flip = sp.look.flip;
  const align = flip ? "right" : "left";
  const site = hostOf(sp.brand.website);
  let h = fit(sp.headline, { font: "d900", start: 132, min: 70, maxWidth: 936, maxLines: 5, letterSpacing: -0.045 });
  const sub = sp.sub ? fit(sp.sub, { font: "t500", start: 34, min: 26, maxWidth: 840, maxLines: 3 }) : null;
  const room = H - 64 - topH(logo) - 66 - 82 - 40 - (sp.kicker ? 82 : 0) - (sub ? blockHeight(sub, 1.34) + 28 : 0) - (sp.chips.length ? 130 : 0) - 50;
  for (let i = 0; i < 30 && blockHeight(h, 0.98) > room && h.size > 70; i++)
    h = fit(sp.headline, { font: "d900", start: h.size * 0.95, min: 70, maxWidth: 936, maxLines: 5, letterSpacing: -0.045 });
  const light = sp.look.tone === "light";
  return (
    <div style={{ display: "flex", flexDirection: "column", position: "relative", width: W, height: H, backgroundColor: c.bg, overflow: "hidden" }}>
      <Fill style={{ backgroundImage: `radial-gradient(circle at ${flip ? 15 : 85}% 10%, ${c.accentLight} 0%, ${rgba(c.accentLight, 0)} 60%)` }} />
      <Fill style={{ backgroundImage: `radial-gradient(circle at ${flip ? 100 : 0}% 100%, ${c.accentDeep} 0%, ${rgba(c.accentDeep, 0)} 70%)` }} />
      <Scene sp={sp} c={c} />
      <Ground logo={logo} />
      <div style={{ display: "flex", padding: "64px 72px 0", justifyContent: flip ? "flex-end" : "flex-start" }}>
        <Brand name={sp.brand.name} color={c.ink} logo={logo} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center", alignItems: flip ? "flex-end" : "flex-start", padding: "0 72px 40px" }}>
        {sp.kicker ? (
          <div style={{ display: "flex", marginBottom: 30 }}>
            <Kicker text={sp.kicker} color={c.ink} bg={light ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.14)"} border={light ? "rgba(0,0,0,.12)" : "rgba(255,255,255,.28)"} dot={c.hl} />
          </div>
        ) : null}
        <Lines f={h} o={{ font: "d900", lh: 0.98, ls: -0.045, color: c.ink, em: c.hlOnDark, align }} />
        {sub ? (
          <div style={{ display: "flex", marginTop: 28 }}>
            <Lines f={sub} o={{ font: "t500", lh: 1.34, color: c.muted, align }} />
          </div>
        ) : null}
        {sp.chips.length ? (
          <div style={{ display: "flex", marginTop: 44 }}>
            {sp.chips.slice(0, 3).map((ch, i) => (
              <Chip key={i} value={ch.value} label={ch.label} ink={light ? c.ink : "#FFFFFF"} valueInk={light ? c.hl : "#FFFFFF"} bg={light ? "rgba(255,255,255,.75)" : "rgba(255,255,255,.14)"} border={light ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.75)"} last={i === Math.min(2, sp.chips.length - 1)} />
            ))}
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", flexDirection: flip ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between", padding: "0 72px 66px" }}>
        <Cta text={sp.cta} bg={c.btnBg} ink={c.btnInk} />
        <Contact phone={sp.brand.phone} site={site} color={c.ink} align={flip ? "left" : "right"} />
      </div>
    </div>
  );
}

function Chip({ value, label, ink, valueInk, bg, border, last }: { value: string; label: string; ink: string; valueInk: string; bg: string; border: string; last?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", padding: "18px 24px", borderRadius: 18, backgroundColor: bg, border: `2px solid ${border}`, marginRight: last ? 0 : 18, boxShadow: "0 16px 36px -18px rgba(0,0,0,.45)" }}>
      <span style={{ fontSize: 50, lineHeight: 1, letterSpacing: -1.5, color: valueInk, marginRight: 12, ...font("d800") }}>{value}</span>
      <span style={{ fontSize: 22, lineHeight: 1.1, color: ink, maxWidth: 230, ...font("t600") }}>{label}</span>
    </div>
  );
}

/** The scene behind the words: a two-tone split or soft waves of the brand colour. */
function Scene({ sp, c }: { sp: PosterSpec; c: Palette }) {
  const tone = c.scB ?? "rgba(255,255,255,.1)";
  if (sp.look.scene === "split") {
    const pts = sp.look.flip ? `0,0 ${W * 0.4},0 ${W * 0.64},${H} 0,${H}` : `${W * 0.6},0 ${W},0 ${W},${H} ${W * 0.36},${H}`;
    return (
      <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: H }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <polygon points={pts} fill={tone} />
        </svg>
      </div>
    );
  }
  if (sp.look.scene === "waves") {
    return (
      <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: H }}>
        <div style={{ display: "flex", position: "absolute", left: -0.35 * W, top: 0.6 * H, width: 1.6 * W, height: 0.9 * H, borderRadius: "50%", backgroundColor: tone }} />
        <div style={{ display: "flex", position: "absolute", left: -0.2 * W, top: 0.72 * H, width: 1.65 * W, height: 0.9 * H, borderRadius: "50%", backgroundColor: tone }} />
      </div>
    );
  }
  return null;
}

// ------------------------------------------------------------------ promo (scene)
function PromoPoster({ sp, hero, heroAvg, logo }: { sp: PosterSpec; hero: string; heroAvg: string; logo?: LogoDraw | null }) {
  const c = sceneColours(heroAvg, sp.accent);
  const site = hostOf(sp.brand.website);
  const band = !!(sp.brand.phone || site);
  const colW = 500;
  const top = 58 + topH(logo) + 26;
  const avail = H - top - (band ? 140 : 60) - 10;
  let h = fit(sp.headline, { font: "d900", start: 96, min: 46, maxWidth: colW, maxLines: 4, letterSpacing: -0.02, upper: true });
  let sub = sp.sub ? fit(sp.sub, { font: "t500", start: 30, min: 24, maxWidth: colW, maxLines: 3 }) : null;
  let points = sp.points.map((p) => fit(p, { font: "d700", start: 29, min: 24, maxWidth: colW - 60, maxLines: 2, balance: false }));
  const height = () =>
    (sp.kicker ? 48 + 24 : 0) +
    blockHeight(h, 0.95) +
    (sub ? 24 + blockHeight(sub, 1.32) : 0) +
    points.reduce((a, p) => a + Math.max(44, blockHeight(p, 1.15)) + 16, points.length ? 24 - 16 : 0) +
    (sp.cta ? 24 + 6 + 82 : 0);
  for (let i = 0; i < 40 && height() > avail && h.size > 46; i++)
    h = fit(sp.headline, { font: "d900", start: h.size * 0.95, min: 46, maxWidth: colW, maxLines: 4, letterSpacing: -0.02, upper: true });
  if (height() > avail) sub = null;
  while (height() > avail && points.length > 1) points = points.slice(0, -1);
  const shadow = c.dark ? "0 4px 26px rgba(0,0,0,.45)" : undefined;
  return (
    <div style={{ display: "flex", flexDirection: "column", position: "relative", width: W, height: H, backgroundColor: c.behind, overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={hero} width={W} height={H} alt="" style={{ position: "absolute", left: 0, top: 0, width: W, height: H, objectFit: "cover" }} />
      <Fill style={{ backgroundImage: `linear-gradient(90deg, ${c.s1} 0%, ${c.s1} 30%, ${c.s2} 46%, ${c.s3} 66%)` }} />
      <Fill style={{ backgroundImage: `linear-gradient(180deg, ${c.s2} 0%, ${c.s3} 20%, ${c.s3} 72%, ${c.s2} 100%)` }} />
      <Ground logo={logo} />
      <div style={{ display: "flex", padding: "58px 64px 0" }}>
        <Brand name={sp.brand.name} color={c.brandInk} logo={logo} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", width: colW, marginLeft: 64, marginTop: 26, height: avail }}>
        {sp.kicker ? (
          <div style={{ display: "flex", padding: "12px 22px", borderRadius: 10, backgroundColor: c.hl, color: c.onHl, fontSize: 24, letterSpacing: 24 * 0.08, textTransform: "uppercase", marginBottom: 24, ...font("d800") }}>{sp.kicker}</div>
        ) : null}
        <Lines f={h} o={{ font: "d900", lh: 0.95, ls: -0.02, color: c.ink, em: c.hl, shadow }} />
        {sub ? (
          <div style={{ display: "flex", marginTop: 24 }}>
            <Lines f={sub} o={{ font: "t500", lh: 1.32, color: c.muted, shadow }} />
          </div>
        ) : null}
        {points.length ? (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
            {points.map((p, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", marginTop: i ? 16 : 0 }}>
                <div style={{ display: "flex", width: 44, height: 44, borderRadius: 44, backgroundColor: c.hl, alignItems: "center", justifyContent: "center", marginRight: 16, flexShrink: 0 }}>
                  <Icon d={ICON.check} size={24} color={c.onHl} sw={3} />
                </div>
                <Lines f={p} o={{ font: "d700", lh: 1.15, color: c.ink, shadow }} />
              </div>
            ))}
          </div>
        ) : null}
        {sp.cta ? (
          <div style={{ display: "flex", marginTop: 30 }}>
            <Cta text={sp.cta} bg={c.btnBg} ink={c.btnInk} />
          </div>
        ) : null}
      </div>
      {sp.badge ? <PromoBadge badge={sp.badge} bg={c.hl} ink={c.onHl} bottom={band ? 132 : 150} /> : null}
      {band ? (
        <div style={{ display: "flex", position: "absolute", left: 0, bottom: 0, width: W, height: 92, alignItems: "center", justifyContent: "center", backgroundColor: c.band, color: c.ink, fontSize: 28, ...font("d700") }}>
          {sp.brand.phone ? (
            <div style={{ display: "flex", alignItems: "center", marginRight: site ? 52 : 0 }}>
              <Icon d={ICON.phone} size={30} color={c.hl} sw={2.2} />
              <span style={{ marginLeft: 12 }}>{sp.brand.phone}</span>
            </div>
          ) : null}
          {site ? (
            <div style={{ display: "flex", alignItems: "center" }}>
              <Icon d={ICON.globe} size={30} color={c.hl} sw={2.2} />
              <span style={{ marginLeft: 12 }}>{site}</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function PromoBadge({ badge, bg, ink, bottom }: { badge: NonNullable<PosterSpec["badge"]>; bg: string; ink: string; bottom: number }) {
  return (
    <div style={{ display: "flex", position: "absolute", right: 40, bottom, width: 210, height: 210, borderRadius: 210, flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: bg, color: ink, transform: "rotate(-10deg)", boxShadow: "0 0 0 10px rgba(255,255,255,.22), 0 26px 40px -16px rgba(0,0,0,.5)" }}>
      {badge.top ? <span style={{ fontSize: 21, textTransform: "uppercase", letterSpacing: 0.8, ...font("d800") }}>{badge.top}</span> : null}
      <span style={{ fontSize: badge.value.length > 5 ? 52 : 62, lineHeight: 0.95, letterSpacing: -1.8, ...font("d900") }}>{badge.value}</span>
      {badge.bottom ? <span style={{ fontSize: 21, textTransform: "uppercase", letterSpacing: 0.8, ...font("d800") }}>{badge.bottom}</span> : null}
    </div>
  );
}

// ------------------------------------------------------------------ editorial
function EditorialPoster({ sp, hero, logo }: { sp: PosterSpec; hero: string; logo?: LogoDraw | null }) {
  const c = colours("editorial", sp.accent, sp.look.tone);
  const site = hostOf(sp.brand.website);
  const scene = sp.look.scene;
  const card = scene === "card",
    frame = scene === "frame";
  const flip = sp.look.flip && !frame;
  const align = frame ? "center" : flip ? "right" : "left";
  const textW = card ? W - 104 - 100 : frame ? 900 : 936;
  let h = fit(sp.headline, { font: "d800", start: 104, min: 60, maxWidth: textW, maxLines: 4, letterSpacing: -0.035 });
  const sub = sp.sub ? fit(sp.sub, { font: "t500", start: 32, min: 24, maxWidth: Math.min(880, textW), maxLines: 3 }) : null;
  const maxH = H * 0.3;
  for (let i = 0; i < 40 && blockHeight(h, 0.98) + (sub ? 26 + blockHeight(sub, 1.34) : 0) > maxH && h.size > 60; i++)
    h = fit(sp.headline, { font: "d800", start: h.size * 0.95, min: 60, maxWidth: textW, maxLines: 4, letterSpacing: -0.035 });
  const deep = c.deep;
  const fade =
    sp.look.tone === "brand"
      ? `linear-gradient(180deg, rgba(0,0,0,.5) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 42%, ${rgba(deep, 0.5)} 62%, ${rgba(deep, 0.94)} 100%)`
      : card
        ? "linear-gradient(180deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 56%, rgba(0,0,0,.5) 100%)"
        : "linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 40%, rgba(0,0,0,.55) 62%, rgba(0,0,0,.9) 100%)";
  const ink = card ? "#121318" : "#FFFFFF";
  const em = card ? c.emOnLight : c.hlOnDark;
  const muted = card ? "#4a4f5c" : "rgba(255,255,255,.84)";
  const shadow = card ? undefined : "0 6px 40px rgba(0,0,0,.35)";
  return (
    <div style={{ display: "flex", flexDirection: "column", position: "relative", width: W, height: H, backgroundColor: "#0b0c10", overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={hero} width={W} height={H} alt="" style={{ position: "absolute", left: 0, top: 0, width: W, height: H, objectFit: "cover" }} />
      <Fill style={{ backgroundImage: fade }} />
      <Fill style={{ backgroundImage: `linear-gradient(0deg, ${rgba(c.accentTint, sp.look.tone === "brand" ? 0.5 : 0.32)} 0%, ${rgba(c.accentTint, 0)} 45%)` }} />
      {sp.look.tone === "duo" ? <Fill style={{ backgroundColor: rgba(c.accent, 0.16) }} /> : null}
      <Ground logo={logo} />
      {frame ? <div style={{ display: "flex", position: "absolute", left: 30, top: 30, width: W - 60, height: H - 60, border: "3px solid rgba(255,255,255,.72)", borderRadius: 26 }} /> : null}
      {sp.badge ? (
        <div style={{ display: "flex", position: "absolute", top: frame ? 170 : 150, ...(flip ? { left: 66 } : { right: frame ? 84 : 66 }), width: 230, height: 230, borderRadius: 230, flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: c.accent, color: c.onAccent, transform: `rotate(${flip ? -10 : 10}deg)`, boxShadow: "0 26px 50px -20px rgba(0,0,0,.6)" }}>
          {sp.badge.top ? <span style={{ fontSize: 24, textTransform: "uppercase", letterSpacing: 1.4, ...font("d800") }}>{sp.badge.top}</span> : null}
          <span style={{ fontSize: sp.badge.value.length > 5 ? 62 : 76, lineHeight: 0.95, letterSpacing: -3, ...font("d900") }}>{sp.badge.value}</span>
          {sp.badge.bottom ? <span style={{ fontSize: 24, textTransform: "uppercase", letterSpacing: 1.4, ...font("d800") }}>{sp.badge.bottom}</span> : null}
        </div>
      ) : null}
      <div style={{ display: "flex", padding: frame ? "74px 84px 0" : "58px 72px 0", justifyContent: flip ? "flex-end" : "flex-start" }}>
        <Brand name={sp.brand.name} color="#FFFFFF" logo={logo} />
      </div>
      <div style={{ display: "flex", flexGrow: 1 }} />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start",
          ...(card ? { margin: "0 52px", padding: "44px 50px 48px", backgroundColor: "rgba(255,255,255,.96)", borderRadius: 30, boxShadow: "0 34px 70px -30px rgba(0,0,0,.6)" } : { padding: frame ? "0 90px" : "0 72px" }),
        }}
      >
        {sp.kicker ? (
          <div style={{ display: "flex", marginBottom: 26 }}>
            <Kicker text={sp.kicker} color={ink} bg={card ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.12)"} border={card ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.3)"} dot={c.accent} />
          </div>
        ) : null}
        <Lines f={h} o={{ font: "d800", lh: 0.98, ls: -0.035, color: ink, em, align, shadow }} />
        {sub ? (
          <div style={{ display: "flex", marginTop: 26 }}>
            <Lines f={sub} o={{ font: "t500", lh: 1.34, color: muted, align }} />
          </div>
        ) : null}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: frame ? "column" : flip ? "row-reverse" : "row",
          alignItems: "center",
          justifyContent: frame ? "center" : "space-between",
          padding: frame ? "34px 90px 82px" : card ? "30px 72px 66px" : "40px 72px 66px",
        }}
      >
        <Cta text={sp.cta} bg={c.accent} ink={c.onAccent} />
        <div style={{ display: "flex", marginTop: frame && sp.cta ? 22 : 0 }}>
          <Contact phone={sp.brand.phone} site={site} color="#FFFFFF" align={frame ? "center" : flip ? "left" : "right"} />
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ panel
function PanelPoster({ sp, hero, logo }: { sp: PosterSpec; hero: string; logo?: LogoDraw | null }) {
  const c = colours("panel", sp.accent, sp.look.tone);
  const site = hostOf(sp.brand.website);
  let h = fit(sp.headline, { font: "d700", start: 118, min: 62, maxWidth: 940, maxLines: 3, letterSpacing: -0.045 });
  const sub = sp.sub ? fit(sp.sub, { font: "t500", start: 31, min: 24, maxWidth: 820, maxLines: 3 }) : null;
  const tag = sp.tagline ? fit(sp.tagline, { font: "d700", start: 38, min: 26, maxWidth: 700, maxLines: 1, letterSpacing: -0.02, balance: false }) : null;
  const titlesH = () => blockHeight(h, 1) + (sub ? 24 + blockHeight(sub, 1.34) : 0);
  const footH = 46 + (tag ? Math.round(tag.size * 1.1) + 26 : 0) + (site || sp.cta ? 62 : 0) + 60;
  const midTop = () => 70 + (logo ? topH(logo) : 38) + 34 + titlesH() + 46;
  const midH = () => H - midTop() - footH;
  for (let i = 0; i < 40 && (titlesH() > H * 0.24 || midH() < H * 0.34) && h.size > 62; i++)
    h = fit(sp.headline, { font: "d700", start: h.size * 0.95, min: 62, maxWidth: 940, maxLines: 3, letterSpacing: -0.045 });
  const mh = Math.max(300, midH());
  const radius = sp.look.scene === "waves" ? 90 : sp.look.scene === "plain" ? 24 : 44;
  const deep = sp.look.tone === "deep";
  const photoW = W - 180 - 128,
    photoH = mh - 64;
  const grid: ReactNode[] = [];
  if (sp.look.scene === "grid") {
    for (let x = 0; x <= W; x += 90) grid.push(<div key={"x" + x} style={{ display: "flex", position: "absolute", left: x, top: 0, width: 1.5, height: H * 0.8, backgroundColor: c.gridLine }} />);
    for (let y = -2; y <= H * 0.8; y += 90) grid.push(<div key={"y" + y} style={{ display: "flex", position: "absolute", left: 0, top: y, width: W, height: 1.5, backgroundColor: c.gridLine }} />);
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", position: "relative", width: W, height: H, backgroundColor: c.bg, overflow: "hidden" }}>
      {grid}
      {sp.look.scene === "grid" ? <Fill style={{ backgroundImage: `linear-gradient(180deg, ${rgba(c.bg, 0)} 0%, ${rgba(c.bg, 0)} 45%, ${c.bg} 80%)` }} /> : null}
      {sp.look.scene === "waves" ? <Scene sp={{ ...sp, look: { ...sp.look, scene: "waves" } }} c={c} /> : null}
      <Ground logo={logo} />
      <div style={{ display: "flex", padding: "70px 72px 0" }}>
        <Brand name={sp.brand.name} color={c.brandInk} size={34} logo={logo} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "34px 70px 0" }}>
        <Lines f={h} o={{ font: "d700", lh: 1, ls: -0.045, color: c.ink, em: c.hl, align: "center" }} />
        {sub ? (
          <div style={{ display: "flex", marginTop: 24 }}>
            <Lines f={sub} o={{ font: "t500", lh: 1.34, color: c.muted, align: "center" }} />
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", position: "relative", margin: "46px 90px 0", height: mh }}>
        <div style={{ display: "flex", position: "absolute", left: 0, top: Math.min(150, mh * 0.3), width: W - 180, height: mh - Math.min(150, mh * 0.3), borderRadius: radius, backgroundColor: c.panel, boxShadow: `0 40px 80px -40px ${rgba(c.panel, 0.75)}` }} />
        <div style={{ display: "flex", position: "absolute", left: 64, top: 0, width: photoW, height: photoH, borderRadius: 34, overflow: "hidden", boxShadow: "0 40px 70px -30px rgba(0,0,0,.55)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={hero} width={photoW} height={photoH} alt="" style={{ width: photoW, height: photoH, objectFit: "cover" }} />
        </div>
        {sp.chips.slice(0, 2).map((ch, i) => (
          <div key={i} style={{ display: "flex", position: "absolute", ...(i === 0 ? { left: -30, top: Math.min(200, mh * 0.35) } : { right: -30, bottom: 110 }) }}>
            <Chip value={ch.value} label={ch.label} ink={deep ? "#3c4150" : c.muted} valueInk={c.hl} bg="rgba(255,255,255,.94)" border="rgba(255,255,255,0)" last />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "46px 70px 60px" }}>
        {tag ? (
          <div style={{ display: "flex", alignItems: "center", width: W - 140, marginBottom: site || sp.cta ? 26 : 0 }}>
            <div style={{ display: "flex", flexGrow: 1, height: 2, backgroundColor: c.hl, opacity: 0.8 }} />
            <div style={{ display: "flex", margin: "0 26px" }}>
              <Lines f={tag} o={{ font: "d700", lh: 1.1, ls: -0.02, color: c.ink, em: c.hl }} />
            </div>
            <div style={{ display: "flex", flexGrow: 1, height: 2, backgroundColor: c.hl, opacity: 0.8 }} />
          </div>
        ) : null}
        {site ? (
          <div style={{ display: "flex", alignItems: "center", padding: "10px 12px 10px 28px", borderRadius: 16, border: `2.5px solid ${c.hl}`, color: c.ink, backgroundColor: deep ? "rgba(255,255,255,.06)" : "rgba(255,255,255,.6)", fontSize: 30, letterSpacing: 1.8, ...font("t600") }}>
            <span style={{ marginRight: 16 }}>{site}</span>
            <div style={{ display: "flex", width: 40, height: 40, borderRadius: 40, backgroundColor: c.hl, alignItems: "center", justifyContent: "center" }}>
              <Icon d={ICON.arrow} size={22} color={c.onAccent} sw={2.6} />
            </div>
          </div>
        ) : sp.cta ? (
          <Cta text={sp.cta} bg={deep ? "#FFFFFF" : c.ink} ink={deep ? "#0b0c10" : "#FFFFFF"} />
        ) : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ spotlight
function SpotlightPoster({ sp, hero, logo }: { sp: PosterSpec; hero: string; logo?: LogoDraw | null }) {
  const c = colours("spotlight", sp.accent, sp.look.tone);
  const site = hostOf(sp.brand.website);
  let h = fit(sp.headline, { font: "d900", start: 112, min: 64, maxWidth: 940, maxLines: 3, letterSpacing: -0.02, upper: true });
  const sub = sp.sub ? fit(sp.sub, { font: "d800", start: 40, min: 26, maxWidth: 940, maxLines: 2 }) : null;
  const titlesH = () => blockHeight(h, 0.98) + (sub ? 26 + blockHeight(sub, 1.15) : 0);
  for (let i = 0; i < 40 && titlesH() > H * 0.29 && h.size > 64; i++)
    h = fit(sp.headline, { font: "d900", start: h.size * 0.95, min: 64, maxWidth: 940, maxLines: 3, letterSpacing: -0.02, upper: true });
  const titlesTop = 64 + topH(logo) + 52;
  const titlesBottom = titlesTop + titlesH();
  const footH = (sp.cta ? 82 + 22 : 0) + (sp.brand.phone ? 56 + 22 : 0) + (site ? 26 : 0) + 66;
  const footTop = H - footH;
  const room = Math.max(360, footTop + 20 - (titlesBottom + 6));
  let size = room * 1.06;
  if (size > W * 1.16) size = W * 1.16;
  const heroTop = titlesBottom + 6 + (room - size) / 2;
  const heroLeft = (W - size) / 2;
  const midTop = titlesBottom,
    midH = footTop - titlesBottom;
  return (
    <div style={{ display: "flex", flexDirection: "column", position: "relative", width: W, height: H, backgroundColor: c.bg, overflow: "hidden" }}>
      <div style={{ display: "flex", position: "absolute", left: Math.round(heroLeft), top: Math.round(heroTop), width: Math.round(size), height: Math.round(size), overflow: "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={hero} width={Math.round(size)} height={Math.round(size)} alt="" style={{ width: Math.round(size), height: Math.round(size), objectFit: "cover" }} />
        {/* Its edges fade into the stage on every side. */}
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: Math.round(size), height: Math.round(size * 0.3), backgroundImage: `linear-gradient(180deg, ${c.bg} 0%, ${rgba(c.bg, 0)} 100%)` }} />
        <div style={{ display: "flex", position: "absolute", left: 0, top: Math.round(size * 0.7), width: Math.round(size), height: Math.round(size * 0.3), backgroundImage: `linear-gradient(0deg, ${c.bg} 0%, ${rgba(c.bg, 0)} 100%)` }} />
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: Math.round(size * 0.26), height: Math.round(size), backgroundImage: `linear-gradient(90deg, ${c.bg} 0%, ${rgba(c.bg, 0)} 100%)` }} />
        <div style={{ display: "flex", position: "absolute", left: Math.round(size * 0.74), top: 0, width: Math.round(size * 0.26), height: Math.round(size), backgroundImage: `linear-gradient(270deg, ${c.bg} 0%, ${rgba(c.bg, 0)} 100%)` }} />
      </div>
      {/* The stage light lies over the picture too, so its edge never shows as a box. */}
      <Fill style={{ backgroundImage: `radial-gradient(circle at 50% 0%, ${c.beam} 0%, ${rgba(c.bg, 0)} 55%)` }} />
      <Fill style={{ backgroundImage: `radial-gradient(circle at 50% 62%, ${c.floor} 0%, ${rgba(c.bg, 0)} 55%)` }} />
      <Ground logo={logo} />
      <div style={{ display: "flex", padding: "64px 72px 0" }}>
        <Brand name={sp.brand.name} color="#FFFFFF" logo={logo} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "52px 70px 0" }}>
        <Lines f={h} o={{ font: "d900", lh: 0.98, ls: -0.02, color: "#FFFFFF", em: c.accent, align: "center", shadow: "0 6px 0 #9aa0ad" }} />
        {sub ? (
          <div style={{ display: "flex", marginTop: 26 }}>
            <Lines f={sub} o={{ font: "d800", lh: 1.15, color: "#FFFFFF", align: "center", shadow: "0 6px 20px rgba(0,0,0,.6)" }} />
          </div>
        ) : null}
      </div>
      {sp.badge ? (
        <div style={{ display: "flex", position: "absolute", right: 70, top: midTop + midH * 0.18, flexDirection: "column", transform: "rotate(-7deg)" }}>
          {sp.badge.top ? <div style={{ display: "flex", alignSelf: "flex-start", padding: "10px 20px", fontSize: 30, backgroundColor: c.accent, color: c.onAccent, ...font("d800") }}>{sp.badge.top}</div> : null}
          <div style={{ display: "flex", padding: "4px 22px 10px", fontSize: sp.badge.value.length > 5 ? 88 : 108, lineHeight: 1, letterSpacing: -4, backgroundColor: "#FFFFFF", color: "#0b0c10", ...font("d900") }}>{sp.badge.value}</div>
          {sp.badge.bottom ? <div style={{ display: "flex", alignSelf: "flex-end", padding: "10px 20px", fontSize: 30, backgroundColor: "#0b0c10", color: "#FFFFFF", ...font("d800") }}>{sp.badge.bottom}</div> : null}
        </div>
      ) : null}
      <div style={{ display: "flex", position: "absolute", left: 0, bottom: 66, width: W, flexDirection: "column", alignItems: "center" }}>
        <Cta text={sp.cta} bg="#FFFFFF" ink="#0b0c10" />
        {sp.brand.phone ? <span style={{ marginTop: sp.cta ? 22 : 0, fontSize: 56, lineHeight: 1, letterSpacing: 0.5, color: c.accent, textShadow: `0 0 24px ${c.accentGlow}`, ...font("d900") }}>{sp.brand.phone}</span> : null}
        {site ? <span style={{ marginTop: 22, fontSize: 26, lineHeight: 1, letterSpacing: 26 * 0.14, textTransform: "uppercase", color: "#FFFFFF", ...font("d800") }}>{site}</span> : null}
      </div>
    </div>
  );
}

/** The poster for a spec. `hero` is an image URL or data URL; `heroAvg` the colour of its left side. */
export function Poster({ sp, hero, heroAvg, logo }: { sp: PosterSpec; hero: string; heroAvg?: string; logo?: LogoDraw | null }) {
  if (!hero || sp.layout === "type") return <TypePoster sp={{ ...sp, layout: "type", look: cleanLook("type", sp.look) ?? { scene: "plain", tone: "vivid", flip: false } }} logo={logo} />;
  if (sp.layout === "promo") return <PromoPoster sp={sp} hero={hero} heroAvg={heroAvg || "#101014"} logo={logo} />;
  if (sp.layout === "spotlight") return <SpotlightPoster sp={sp} hero={hero} logo={logo} />;
  if (sp.layout === "panel") return <PanelPoster sp={sp} hero={hero} logo={logo} />;
  return <EditorialPoster sp={sp} hero={hero} logo={logo} />;
}

export { ctaWidth };
