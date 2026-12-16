import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { register } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export default async function RegisterPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <AuthShell title="Създайте акаунт" subtitle="След минута маркетингът ви е на автопилот.">
      <AuthForm mode="register" action={register} />
    </AuthShell>
  );
}
