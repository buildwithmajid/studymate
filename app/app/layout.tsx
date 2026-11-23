import { Settings } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/(auth)/actions";
import { CommandPalette } from "@/components/command-palette";
import { BrandMark } from "@/components/ui/brand-mark";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getSessionUser } from "@/lib/dal";

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-rule bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/app" className="inline-flex items-center gap-2.5 text-ink transition-opacity hover:opacity-85">
            <BrandMark />
            <span className="font-display text-h3 font-semibold leading-none tracking-tight">StudyMate</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Suspense fallback={null}>
              <CommandPalette />
            </Suspense>
            <ThemeToggle />
            <span aria-hidden className="hidden h-4 w-px bg-rule sm:block" />
            <Suspense fallback={<span className="h-7 w-24" />}>
              <UserMenu />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
    </div>
  );
}

async function UserMenu() {
  const user = await getSessionUser();
  if (!user) return null;
  const initial = user.name.trim().charAt(0).toUpperCase() || "?";
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Link
        href="/app/settings"
        className="inline-flex h-8 items-center gap-2 rounded-sm px-2 text-small text-ink-muted transition-colors hover:bg-ink/[0.05] hover:text-ink"
        title={`${user.email} · Pengaturan`}
        aria-label={`Pengaturan akun ${user.name}`}
      >
        <span
          aria-hidden
          className="grid size-5 shrink-0 place-items-center rounded-full border border-rule bg-paper font-mono text-meta text-ink"
        >
          {initial}
        </span>
        <span className="hidden max-w-[14ch] truncate sm:inline">{user.name}</span>
        <Settings className="size-3.5 shrink-0 sm:hidden" strokeWidth={1.5} />
      </Link>
      <form action={signOut}>
        <Button type="submit" size="sm" variant="ghost">
          Keluar
        </Button>
      </form>
    </div>
  );
}
