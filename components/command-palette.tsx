"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { paletteCourses } from "@/app/app/actions";
import { Kbd } from "@/components/ui/misc";
import { applyTheme } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/cn";

type Item = { id: string; group: string; label: string; hint?: string; keywords?: string; run: () => void };

/** Event yang didengar workspace untuk membuka pemilih file. */
export const UPLOAD_EVENT = "studymate:upload";

export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [courses, setCourses] = useState<{ id: string; name: string; code: string | null }[]>([]);

  const courseMatch = pathname.match(/^\/app\/c\/([0-9a-f-]{36})/);
  const currentCourseId = courseMatch?.[1] ?? null;

  const show = useCallback(() => {
    setQuery("");
    setActive(0);
    setOpen(true);
    void paletteCourses().then(setCourses).catch(() => setCourses([]));
  }, []);

  // Ctrl/Cmd + K membuka/menutup.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) setOpen(false);
        else show();
      }
    };
    const onOpen = () => show();
    window.addEventListener("keydown", onKey);
    window.addEventListener("studymate:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("studymate:palette", onOpen);
    };
  }, [open, show]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      inputRef.current?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);

  // Tutup kalau komponen disembunyikan (Activity) agar tidak ada modal tertinggal.
  useLayoutEffect(() => {
    const el = ref.current;
    return () => {
      if (el?.open) el.close();
    };
  }, []);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  const items = useMemo<Item[]>(() => {
    const list: Item[] = [];
    if (currentCourseId) {
      list.push(
        { id: "upload", group: "Mata kuliah ini", label: "Unggah materi", hint: "PDF", run: () => { setOpen(false); window.dispatchEvent(new Event(UPLOAD_EVENT)); } },
        { id: "new-chat", group: "Mata kuliah ini", label: "Percakapan baru", run: () => go(`/app/c/${currentCourseId}`) },
      );
    }
    list.push(
      { id: "home", group: "Navigasi", label: "Semua mata kuliah", run: () => go("/app") },
      { id: "new-course", group: "Navigasi", label: "Mata kuliah baru", keywords: "buat tambah", run: () => go("/app?baru=1") },
      { id: "settings", group: "Navigasi", label: "Pengaturan", keywords: "profil akun", run: () => go("/app/settings") },
    );
    for (const c of courses) {
      if (c.id === currentCourseId) continue;
      list.push({ id: `c-${c.id}`, group: "Buka mata kuliah", label: c.name, hint: c.code ?? undefined, keywords: c.code ?? "", run: () => go(`/app/c/${c.id}`) });
    }
    list.push(
      { id: "t-light", group: "Tampilan", label: "Tema terang", run: () => { applyTheme("light"); setOpen(false); } },
      { id: "t-dark", group: "Tampilan", label: "Tema gelap", run: () => { applyTheme("dark"); setOpen(false); } },
      { id: "t-system", group: "Tampilan", label: "Tema ikuti sistem", run: () => { applyTheme("system"); setOpen(false); } },
    );
    return list;
  }, [courses, currentCourseId, go]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => `${i.label} ${i.hint ?? ""} ${i.keywords ?? ""} ${i.group}`.toLowerCase().includes(q));
  }, [items, query]);

  const activeIndex = Math.min(active, Math.max(filtered.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  return (
    <>
      <button
        type="button"
        onClick={show}
        className="hidden h-8 items-center gap-2 rounded-sm border border-rule bg-surface px-2.5 text-small text-ink-muted hover:border-ink-muted hover:text-ink md:inline-flex"
      >
        <Search className="size-3.5" strokeWidth={1.5} />
        Cari atau perintah
        <span className="ml-3 flex gap-0.5">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        aria-label="Command palette"
        className="mx-auto mt-[12vh] w-[min(560px,calc(100vw-2rem))] rounded-md border border-rule bg-surface p-0 text-ink shadow-float backdrop:bg-ink/30"
      >
        {open && (
          <div
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((i) => Math.min(i + 1, filtered.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                filtered[activeIndex]?.run();
              }
            }}
          >
            <div className="flex items-center gap-2 border-b border-rule px-3">
              <Search className="size-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Ketik perintah atau nama mata kuliah…"
                aria-label="Cari perintah"
                aria-controls="palette-list"
                aria-activedescendant={filtered[activeIndex] ? `palette-${filtered[activeIndex]!.id}` : undefined}
                role="combobox"
                aria-expanded
                className="h-12 flex-1 bg-transparent text-ui text-ink placeholder:text-ink-muted focus-visible:outline-none"
              />
            </div>
            <ul ref={listRef} id="palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
              {filtered.length === 0 && <li className="px-3 py-6 text-center text-small text-ink-muted">Tidak ada yang cocok.</li>}
              {filtered.map((item, i) => (
                <li key={item.id} role="presentation">
                  {(i === 0 || filtered[i - 1]!.group !== item.group) && (
                    <p className="px-2.5 pb-1 pt-2.5 font-mono text-meta text-ink-muted">{item.group}</p>
                  )}
                  <div
                    id={`palette-${item.id}`}
                    role="option"
                    aria-selected={i === activeIndex}
                    data-index={i}
                    onMouseMove={() => setActive(i)}
                    onClick={() => item.run()}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-3 rounded-sm px-2.5 py-2 text-ui text-ink",
                      i === activeIndex && "bg-ink/[0.06]",
                    )}
                  >
                    <span className="truncate">{item.label}</span>
                    {item.hint && <span className="shrink-0 font-mono text-meta text-ink-muted">{item.hint}</span>}
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-3 border-t border-rule px-3 py-2 font-mono text-meta text-ink-muted">
              <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> pilih</span>
              <span className="flex items-center gap-1"><Kbd>Enter</Kbd> jalankan</span>
              <span className="flex items-center gap-1"><Kbd>Esc</Kbd> tutup</span>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
