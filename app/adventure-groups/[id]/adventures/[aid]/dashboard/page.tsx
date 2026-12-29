import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** The dashboard is now a tab of the play screen. Old links land there. */
export default async function DashboardPage({ params, searchParams }: { params: Promise<{ id: string; aid: string }>; searchParams: Promise<{ view?: string }> }) {
  const { id, aid } = await params;
  const { view } = await searchParams;
  redirect(`/adventure-groups/${id}/adventures/${aid}/play?tab=dashboard${view ? `&view=${encodeURIComponent(view)}` : ""}`);
}
