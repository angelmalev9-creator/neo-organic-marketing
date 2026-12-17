export const CHANNEL_LABELS: Record<string, string> = {
  facebook_page: "Facebook страница",
  instagram: "Instagram Reels",
  youtube: "YouTube",
  gmail: "Gmail",
};

/** Channels that publish videos (Gmail is used for the newsletter only). */
export const PUBLISH_KINDS = ["facebook_page", "instagram", "youtube"];

/** Default repeat cooldown per channel (hours). null = post each video only once there. */
export const DEFAULT_COOLDOWN: Record<string, number | null> = {
  facebook_page: 0,
  instagram: 24,
  youtube: null,
};
