"use client";

import { ArrowUp, FileText, ListChecks, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { CitationMark, SourceList, type CitationData } from "@/components/workspace/citation";

export function ToastDemo() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        onClick={() =>
          toast({
            title: "Bab2-Pohon.pdf dihapus",
            action: { label: "Urungkan", onClick: () => toast({ title: "Bab2-Pohon.pdf dikembalikan" }) },
          })
        }
      >
        <Trash2 /> Hapus dengan urungkan
      </Button>
      <Button onClick={() => toast({ title: "Kuis tersimpan", description: "10 soal dari Bab 3 — Graf." })}>
        Toast informasi
      </Button>
      <Button
        variant="danger"
        onClick={() =>
          toast({
            tone: "danger",
            title: "Gagal memproses Bab2.pdf",
            description: "File terkunci password. Buka kuncinya lalu unggah ulang.",
          })
        }
      >
        Toast error
      </Button>
    </div>
  );
}

export function PendingDemo() {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="primary"
      pending={pending}
      pendingLabel="Membuat soal…"
      onClick={() => {
        setPending(true);
        setTimeout(() => setPending(false), 1800);
      }}
    >
      <ListChecks /> Buat 10 soal
    </Button>
  );
}

const citations: CitationData[] = [
  {
    n: 1,
    documentTitle: "Bab3-Graf.pdf",
    page: 14,
    quote: "Graf G disebut terhubung jika untuk setiap pasang simpul u dan v terdapat lintasan dari u ke v.",
  },
  {
    n: 2,
    documentTitle: "Bab3-Graf.pdf",
    page: 16,
    quote: "Komponen terhubung adalah subgraf terhubung maksimal dari G.",
  },
];

/** Pola percakapan: pesan user sebagai baris kecil, jawaban sebagai catatan bergaris kiri. */
export function ConversationDemo() {
  const toast = useToast();
  const open = (c: CitationData) => toast({ title: `Membuka ${c.documentTitle}`, description: `Halaman ${c.page}, kutipan disorot.` });
  const [c1, c2] = citations as [CitationData, CitationData];

  return (
    <div className="max-w-[68ch] rounded-md border border-rule bg-paper p-4 sm:p-6">
      <div className="ml-auto w-fit max-w-[85%] rounded-md bg-surface px-3 py-2 text-ui text-ink">
        Apa bedanya graf terhubung dan komponen terhubung?
      </div>

      <p className="mt-6 font-mono text-meta text-ink-muted">Dari 2 sumber di materi kamu</p>
      <article className="mt-2 border-l-2 border-rule pl-4 text-body text-ink">
        <p>
          Sebuah graf disebut <strong className="font-semibold">terhubung</strong> kalau setiap pasang simpul di dalamnya
          bisa dicapai lewat suatu lintasan
          <CitationMark citation={c1} onOpen={open} />. Kalau graf tidak terhubung, ia terpecah menjadi beberapa{" "}
          <strong className="font-semibold">komponen terhubung</strong>: bagian-bagian terhubung yang tidak bisa
          diperbesar lagi
          <CitationMark citation={c2} onOpen={open} />.
        </p>
        <p className="mt-3">Jadi, graf terhubung adalah graf yang hanya punya tepat satu komponen terhubung.</p>
        <SourceList citations={citations} onOpen={open} />
      </article>

      <div className="mt-8 rounded-md border border-rule bg-surface focus-within:border-accent">
        <div className="flex gap-1 border-b border-rule px-2 py-1.5">
          <Button size="sm" variant="ghost">
            <FileText /> Ringkas dokumen ini
          </Button>
          <Button size="sm" variant="ghost">
            <ListChecks /> Buat kuis
          </Button>
        </div>
        <div className="flex items-end gap-2 p-2">
          <label htmlFor="demo-ask" className="sr-only">
            Pertanyaan
          </label>
          <textarea
            id="demo-ask"
            rows={1}
            placeholder="Tanya tentang materi Struktur Diskrit…"
            className="min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-ui text-ink placeholder:text-ink-muted focus-visible:outline-none"
          />
          <Button size="icon" variant="primary" aria-label="Kirim pertanyaan">
            <ArrowUp />
          </Button>
        </div>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-meta text-ink-muted">
        <Kbd>Enter</Kbd> kirim <span aria-hidden>·</span> <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> baris baru
      </p>
    </div>
  );
}
