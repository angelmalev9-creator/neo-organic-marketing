import { Badge } from "./ui";

export function StatusBadge({ status, url, error }: { status: string; url?: string | null; error?: string | null }) {
  if (status === "published")
    return url ? (
      <a href={url} target="_blank" rel="noreferrer"><Badge tone="green">публикувано ↗</Badge></a>
    ) : (
      <Badge tone="green">публикувано</Badge>
    );
  if (status === "processing") return <Badge tone="blue">обработва се</Badge>;
  if (status === "failed") return <span title={error ?? ""}><Badge tone="red">грешка</Badge></span>;
  return <Badge>{status}</Badge>;
}
