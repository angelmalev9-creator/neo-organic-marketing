import "server-only";

// Reads a business's public website the way NEO's brand kit does, without a browser: the home
// page and its stylesheets give the colours the site uses (buttons, links, backgrounds, theme
// colour), the contact phone, the title and description, the logo and the main photos.

export type MeasuredColour = { hex: string; roles: string[]; weight: number };
export type SiteScan = {
  url: string;
  title: string;
  description: string;
  phones: string[];
  emails: string[];
  themeColor: string;
  colours: MeasuredColour[];
  logo: string;
  logos: { url?: string; svg?: string }[];
  images: string[];
  text: string;
};

const UA = "Mozilla/5.0 (compatible; NeoOrganicMarketing/1.0; +https://neo-organic-marketing.vercel.app)";

/** Only public web addresses: never this server's own network. */
function publicUrl(url: string) {
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) throw new Error("Само http(s) адреси.");
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.includes(":"))
    throw new Error("Адресът не е публичен сайт.");
  return u.href;
}

async function get(url: string, max = 900_000): Promise<string> {
  url = publicUrl(url);
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,text/css,*/*" }, redirect: "follow", signal: AbortSignal.timeout(12_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const text = await r.text();
  return text.slice(0, max);
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const attr = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return decode(m ? (m[1] ?? m[2] ?? m[3] ?? "") : "");
};
const abs = (u: string, base: string) => {
  try {
    const x = new URL(u, base);
    return x.protocol === "https:" || x.protocol === "http:" ? x.href : "";
  } catch {
    return "";
  }
};

const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
function toHex(raw: string): string {
  const s = raw.trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return "#" + [...m[1]].map((c) => c + c).join("");
  m = s.match(/^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/);
  if (m) return "#" + m[1];
  m = s.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] ? (m[4].endsWith("%") ? Number(m[4].slice(0, -1)) / 100 : Number(m[4])) : 1;
    if (a < 0.6) return "";
    return "#" + hex2(Number(m[1])) + hex2(Number(m[2])) + hex2(Number(m[3]));
  }
  return "";
}

/** Colours declared in CSS, weighted by where they are used (buttons and links count most). */
function cssColours(css: string, out: Map<string, MeasuredColour>, weight = 1) {
  const add = (hex: string, role: string, w: number) => {
    if (!hex) return;
    const o = out.get(hex) ?? { hex, roles: [], weight: 0 };
    if (!o.roles.includes(role)) o.roles.push(role);
    o.weight += w;
    out.set(hex, o);
  };
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").split("}");
  for (const rule of rules.slice(0, 6000)) {
    const [sel = "", body = ""] = rule.split("{");
    if (!body) continue;
    const selector = sel.toLowerCase();
    const role = /btn|button|cta|\.wp-block-button|add_to_cart|primary/.test(selector)
      ? "buttons"
      : /(^|[\s,])a([\s:,.[]|$)|link|nav/.test(selector)
        ? "links"
        : /header|footer|hero|banner|section|body|html/.test(selector)
          ? "backgrounds"
          : "other";
    const w = role === "buttons" ? 6 : role === "links" ? 3 : role === "backgrounds" ? 2 : 1;
    for (const decl of body.split(";")) {
      const [prop = "", ...rest] = decl.split(":");
      const p = prop.trim().toLowerCase();
      const value = rest.join(":");
      if (p.startsWith("--")) {
        // Theme variables (--primary, --wp--preset--color--accent …) name the brand colours.
        const named = /primary|accent|brand|main|theme|button|secondary/.test(p);
        for (const c of value.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? []) add(toHex(c), named ? "theme" : "other", (named ? 5 : 0.5) * weight);
        continue;
      }
      if (!/^(color|background|background-color|border-color|fill|border)$/.test(p)) continue;
      for (const c of value.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? []) {
        const r = p === "color" && role === "other" ? "text" : role;
        add(toHex(c), r, w * weight);
      }
    }
  }
}

const textOf = (html: string) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();

export async function scanSite(url: string): Promise<SiteScan> {
  const html = await get(url);
  const base = url;
  const head = html.slice(0, 200_000);
  const metas = head.match(/<meta\b[^>]*>/gi) ?? [];
  const meta = (name: string) => {
    const t = metas.find((m) => new RegExp(`(name|property)\\s*=\\s*["']${name}["']`, "i").test(m));
    return t ? attr(t, "content") : "";
  };
  const title = decode((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ?? [])[1] ?? "").replace(/\s+/g, " ").trim();
  const description = meta("description") || meta("og:description");
  const themeColor = toHex(meta("theme-color"));

  const colours = new Map<string, MeasuredColour>();
  for (const block of html.match(/<style[^>]*>[\s\S]*?<\/style>/gi) ?? []) cssColours(block.replace(/<\/?style[^>]*>/gi, ""), colours, 1);
  for (const tag of (html.match(/<[a-z][^>]*\sstyle\s*=\s*["'][^"']*["'][^>]*>/gi) ?? []).slice(0, 400)) {
    const isBtn = /btn|button|cta/i.test(tag) || /^<(button|a)\b/i.test(tag);
    cssColours(`${isBtn ? ".btn" : "x"}{${attr(tag, "style")}}`, colours, 1);
  }
  const sheets = (html.match(/<link\b[^>]*>/gi) ?? [])
    .filter((l) => /rel\s*=\s*["']?stylesheet/i.test(l))
    .map((l) => abs(attr(l, "href"), base))
    .filter(Boolean)
    // the site's own theme first; big framework and plugin files say little about the brand
    .sort((a, b) => Number(/theme|style|main|app|custom/i.test(b)) - Number(/theme|style|main|app|custom/i.test(a)))
    .slice(0, 4);
  await Promise.all(
    sheets.map(async (s) => {
      try {
        cssColours(await get(s, 600_000), colours, /bootstrap|fontawesome|font-awesome|elementor-icons|woocommerce-layout|dashicons/i.test(s) ? 0.3 : 1);
      } catch {}
    }),
  );
  if (themeColor) {
    const o = colours.get(themeColor) ?? { hex: themeColor, roles: [], weight: 0 };
    o.roles.push("theme");
    o.weight += 50;
    colours.set(themeColor, o);
  }

  const phones = [
    ...new Set(
      [...html.matchAll(/href\s*=\s*["']tel:([^"']+)["']/gi)]
        .map((m) => decode(m[1]).replace(/%20/g, " ").trim())
        .filter((p) => p.replace(/\D/g, "").length >= 7),
    ),
  ].slice(0, 3);
  const emails = [...new Set([...html.matchAll(/href\s*=\s*["']mailto:([^"'?]+)/gi)].map((m) => decode(m[1]).trim()))].slice(0, 2);

  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const imgSrc = (t: string) => attr(t, "src") || attr(t, "data-src") || (attr(t, "srcset").split(",")[0] ?? "").trim().split(" ")[0];
  const logoTag = imgs.find((t) => /logo/i.test(attr(t, "class") + " " + attr(t, "alt") + " " + attr(t, "src") + " " + attr(t, "id")));
  const icon = (html.match(/<link\b[^>]*rel\s*=\s*["'][^"']*apple-touch-icon[^"']*["'][^>]*>/i) ?? [])[0];
  const logo = abs(logoTag ? imgSrc(logoTag) : icon ? attr(icon, "href") : "", base);

  // The brand's logo, best source first: what the site declares (schema.org), the header logo
  // image, an inline SVG logo, an image inside the logo link, the touch icon.
  const logos: { url?: string; svg?: string }[] = [];
  const pushUrl = (u: string) => {
    const a = abs(u, base);
    if (a && !a.startsWith("data:") && !logos.some((l) => l.url === a)) logos.push({ url: a });
  };
  for (const block of html.match(/<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) ?? []) {
    try {
      const found: string[] = [];
      const walk = (v: unknown, depth = 0) => {
        if (!v || typeof v !== "object" || depth > 6) return;
        for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
          if (k === "logo") {
            if (typeof x === "string") found.push(x);
            else if (x && typeof x === "object") {
              const o = x as Record<string, unknown>;
              if (typeof o.url === "string") found.push(o.url);
              else if (typeof o.contentUrl === "string") found.push(o.contentUrl);
            }
          } else walk(x, depth + 1);
        }
      };
      walk(JSON.parse(block.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "")));
      found.forEach(pushUrl);
    } catch {}
  }
  if (logoTag) pushUrl(imgSrc(logoTag));
  const svgLogo = html.match(/(class|id)\s*=\s*["'][^"']*logo[^"']*["'][^>]*>[\s\S]{0,500}?(<svg[\s\S]*?<\/svg>)/i);
  if (svgLogo && svgLogo[2].length < 200_000) logos.push({ svg: svgLogo[2] });
  for (const a of (html.match(/<a\b[^>]*(class|id)\s*=\s*["'][^"']*(logo|brand)[^"']*["'][^>]*>[\s\S]{0,800}?<\/a>/gi) ?? []).slice(0, 3)) {
    const t = a.match(/<img\b[^>]*>/i)?.[0];
    if (t) pushUrl(imgSrc(t));
  }
  pushUrl(meta("og:logo"));
  if (icon) pushUrl(attr(icon, "href"));
  const images = [
    abs(meta("og:image"), base),
    ...imgs
      .filter((t) => t !== logoTag && !/logo|icon|avatar|sprite|pixel|tracking|\.svg/i.test(t))
      .map((t) => abs(imgSrc(t), base)),
  ]
    .filter((u) => u && !u.startsWith("data:"))
    .filter((u, i, a) => a.indexOf(u) === i)
    .slice(0, 8);

  return {
    url,
    title,
    description,
    phones,
    emails,
    themeColor,
    colours: [...colours.values()].sort((a, b) => b.weight - a.weight).slice(0, 14),
    logo,
    logos,
    images,
    text: textOf(html).slice(0, 6000),
  };
}

const lumOf = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255]
    .map((c) => {
      c /= 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    })
    .reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
};
const satOf = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  const r = n >> 16,
    g = (n >> 8) & 255,
    b = n & 255;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  return mx === 0 ? 0 : (mx - mn) / mx;
};

/** A palette from the measurements alone: the most used colourful button or theme colour. */
export function guessPalette(scan: Pick<SiteScan, "colours">) {
  const cols = scan.colours;
  const colourful = cols.filter((c) => satOf(c.hex) > 0.35 && lumOf(c.hex) > 0.03 && lumOf(c.hex) < 0.8);
  const pick = colourful.find((c) => c.roles.includes("buttons")) || colourful.find((c) => c.roles.includes("theme")) || colourful.find((c) => c.roles.includes("links")) || colourful[0];
  const dark = cols.filter((c) => lumOf(c.hex) < 0.08).sort((a, b) => b.weight - a.weight)[0];
  const light = cols.filter((c) => lumOf(c.hex) > 0.85).sort((a, b) => b.weight - a.weight)[0];
  return { primary: pick?.hex || "", accent: pick?.hex || "", dark: dark?.hex || "", light: light?.hex || "" };
}
