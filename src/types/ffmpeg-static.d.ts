// ffmpeg-static exports the path of the ffmpeg binary it installs (null on unsupported systems).
declare module "ffmpeg-static" {
  const path: string | null;
  export default path;
}
