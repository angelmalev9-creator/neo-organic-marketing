import { createBusiness } from "@/app/actions/app";
import { ActionForm } from "@/components/action-form";
import { Card, PageHeader, inputCls } from "@/components/ui";

export default function NewBusinessPage() {
  return (
    <div className="max-w-xl">
      <PageHeader title="Добавете бизнес" subtitle="Въведете сайта си. AI ще го проучи, за да разбере клиентите ви и нишата." />
      <Card>
        <ActionForm action={createBusiness} submit="Продължи" className="space-y-4">
          <input name="name" placeholder="Име на бизнеса" className={inputCls} required />
          <input name="websiteUrl" placeholder="https://вашият-сайт.bg" className={inputCls} required />
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-sm text-zinc-400">
              Език на съдържанието
              <select name="language" defaultValue="bg" className={inputCls}>
                <option value="bg">Български</option>
                <option value="en">English</option>
                <option value="de">Deutsch</option>
                <option value="ro">Română</option>
                <option value="el">Ελληνικά</option>
              </select>
            </label>
            <label className="space-y-1 text-sm text-zinc-400">
              Часова зона
              <select name="timezone" defaultValue="Europe/Sofia" className={inputCls}>
                <option>Europe/Sofia</option>
                <option>Europe/London</option>
                <option>Europe/Berlin</option>
                <option>Europe/Bucharest</option>
                <option>Europe/Athens</option>
                <option>America/New_York</option>
              </select>
            </label>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
