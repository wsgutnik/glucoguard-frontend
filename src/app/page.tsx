import DashboardClient from "@/components/DashboardClient";
import { type Dashboard } from "@/lib/api";
import { cookies } from "next/headers";

async function getDashboard(): Promise<Dashboard | null> {
  try {
    const base = process.env.NEXT_PUBLIC_API_URL
      ? `${process.env.NEXT_PUBLIC_API_URL}/api/glucacon`
      : "http://companion:3002/api/glucacon";
    const res = await fetch(`${base}/dashboard`, {
      cache: "no-store",
      headers: { cookie: (await cookies()).toString() },
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export default async function DashboardPage() {
  const data = await getDashboard();
  return <DashboardClient data={data} />;
}

export const dynamic = "force-dynamic";
export const revalidate = 0;
