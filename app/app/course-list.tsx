"use client";

import { Archive, ArchiveRestore, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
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
  const [, startTransition] = useTransition();
  const toast = useToast();

  const active = items.filter((c) => !c.archived);
  const archived = items.filter((c) => c.archived);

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
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-h2 text-ink">Mata kuliah</h1>
          <p className="mt-1 font-mono text-meta text-ink-muted">
            {active.length} aktif{archived.length > 0 && ` · ${archived.length} diarsipkan`}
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
          className="mt-8"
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
        <div className="mt-10 border-t border-rule pt-10">
          <p className="max-w-[48ch] text-body text-ink-muted">
            Belum ada mata kuliah. Buat satu untuk tiap mata kuliah semester ini, lalu unggah slide atau modulnya.
          </p>
          <Button className="mt-4" onClick={() => setCreating(true)}>
            <Plus /> Buat mata kuliah pertama
          </Button>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-rule border-y border-rule">
          {active.map((c) =>
            editingId === c.id ? (
              <li key={c.id} className="py-4">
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

      {archived.length > 0 && (
        <details className="group mt-12">
          <summary className="w-fit cursor-pointer list-none font-mono text-meta text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
            <span className="inline-block transition-transform group-open:rotate-90">›</span> Diarsipkan (
            {archived.length})
          </summary>
          <ul className="mt-3 divide-y divide-rule border-y border-rule">
            {archived.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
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
    <li className="group relative flex items-center gap-3">
      <Link
        href={`/app/c/${course.id}`}
        className="-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-sm px-2 py-3.5 hover:bg-ink/[0.03]"
      >
        <CourseSwatch color={course.color} />
        <span className="w-16 shrink-0 font-mono text-meta text-ink-muted">{course.code ?? "—"}</span>
        <span className="min-w-0 flex-1 truncate font-display text-h3 text-ink">{course.name}</span>
        <span className="hidden font-mono text-meta text-ink-muted sm:inline">
            {course.docCount} {course.docCount === 1 ? "dok" : "dok"}
          </span>
        <span className="hidden w-48 text-right text-small text-ink-muted md:inline">{course.activity}</span>
      </Link>
      <div className="flex gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        <Button size="icon" variant="ghost" aria-label={`Ubah ${course.name}`} title="Ubah" onClick={onEdit}>
          <Pencil />
        </Button>
        <Button size="icon" variant="ghost" aria-label={`Arsipkan ${course.name}`} title="Arsipkan" onClick={onArchive}>
          <Archive />
        </Button>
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
