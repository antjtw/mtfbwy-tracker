import Link from "next/link";
import { AuthPage } from "@/components/account/AuthPage";
import { safeNext } from "@/lib/accounts/rules";
import { inviteRequired } from "@/lib/accounts/invite";
import { SignUpForm } from "@/components/account/SignUpForm";
import { SocialButtons } from "@/components/account/SocialButtons";
import { enabledProviders } from "@/lib/accounts/oauth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign up" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  return (
    <AuthPage title="Sign up" lede="Begin your adventures in a galaxy far, far away…." sub={<>Already have an account? <Link href={next ? `/log-in?next=${encodeURIComponent(next)}` : "/log-in"}>Log in instead</Link>.</>}>
      <SocialButtons providers={enabledProviders()} next={next} />
      <SignUpForm inviteRequired={inviteRequired()} next={next} />
    </AuthPage>
  );
}
