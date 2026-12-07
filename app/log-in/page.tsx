import Link from "next/link";
import { Suspense } from "react";
import { AuthPage } from "@/components/account/AuthPage";
import { LogInForm } from "@/components/account/LogInForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log in" };

export default function LogInPage() {
  return (
    <AuthPage title="Log in" lede="Welcome back to a galaxy far, far away…." sub={<>Don’t have an account? <Link href="/sign-up">Sign up instead</Link>.</>}>
      <Suspense>
        <LogInForm />
      </Suspense>
    </AuthPage>
  );
}
