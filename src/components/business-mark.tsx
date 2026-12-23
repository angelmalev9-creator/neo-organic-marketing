/** A business's own logo in a small square, or its first letter on its colour. */
export function BusinessMark({ name, logoUrl, accent, size = 32 }: { name: string; logoUrl?: string | null; accent?: string | null; size?: number }) {
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.24) };
  if (logoUrl)
    return (
      <span className="grid shrink-0 place-items-center overflow-hidden border border-edge bg-white" style={box}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoUrl} alt="" className="h-[80%] w-[80%] object-contain" />
      </span>
    );
  return (
    <span className="grid shrink-0 place-items-center font-semibold text-white" style={{ ...box, background: accent || "#171717", fontSize: Math.round(size * 0.44) }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
