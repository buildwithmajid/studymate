"use client";

import { Archive, ArchiveRestore, ArrowRight, BookOpen, FileText, LayoutGrid, LayoutList, Pencil, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useOptimistic, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { CourseSwatch, courseColors } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import {
  archiveCourse,
  createCourse,
  restoreCourse,
  updateCourse,
  type ActionResult,
  type CourseInput,
} from "./actions";

export type CourseColor = keyof typeof courseColors;

export type CourseItem = {
  id: string;
  name: string;
  code: string | null;
  color: CourseColor;
  activity: string;
  archived: boolean;
  docCount: number;
};

type Op = { type: "archive" | "restore"; id: string };

function reducer(state: CourseItem[], op: Op): CourseItem[] {
  switch (op.type) {
    case "archive":
      return state.map((c) => (c.id === op.id ? { ...c, archived: true } : c));
    case "restore":
      return state.map((c) => (c.id === op.id ? { ...c, archived: false } : c));
  }
}

const colorLabels: Record<CourseColor, string> = {
  hijau: "Hijau",
  biru: "Biru",
  bata: "Bata",
  ungu: "Ungu",
  kunyit: "Kunyit",
  abu: "Abu-abu",
};

const VIEW_KEY = "studymate:course-view";
const VIEW_EVENT = "studymate:course-view-change";
function subscribeView(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(VIEW_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(VIEW_EVENT, cb);
  };
}
function getViewSnapshot(): "list" | "grid" {
  try {
    return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

export function CourseList({ courses }: { courses: CourseItem[] }) {
  const [items, apply] = useOptimistic(courses, reducer);
  const router = useRouter();
  // "?baru=1" (dari command palette) membuka formulir mata kuliah baru.
  const wantNew = useSearchParams().get("baru") === "1";
  const [creatingState, setCreatingState] = useState(false);
  const creating = creatingState || wantNew;
  const setCreating = (value: boolean) => {
    setCreatingState(value);
    if (!value && wantNew) router.replace("/app", { scroll: false });
  };
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const view = useSyncExternalStore(subscribeView, getViewSnapshot, () => "list" as const);
  const [, startTransition] = useTransition();
  const toast = useToast();

  function switchView(next: "list" | "grid") {
    try {
      localStorage.setItem(VIEW_KEY, next);
      window.dispatchEvent(new Event(VIEW_EVENT));
    } catch {}
  }

  const active = items.filter((c) => !c.archived);
  const archived = items.filter((c) => c.archived);
  const totalDocs = active.reduce((sum, c) => sum + c.docCount, 0);

  const q = query.trim().toLowerCase();
  const visible = q
    ? active.filter((c) => c.name.toLowerCase().includes(q) || (c.code ?? "").toLowerCase().includes(q))
    : active;

  function fail(res: ActionResult, fallback: string) {
    if (!res.ok) toast({ tone: "danger", title: res.error ?? fallback });
  }

  function archive(course: CourseItem) {
    startTransition(async () => {
      apply({ type: "archive", id: course.id });
      const res = await archiveCourse(course.id);
      if (!res.ok) return fail(res, "Gagal mengarsipkan.");
      toast({
        title: `${course.name} diarsipkan`,
        action: { label: "Urungkan", onClick: () => restore(course, true) },
      });
    });
  }

  function restore(course: CourseItem, silent = false) {
    startTransition(async () => {
      apply({ type: "restore", id: course.id });
      const res = await restoreCourse(course.id);
      if (!res.ok) return fail(res, "Gagal memulihkan.");
      if (!silent) toast({ title: `${course.name} dipulihkan` });
    });
  }

  return (
    <div className="enter-up">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-6">
        <div>
          <p className="font-mono text-meta font-medium text-accent">Ruang belajar</p>
          <h1 className="mt-1 font-display text-h1 font-semibold tracking-tight text-ink">Mata kuliah</h1>
          <p className="mt-1.5 font-mono text-meta text-ink-muted">
            {active.length} aktif · {totalDocs} dokumen
            {archived.length > 0 && ` · ${archived.length} diarsipkan`}
          </p>
        </div>
        {!creating && active.length > 0 && (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus /> Mata kuliah baru
          </Button>
        )}
      </div>

      {creating && (
        <CourseForm
          className="mt-6"
          submitLabel="Buat mata kuliah"
          pendingLabel="Membuat…"
          onCancel={() => setCreating(false)}
          onSubmit={async (input) => {
            const res = await createCourse(input);
            if (res.ok) setCreating(false);
            return res;
          }}
        />
      )}

      {active.length === 0 && !creating ? (
        <div className="mt-8 rounded-md border border-dashed border-rule bg-surface p-8 sm:p-10">
          <div className="grid size-10 place-items-center rounded-sm border border-rule bg-paper text-accent">
            <BookOpen className="size-5" strokeWidth={1.5} />
          </div>
          <h2 className="mt-4 font-display text-h3 text-ink">Mulai dari satu mata kuliah</h2>
          <p className="mt-2 max-w-[48ch] text-body text-ink-muted">
            Buat folder untuk tiap mata kuliah semester ini, lalu unggah slide atau modul PDF-nya untuk mulai bertanya dan
            latihan kuis.
          </p>
          <Button variant="primary" className="mt-6" onClick={() => setCreating(true)}>
            <Plus /> Buat mata kuliah pertama
          </Button>
        </div>
      ) : (
        active.length > 0 && (
          <div className="mt-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              {active.length >= 4 ? (
                <div className="relative w-full max-w-sm">
                  <Search
                    aria-hidden
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.5}
                  />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama atau kode mata kuliah…"
                    aria-label="Cari mata kuliah"
                    className="pl-9"
                  />
                </div>
              ) : (
                <div />
              )}

              <div
                role="group"
                aria-label="Tampilan mata kuliah"
                className="inline-flex items-center rounded-sm border border-rule bg-surface p-0.5"
              >
                <button
                  type="button"
                  aria-label="Tampilan daftar"
                  aria-pressed={view === "list"}
                  onClick={() => switchView("list")}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-small font-medium transition-colors",
                    view === "list" ? "bg-accent text-on-accent" : "text-ink-muted hover:text-ink",
                  )}
                >
                  <LayoutList className="size-3.5" strokeWidth={1.5} aria-hidden />
                  <span className="hidden sm:inline">Daftar</span>
                </button>
                <button
                  type="button"
                  aria-label="Tampilan kartu"
                  aria-pressed={view === "grid"}
                  onClick={() => switchView("grid")}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-small font-medium transition-colors",
                    view === "grid" ? "bg-accent text-on-accent" : "text-ink-muted hover:text-ink",
                  )}
                >
                  <LayoutGrid className="size-3.5" strokeWidth={1.5} aria-hidden />
                  <span className="hidden sm:inline">Kartu</span>
                </button>
              </div>
            </div>

            {view === "grid" ? (
              visible.length === 0 ? (
                <p className="rounded-md border border-rule bg-surface px-4 py-8 text-center text-ui text-ink-muted">
                  Tidak ada mata kuliah yang cocok dengan &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visible.map((c) =>
                    editingId === c.id ? (
                      <li key={c.id} className="sm:col-span-2 lg:col-span-3">
                        <CourseForm
                          initial={c}
                          submitLabel="Simpan"
                          pendingLabel="Menyimpan…"
                          onCancel={() => setEditingId(null)}
                          onSubmit={async (input) => {
                            const res = await updateCourse(c.id, input);
                            if (res.ok) setEditingId(null);
                            return res;
                          }}
                        />
                      </li>
                    ) : (
                      <CourseCard key={c.id} course={c} onEdit={() => setEditingId(c.id)} onArchive={() => archive(c)} />
                    ),
                  )}
                </ul>
              )
            ) : (
              <div className="overflow-hidden rounded-md border border-rule bg-surface shadow-[0_2px_10px_-4px_rgb(15_23_42/0.06)]">
                <div className="hidden items-center gap-4 border-b border-rule bg-paper/60 px-4 py-2 font-mono text-meta text-ink-muted sm:flex">
                  <span className="w-[78px] shrink-0">Kode</span>
                  <span className="min-w-0 flex-1">Mata kuliah</span>
                  <span className="w-20 text-right">Materi</span>
                  <span className="hidden w-44 text-right md:inline">Aktivitas</span>
                  <span className="w-24" aria-hidden />
                </div>

                {visible.length === 0 ? (
                  <p className="px-4 py-8 text-center text-ui text-ink-muted">
                    Tidak ada mata kuliah yang cocok dengan &ldquo;{query}&rdquo;.
                  </p>
                ) : (
                  <ul className="divide-y divide-rule">
                    {visible.map((c) =>
                      editingId === c.id ? (
                        <li key={c.id} className="bg-paper/40 p-4">
                          <CourseForm
                            initial={c}
                            submitLabel="Simpan"
                            pendingLabel="Menyimpan…"
                            onCancel={() => setEditingId(null)}
                            onSubmit={async (input) => {
                              const res = await updateCourse(c.id, input);
                              if (res.ok) setEditingId(null);
                              return res;
                            }}
                          />
                        </li>
                      ) : (
                        <CourseRow key={c.id} course={c} onEdit={() => setEditingId(c.id)} onArchive={() => archive(c)} />
                      ),
                    )}
                  </ul>
                )}
              </div>
            )}
          </div>
        )
      )}

      {archived.length > 0 && (
        <details className="group mt-10">
          <summary className="w-fit cursor-pointer list-none font-mono text-meta text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
            <span className="inline-block transition-transform group-open:rotate-90">›</span> Diarsipkan (
            {archived.length})
          </summary>
          <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-md border border-rule bg-surface/70">
            {archived.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                <CourseSwatch color={c.color} />
                <span className="w-16 shrink-0 font-mono text-meta text-ink-muted">{c.code ?? "—"}</span>
                <span className="min-w-0 flex-1 truncate text-ui text-ink-muted">{c.name}</span>
                <Button size="sm" variant="ghost" onClick={() => restore(c)}>
                  <ArchiveRestore /> Pulihkan
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function CourseRow({ course, onEdit, onArchive }: { course: CourseItem; onEdit: () => void; onArchive: () => void }) {
  return (
    <li className="group relative flex items-center gap-2 px-4 transition-colors hover:bg-paper/60">
      <Link
        href={`/app/c/${course.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 py-3.5 sm:gap-4"
      >
        <div className="flex w-[78px] shrink-0 items-center gap-2.5">
          <CourseSwatch color={course.color} />
          <span className="truncate rounded-sm border border-rule bg-paper px-1.5 py-0.5 font-mono text-meta text-ink-muted">
            {course.code ?? "—"}
          </span>
        </div>
        <span className="min-w-0 flex-1 truncate font-display text-h3 font-semibold tracking-tight text-ink transition-colors group-hover:text-accent">
          {course.name}
        </span>
        <span className="hidden w-20 items-center justify-end gap-1 font-mono text-meta text-ink-muted sm:inline-flex">
          <FileText className="size-3.5" strokeWidth={1.5} aria-hidden />
          {course.docCount} dok
        </span>
        <span className="hidden w-44 text-right text-small text-ink-muted md:inline">{course.activity}</span>
      </Link>
      <div className="flex w-24 shrink-0 items-center justify-end gap-0.5">
        <div className="flex gap-0.5 opacity-100 transition-opacity sm:opacity-40 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          <Button size="icon" variant="ghost" aria-label={`Ubah ${course.name}`} title="Ubah" onClick={onEdit}>
            <Pencil />
          </Button>
          <Button size="icon" variant="ghost" aria-label={`Arsipkan ${course.name}`} title="Arsipkan" onClick={onArchive}>
            <Archive />
          </Button>
        </div>
        <ArrowRight
          aria-hidden
          className="ml-1 hidden size-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent sm:block"
          strokeWidth={1.5}
        />
      </div>
    </li>
  );
}

function CourseCard({ course, onEdit, onArchive }: { course: CourseItem; onEdit: () => void; onArchive: () => void }) {
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-md border border-rule bg-surface shadow-[0_2px_10px_-4px_rgb(15_23_42/0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:border-accent/50">
      <div aria-hidden className="h-1 w-full" style={{ background: courseColors[course.color] }} />
      <Link href={`/app/c/${course.id}`} className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-sm border border-rule bg-paper px-1.5 py-0.5 font-mono text-meta text-ink-muted">
            {course.code ?? "—"}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-meta text-ink-muted">
            <FileText className="size-3.5" strokeWidth={1.5} aria-hidden />
            {course.docCount} dok
          </span>
        </div>
        <h2 className="mt-3 line-clamp-2 font-display text-h3 font-semibold tracking-tight text-ink transition-colors group-hover:text-accent">
          {course.name}
        </h2>
        <p className="mt-auto pt-4 text-small text-ink-muted">{course.activity}</p>
      </Link>
      <div className="flex items-center justify-between border-t border-rule bg-paper/50 px-3 py-1.5">
        <div className="flex gap-0.5">
          <Button size="icon" variant="ghost" aria-label={`Ubah ${course.name}`} title="Ubah" onClick={onEdit}>
            <Pencil />
          </Button>
          <Button size="icon" variant="ghost" aria-label={`Arsipkan ${course.name}`} title="Arsipkan" onClick={onArchive}>
            <Archive />
          </Button>
        </div>
        <Link
          href={`/app/c/${course.id}`}
          className="inline-flex items-center gap-1 text-small font-medium text-accent hover:underline"
        >
          Buka <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={1.5} aria-hidden />
        </Link>
      </div>
    </li>
  );
}

function CourseForm({
  initial,
  submitLabel,
  pendingLabel,
  onSubmit,
  onCancel,
  className,
}: {
  initial?: CourseItem;
  submitLabel: string;
  pendingLabel: string;
  onSubmit: (input: CourseInput) => Promise<ActionResult>;
  onCancel: () => void;
  className?: string;
}) {
  const id = useId();
  const [color, setColor] = useState<CourseColor>(initial?.color ?? "hijau");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const fe = result && !result.ok ? (result.fieldErrors ?? {}) : {};

  return (
    <form
      noValidate
      className={cn("rounded-md border border-rule bg-surface p-4 sm:p-5", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const input: CourseInput = {
          name: String(fd.get("name") ?? ""),
          code: String(fd.get("code") ?? ""),
          color,
        };
        startTransition(async () => setResult(await onSubmit(input)));
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
        <Field id={`${id}-name`} label="Nama mata kuliah" error={fe.name}>
          {(a11y) => (
            <Input
              {...a11y}
              ref={nameRef}
              name="name"
              defaultValue={initial?.name}
              placeholder="Matematika Diskrit"
              maxLength={80}
            />
          )}
        </Field>
        <Field id={`${id}-code`} label="Kode (opsional)" error={fe.code}>
          {(a11y) => (
            <Input
              {...a11y}
              name="code"
              defaultValue={initial?.code ?? ""}
              placeholder="IF2120"
              maxLength={16}
              className="font-mono uppercase"
            />
          )}
        </Field>
      </div>

      <fieldset className="mt-4">
        <legend className="text-small font-medium text-ink">Warna label</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(Object.keys(courseColors) as CourseColor[]).map((key) => (
            <label key={key} className="cursor-pointer" title={colorLabels[key]}>
              <input
                type="radio"
                name="color"
                value={key}
                checked={color === key}
                onChange={() => setColor(key)}
                className="peer sr-only"
                aria-label={colorLabels[key]}
              />
              <span
                className="block size-6 rounded-sm border-2 border-surface outline outline-1 outline-rule peer-checked:outline-2 peer-checked:outline-ink peer-focus-visible:outline-2 peer-focus-visible:outline-accent"
                style={{ background: courseColors[key] }}
              />
            </label>
          ))}
        </div>
      </fieldset>

      {result && !result.ok && result.error && (
        <p role="alert" className="mt-4 text-small text-danger">
          {result.error}
        </p>
      )}

      <div className="mt-5 flex gap-2">
        <Button type="submit" variant="primary" pending={pending} pendingLabel={pendingLabel}>
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Batal
        </Button>
      </div>
    </form>
  );
}
