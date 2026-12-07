import Link from "next/link";
import { AuthPage } from "@/components/account/AuthPage";
import { Notice } from "@/components/account/parts";
import { ForgotForm } from "@/components/account/RecoveryForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Forgotten password" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return (
    <AuthPage title="Forgotten password" lede="We’ll send you a link to reset your password." sub={<>Remember your details? <Link href="/log-in">Go back to login</Link>.</>}>
      {expired && <Notice title="That link has expired">Reset links last 30 minutes and work once. Ask for a new one below.</Notice>}
      <ForgotForm />
    </AuthPage>
  );
}
