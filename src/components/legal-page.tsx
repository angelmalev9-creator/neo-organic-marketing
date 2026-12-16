import Link from "next/link";
import { Brand } from "@/components/brand";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/"><Brand /></Link>
      <h1 className="mt-10 text-3xl font-semibold text-white">{title}</h1>
      <div className="mt-6 space-y-4 text-zinc-300 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-medium [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc">
        {children}
      </div>
    </main>
  );
}
