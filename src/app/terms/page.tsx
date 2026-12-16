import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Условия за ползване | Neo Organic Marketing" };

export default function TermsPage() {
  return (
    <LegalPage title="Условия за ползване">
      <p>Neo Organic Marketing е инструмент за планиране и публикуване на съдържание в канали, които притежавате или управлявате.</p>
      <ul>
        <li>Отговаряте за съдържанието, което качвате, и за това да имате права върху него.</li>
        <li>Свързвате само акаунти, страници и канали, които управлявате.</li>
        <li>Спазвате правилата на всяка платформа (Facebook, Instagram, YouTube, Telegram, форумите).</li>
        <li>Не ползвате системата за спам или за съобщения до хора, които не са се съгласили да ги получават.</li>
        <li>Можем да спрем акаунт, който нарушава тези условия.</li>
      </ul>
      <p>Поверителност: вижте <a className="underline" href="/privacy">Политиката за поверителност</a>.</p>
    </LegalPage>
  );
}
