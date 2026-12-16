export function Brand({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <div className={`flex items-center gap-2 font-semibold text-white ${size === "lg" ? "text-2xl" : "text-base"}`}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 text-black">N</span>
      <span>
        Neo <span className="text-emerald-400">Organic</span> Marketing
      </span>
    </div>
  );
}
