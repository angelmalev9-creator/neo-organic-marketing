import "server-only";
import type { Channel } from "./types";
import { facebookPage, instagram } from "./meta";
import { youtube } from "./youtube";
import { telegram } from "./telegram";
import { discourse } from "./discourse";

export const CHANNELS: Record<string, Channel> = {
  facebook_page: facebookPage,
  instagram,
  youtube,
  telegram,
  discourse,
};
