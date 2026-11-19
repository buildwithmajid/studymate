"use client";

import { AlertTriangle } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { deleteAccount, updateProfile, type ProfileResult } from "./actions";

export function SettingsClient({
  user,
  stats,
}: {
  user: { name: string; email: string };
  stats: { courseCount: number; docCount: number; chatCount: number; quizCount: number };
}) {
  return (
    <div className="mx-auto max-w-[560px]">
      <p className="font-mono text-meta text-ink-muted">Pengaturan</p>
      <h1 className="mt-2 font-display text-h2 text-ink">Akun</h1>

      <ProfileSection name={user.name} email={user.email} />
      <StatsSection stats={stats} />
      <DeleteSection name={user.name} />
    </div>
  );
}

function ProfileSection({ name: initialName, email }: { name: string; email: string }) {
  const toast = useToast();
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(true);
  const [pending, startTransition] = useTransition();

  function save() {
    if (!name.trim() || name === initialName) return;
    startTransition(async () => {
      const res = await updateProfile({ name });
      if (res.ok) {
        setSaved(true);
        toast({ tone: "default", title: "Nama diperbarui." });
      } else {
        toast({ tone: "danger", title: res.error });
      }
    });
  }

  return (
    <section className="mt-8 border-b border-rule pb-8">
      <h2 className="text-ui font-medium text-ink">Profil</h2>
      <div className="mt-4 flex flex-col gap-4">
        <Field id="name" label="Nama">
          {(a11y) => (
            <Input
              {...a11y}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  save();
                }
              }}
            />
          )}
        </Field>
        <Field id="email" label="Email" hint="Email tidak bisa diubah.">
          {(a11y) => <Input {...a11y} value={email} disabled />}
        </Field>
        {!saved && (
          <Button variant="primary" className="w-fit" onClick={save} pending={pending} pendingLabel="Menyimpan…">
            Simpan nama
          </Button>
        )}
      </div>
    </section>
  );
}

function StatsSection({
  stats,
}: {
  stats: { courseCount: number; docCount: number; chatCount: number; quizCount: number };
}) {
  const items = [
    ["Mata kuliah", stats.courseCount],
    ["Dokumen", stats.docCount],
    ["Percakapan", stats.chatCount],
    ["Kuis", stats.quizCount],
  ] as const;

  return (
    <section className="mt-8 border-b border-rule pb-8">
      <h2 className="text-ui font-medium text-ink">Data kamu</h2>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(([label, count]) => (
          <div key={label} className="rounded-sm border border-rule px-3 py-2.5">
            <dd className="font-display text-h3 text-ink">{count}</dd>
            <dt className="mt-0.5 font-mono text-meta text-ink-muted">{label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

function DeleteSection({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const res = await deleteAccount(confirm);
      // Kalau berhasil, redirect terjadi di server action. Kalau gagal:
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <section className="mt-8 pb-16">
      <h2 className="text-ui font-medium text-danger">Zona bahaya</h2>
      {!open ? (
        <div className="mt-4">
          <p className="text-small text-ink-muted">
            Menghapus akun akan menghapus semua mata kuliah, dokumen, percakapan, dan kuis secara permanen. Tidak bisa
            dibatalkan.
          </p>
          <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
            <AlertTriangle /> Hapus akun
          </Button>
        </div>
      ) : (
        <div className="mt-4 rounded-md border border-danger bg-danger-soft p-5">
          <p className="text-ui font-medium text-ink">Kamu yakin ingin menghapus akun?</p>
          <p className="mt-2 text-small text-ink-muted">
            Semua data akan dihapus permanen. Ketik <strong className="font-semibold text-ink">{name}</strong> untuk
            konfirmasi.
          </p>
          <Input
            className="mt-3"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setError(null);
            }}
            placeholder={name}
            autoComplete="off"
            aria-label="Konfirmasi nama akun"
          />
          {error && (
            <p role="alert" className="mt-2 text-small text-danger">
              {error}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <Button
              variant="danger"
              disabled={confirm.trim() !== name}
              pending={pending}
              pendingLabel="Menghapus…"
              onClick={handleDelete}
            >
              Hapus akun permanen
            </Button>
            <Button variant="ghost" onClick={() => { setOpen(false); setConfirm(""); setError(null); }} disabled={pending}>
              Batal
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
