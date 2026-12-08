import Link from "next/link";
import { AuthPage } from "@/components/account/AuthPage";
import { inviteRequired } from "@/lib/accounts/invite";
import { SignUpForm } from "@/components/account/SignUpForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <AuthPage title="Sign up" lede="Begin your adventures in a galaxy far, far away…." sub={<>Already have an account? <Link href="/log-in">Log in instead</Link>.</>}>
      <SignUpForm inviteRequired={inviteRequired()} />
    </AuthPage>
  );
}
