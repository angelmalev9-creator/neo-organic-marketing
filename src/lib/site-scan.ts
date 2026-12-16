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
  /** How the logo candidates ranked (for checking the logo choice). */
  logoRanks: { url?: string; svg?: boolean; score: number }[];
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

async function get(url: string, max = 900_000, timeout = 12_000): Promise<string> {
  url = publicUrl(url);
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,text/css,*/*" }, redirect: "follow", signal: AbortSignal.timeout(timeout) });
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
  const logoTag = imgs.find((t) => /logo|лого/i.test(attr(t, "class") + " " + attr(t, "alt") + " " + attr(t, "src") + " " + attr(t, "id")));

  // The brand's logo the way a person would copy it: the image that stands at the top left of
  // the header (or in the footer) on the site's pages, links home and says "logo"; never the
  // favicon. A few more pages are read to see which image repeats.
  const more = await Promise.all(
    internalLinks(html, base)
      .slice(0, 3)
      .map((u) => get(u, 400_000, 6_000).then((h) => ({ html: h, url: u })).catch(() => null)),
  );
  const pages = [{ html, url: base }, ...more.filter((p): p is { html: string; url: string } => !!p)];
  const brandWords = brandWordsOf(base, title);
  const ranked = rankLogos(pages, brandWords);
  const declared: { url: string; score: number }[] = [];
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
      for (const f of found) declared.push({ url: abs(f, base), score: /favicon|cropped-|site-?icon/i.test(f) ? 1 : 6 });
    } catch {}
  }
  if (meta("og:logo")) declared.push({ url: abs(meta("og:logo"), base), score: 5 });
  const ogImage = meta("og:image");
  if (ogImage && /logo|лого/i.test(safeDecode(ogImage))) declared.push({ url: abs(ogImage, base), score: 4 });
  const icon = (html.match(/<link\b[^>]*rel\s*=\s*["'][^"']*apple-touch-icon[^"']*["'][^>]*>/i) ?? [])[0];
  if (icon) declared.push({ url: abs(attr(icon, "href"), base), score: 0.5 });
  for (const d of declared) {
    if (!d.url || d.url.startsWith("data:")) continue;
    const have = ranked.find((r) => r.url === d.url);
    if (have) have.score += 2;
    else ranked.push({ url: d.url, score: d.score });
  }
  ranked.sort((a, b) => b.score - a.score);
  const logos: { url?: string; svg?: string }[] = ranked.slice(0, 8).map((r) => (r.svg ? { svg: r.svg } : { url: r.url }));
  const logo = ranked.find((r) => r.url)?.url ?? "";
  const images = [
    abs(meta("og:image"), base),
    ...imgs
      .filter((t) => t !== logoTag && !/logo|лого|icon|avatar|sprite|pixel|tracking|\.svg/i.test(t))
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
    logoRanks: ranked.slice(0, 12).map((r) => ({ url: r.url, svg: !!r.svg, score: Math.round(r.score * 10) / 10 })),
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

// ------------------------------------------------------------------ logo
/** Same-site pages linked from the home page's menu (a few, to see which image repeats). */
function internalLinks(html: string, base: string) {
  const host = new URL(base).hostname.replace(/^www\./, "");
  const out: string[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["']/gi)) {
    const u = abs(decode(m[1]), base);
    if (!u) continue;
    const x = new URL(u);
    if (x.hostname.replace(/^www\./, "") !== host || x.pathname === "/" || x.pathname === new URL(base).pathname) continue;
    if (/\.(pdf|jpe?g|png|webp|gif|svg|zip|docx?|xlsx?)$/i.test(x.pathname) || /cart|basket|checkout|account|login|wp-admin|wp-json|feed|количка|вход/i.test(x.pathname)) continue;
    const clean = x.origin + x.pathname;
    if (!out.includes(clean)) out.push(clean);
    if (out.length >= 8) break;
  }
  return out;
}

/** Words the brand goes by: the site's own name (kickbox from kickbox.bg) and the title's first word. */
function brandWordsOf(base: string, title: string) {
  const host = new URL(base).hostname.replace(/^www\./, "").split(".")[0];
  const words = [host, ...host.split(/[-_]/), (title.split(/[\s|–—:-]+/)[0] ?? "")].map((w) => w.toLowerCase()).filter((w) => w.length >= 3);
  return [...new Set(words)];
}

type Ranked = { url?: string; svg?: string; score: number };
const BAD = /favicon|apple-touch|site-?icon|cropped-|sprite|flag|\blang|payment|visa|master-?card|maestro|american-?express|amex|paypal|stripe|epay|borica|cart|basket|search|avatar|user|profile|facebook|instagram|youtube|tiktok|linkedin|twitter|pinterest|viber|whatsapp|telegram|messenger|google|badge|seal|trust|arrow|close|menu|burger|hamburger|loader|spinner|placeholder|pixel|banner|slider|hero|award|partner|sponsor|app-?store|google-?play|qr/i;
const LOGOISH = /logo|лого|brand|site-title|custom-logo|navbar-brand/i;
// Other companies' marks that sit in headers and footers (networks, payments, couriers, stores).
const OTHERS = /viber|facebook|\bfb[-_.]|instagram|youtube|tiktok|linked-?in|linkedln|twitter|pinterest|whatsapp|telegram|messenger|google|apple-?pay|app-?store|google-?play|visa|master-?card|maestro|american-?express|amex|paypal|stripe|epay|borica|econt|speedy|dhl|fedex|trustpilot|tripadvisor|booking/i;
/** A link to the site's home page (also its language home, like /bg/). */
function isHome(href: string, home: string) {
  if (!href) return false;
  try {
    const u = new URL(href);
    return u.hostname.replace(/^www\./, "") === new URL(home).hostname.replace(/^www\./, "") && /^\/?((bg|en|index\.\w+)\/?)?$/i.test(u.pathname);
  } catch {
    return false;
  }
}

/**
 * Ranks the images that could be the logo: in the header (or the footer), the first one at the
 * top left, inside the link home, called "logo", named after the brand, and on page after page.
 */
function rankLogos(pages: { html: string; url: string }[], brandWords: string[]): Ranked[] {
  const all = new Map<string, { r: Ranked; pages: Set<number>; best: number; header: boolean; footer: boolean }>();
  pages.forEach((page, pi) => {
    const { html, url } = page;
    const home = new URL(url).origin;
    const zones = zonesOf(html);
    const imgs = [...html.matchAll(/<img\b[^>]*>/gi)];
    let firstInHeader = true;
    for (const m of imgs) {
      const tag = m[0];
      const at = m.index ?? 0;
      const zone = zones.header.some(([a, b]) => at >= a && at <= b) ? "header" : zones.footer.some(([a, b]) => at >= a && at <= b) ? "footer" : at < zones.top ? "top" : "";
      if (!zone) continue;
      const src = bestSrc(tag, url);
      if (!src) continue;
      const before = html.slice(Math.max(0, at - 600), at);
      const link = openLink(before);
      const href = link ? abs(attr(link, "href"), url) : "";
      const homeLink = isHome(href, home);
      // The image's own words, and the classes of the boxes right around it.
      const near = before.slice(-250);
      const words = `${attr(tag, "class")} ${attr(tag, "id")} ${attr(tag, "alt")} ${safeDecode(src.split("/").pop() ?? "")} ${(near.match(/class\s*=\s*["'][^"']*["']/gi) ?? []).slice(-2).join(" ")} ${attr(link, "class")}`;
      const logoish = LOGOISH.test(words);
      let score = zone === "header" ? 6 : zone === "footer" ? 4 : 2;
      if (homeLink) score += 5;
      if (logoish) score += 5;
      if (brandWords.some((w) => words.toLowerCase().includes(w))) score += 3;
      if (zone === "header" && firstInHeader) score += 2;
      // Another company's mark (a network, a payment, a courier) is never the brand's logo.
      const own = `${attr(tag, "class")} ${attr(tag, "id")} ${attr(tag, "alt")} ${safeDecode(src.split("/").pop() ?? "")}`.toLowerCase();
      const other = own.match(OTHERS)?.[0];
      if (other && !brandWords.some((w) => w.includes(other) || other.includes(w))) score -= 14;
      if (!logoish && BAD.test(words)) score -= 8;
      else if (/favicon|apple-touch|site-?icon/i.test(words)) score -= 8;
      const w = Number(attr(tag, "width")) || 0,
        h = Number(attr(tag, "height")) || 0;
      if (w && h && Math.max(w, h) <= 40) score -= 6;
      if (zone === "header") firstInHeader = false;
      add(src.startsWith("data:image/svg") ? { svg: svgOfDataUri(src), score } : { url: src, score }, pi, score, zone);
    }
    // An inline SVG logo: inside the link home or a "logo" box in the header or footer.
    for (const m of html.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)) {
      const at = m.index ?? 0;
      const zone = zones.header.some(([a, b]) => at >= a && at <= b) ? "header" : zones.footer.some(([a, b]) => at >= a && at <= b) ? "footer" : "";
      if (!zone || m[0].length > 200_000 || m[0].length < 200) continue;
      const before = html.slice(Math.max(0, at - 600), at);
      const link = openLink(before);
      const href = link ? abs(attr(link, "href"), url) : "";
      const homeLink = isHome(href, home);
      const logoish = LOGOISH.test((before.match(/(class|id)\s*=\s*["'][^"']*["']/gi) ?? []).slice(-3).join(" "));
      if (!homeLink && !logoish) continue;
      const score = (zone === "header" ? 6 : 4) + (homeLink ? 5 : 0) + (logoish ? 5 : 0);
      add({ svg: m[0], score }, pi, score, zone);
    }
  });
  function add(r: Ranked, page: number, score: number, zone: string) {
    const key = r.url ?? `svg:${(r.svg ?? "").replace(/\s+/g, " ").slice(0, 400)}`;
    const e = all.get(key) ?? { r, pages: new Set<number>(), best: -99, header: false, footer: false };
    e.pages.add(page);
    e.best = Math.max(e.best, score);
    if (zone === "header") e.header = true;
    if (zone === "footer") e.footer = true;
    all.set(key, e);
  }
  return [...all.values()]
    .map((e) => ({ ...e.r, score: e.best + 2 * (e.pages.size - 1) + (e.header && e.footer ? 3 : 0), best: e.best }))
    // A photo near the top is never taken for the logo: it needs a logo's signs (the header's
    // first image, the link home, "logo" in its name or the brand's name).
    .filter((r) => r.best >= 8)
    .map(({ best: _best, ...r }) => r);
}

/** Where the header and footer are (as ranges of the HTML), and where the top of the page ends. */
function zonesOf(html: string) {
  const header: [number, number][] = [];
  const footer: [number, number][] = [];
  for (const m of html.matchAll(/<header\b[\s\S]*?<\/header>/gi)) header.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
  for (const m of html.matchAll(/<(?:div|section|nav)\b[^>]*(?:class|id)\s*=\s*["'][^"']*\b(?:site-header|header|masthead|navbar|top-?bar|main-nav|elementor-location-header|ast-header|nav-bar)\b[^"']*["']/gi))
    header.push([m.index ?? 0, (m.index ?? 0) + 20_000]);
  for (const m of html.matchAll(/<footer\b[\s\S]*?<\/footer>/gi)) footer.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
  for (const m of html.matchAll(/<(?:div|section)\b[^>]*(?:class|id)\s*=\s*["'][^"']*\b(?:site-footer|footer|elementor-location-footer|colophon)\b[^"']*["']/gi))
    footer.push([m.index ?? 0, (m.index ?? 0) + 40_000]);
  const body = html.search(/<body\b/i);
  return { header, footer, top: Math.max(0, body) + Math.round((html.length - Math.max(0, body)) * 0.12) };
}

/** The link an image sits in, when its <a> is still open just before it. */
function openLink(before: string) {
  const i = before.toLowerCase().lastIndexOf("<a ");
  if (i < 0 || before.toLowerCase().indexOf("</a>", i) >= 0) return "";
  return before.slice(i).match(/^<a\b[^>]*>/i)?.[0] ?? "";
}

/** The largest version of an image: the widest in its srcset, else its (lazy-loaded) source. */
function bestSrc(tag: string, base: string) {
  let best = "",
    bestW = 0;
  for (const set of [attr(tag, "srcset"), attr(tag, "data-srcset"), attr(tag, "data-lazy-srcset")]) {
    for (const part of set.split(",")) {
      const [u, d = ""] = part.trim().split(/\s+/);
      const w = parseFloat(d) * (d.endsWith("x") ? 1000 : 1) || 1;
      if (u && w > bestW) {
        best = u;
        bestW = w;
      }
    }
  }
  const src = best || attr(tag, "data-src") || attr(tag, "data-lazy-src") || attr(tag, "data-original") || attr(tag, "src");
  if (src.startsWith("data:image/svg")) return src;
  if (src.startsWith("data:")) return "";
  return abs(src, base);
}

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function svgOfDataUri(uri: string) {
  const [head, body = ""] = uri.split(",", 2);
  try {
    return /;base64/i.test(head) ? Buffer.from(body, "base64").toString("utf8") : decodeURIComponent(body);
  } catch {
    return "";
  }
}
