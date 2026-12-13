import { RegisterForm } from "@/components/auth/register-form";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 py-8 text-foreground">
      <RegisterForm />
    </main>
  );
}
