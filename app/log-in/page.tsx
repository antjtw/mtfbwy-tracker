import Link from "next/link";
import { Suspense } from "react";
import { AuthPage } from "@/components/account/AuthPage";
import { safeNext } from "@/lib/accounts/rules";
import { LogInForm } from "@/components/account/LogInForm";
import { SocialButtons } from "@/components/account/SocialButtons";
import { enabledProviders } from "@/lib/accounts/oauth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log in" };

export default async function LogInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  return (
    <AuthPage title="Log in" lede="Welcome back to a galaxy far, far away…." sub={<>Don’t have an account? <Link href={next ? `/sign-up?next=${encodeURIComponent(next)}` : "/sign-up"}>Sign up instead</Link>.</>}>
      <SocialButtons providers={enabledProviders()} next={next} />
      <Suspense>
        <LogInForm />
      </Suspense>
    </AuthPage>
  );
}
