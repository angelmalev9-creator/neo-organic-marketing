export const CHANNEL_LABELS: Record<string, string> = {
  facebook_page: "Facebook страница",
  instagram: "Instagram Reels",
  youtube: "YouTube",
  telegram: "Telegram",
  discourse: "Форум (Discourse)",
};

/** Default repeat cooldown per channel (hours). null = post each video only once there. */
export const DEFAULT_COOLDOWN: Record<string, number | null> = {
  facebook_page: 0,
  instagram: 24,
  youtube: null,
  telegram: 0,
  discourse: null,
};
