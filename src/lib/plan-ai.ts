import "server-only";
import { z } from "zod";
import type { Analysis, BrandKit } from "./db/schema";
import { AnalysisSchema, generate, jsonSchemaFor, research, structure, textOf } from "./ai";
import { guessPalette, scanSite, type SiteScan } from "./site-scan";
import { POST_LAYOUTS, type PosterBrief } from "./design/style";
import { findLogo, type LogoAsset } from "./design/logo";

// The AI side of the monthly plan, after NEO (neo-workflows): it learns the business from its
// website, writes a month of posts in the brand's voice, art-directs every post's visual and
// checks the painted picture before it goes on a poster.

const HEX = /^#[0-9a-f]{6}$/i;
const clip = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// ------------------------------------------------------------------ learning the business
const LearnSchema = z.object({
  analysis: AnalysisSchema,
  brand: z.object({
    industry: z.string().describe("What the business is, in 1-4 words in the business language, e.g. 'Пекарна', 'Дентална клиника', 'Онлайн магазин за протеини'"),
    phone: z.string().describe("The main contact phone exactly as the website shows it, or empty"),
    email: z.string().describe("The contact email from the website, or empty"),
    city: z.string().describe("City or area it serves, or empty"),
    primary: z.string().describe("The main brand colour #RRGGBB (logo, header, buttons), chosen ONLY from the measured colours"),
    accent: z.string().describe("The colour for highlights and buttons in designs #RRGGBB: the brand colour that stands out best (usually the buttons), chosen ONLY from the measured colours"),
    dark: z.string().describe("The dark colour of the site #RRGGBB, or empty"),
    light: z.string().describe("The light background colour of the site #RRGGBB, or empty"),
    style: z.string().describe("In English, 2-4 sentences for an image model: the brand's visual identity as the website shows it — mood, colours, photography style (light, lens, setting), materials, how the products look, the kind of people, the design feel. Concrete, no marketing words."),
    avoid: z.string().describe("In English, one short sentence: what pictures for this brand must not show"),
    offers: z.array(z.string()).describe("The concrete products and services the business sells (up to 12), with prices only when the site states them, always in euro (€): if the site shows only leva, convert at the fixed rate 1 € = 1.95583 BGN"),
    pillars: z.array(z.string()).describe("4-6 content pillars for this brand's social posts, in the business language (e.g. 'Продуктите ни отблизо', 'Съвети от бранша', 'Зад кулисите', 'Отговори на въпроси')"),
    cta: z.string().describe("The most natural call to action for this business, 2-3 words in the business language (e.g. 'Запази час', 'Поръчай сега')"),
  }),
});

function measuredList(scan: SiteScan) {
  return scan.colours.map((c) => `${c.hex} (${c.roles.join(", ")}; weight ${Math.round(c.weight)})`).join("\n") || "none measured";
}

/** Learns the business: its site, market, customers, voice and look. */
export async function learnBusiness(websiteUrl: string, name: string, language: string): Promise<{ analysis: Analysis; brand: BrandKit; logo: LogoAsset | null }> {
  let scan: SiteScan | null = null;
  try {
    scan = await scanSite(websiteUrl);
  } catch {
    scan = null;
  }
  const today = new Date().toISOString().slice(0, 10);
  const notes = await research(
    `Today is ${today}. You are a senior organic-marketing strategist and art director.
Study the business "${name}" at ${websiteUrl}. Read the website (home page and the most relevant product/service/pricing/contact pages).
Then search the web for what is happening right now in this niche (in the business's market and language: ${language}).

Report, with specifics drawn from what you read:
1. What the business sells, to whom, price level, unique angle. List the concrete products and services (with prices only where the site shows them).
2. 3-5 customer segments and what each wants.
3. The most common problems these customers have.
4. The main reasons people hesitate or don't buy (objections), and how to answer each.
5. 5-8 current trends, news or discussions in the niche from the last few months, each with the full URL of its source page written out.
6. Keywords and phrases customers actually use.
7. The brand's tone of voice.
8. 10 concrete organic content ideas (posts) that address the problems and objections.
9. The brand's visual identity as the website shows it: colours, photography style, mood, materials, how the products, place or people look.
10. Contact phone, email and the city or area it serves, exactly as the site shows them.
11. 4-6 content pillars that suit this brand's Facebook and Instagram posts.`,
  );
  const site = scan
    ? `\n\nMeasured from the website's code:\nTitle: ${scan.title}\nDescription: ${scan.description}\nPhones on the site: ${scan.phones.join(", ") || "none"}\nEmails: ${scan.emails.join(", ") || "none"}\nColours measured on the site (hex, where used, weight):\n${measuredList(scan)}\nText of the home page (excerpt): ${scan.text.slice(0, 2500)}`
    : "";
  const out = await structure(
    LearnSchema,
    `Turn this research into the JSON structure. Write all text values in the language with code "${language}", except "style" and "avoid", which are in English. Keep source URLs as they are.
For the colours use only colours from the measured list when there is one (never invent colours); accent is the colour that stands out best, usually the buttons. Phone and email only as the site shows them; otherwise empty.`,
    notes + site,
  );
  const guess = scan ? guessPalette(scan) : { primary: "", accent: "", dark: "", light: "" };
  const hex = (v: string, d: string) => (HEX.test(v.trim()) ? v.trim().toLowerCase() : d);
  const b = out.brand;
  const accent = hex(b.accent, hex(b.primary, guess.accent || "#2f6fed"));
  const brand: BrandKit = {
    industry: clip(b.industry, 60),
    phone: clip(b.phone || scan?.phones[0] || "", 30),
    email: clip(b.email || scan?.emails[0] || "", 80),
    city: clip(b.city, 60),
    accent,
    palette: { primary: hex(b.primary, guess.primary || accent), accent, dark: hex(b.dark, guess.dark), light: hex(b.light, guess.light) },
    style: clip(b.style, 700),
    avoid: clip(b.avoid, 240),
    offers: b.offers.map((o) => clip(o, 120)).filter(Boolean).slice(0, 12),
    pillars: b.pillars.map((o) => clip(o, 60)).filter(Boolean).slice(0, 6),
    cta: clip(b.cta, 30),
    logo: scan?.logo ?? "",
    images: scan?.images ?? [],
    scannedAt: new Date().toISOString(),
  };
  const logo = scan ? await findLogo(scan.logos).catch(() => null) : null;
  return { analysis: out.analysis, brand, logo };
}

export function brandText(name: string, website: string, analysis: Analysis | null, brand: BrandKit | null) {
  return [
    `Бранд: ${clip(name, 120)}`,
    brand?.industry && `Сфера: ${brand.industry}`,
    website && `Сайт: ${clip(website, 200)}`,
    brand?.city && `Град: ${brand.city}`,
    analysis?.summary && `Какво предлага: ${clip(analysis.summary, 900)}`,
    brand?.offers.length && `Продукти и услуги: ${brand.offers.join("; ")}`,
    analysis?.audience.length && `Аудитория: ${analysis.audience.map((a) => `${a.segment} — ${a.description}`).join("; ").slice(0, 700)}`,
    analysis?.problems.length && `Проблеми на клиентите: ${analysis.problems.join("; ").slice(0, 600)}`,
    analysis?.objections.length && `Възражения и отговори: ${analysis.objections.map((o) => `${o.objection} → ${o.answer}`).join("; ").slice(0, 800)}`,
    analysis?.trends.length && `Актуално в нишата: ${analysis.trends.map((t) => t.trend).join("; ").slice(0, 500)}`,
    analysis?.tone && `Тон: ${clip(analysis.tone, 300)}`,
    brand?.pillars.length && `Стълбове на съдържанието: ${brand.pillars.join("; ")}`,
    (brand?.phone || brand?.email) && `Контакт (само за призив към действие): ${[brand?.phone && "тел. " + brand.phone, brand?.email].filter(Boolean).join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n");
}

// ------------------------------------------------------------------ the month of posts
const PlanSchema = z.object({
  posts: z.array(
    z.object({
      topic: z.string().describe("Short topic of the post (3-8 words)"),
      pillar: z.string().describe("Which content pillar it belongs to"),
      text: z.string().describe("The finished post text, ready to publish"),
      image_idea: z.string().describe("A short idea for the picture, in the post's language: one concrete, beautiful scene from the topic, the main subject first, no brand names, no text in the frame"),
    }),
  ),
});
export type PlannedPost = { topic: string; pillar: string; caption: string; imageIdea: string };

const LANG: Record<string, string> = { bg: "български", en: "английски", ro: "румънски", el: "гръцки", de: "немски", ru: "руски" };

export async function writeMonthlyPlan(opts: {
  name: string;
  website: string;
  language: string;
  timezone: string;
  analysis: Analysis | null;
  brand: BrandKit | null;
  slots: Date[];
  instagram: boolean;
  recent: string[];
  rejected: string[];
  /** What worked with the page's own followers, with its numbers; and what did not. */
  best?: string[];
  weak?: string[];
}): Promise<PlannedPost[]> {
  const fmt = new Intl.DateTimeFormat("bg-BG", { timeZone: opts.timezone, weekday: "long", day: "numeric", month: "long" });
  const lang = LANG[opts.language] ?? opts.language;
  const instructions = `Ти си социалният редактор на NEO. Пишеш готови за публикуване постове за Facebook${opts.instagram ? " и Instagram" : ""} от името на бранда — целият план за следващия месец.
Най-важното: всеки пост е за бизнеса на бранда, такъв, какъвто е описан в профила му — неговите продукти и услуги, оферти, предимства, екип, клиенти, начин на работа и полезни съвети от неговия бранш, които водят към него. Никакви общи теми (дом, уют, природа, мотивация, празници, лайфстайл), които не са свързани с това, което брандът предлага: след всеки пост читателят трябва да знае какво предлага брандът и защо да го потърси.
Правила: оригинален текст; без измислени факти, цени, промоции, отзиви или обещания, които не са в контекста на бранда; цените са само в евро (€) — от 1 януари 2026 г. България е в еврозоната, никога не пиши „лв.“ или „лева“ (ако сайтът дава цена само в лева, превърни я по фиксирания курс 1 € = 1,95583 лв. и закръгли до стотинка); без чужди марки; всеки пост е различен по тема и начало; естествен език (${lang}); умерено емоджита; до 3-4 подходящи хаштага в края.
${opts.instagram ? "Текстът трябва да работи и като Instagram надпис (без линкове в текста)." : ""}
Всеки текст: силна кратка първа фраза, едно конкретно полезно послание и кратък призив към действие. До 350–400 знака с хаштаговете, без пълнеж, без AI клишета, без повтаряне на името на бранда, до едно уместно емоджи. Не измисляй линкове, цени или обещания.
Месецът е план, а не случайни постове: редувай стълбовете на съдържанието и вида публикация — конкретен продукт или услуга, полезен съвет от бранша, отговор на често възражение, как работим / зад кулисите, въпрос към аудиторията, оферта само ако брандът реално има такава. Съобрази се със сезона, датите и актуалното в нишата.
Върни точно ${opts.slots.length} поста, по един за всяка дата, в същия ред.`;
  const best = opts.best ?? [];
  const weak = opts.weak ?? [];
  const learned = best.length
    ? `\n\nКакво работи при тази страница (реални числа от нейните последователи). Намери общото между силните постове — тема, ъгъл, начало, дължина, вид — и около половината от новия месец пиши в тази посока, но с нови теми и нови думи; другата половина пробвай различни неща:\n${best.map((r) => "- " + clip(r, 420)).join("\n")}${weak.length ? `\nПо-слабо се приеха — не повтаряй подхода им:\n${weak.map((r) => "- " + clip(r, 260)).join("\n")}` : ""}`
    : "";
  const input = `${brandText(opts.name, opts.website, opts.analysis, opts.brand)}${learned}

Дати на публикациите:
${opts.slots.map((s, i) => `${i + 1}. ${fmt.format(s)}`).join("\n")}
${opts.recent.length ? `\nСкорошни постове — не ги повтаряй:\n${opts.recent.map((r) => "- " + clip(r, 240)).join("\n")}` : ""}
${opts.rejected.length ? `\nПостове, които собственикът ОТХВЪРЛИ — не пиши подобни:\n${opts.rejected.map((r) => "- " + clip(r, 200)).join("\n")}` : ""}`;
  const out = await structure(PlanSchema, instructions, input);
  return out.posts
    .map((p) => ({ topic: clip(p.topic, 120), pillar: clip(p.pillar, 60), caption: String(p.text ?? "").trim().slice(0, 2000), imageIdea: clip(p.image_idea, 300) }))
    .filter((p) => p.caption.length >= 20)
    .slice(0, opts.slots.length);
}

/** One more post in the direction of a strong one: same kind of idea, a new topic and new words. */
export async function writeSimilarPost(opts: {
  name: string;
  website: string;
  language: string;
  timezone: string;
  analysis: Analysis | null;
  brand: BrandKit | null;
  at: Date;
  like: string;
  recent: string[];
}): Promise<PlannedPost> {
  const lang = LANG[opts.language] ?? opts.language;
  const day = new Intl.DateTimeFormat("bg-BG", { timeZone: opts.timezone, weekday: "long", day: "numeric", month: "long" }).format(opts.at);
  const instructions = `Ти си социалният редактор на NEO. Един пост на бранда се хареса на последователите му. Напиши още един в същата посока: същият вид идея, ъгъл, тон и дължина, но с друга конкретна тема от работата на бранда, друго начало и други думи.
Правила: само факти от контекста на бранда — без измислени цени, промоции, отзиви или обещания; цените са само в евро (€), никога „лв.“ или „лева“; без чужди марки; естествен език (${lang}); до 350–400 знака с 3-4 подходящи хаштага в края; най-много едно емоджи; без линкове; без повтаряне на името на бранда.
Върни точно един пост.`;
  const input = `${brandText(opts.name, opts.website, opts.analysis, opts.brand)}

Силният пост:
${clip(opts.like, 1600)}

Дата на новия: ${day}${opts.recent.length ? `\n\nВече планирани и публикувани — не ги повтаряй:\n${opts.recent.map((r) => "- " + clip(r, 200)).join("\n")}` : ""}`;
  const out = await structure(PlanSchema, instructions, input);
  const p = out.posts[0];
  const caption = String(p?.text ?? "").trim().slice(0, 2000);
  if (caption.length < 20) throw new Error("AI не върна публикация. Опитайте пак.");
  return { topic: clip(p.topic, 120), pillar: clip(p.pillar, 60), caption, imageIdea: clip(p.image_idea, 300) };
}

// ------------------------------------------------------------------ the art director
const BriefSchema = z.object({
  layout: z
    .enum(POST_LAYOUTS)
    .describe(
      "promo: the bold paid-social flyer — a photographed scene in the brand's own style with a person or product on one side, a big uppercase headline, 2-3 benefit points, an offer badge when the post states an offer, the button (offers, services, launches, anything that sells). spotlight: dark stage, one product or dish lit in the centre, big title, an offer badge (promotions, products, food, launches). panel: light page, the subject in a rounded brand-colour panel, number chips (services, clinics, studios, teams, apps, B2B). editorial: one full-bleed photo with the title on it (places, food, events, lifestyle, before/after). type: no photo, colour and big words (tips, announcements, quotes, numbers).",
    ),
  kicker: z.string().describe('Label of 1-3 words ("Ново", "Само този месец", "Съвет") or empty'),
  headline: z.string().describe("The message in 2-6 words in the post's language; put *stars* around the 1-2 words to show in the brand colour"),
  sub: z.string().describe("One short line (up to 12 words) with the key detail, or empty"),
  points: z.array(z.string()).describe("promo: 2-3 concrete benefits of 2-4 words each, shown as a checklist; otherwise empty"),
  badge: z
    .object({ top: z.string(), value: z.string(), bottom: z.string() })
    .describe('Only when the post states a concrete discount or price: top ("до", "от", "само"), value ("−30%", "19,90 €"), bottom ("отстъпка", "на човек"); otherwise all empty. Prices are always in euro (€), never лв.'),
  chips: z.array(z.object({ value: z.string(), label: z.string() })).describe('At most 2, only numbers the post or the brand really states: value with its unit ("15 мин", "4,9★", "24/7") and a label of 1-3 words that reads after it ("на линия", "в Google")'),
  cta: z.string().describe('Button of 2-3 words ("Запази час", "Поръчай сега")'),
  tagline: z.string().describe("panel only: a short closing line (up to 6 words) with one *star* word, or empty"),
  hero: z
    .string()
    .describe(
      "In English, written like an art director's brief for a premium campaign: ONE big, concrete subject of the hero picture — its exact look, materials and colours — fully visible, upright and facing the camera, in one believable moment that shows exactly what the post is about (who, where, doing what), with only the things that belong there, each used the right way. Never props or symbols that mean nothing for the post. promo: by default a beautiful, photogenic person who is the happy customer or the staff (fictional, not famous; age, look, hair, outfit that suits the brand) waist-up, holding or using the product, in one real place that suits the brand (describe the place and its light); only the product itself when the product is the whole point. Never describe a brand name, logo or label on anything. spotlight and panel: a studio product shot with no room, office, desk or people around it; editorial: one beautiful real place that suits the business. For an app, software or online service: a sleek modern smartphone or laptop with the bright screen facing the viewer. No text, no logos, no real people.",
    ),
});

export async function posterBrief(opts: { brandName: string; industry: string; website: string; phone: string; post: { caption: string; imageIdea: string }; avoid?: string; recentLayouts?: string[] }): Promise<PosterBrief> {
  const first = opts.post.caption.split(/[.!?]\s/)[0] || "";
  const fallback: PosterBrief = { layout: "", headline: first.split(" ").slice(0, 6).join(" ").replace(/[,:;–-]+$/, ""), sub: "", cta: "", hero: clip(opts.post.imageIdea || first, 300) };
  const recent = opts.recentLayouts?.length
    ? ` Последните визии на бранда бяха: ${opts.recentLayouts.slice(0, 3).join(", ")}. Всяка визия трябва да изглежда различно: избери друго оформление от последното, ако и друго пасва на поста, и друг кадър за героя.`
    : "";
  const instructions =
    "Ти си арт директорът на NEO: правиш рекламната визия на публикацията като дизайнер от агенция. Избери оформление според бизнеса и поста, напиши кратките думи за визията на езика на публикацията и опиши на английски героя на снимката. Само факти от публикацията и бранда: никакви измислени отстъпки, цени, числа или отзиви; ако няма оферта, значката е празна; ако няма числа, няма чипове. Без емоджи и хаштагове. Цените са само в евро (€) — от 1 януари 2026 г. България е в еврозоната; никога не пиши „лв.“ или „лева“. Никога не описвай измислена опаковка, етикет или продукт с името или логото на бранда. Визията трябва да е логична: всяка дума, число и всеки предмет на снимката имат смисъл за точно тази публикация; героят прави това, за което е постът, и използва нещата правилно; никакви случайни предмети и украси." +
    (opts.avoid ? ` Предишната визия беше „${opts.avoid}“: избери друго оформление и друг кадър.` : "") +
    recent;
  const input = `Бранд: ${clip(opts.brandName || "без име", 80)}${opts.industry ? " — " + clip(opts.industry, 120) : ""}${opts.website ? " (" + clip(opts.website, 80) + ")" : ""}${opts.phone ? ", тел. " + clip(opts.phone, 30) : ""}

Публикация:
${clip(opts.post.caption, 1600)}${opts.post.imageIdea ? "\n\nИдея за снимка: " + clip(opts.post.imageIdea, 300) : ""}`;
  try {
    const b = await structure(BriefSchema, instructions, input);
    if (!b.headline) return fallback;
    return { ...b, badge: b.badge?.value ? b.badge : null, hero: clip(b.hero || fallback.hero, 400) };
  } catch {
    return fallback;
  }
}

// ------------------------------------------------------------------ the quality editor
const ReviewSchema = z.object({
  logic: z.number().int().min(0).max(10).describe("10: everything makes sense for the post; 7: only details nobody notices; below 7: something a viewer will notice as illogical or pointless"),
  problems: z.array(z.string()).describe("In English, short and concrete: each illogical or pointless thing in the picture (empty when none)"),
});
export const HERO_LOGIC_OK = 7;

/** NEO's quality editor looks at every painted picture before it goes on a poster. */
export async function reviewHero(post: { caption: string }, hero: string, image: { data: Buffer; mime: string }) {
  const instructions = `Ти си редакторът по качество в NEO и проверяваш снимка за реклама, преди да влезе във визията на публикация. Търсиш всичко нелогично или безсмислено, което зрителят ще забележи:
- предмети, които нямат връзка с публикацията или нямат място там;
- неща, използвани неправилно или в невъзможна ситуация (ръкавици не на ръцете, храна без чиния, екипировка на грешно място);
- украси и символи без смисъл (сърца, звезди, искри, панделки, подаръци, балони, конфети), освен ако публикацията е точно за това;
- измислени надписи, лога, етикети или името на бранда върху предмети;
- лога, водни знаци, адреси на сайтове или имена на други фирми и магазини;
- сгрешени ръце, пръсти, лица или тела; слети, удвоени или висящи във въздуха предмети.`;
  try {
    const res = await generate({
      contents: [
        {
          role: "user",
          parts: [
            { text: `${instructions}\n\nПубликация:\n${clip(post.caption, 1200)}\n\nКакво трябва да показва снимката: ${clip(hero, 400) || "—"}` },
            { inlineData: { mimeType: image.mime, data: image.data.toString("base64") } },
          ],
        },
      ],
      config: { responseMimeType: "application/json", responseJsonSchema: jsonSchemaFor(ReviewSchema) },
    });
    const r = ReviewSchema.safeParse(JSON.parse(textOf(res)));
    if (!r.success) return null;
    return { logic: r.data.logic, problems: r.data.problems.map((p) => clip(p, 160)).filter(Boolean).slice(0, 6) };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ the Reel director
const ReelSchema = z.object({
  scenes: z
    .array(
      z.object({
        voice: z.string().describe("What the voice-over says in this scene, in the post's language: one natural spoken sentence of 6-16 words. The first scene is the hook that stops the scroll."),
        visual: z.string().describe("In English, an art director's brief for this scene's vertical 9:16 photo: one concrete, believable moment that shows what the voice says, the subject big and clearly lit, a real place that suits the business. No text, no logos, no real people."),
      }),
    )
    .describe("4-5 scenes that tell one short story: hook, the problem or desire, how the business solves it, proof or detail, the invitation"),
  cta: z.string().describe("The end card's button: 2-3 words in the post's language (\"Запази час\", \"Поръчай сега\")"),
  headline: z.string().describe("The end card's line: 2-5 words in the post's language"),
});
export type ReelScript = z.infer<typeof ReelSchema>;

/** A 15-25 second Reel for a post: scenes with voice-over lines and picture briefs. */
export async function writeReelScript(opts: { brandName: string; industry: string; caption: string; language: string }): Promise<ReelScript> {
  const lang = LANG[opts.language] ?? opts.language;
  const instructions = `Ти си режисьорът на Reels в NEO. Правиш кратко вертикално видео (15–25 секунди) по публикацията: 4–5 сцени, всяка с едно изречение глас зад кадър (естествен говорим ${lang}, без емоджи и хаштагове) и кадър, който показва точно това. Първото изречение е кука, която спира скролването. Последното кани към действие. Само факти от публикацията и бранда: без измислени цени, отстъпки, отзиви или обещания; цените са само в евро (€). Кадрите са логични: героят прави това, за което е сцената, и използва нещата правилно; никакви случайни предмети, надписи или лога.`;
  const input = `Бранд: ${clip(opts.brandName, 80)}${opts.industry ? " — " + clip(opts.industry, 120) : ""}\n\nПубликация:\n${clip(opts.caption, 1600)}`;
  const out = await structure(ReelSchema, instructions, input);
  return { ...out, scenes: out.scenes.filter((s) => s.voice.trim() && s.visual.trim()).slice(0, 5) };
}
