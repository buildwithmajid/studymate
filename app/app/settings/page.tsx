import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/misc";
import { requireUser } from "@/lib/dal";
import { getAccountStats } from "./actions";
import { SettingsClient } from "./settings-client";

export const metadata: Metadata = { title: "Pengaturan" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsLoader />
    </Suspense>
  );
}

async function SettingsLoader() {
  const [user, stats] = await Promise.all([requireUser(), getAccountStats()]);
  return (
    <SettingsClient
      user={{ name: user.name, email: user.email }}
      stats={stats}
    />
  );
}

function SettingsSkeleton() {
  return (
    <div className="mx-auto max-w-[560px]" aria-busy aria-label="Memuat pengaturan">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-6 h-8 w-48" />
      <Skeleton className="mt-8 h-9 w-full" />
      <Skeleton className="mt-3 h-9 w-full" />
    </div>
  );
}
