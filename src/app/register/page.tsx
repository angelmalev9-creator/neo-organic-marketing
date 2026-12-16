import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { register } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { Brand } from "@/components/brand";

export default async function RegisterPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-white/10 bg-white/[0.03] p-8">
        <Brand size="lg" />
        <h1 className="text-lg text-zinc-300">Нов акаунт</h1>
        <AuthForm mode="register" action={register} />
      </div>
    </main>
  );
}
