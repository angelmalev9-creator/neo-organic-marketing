// NEO's poster art direction, ported from neo-workflows (post-design.js and
// public/post-design/engine.js): the five layouts, the looks (scene, tone, mirrored),
// the colours built around the brand colour, and the rules for the hero picture.

export const POST_LAYOUTS = ["promo", "spotlight", "panel", "editorial", "type"] as const;
export type Layout = (typeof POST_LAYOUTS)[number];
export type Look = { scene: string; tone: string; flip: boolean };

export const POST_W = 1080;
export const POST_H = 1350;

// Every post gets its own look: the scene behind the words, the colour tone and, where it
// reads well, a mirrored composition. Scenes are calm surfaces and light, never ornaments.
export const POST_LOOKS: Record<Layout, { scene: string[]; tone: string[]; flip: boolean }> = {
  promo: { scene: ["split", "waves", "plain"], tone: ["vivid", "deep", "light", "duo"], flip: true },
  type: { scene: ["split", "waves", "plain"], tone: ["vivid", "deep", "light", "duo"], flip: true },
  panel: { scene: ["grid", "waves", "plain"], tone: ["light", "tint", "deep"], flip: false },
  spotlight: { scene: ["beam", "plain"], tone: ["deep", "duo"], flip: false },
  editorial: { scene: ["bottom", "card", "frame"], tone: ["dark", "brand", "duo"], flip: true },
};

/** Which background the logo needs: light (made for a white header), dark, or either. */
export type LogoGround = "light" | "dark" | "any";

/** The background a layout and tone give the top of the visual (where the logo stands). */
export function toneGround(layout: Layout, tone: string): "light" | "dark" | "colour" | "photo" {
  if (layout === "spotlight" || layout === "editorial") return "dark";
  if (layout === "panel") return tone === "deep" ? "dark" : "light";
  if (layout === "promo") return tone === "light" ? "light" : tone === "deep" ? "dark" : "photo";
  return tone === "light" ? "light" : tone === "deep" ? "dark" : "colour";
}

/** The tones of a layout whose background suits the logo (all of them when it reads anywhere). */
export function tonesFor(layout: Layout, need: LogoGround): string[] {
  const all = POST_LOOKS[layout]?.tone ?? [];
  if (need === "any") return all;
  const fit = all.filter((t) => {
    const g = toneGround(layout, t);
    return g === need || (need === "dark" && g === "colour");
  });
  return fit.length ? fit : all;
}

/** A layout whose whole background can suit the logo: the dark stage and the dark photo have light counterparts. */
export function fitLayout(layout: Layout, need: LogoGround): Layout {
  if (need !== "light") return layout;
  if (layout === "spotlight") return "panel";
  if (layout === "editorial") return "promo";
  return layout;
}

export const isLayout = (v: unknown): v is Layout => typeof v === "string" && (POST_LAYOUTS as readonly string[]).includes(v);

export function cleanLook(layout: Layout, look: unknown): Look | null {
  const L = POST_LOOKS[layout];
  const l = look as Partial<Look> | null;
  if (!L || !l || typeof l !== "object" || !L.scene.includes(String(l.scene)) || !L.tone.includes(String(l.tone))) return null;
  return { scene: String(l.scene), tone: String(l.tone), flip: L.flip ? l.flip === true : false };
}

/**
 * The look for a new post that differs most from the brand's recent visuals (newest first).
 * A scene or tone used lately costs more the more recent it is; the very same look as a recent
 * post is never picked while another is free.
 */
export function pickLook(layout: Layout, recent: { layout?: string; look?: Look | null }[] = [], random = Math.random, tones?: string[]): Look {
  const base = POST_LOOKS[layout] ?? POST_LOOKS.panel;
  const L = tones?.length ? { ...base, tone: base.tone.filter((t) => tones.includes(t)).length ? base.tone.filter((t) => tones.includes(t)) : base.tone } : base;
  const seen = recent
    .slice(0, 10)
    .map((x) => x?.look)
    .filter((x): x is Look => !!x && typeof x === "object");
  const options: { look: Look; cost: number }[] = [];
  for (const scene of L.scene)
    for (const tone of L.tone)
      for (const flip of L.flip ? [false, true] : [false]) {
        let cost = 0;
        seen.forEach((o, i) => {
          const w = 1 / (i + 1);
          if (o.scene === scene) cost += 3 * w;
          if (o.tone === tone) cost += 2 * w;
          if (L.flip && o.flip === flip) cost += 0.6 * w;
          if (o.scene === scene && o.tone === tone) cost += 6 * w;
        });
        options.push({ look: { scene, tone, flip }, cost: cost + random() * 0.3 });
      }
  const pairs = new Set(seen.map((o) => o.scene + "|" + o.tone));
  const last = seen[0]?.scene;
  const fresh = options.filter((o) => o.look.scene !== last && !pairs.has(o.look.scene + "|" + o.look.tone));
  const newScene = options.filter((o) => o.look.scene !== last);
  const pool = fresh.length ? fresh : newScene.length ? newScene : options;
  pool.sort((a, b) => a.cost - b.cost);
  return pool[0].look;
}

/** The layout a new post should not get: the one the brand's last two visuals both had. */
export function layoutToAvoid(recent: { layout?: string }[] = []) {
  const [a, b] = recent.map((x) => x?.layout);
  return a && a === b ? a : "";
}
export const OTHER_LAYOUT: Record<Layout, Layout> = { promo: "editorial", panel: "promo", spotlight: "promo", editorial: "panel", type: "panel" };

// ------------------------------------------------------------------ the poster spec
export type PosterBrief = {
  layout?: string;
  accent?: string;
  kicker?: string;
  script?: string;
  headline?: string;
  sub?: string;
  points?: string[];
  badge?: { top?: string; value?: string; bottom?: string } | null;
  chips?: { value?: string; label?: string }[];
  cta?: string;
  tagline?: string;
  hero?: string;
};

export type PosterSpec = {
  layout: Layout;
  accent: string;
  kicker: string;
  script: string;
  headline: string;
  sub: string;
  cta: string;
  tagline: string;
  points: string[];
  badge: { top: string; value: string; bottom: string } | null;
  chips: { value: string; label: string }[];
  brand: { name: string; website: string; phone: string };
  look: Look;
};

// Emoji and hashtags never go on a poster; only the star marks for brand-coloured words stay.
const PICTO = new RegExp("[\\p{Extended_Pictographic}\\u{FE0F}\\u{200D}\\u{20E3}]", "gu");
const HASHTAG = new RegExp("#[\\p{L}\\p{N}_]+", "gu");
export const clean = (s: unknown, n: number) =>
  String(s ?? "")
    .replace(PICTO, "")
    .replace(HASHTAG, "")
    .replace(/\s+/g, " ")
    .replace(/ ([,.!?;:])/g, "$1")
    .trim()
    .slice(0, n);
export const hexOr = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v) : d);

// Numbers on a poster only when the post itself says them: a badge or a number chip whose
// figures are not in the post's own text is left out, never invented.
const figures = (s: unknown) => (String(s ?? "").match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(",", "."));
export function keepStated(input: PosterBrief, text: string): PosterBrief {
  const said = new Set(figures(text));
  const stated = (v: unknown) => {
    const f = figures(v);
    return f.length > 0 && f.every((x) => said.has(x));
  };
  return {
    ...input,
    badge: input.badge && stated(input.badge.value) ? input.badge : null,
    chips: (Array.isArray(input.chips) ? input.chips : []).filter((c) => stated(c?.value)),
  };
}

/** The spec the AI wrote, made safe: a known layout, short texts, real numbers only. */
export function normalizePost(
  input: PosterBrief,
  { hasHero, brand, look }: { hasHero: boolean; brand: { name?: string; website?: string; phone?: string }; look?: Look | null },
): PosterSpec {
  let layout: Layout = isLayout(input.layout) ? input.layout : hasHero ? "spotlight" : "type";
  if (!hasHero) layout = "type";
  if (hasHero && layout === "type") layout = "editorial";
  const badge =
    input.badge && clean(input.badge.value, 10)
      ? { top: clean(input.badge.top, 18), value: clean(input.badge.value, 10), bottom: clean(input.badge.bottom, 18) }
      : null;
  const chips = (Array.isArray(input.chips) ? input.chips : [])
    .map((c) => ({ value: clean(c?.value, 8), label: clean(c?.label, 28) }))
    .filter((c) => c.value && c.label)
    .slice(0, 3);
  const headline = clean(input.headline, 80) || clean(brand.name, 40) || "Ново";
  return {
    layout,
    accent: hexOr(input.accent, "#6D5BF5"),
    kicker: clean(input.kicker, 28),
    // The slanted script word above the title is left out: it mostly repeated the title.
    script: "",
    headline,
    sub: clean(input.sub, 120),
    cta: clean(input.cta, 24),
    tagline: clean(input.tagline, 48),
    points: (Array.isArray(input.points) ? input.points : [])
      .map((p) => clean(p, 40))
      .filter(Boolean)
      .slice(0, 3),
    badge,
    chips,
    brand: { name: clean(brand.name, 36), website: clean(brand.website, 60), phone: clean(brand.phone, 24) },
    look: cleanLook(layout, look) ?? pickLook(layout),
  };
}

// ------------------------------------------------------------------ colour
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const hexOk = (v: unknown): v is string => /^#[0-9a-f]{6}$/i.test(String(v || ""));
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const rgba = (hex: string, a: number) => `rgba(${rgbOf(hex).join(",")},${a})`;
export function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn,
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hsl(h: number, s: number, l: number) {
  h = (((h % 360) + 360) % 360) / 360;
  const f = (p: number, q: number, t: number) => {
    t = (t + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s,
    p = 2 * l - q;
  return (
    "#" +
    [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)]
      .map((v) =>
        Math.round(clamp(v) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export const lum = (hex: string) => {
  const [r, g, b] = rgbOf(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const inkOn = (hex: string) => (lum(hex) > 0.36 ? "#0B0C10" : "#FFFFFF");
export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export type Palette = Record<string, string>;

/**
 * Each layout's colours, built around the brand colour and kept readable. The tone gives the
 * same brand a different mood from post to post: vivid, deep, light, duo, tint.
 */
export function colours(layout: Layout, accent: string, tone = ""): Palette {
  const hsv = toHsl(hexOk(accent) ? accent : "#6D5BF5");
  const h = hsv[0],
    l = hsv[2];
  let s = hsv[1];
  const grey = s < 0.12;
  if (grey) s = 0;
  const S = (v: number) => (grey ? 0 : v);
  const warm = h > 38 && h < 75;
  const onColour = { scA: "rgba(255,255,255,.17)", scB: "rgba(255,255,255,.1)", scC: "rgba(255,255,255,.06)", scM: "rgba(255,255,255,.13)" };
  if (layout === "promo") {
    const yellowish = !grey && warm;
    if (tone === "deep") {
      const glow = hsl(h, S(0.85), 0.42),
        hl = grey ? "#FFD84D" : hsl(h, S(Math.max(s, 0.85)), 0.6);
      return { bg: hsl(h, S(0.4), 0.06), p1: hsl(h, S(0.5), 0.15), p2: hsl(h + 10, S(0.45), 0.05), p3: rgba(glow, 0.55), accent: hl, onAccent: inkOn(hl), hl, onHl: inkOn(hl), ink: "#FFFFFF", muted: "rgba(255,255,255,.8)", band: "rgba(0,0,0,.42)", btnBg: hl, btnInk: inkOn(hl), brandInk: "#FFFFFF", scA: rgba(glow, 0.34), scB: rgba(glow, 0.13) };
    }
    if (tone === "light") {
      const hl = hsl(h, S(Math.max(s, 0.7)), yellowish ? 0.33 : clamp(l, 0.38, 0.46));
      return { bg: hsl(h, S(0.3), 0.96), p1: hsl(h, S(0.4), 0.975), p2: hsl(h, S(0.42), 0.9), p3: hsl(h, S(0.6), 0.85), accent: hl, onAccent: inkOn(hl), hl, onHl: inkOn(hl), ink: "#16131F", muted: "rgba(22,19,31,.72)", band: rgba(hl, 0.1), btnBg: hl, btnInk: inkOn(hl), brandInk: "#16131F", scA: rgba(hl, 0.17), scB: rgba(hl, 0.08) };
    }
    const duo = tone === "duo" && !grey;
    const c1 = hsl(h, S(clamp(Math.max(s, 0.72), 0.72, 0.9)), clamp(l, 0.4, 0.5)),
      c2 = duo ? hsl(h - 38, S(0.8), 0.25) : hsl(h + 18, S(0.82), 0.24);
    const hl = duo ? hsl(h + 180, S(0.9), yellowish ? 0.3 : 0.72) : yellowish ? "#16131F" : "#FFD84D";
    const dark = yellowish;
    return { bg: c2, p1: c1, p2: c2, p3: duo ? hsl(h + 24, S(0.85), 0.55) : hsl(h - 14, S(0.85), 0.56), accent: c1, onAccent: inkOn(c1), hl, onHl: inkOn(hl), ink: dark ? "#16131F" : "#FFFFFF", muted: dark ? "rgba(22,19,31,.78)" : "rgba(255,255,255,.86)", band: rgba(hsl(h + 18, S(0.8), 0.12), 0.55), btnBg: hl, btnInk: inkOn(hl), brandInk: dark ? "#16131F" : "#FFFFFF", ...onColour };
  }
  if (layout === "spotlight") {
    const acc = hsl(h, S(Math.max(s, 0.78)), clamp(l, 0.5, 0.6)),
      h2 = tone === "duo" && !grey ? h + 42 : h;
    return { bg: hsl(h2, S(0.45), 0.05), accent: acc, onAccent: inkOn(acc), accentGlow: rgba(acc, 0.55), accentDeep: hsl(h, S(0.7), 0.3), accentDeeper: hsl(h, S(0.7), 0.2), beam: rgba(hsl(h2, S(0.6), 0.55), 0.42), beam2: rgba(hsl(h2, S(0.6), 0.6), 0.12), floor: rgba(acc, 0.2), hl: acc };
  }
  if (layout === "panel") {
    const pan = hsl(h, S(clamp(s, 0.45, 0.75)), clamp(l, 0.28, 0.4));
    if (tone === "deep") {
      const p2 = hsl(h, S(Math.max(s, 0.6)), 0.42),
        hl = hsl(h, S(Math.max(s, 0.75)), 0.64);
      return { bg: hsl(h, S(0.35), 0.085), panel: p2, accent: hl, onAccent: inkOn(hl), hl, gridLine: "rgba(255,255,255,.06)", ink: "#FFFFFF", muted: "rgba(255,255,255,.72)", brandInk: "#FFFFFF", scB: rgba(hl, 0.08) };
    }
    return { bg: tone === "tint" ? hsl(h, S(0.45), 0.9) : hsl(h, S(0.3), 0.955), panel: pan, accent: pan, onAccent: inkOn(pan), hl: pan, gridLine: tone === "tint" ? "rgba(18,20,26,.07)" : "rgba(18,20,26,.055)", ink: "#12141a", muted: "#3c4150", brandInk: "#12141a", scB: rgba(pan, tone === "tint" ? 0.1 : 0.07) };
  }
  if (layout === "editorial") {
    const acc = hsl(h, S(Math.max(s, 0.65)), clamp(l, 0.48, 0.58));
    return { bg: "#0b0c10", accent: acc, onAccent: inkOn(acc), accentTint: hsl(h, S(0.6), 0.3), hl: acc, hlOnDark: hsl(h, S(Math.max(s, 0.75)), 0.7), emOnLight: hsl(h, S(Math.max(s, 0.7)), warm ? 0.34 : 0.42), deep: hsl(h, S(0.7), 0.13) };
  }
  // type
  if (tone === "deep") {
    const hl = grey ? "#FFE45C" : hsl(h, S(Math.max(s, 0.8)), 0.64),
      base = hsl(h, S(0.4), 0.08);
    return { bg: base, accent: hl, onAccent: inkOn(hl), accentLight: hsl(h, S(0.85), 0.32), accentDeep: hsl(h, S(0.5), 0.03), hl, hlOnDark: hl, ink: "#FFFFFF", muted: "rgba(255,255,255,.82)", btnBg: hl, btnInk: inkOn(hl), scB: rgba(hl, 0.08) };
  }
  if (tone === "light") {
    const ink = hsl(h, S(Math.max(s, 0.7)), warm ? 0.33 : clamp(l, 0.36, 0.44)),
      base = hsl(h, S(0.32), 0.95);
    return { bg: base, accent: ink, onAccent: inkOn(ink), accentLight: hsl(h, S(0.6), 0.86), accentDeep: hsl(h, S(0.2), 0.99), hl: ink, hlOnDark: ink, ink: "#15131D", muted: "rgba(21,19,29,.72)", btnBg: ink, btnInk: inkOn(ink), scB: rgba(ink, 0.07) };
  }
  const duo = tone === "duo" && !grey;
  const base = hsl(h, S(Math.max(s, 0.62)), clamp(l, 0.34, 0.44));
  return { bg: base, accent: base, onAccent: inkOn(base), accentLight: duo ? hsl(h + 55, S(0.85), 0.58) : hsl(h + 18, S(0.85), 0.6), accentDeep: duo ? hsl(h - 50, S(0.75), 0.2) : hsl(h - 10, S(0.7), 0.18), hl: "#FFE45C", hlOnDark: duo ? hsl(h + 180, S(0.9), 0.74) : warm ? "#FFFFFF" : "#FFE45C", ink: "#FFFFFF", muted: "rgba(255,255,255,.82)", btnBg: "#FFFFFF", btnInk: "#0b0c10", ...onColour };
}

/**
 * Promo scene: the colour of the words' side of the photo carries the grade under the words,
 * dark or light as the photo is; the words, highlight and button follow it.
 */
export function sceneColours(avg: string, accent: string, force?: "light" | "dark"): Palette {
  const [h0, s0] = toHsl(hexOk(avg) ? avg : "#101014");
  // The grade follows the photo, unless the brand's logo needs a light or a dark one.
  const dark = force ? force === "dark" : lum(hexOk(avg) ? avg : "#101014") < 0.32;
  const grade = dark ? hsl(h0, Math.min(s0, 0.45), 0.075) : hsl(h0, Math.min(s0, 0.3), 0.95);
  const ink = dark ? "#FFFFFF" : "#121318";
  const acc = hexOk(accent) ? accent : "#6D5BF5";
  const [ah, asat] = toHsl(acc);
  let al = toHsl(acc)[2];
  let hl = acc;
  for (let i = 0; i < 14 && contrast(lum(hl), lum(grade)) < 3.2; i++) {
    al = dark ? Math.min(0.9, al + 0.05) : Math.max(0.1, al - 0.05);
    hl = hsl(ah, asat, al);
  }
  const btn = contrast(lum(acc), lum(grade)) >= 2 ? acc : hl;
  return { behind: grade, s1: rgba(grade, 0.94), s2: rgba(grade, 0.66), s3: rgba(grade, 0), ink, brandInk: ink, muted: dark ? "rgba(255,255,255,.86)" : "rgba(18,19,24,.78)", hl, onHl: inkOn(hl), accent: btn, onAccent: inkOn(btn), btnBg: btn, btnInk: inkOn(btn), band: rgba(grade, 0.8), dark: dark ? "1" : "" };
}

// ------------------------------------------------------------------ the hero picture
/** Which shape the Gemini picture should have for a layout (feed posts, 4:5). */
export function heroAspect(layout: Layout): string {
  if (layout === "spotlight") return "1:1";
  if (layout === "panel") return "5:4";
  return "4:5";
}

// The quality bar: a paid flagship campaign, not a stock photo.
export const PREMIUM = [
  "Quality bar: the key visual of a flagship campaign by a top advertising agency with a five-figure production budget — the standard of Apple, Dyson or Aesop ads. Every pixel is deliberate.",
  "Camera: shot by a world-class commercial photographer on a medium-format camera (Hasselblad or Phase One), 90-120mm lens, f/8, tack-sharp from edge to edge, true perspective with no wide-angle distortion. For a digital product it may instead be a flawless photoreal 3D render of studio quality.",
  "Lighting: a designed studio setup — large soft key light, gentle fill, crisp rim light that outlines the subject, controlled clean reflections on glass and metal; no blown highlights, no muddy shadows.",
  "Set and styling: minimal, art-directed and perfectly clean; a refined palette built around the brand colour; premium materials (glass, brushed metal, matte ceramic, stone, soft fabric) only where they suit the business.",
  "Finish: rich, true colours, subtle depth, high-end retouching, natural micro-detail.",
  "Never: a stock-photo look, generic offices, desks or meeting rooms, random people, clutter, clip-art or cartoon CGI, plastic or waxy surfaces, warped or melted objects, bent devices, distorted hands, gibberish or fake text, noise, blur, low resolution.",
].join("\n");

// Every picture tells one believable moment: a viewer must never ask "why is that there?".
export const LOGIC = [
  "Logic: the picture shows one real, believable moment that makes sense for this post and this business. Everything in it belongs there and is used the right way, the way a real customer would use it (gloves on the hands, a supplement or shaker held after training and never while punching, equipment in its real place, food on a plate, a tool in the hand that uses it).",
  "Nothing random: no props, symbols or decorations that have nothing to do with the post (no hearts, stars, sparkles, ribbons, bows, gift boxes, balloons or confetti, unless the post is about exactly that), no stray objects, no duplicated, merged, floating or impossible objects, no second product the post is not about, no mixed seasons or places.",
].join("\n");

export const HERO_RULES = [
  "Composition: one clear main subject, centred and symmetrical, with equal empty space on its left and right; camera straight on at eye level or a gentle 3/4 view of at most 15 degrees; the subject stands upright, not tilted or lying at an angle.",
  "Visibility: bright, soft key light from the front so every part of the subject is clearly visible and well exposed (no murky shadows, no silhouette, no dim subject), plus a subtle rim light for depth; crisp focus on the whole subject; strong contrast between the subject and the background.",
  "The whole subject is inside the frame with a small even margin; nothing important is cut off or hidden.",
  "Screens and devices: the screen faces the viewer, is bright and clearly visible, and shows a clean, simple, modern interface made only of shapes, colour blocks and icons (no readable words).",
  "Clean, uncluttered background; at most one or two small props that support the subject and never compete with it.",
  "Photorealistic, high-end commercial photography. No text, letters, numbers, logos, watermarks, frames or UI overlays anywhere in the image. No famous people.",
  "Never invent branding: no brand name, logo, slogan or made-up label on any product, package, jar, bottle, box, bag, clothing, wall or sign. Any container or package is plain and unbranded, or better left out.",
  LOGIC,
].join("\n");

const FRAME_TEXT: Record<string, string> = { "1:1": "Square 1:1 frame.", "4:5": "Portrait 4:5 frame.", "5:4": "Landscape 5:4 frame." };

/** How each layout wants its hero from Gemini: where the subject sits, how big it is, what is behind it. */
export function heroPrompt({ layout, hero, accent = "", business = "", style = "", variant = 0 }: { layout: Layout; hero: string; accent?: string; business?: string; style?: string; variant?: number }) {
  const what = String(hero || "").slice(0, 400) + (variant ? `. Variation ${variant}: a clearly different angle, arrangement and light than an obvious first take` : "");
  const colour = /^#[0-9a-f]{6}$/i.test(accent) ? ` (${accent})` : "";
  const frame = FRAME_TEXT[heroAspect(layout)] ?? FRAME_TEXT["4:5"];
  const look = style ? `Brand look (from the brand's own website): ${style.slice(0, 600)}` : "";
  if (layout === "promo")
    return [
      `Key visual for a premium paid social ad${business ? " of a " + business : ""}: ${what}.`,
      frame,
      "Composition: the subject stands in the right 55% of the frame; the left 45% is calm, softly lit, out-of-focus background of the same place with no objects, no faces and no bright spots (the headline is set there). The light and colour of that calm side are even, so words read on it.",
      "Setting: one real, beautiful, art-directed location that suits the business and the brand look below (its colours in the light, the set and the clothes), photographed for this campaign: depth, atmosphere, motivated light, a background that falls softly out of focus. Never a plain studio backdrop, never a flat colour, never a white background, never a template or a collage.",
      "Subject: a person is shown from the thighs or the waist up, looking at the camera or naturally into the scene, holding or using the product; a product alone is big and hero-lit. It fills about 70-80% of the frame height.",
      "Casting (for a person): a beautiful, photogenic, charismatic model like the face of a national campaign — the age and style of this business's customers or staff, well-groomed, styled hair, a genuine expression, confident open posture, modern outfit that suits the brand. Beauty-campaign retouching with natural skin texture (real pores, no plastic or airbrushed skin), sparkling eyes, natural proportions, realistic hands with five fingers, the product held naturally.",
      look,
      HERO_RULES.replace(/^Composition:[^\n]*\n/, ""),
      PREMIUM,
    ]
      .filter(Boolean)
      .join("\n");
  if (layout === "spotlight")
    return [
      `Studio hero shot for an advertising poster${business ? " of " + business : ""}: ${what}.`,
      frame,
      "Scale: the subject is big — it fills about 70-80% of the frame height and is centred both ways. Do not leave empty space for a title: the title is added separately above this picture.",
      "Setting: no room or furniture — a seamless, very dark studio backdrop fading evenly to black towards all four edges (the picture is blended into a dark poster); a soft spotlight from above, a subtle coloured rim light" + colour + " and a soft reflection or glow under the subject.",
      look,
      HERO_RULES,
      PREMIUM,
    ]
      .filter(Boolean)
      .join("\n");
  if (layout === "panel")
    return [
      `Hero image for an advertising poster${business ? " of " + business : ""}: ${what}.`,
      frame,
      "Scale: one clear subject (a person waist-up, or a product) centred and facing the camera, filling about 65-75% of the frame height.",
      "Setting: no room, office or furniture — a seamless, plain, evenly lit studio backdrop in a soft tint of the brand colour" + colour + " or a light neutral tone, with a gentle shadow under the subject; bright and premium.",
      look,
      HERO_RULES,
      PREMIUM,
    ]
      .filter(Boolean)
      .join("\n");
  return [
    `Advertising photo for a social media post${business ? " of a " + business : ""}: ${what}.`,
    frame,
    "Scale: one clear focal subject filling at least half of the frame width, in the upper two thirds; the lower third stays calmer and darker so a title can sit on it.",
    "Editorial look like a premium lifestyle magazine: a real, beautiful, art-directed place that suits the business, natural light with a soft key, rich but true colours, shallow depth of field behind the subject.",
    look,
    HERO_RULES,
    PREMIUM,
  ]
    .filter(Boolean)
    .join("\n");
}

export const hostOf = (w: string) =>
  String(w || "")
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");

/** The grade a promo forces: light and deep tones set it, the others follow the photo. */
export const promoForce = (tone: string): "light" | "dark" | undefined => (tone === "light" ? "light" : tone === "deep" ? "dark" : undefined);
