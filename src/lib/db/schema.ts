import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  real,
  boolean,
  jsonb,
  bigint,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Analysis = {
  summary: string;
  audience: { segment: string; description: string }[];
  problems: string[];
  objections: { objection: string; answer: string }[];
  trends: { trend: string; why: string; source?: string }[];
  keywords: string[];
  tone: string;
  contentIdeas: string[];
};

/** What NEO learned about the brand from its website: used for every post and visual. */
export type BrandKit = {
  industry: string;
  phone: string;
  email: string;
  city: string;
  accent: string;
  palette: { primary: string; accent: string; dark: string; light: string };
  style: string; // English, for the image model
  avoid: string; // English
  offers: string[];
  pillars: string[];
  cta: string;
  logo: string;
  // the cleaned logo used on visuals (see lib/design/logo.ts); logoChecked: when it was last looked for
  logoInfo?: { url: string; kind: "png" | "svg" | "jpeg"; aspect: number; hist: number[]; single: boolean; hue: number | null; plate?: boolean; own?: boolean } | null;
  logoChecked?: string;
  images: string[];
  scannedAt: string;
};

export const businesses = pgTable("businesses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  websiteUrl: text("website_url").notNull().default(""),
  language: text("language").notNull().default("bg"),
  timezone: text("timezone").notNull().default("Europe/Sofia"),
  analysis: jsonb("analysis").$type<Analysis | null>(),
  analysisStatus: text("analysis_status").notNull().default("none"), // none | running | done | failed
  analysisError: text("analysis_error"),
  analyzedAt: timestamp("analyzed_at", { withTimezone: true }),
  // Meta ads (automatic boost of new Facebook videos)
  metaUserTokenEnc: text("meta_user_token_enc"),
  metaUserTokenExpiresAt: timestamp("meta_user_token_expires_at", { withTimezone: true }),
  adAccounts: jsonb("ad_accounts").$type<{ id: string; name: string; currency: string }[]>().notNull().default([]),
  adAccountId: text("ad_account_id"),
  boostEnabled: boolean("boost_enabled").notNull().default(false),
  boostDailyBudget: real("boost_daily_budget").notNull().default(3),
  boostDays: integer("boost_days").notNull().default(3),
  boostCountry: text("boost_country").notNull().default("BG"),
  boostAgeMin: integer("boost_age_min").notNull().default(21),
  boostAgeMax: integer("boost_age_max").notNull().default(60),
  // own community group promoted from every post
  groupUrl: text("group_url").notNull().default(""),
  ctaText: text("cta_text").notNull().default("👉 Влез в нашата група:"),
  appendCta: boolean("append_cta").notNull().default(true),
  adLinkTarget: text("ad_link_target").notNull().default("site"), // site | group
  // email newsletter
  newsletterEnabled: boolean("newsletter_enabled").notNull().default(false),
  newsletterWeekday: integer("newsletter_weekday").notNull().default(2), // 0=Sun … 6=Sat
  newsletterHour: integer("newsletter_hour").notNull().default(10),
  lastNewsletterAt: timestamp("last_newsletter_at", { withTimezone: true }),
  // monthly plan of posts with designed visuals, published automatically
  brand: jsonb("brand").$type<BrandKit | null>(),
  planActive: boolean("plan_active").notNull().default(false),
  planPostsPerWeek: integer("plan_posts_per_week").notNull().default(4),
  planTime: text("plan_time").notNull().default("10:00"),
  // connection ids to publish to; empty = every enabled Facebook Page and Instagram account
  planNetworks: jsonb("plan_networks").$type<string[]>().notNull().default([]),
  planAutoApprove: boolean("plan_auto_approve").notNull().default(false),
  planVideosPerWeek: integer("plan_videos_per_week").notNull().default(1),
  planStatus: text("plan_status").notNull().default("none"), // none | running | done | failed
  planError: text("plan_error"),
  planStartedAt: timestamp("plan_started_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const folders = pgTable("folders", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contentItems = pgTable(
  "content_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    folderId: uuid("folder_id").notNull().references(() => folders.id, { onDelete: "cascade" }),
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    fileUrl: text("file_url").notNull(),
    filePath: text("file_path").notNull(),
    mimeType: text("mime_type").notNull().default("video/mp4"),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull().default(0),
    caption: text("caption").notNull().default(""),
    // schedule
    scheduleMode: text("schedule_mode").notNull().default("per_day"), // per_day | interval
    perDay: integer("per_day").notNull().default(3),
    intervalHours: real("interval_hours").notNull().default(3),
    windowStart: integer("window_start").notNull().default(9), // local hour 0-23
    windowEnd: integer("window_end").notNull().default(22), // local hour 1-24
    active: boolean("active").notNull().default(false),
    nextRunAt: timestamp("next_run_at", { withTimezone: true }),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("content_items_next_run_idx").on(t.active, t.nextRunAt)],
);

export const connections = pgTable("connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  // facebook_page | instagram | youtube | gmail (older rows may still say telegram or discourse; they are not used)
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  url: text("url").notNull().default(""),
  externalId: text("external_id").notNull().default(""),
  accessTokenEnc: text("access_token_enc"),
  refreshTokenEnc: text("refresh_token_enc"),
  tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
  meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
  // null = post each video only once on this channel
  repeatCooldownHours: real("repeat_cooldown_hours"),
  enabled: boolean("enabled").notNull().default(true),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const itemTargets = pgTable(
  "item_targets",
  {
    itemId: uuid("item_id").notNull().references(() => contentItems.id, { onDelete: "cascade" }),
    connectionId: uuid("connection_id").notNull().references(() => connections.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.connectionId] })],
);

export const publications = pgTable(
  "publications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    itemId: uuid("item_id").notNull().references(() => contentItems.id, { onDelete: "cascade" }),
    connectionId: uuid("connection_id").notNull().references(() => connections.id, { onDelete: "cascade" }),
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    // processing | published | failed | skipped
    status: text("status").notNull(),
    caption: text("caption").notNull().default(""),
    externalId: text("external_id"),
    externalUrl: text("external_url"),
    meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
    error: text("error"),
    views: integer("views"),
    likes: integer("likes"),
    comments: integer("comments"),
    statsUpdatedAt: timestamp("stats_updated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    index("publications_item_conn_idx").on(t.itemId, t.connectionId),
    index("publications_business_idx").on(t.businessId, t.createdAt),
  ],
);

export const generatedPosts = pgTable("generated_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  hook: text("hook").notNull(),
  body: text("body").notNull(),
  hashtags: text("hashtags").notNull().default(""),
  angle: text("angle").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const forumSuggestions = pgTable("forum_suggestions", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  url: text("url").notNull(),
  signupUrl: text("signup_url").notNull().default(""),
  platform: text("platform").notNull().default("other"), // discourse | telegram | reddit | other
  language: text("language").notNull().default(""),
  reason: text("reason").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull().default(""),
    source: text("source").notNull().default("import"), // import | signup
    subscribed: boolean("subscribed").notNull().default(true),
    unsubscribeToken: text("unsubscribe_token").notNull(),
    lastNewsletterId: uuid("last_newsletter_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("contacts_business_email_idx").on(t.businessId, t.email)],
);

export const newsletters = pgTable("newsletters", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  status: text("status").notNull().default("sending"), // sending | sent | failed
  sentCount: integer("sent_count").notNull().default(0),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export type PlanResult = {
  status: "published" | "failed";
  kind: string;
  name: string;
  id?: string;
  url?: string;
  error?: string;
  at: string;
  // What the network counted, and when it was last asked.
  likes?: number | null;
  comments?: number | null;
  views?: number | null;
  statsAt?: string;
};

export const planPosts = pgTable(
  "plan_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    // draft | approved | publishing | published | failed | skipped
    status: text("status").notNull().default("draft"),
    topic: text("topic").notNull().default(""),
    pillar: text("pillar").notNull().default(""),
    caption: text("caption").notNull().default(""),
    imageIdea: text("image_idea").notNull().default(""),
    // image (a 4:5 visual) | video (a Reel with voice-over and captions)
    format: text("format").notNull().default("image"),
    videoUrl: text("video_url"),
    design: jsonb("design").$type<Record<string, unknown> | null>(),
    // pending | running | done | failed
    visualStatus: text("visual_status").notNull().default("pending"),
    visualError: text("visual_error"),
    visualAttempts: integer("visual_attempts").notNull().default(0),
    visualStartedAt: timestamp("visual_started_at", { withTimezone: true }),
    heroUrl: text("hero_url"),
    imageUrl: text("image_url"),
    networks: jsonb("networks").$type<string[]>().notNull().default(["facebook", "instagram"]),
    results: jsonb("results").$type<Record<string, PlanResult>>().notNull().default({}),
    error: text("error"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("plan_posts_business_idx").on(t.businessId, t.scheduledAt), index("plan_posts_due_idx").on(t.status, t.scheduledAt)],
);

/** A business's subscription as Stripe last reported it. Test and live ones are kept apart by `livemode`. */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: text("id").primaryKey(), // sub_…
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    livemode: boolean("livemode").notNull().default(false),
    customerId: text("customer_id").notNull().default(""),
    // basic | daily (lib/plans.ts)
    plan: text("plan").notNull(),
    // Stripe's own status: trialing | active | past_due | unpaid | canceled | incomplete | …
    status: text("status").notNull(),
    periodStart: timestamp("period_start", { withTimezone: true }),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    // Set when the owner has cancelled: the plan runs until then.
    cancelAt: timestamp("cancel_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("subscriptions_business_idx").on(t.businessId, t.livemode), index("subscriptions_user_idx").on(t.userId, t.livemode)],
);

/** What the app has created in the Stripe account behind a key: prices, customer portal, webhook. */
export const billingSetup = pgTable("billing_setup", {
  key: text("key").primaryKey(),
  livemode: boolean("livemode").notNull().default(false),
  prices: jsonb("prices").$type<Record<string, string>>().notNull().default({}),
  portalId: text("portal_id").notNull().default(""),
  webhookId: text("webhook_id").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** The platform's own settings, encrypted (lib/crypto.ts). */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  valueEnc: text("value_enc").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type PlanPost = typeof planPosts.$inferSelect;
export type Business = typeof businesses.$inferSelect;
export type Folder = typeof folders.$inferSelect;
export type ContentItem = typeof contentItems.$inferSelect;
export type Connection = typeof connections.$inferSelect;
export type Publication = typeof publications.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type Newsletter = typeof newsletters.$inferSelect;
