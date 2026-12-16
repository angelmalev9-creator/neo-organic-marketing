import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { login } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export default async function LoginPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <AuthShell title="Добре дошли отново" subtitle="Влезте, за да видите какво е публикувано днес.">
      <AuthForm mode="login" action={login} />
    </AuthShell>
  );
}
