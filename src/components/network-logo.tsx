// The networks' own logos (Simple Icons glyphs, served by their CDN) on their brand colours,
// the way the apps show them, for connect buttons and connected accounts.
const NETWORKS: Record<string, { slug: string; glyph: string; bg: string; ring?: boolean; label: string }> = {
  facebook_page: { slug: "facebook", glyph: "white", bg: "#0866FF", label: "Facebook" },
  facebook: { slug: "facebook", glyph: "white", bg: "#0866FF", label: "Facebook" },
  instagram: { slug: "instagram", glyph: "white", bg: "linear-gradient(45deg,#FEDA75 0%,#FA7E1E 25%,#D62976 50%,#962FBF 75%,#4F5BD5 100%)", label: "Instagram" },
  youtube: { slug: "youtube", glyph: "FF0000", bg: "#FFFFFF", ring: true, label: "YouTube" },
  telegram: { slug: "telegram", glyph: "white", bg: "#26A5E4", label: "Telegram" },
  discourse: { slug: "discourse", glyph: "000000", bg: "#FFFFFF", ring: true, label: "Discourse" },
  gmail: { slug: "gmail", glyph: "EA4335", bg: "#FFFFFF", ring: true, label: "Gmail" },
};

export function networkLabel(kind: string) {
  return NETWORKS[kind]?.label ?? kind;
}

export function NetworkLogo({ kind, size = 40, className = "" }: { kind: string; size?: number; className?: string }) {
  const n = NETWORKS[kind];
  if (!n) return <span className={`inline-block rounded-xl bg-canvas ${className}`} style={{ width: size, height: size }} />;
  return (
    <span
      className={`inline-grid shrink-0 place-items-center ${n.ring ? "ring-1 ring-black/10" : ""} ${className}`}
      style={{ width: size, height: size, borderRadius: size * 0.28, background: n.bg }}
      title={n.label}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://cdn.simpleicons.org/${n.slug}/${n.glyph}`} alt={n.label} width={Math.round(size * 0.56)} height={Math.round(size * 0.56)} />
    </span>
  );
}
