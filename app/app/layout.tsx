import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { CommandPalette } from "@/components/command-palette";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getSessionUser } from "@/lib/dal";

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/app" className="font-display text-h3 text-ink">
            StudyMate
          </Link>
          <div className="flex items-center gap-3">
            <Suspense fallback={null}>
              <CommandPalette />
            </Suspense>
            <ThemeToggle />
            <Suspense fallback={<span className="h-7 w-24" />}>
              <UserMenu />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-8 sm:px-8 sm:py-10">{children}</main>
    </div>
  );
}

async function UserMenu() {
  const user = await getSessionUser();
  if (!user) return null;
  return (
    <div className="flex items-center gap-2">
      <Link
        href="/app/settings"
        className="hidden max-w-[16ch] truncate text-small text-ink-muted hover:text-ink sm:inline"
        title={`${user.email} · Pengaturan`}
      >
        {user.name}
      </Link>
      <form action={signOut}>
        <Button type="submit" size="sm" variant="ghost">
          Keluar
        </Button>
      </form>
    </div>
  );
}
