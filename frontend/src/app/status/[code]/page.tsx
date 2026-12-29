import { notFound } from "next/navigation";
import { StatusScreen } from "@/features/errors/status-screen";
import { statusDetails, errorStatus, safeReturnPath } from "@/features/errors/status";

export default async function StatusPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ from?: string }> }) {
  const { code } = await params;
  if (!/^\d{3}$/.test(code) || !Object.hasOwn(statusDetails, code)) notFound();
  const { from } = await searchParams;
  return <StatusScreen status={errorStatus(code)} returnTo={safeReturnPath(from)} refresh />;
}
