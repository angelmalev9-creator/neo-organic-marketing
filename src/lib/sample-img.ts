// The landing's sample pictures are stored 1080 px wide. The page asks Vercel for the width it
// actually shows, so a phone does not have to hold dozens of full-size pictures in memory.
const SAMPLES_HOST = "https://tkrbqlpy6dasvct2.public.blob.vercel-storage.com/";

export type SampleWidth = 256 | 384 | 640 | 750 | 828 | 1080;

export const sized = (src: string, w: SampleWidth) =>
  src.startsWith(SAMPLES_HOST) ? `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75` : src;
