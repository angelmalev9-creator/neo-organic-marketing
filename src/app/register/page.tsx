import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { register } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { TRIAL_DAYS } from "@/lib/trial";

export default async function RegisterPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <AuthShell title="Създайте акаунт" subtitle={`${TRIAL_DAYS} дни безплатно, без карта. След минута маркетингът ви е на автопилот.`}>
      <AuthForm mode="register" action={register} />
    </AuthShell>
  );
}
