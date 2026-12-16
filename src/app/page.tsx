import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { Brand } from "@/components/brand";
import { btnCls, btnGhostCls } from "@/components/ui";

const features = [
  ["AI анализ на сайта", "Разбира клиентите, болките им, защо не купуват и какво се случва в нишата днес."],
  ["Готови постове", "Текстове и надписи за видеа, написани спрямо анализа и трендовете."],
  ["Общности и форуми", "Намира форуми и групи в нишата, с бутон за регистрация и свързване."],
  ["Автоматичен график", "Качвате папка с видеа и за всеки файл задавате колко пъти на ден или през колко часа."],
  ["Публикуване навсякъде", "Facebook страница, Instagram Reels, YouTube, Telegram и форуми, без ръчна работа."],
  ["Статистика", "Гледания, харесвания и коментари за всяко видео и всеки канал."],
];

export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <header className="flex items-center justify-between">
        <Brand />
        <div className="flex gap-2">
          <Link className={btnGhostCls} href="/login">Вход</Link>
          <Link className={btnCls} href="/register">Започни</Link>
        </div>
      </header>
      <section className="mt-20 max-w-3xl">
        <h1 className="text-5xl font-semibold leading-tight tracking-tight text-white">
          Органичен маркетинг на автопилот.
        </h1>
        <p className="mt-5 text-lg text-zinc-400">
          Въвеждате сайта си, качвате видеата си, а системата разбира клиентите ви, пише постовете и ги публикува по график във всички ваши канали.
        </p>
        <Link className={`${btnCls} mt-8 px-6 py-3 text-base`} href="/register">Създай акаунт</Link>
      </section>
      <section className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([t, d]) => (
          <div key={t} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="font-medium text-white">{t}</h3>
            <p className="mt-2 text-sm text-zinc-400">{d}</p>
          </div>
        ))}
      </section>
      <footer className="mt-20 flex gap-6 border-t border-white/10 pt-6 text-sm text-zinc-500">
        <Link href="/privacy">Поверителност</Link>
        <Link href="/terms">Условия</Link>
      </footer>
    </main>
  );
}
