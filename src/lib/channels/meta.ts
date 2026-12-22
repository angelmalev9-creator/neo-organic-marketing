import "server-only";
import type { Channel, Stats } from "./types";
import { ChannelError, readJson } from "./types";

export const GRAPH_VERSION = process.env.META_GRAPH_VERSION ?? "v26.0";
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;

export const META_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
  "read_insights",
  "business_management",
  "instagram_basic",
  "instagram_content_publish",
  "instagram_manage_insights",
  "ads_management",
  "ads_read",
].join(",");

export function metaAuthUrl(redirectUri: string, state: string) {
  const u = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`);
  u.searchParams.set("client_id", process.env.META_APP_ID ?? "");
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("state", state);
  // Business apps can log in through a "Facebook Login for Business" configuration instead of a scope list.
  const configId = process.env.META_LOGIN_CONFIG_ID;
  if (configId) u.searchParams.set("config_id", configId);
  else u.searchParams.set("scope", META_SCOPES);
  u.searchParams.set("response_type", "code");
  return u.toString();
}

export async function metaExchangeCode(code: string, redirectUri: string) {
  const u = new URL(`${GRAPH}/oauth/access_token`);
  u.searchParams.set("client_id", process.env.META_APP_ID ?? "");
  u.searchParams.set("client_secret", process.env.META_APP_SECRET ?? "");
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("code", code);
  const short = await readJson(await fetch(u));
  const l = new URL(`${GRAPH}/oauth/access_token`);
  l.searchParams.set("grant_type", "fb_exchange_token");
  l.searchParams.set("client_id", process.env.META_APP_ID ?? "");
  l.searchParams.set("client_secret", process.env.META_APP_SECRET ?? "");
  l.searchParams.set("fb_exchange_token", short.access_token);
  const long = await readJson(await fetch(l));
  return {
    token: long.access_token as string,
    expiresAt: long.expires_in ? new Date(Date.now() + Number(long.expires_in) * 1000) : new Date(Date.now() + 60 * 86400_000),
  };
}

export type MetaPage = {
  id: string;
  name: string;
  access_token: string;
  link?: string;
  instagram_business_account?: { id: string; username?: string };
};

export async function metaListPages(userToken: string): Promise<MetaPage[]> {
  const u = new URL(`${GRAPH}/me/accounts`);
  u.searchParams.set("fields", "id,name,access_token,link,instagram_business_account{id,username}");
  u.searchParams.set("limit", "100");
  u.searchParams.set("access_token", userToken);
  const data = await readJson(await fetch(u));
  return (data.data ?? []) as MetaPage[];
}

async function graphGet(path: string, token: string, params: Record<string, string> = {}) {
  const u = new URL(`${GRAPH}/${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("access_token", token);
  return readJson(await fetch(u));
}

async function graphPost(base: string, path: string, token: string, params: Record<string, string>) {
  const body = new URLSearchParams({ ...params, access_token: token });
  return readJson(await fetch(`${base}/${path}`, { method: "POST", body }));
}

/** Facebook Page Reel: start upload session, upload from URL, publish once processed. */
export const facebookPage: Channel = {
  async publish({ conn, token }, item) {
    const start = await graphPost(GRAPH, `${conn.externalId}/video_reels`, token, { upload_phase: "start" });
    const videoId = String(start.video_id);
    const up = await fetch(`https://rupload.facebook.com/video-upload/${GRAPH_VERSION}/${videoId}`, {
      method: "POST",
      headers: { Authorization: `OAuth ${token}`, file_url: item.fileUrl },
    });
    await readJson(up);
    return { status: "processing", externalId: videoId, meta: { reelVideoId: videoId } };
  },
  async continue({ conn, token }, pub) {
    const videoId = String(pub.meta?.reelVideoId ?? "");
    if (!videoId) throw new ChannelError("Липсва видео за Reel.");
    const st = await graphGet(videoId, token, { fields: "status" });
    const s = st.status ?? {};
    const err = s.uploading_phase?.errors?.[0] ?? s.processing_phase?.errors?.[0];
    if (err || s.video_status === "error") throw new ChannelError(`Facebook не обработи видеото: ${err?.message ?? "грешка"}`);
    if (s.processing_phase?.status !== "complete" && s.video_status !== "ready") return null;
    await graphPost(GRAPH, `${conn.externalId}/video_reels`, token, {
      upload_phase: "finish",
      video_id: videoId,
      video_state: "PUBLISHED",
      description: pub.caption.slice(0, 2200),
    });
    return { status: "published", externalId: videoId, externalUrl: `https://www.facebook.com/reel/${videoId}` };
  },
  async stats({ token }, pub) {
    if (!pub.externalId) return {};
    let views: number | null = null;
    for (const metric of ["fb_reels_total_plays", "blue_reels_play_count", "total_video_views"]) {
      try {
        const ins = await graphGet(`${pub.externalId}/video_insights`, token, { metric, period: "lifetime" });
        const v = ins.data?.[0]?.values?.[0]?.value;
        if (v != null) {
          views = Number(v);
          break;
        }
      } catch {
        // metric not available for this video type or insights still processing
      }
    }
    const v = await graphGet(pub.externalId, token, {
      fields: "likes.summary(true).limit(0),comments.summary(true).limit(0)",
    }).catch(() => ({}) as Record<string, any>); // eslint-disable-line @typescript-eslint/no-explicit-any
    return {
      views,
      likes: v.likes?.summary?.total_count ?? null,
      comments: v.comments?.summary?.total_count ?? null,
    };
  },
};

/** Instagram Reel via a media container (two steps: create, then publish when processed). */
export const instagram: Channel = {
  async publish({ conn, token }, item, caption) {
    const data = await graphPost(GRAPH, `${conn.externalId}/media`, token, {
      media_type: "REELS",
      video_url: item.fileUrl,
      caption: caption.slice(0, 2200),
      share_to_feed: "true",
    });
    return { status: "processing", meta: { containerId: String(data.id) } };
  },
  async continue({ conn, token }, pub) {
    const containerId = String(pub.meta?.containerId ?? "");
    if (!containerId) throw new ChannelError("Липсва контейнер за Instagram.");
    const st = await graphGet(containerId, token, { fields: "status_code,status" });
    if (st.status_code === "ERROR" || st.status_code === "EXPIRED")
      throw new ChannelError(`Instagram не обработи видеото: ${st.status ?? st.status_code}`);
    if (st.status_code !== "FINISHED") return null;
    const pubRes = await graphPost(GRAPH, `${conn.externalId}/media_publish`, token, { creation_id: containerId });
    const mediaId = String(pubRes.id);
    let permalink: string | undefined;
    try {
      permalink = (await graphGet(mediaId, token, { fields: "permalink" })).permalink;
    } catch {}
    return { status: "published", externalId: mediaId, externalUrl: permalink };
  },
  async stats({ token }, pub) {
    if (!pub.externalId) return {};
    const m = await graphGet(pub.externalId, token, { fields: "like_count,comments_count" });
    let views: number | null = null;
    try {
      const ins = await graphGet(`${pub.externalId}/insights`, token, { metric: "views" });
      views = Number(ins.data?.[0]?.values?.[0]?.value ?? ins.data?.[0]?.total_value?.value ?? 0);
    } catch {}
    return { views, likes: m.like_count ?? null, comments: m.comments_count ?? null };
  },
};

// ---------- Photo posts from the monthly plan ----------

/** A photo post on a Facebook Page: the designed visual (public JPEG URL) with the post text. */
export async function publishFacebookPhoto(pageId: string, token: string, imageUrl: string, caption: string) {
  const data = await graphPost(GRAPH, `${pageId}/photos`, token, { url: imageUrl, caption: caption.slice(0, 5000), published: "true" });
  const postId = String(data.post_id ?? "");
  const photoId = String(data.id ?? "");
  return { id: postId || photoId, url: postId ? `https://www.facebook.com/${postId}` : `https://www.facebook.com/photo/?fbid=${photoId}` };
}

/**
 * How a photo post on the Page is doing. Each number is asked for on its own: when one is not
 * available (a missing permission, too few views), the others still arrive.
 */
export async function facebookPostStats(postId: string, token: string): Promise<Stats> {
  const summary = async (edge: string) => {
    try {
      const d = await graphGet(postId, token, { fields: `${edge}.summary(total_count).limit(0)` });
      const n = d[edge]?.summary?.total_count;
      return n == null ? null : Number(n);
    } catch {
      return null;
    }
  };
  const [likes, comments] = await Promise.all([summary("reactions"), summary("comments")]);
  let views: number | null = null;
  try {
    const ins = await graphGet(`${postId}/insights`, token, { metric: "post_media_view", period: "lifetime" });
    const v = ins.data?.[0]?.values?.[0]?.value ?? ins.data?.[0]?.total_value?.value;
    if (v != null) views = Number(v);
  } catch {}
  if (likes == null && comments == null && views == null) throw new ChannelError("Facebook не върна данни за публикацията.");
  return { likes, comments, views };
}

/** An Instagram feed post: a media container from the JPEG, published once Instagram has it. */
export async function publishInstagramImage(igUserId: string, token: string, imageUrl: string, caption: string) {
  const c = await graphPost(GRAPH, `${igUserId}/media`, token, { image_url: imageUrl, caption: caption.slice(0, 2200) });
  const containerId = String(c.id);
  for (let i = 0; i < 10; i++) {
    const st = await graphGet(containerId, token, { fields: "status_code,status" });
    if (st.status_code === "FINISHED") break;
    if (st.status_code === "ERROR" || st.status_code === "EXPIRED") throw new ChannelError(`Instagram не прие снимката: ${st.status ?? st.status_code}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  const pub = await graphPost(GRAPH, `${igUserId}/media_publish`, token, { creation_id: containerId });
  const mediaId = String(pub.id);
  let url = "";
  try {
    url = (await graphGet(mediaId, token, { fields: "permalink" })).permalink ?? "";
  } catch {}
  return { id: mediaId, url };
}

// ---------- Ads: automatic boost of a published Facebook video ----------

export async function metaAdAccounts(userToken: string) {
  const data = await graphGet("me/adaccounts", userToken, { fields: "account_id,name,currency,account_status", limit: "50" });
  return ((data.data ?? []) as { account_id: string; name: string; currency: string; account_status: number }[])
    .filter((a) => a.account_status === 1)
    .map((a) => ({ id: a.account_id, name: a.name, currency: a.currency }));
}

async function findInterests(userToken: string, keywords: string[]) {
  const found = new Map<string, string>();
  for (const q of keywords.slice(0, 6)) {
    try {
      const r = await graphGet("search", userToken, { type: "adinterest", q, limit: "3" });
      for (const i of (r.data ?? []) as { id: string; name: string }[]) found.set(i.id, i.name);
    } catch {}
    if (found.size >= 10) break;
  }
  return [...found].slice(0, 10).map(([id, name]) => ({ id, name }));
}

export type BoostSettings = {
  adAccountId: string;
  dailyBudget: number; // major currency units
  days: number;
  country: string;
  ageMin: number;
  ageMax: number;
  keywords: string[];
  link: string;
};

/** Creates an engagement campaign that shows the video to people in the niche (ThruPlay optimisation). */
export async function boostVideo(userToken: string, pageId: string, videoId: string, message: string, title: string, s: BoostSettings) {
  const act = `act_${s.adAccountId.replace(/^act_/, "")}`;
  const name = `NOM · ${title}`.slice(0, 100);
  const interests = await findInterests(userToken, s.keywords);
  const now = new Date();
  const campaign = await graphPost(GRAPH, `${act}/campaigns`, userToken, {
    name,
    objective: "OUTCOME_ENGAGEMENT",
    status: "ACTIVE",
    special_ad_categories: "[]",
    is_adset_budget_sharing_enabled: "false",
  });
  const targeting: Record<string, unknown> = {
    geo_locations: { countries: [s.country.toUpperCase()] },
    age_min: Math.max(18, s.ageMin),
    age_max: Math.min(65, s.ageMax),
    publisher_platforms: ["facebook", "instagram"],
    targeting_automation: { advantage_audience: 1 },
  };
  if (interests.length) targeting.flexible_spec = [{ interests }];
  const adset = await graphPost(GRAPH, `${act}/adsets`, userToken, {
    name,
    campaign_id: String(campaign.id),
    daily_budget: String(Math.round(s.dailyBudget * 100)),
    billing_event: "IMPRESSIONS",
    optimization_goal: "THRUPLAY",
    bid_strategy: "LOWEST_COST_WITHOUT_CAP",
    start_time: now.toISOString(),
    end_time: new Date(now.getTime() + Math.max(1, s.days) * 86400_000).toISOString(),
    targeting: JSON.stringify(targeting),
    status: "ACTIVE",
  });
  const pic = await graphGet(videoId, userToken, { fields: "picture" }).catch(() => ({}) as Record<string, any>); // eslint-disable-line @typescript-eslint/no-explicit-any
  const videoData: Record<string, unknown> = {
    video_id: videoId,
    message: message.slice(0, 2000),
    call_to_action: { type: "LEARN_MORE", value: { link: s.link } },
  };
  if (pic.picture) videoData.image_url = pic.picture;
  const creative = await graphPost(GRAPH, `${act}/adcreatives`, userToken, {
    name,
    object_story_spec: JSON.stringify({ page_id: pageId, video_data: videoData }),
  });
  const ad = await graphPost(GRAPH, `${act}/ads`, userToken, {
    name,
    adset_id: String(adset.id),
    creative: JSON.stringify({ creative_id: String(creative.id) }),
    status: "ACTIVE",
  });
  return {
    campaignId: String(campaign.id),
    adsetId: String(adset.id),
    adId: String(ad.id),
    interests: interests.map((i) => i.name),
  };
}
