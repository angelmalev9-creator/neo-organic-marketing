import "server-only";
import type { Channel } from "./types";
import { facebookPage, instagram } from "./meta";
import { youtube } from "./youtube";

export const CHANNELS: Record<string, Channel> = {
  facebook_page: facebookPage,
  instagram,
  youtube,
};
