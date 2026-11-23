"use client";

import { ArrowUp, Check, Copy, FileText, ListChecks, Square, ThumbsDown, ThumbsUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { CitationMark, SourceList, type CitationData } from "@/components/workspace/citation";
import type { ChatEvent } from "@/app/api/chat/route";
import type { StoredCitation } from "@/lib/db/schema";
import { cn } from "@/lib/cn";
import { setFeedback } from "./actions";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: StoredCitation[];
  general: boolean;
  feedback: number | null;
  /** Tidak ada sitasi untuk jawaban dari materi → tawarkan jawaban umum. */
  noAnswer?: boolean;
  status?: "searching" | "writing" | null;
  error?: string;
  streaming?: boolean;
};

const plain = (s: string) => s.replace(/\[\d+\]\(#cite-\d+\)/g, "");

export function ChatPanel({
  courseId,
  courseName,
  chatId,
  initialMessages,
  documentIds,
  selectedCount,
  totalReadyCount,
  enabled,
  onOpenCitation,
  onSummarize,
  onCreateQuiz,
}: {
  courseId: string;
  courseName: string;
  chatId: string | null;
  initialMessages: ChatMessage[];
  documentIds: string[] | undefined;
  selectedCount: number;
  totalReadyCount: number;
  enabled: boolean;
  onOpenCitation: (c: StoredCitation) => void;
  onSummarize: () => void;
  onCreateQuiz: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const chatIdRef = useRef<string | null>(chatId);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // "/" memfokuskan kolom pertanyaan.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(el.tagName) && !el.isContentEditable) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Ikuti jawaban yang sedang ditulis kalau pengguna berada di dekat bawah.
  const last = messages.at(-1);
  useEffect(() => {
    const nearBottom = window.innerHeight + window.scrollY > document.body.scrollHeight - 240;
    if (nearBottom) endRef.current?.scrollIntoView({ block: "end" });
  }, [last?.content, last?.status, messages.length]);

  const update = (id: string, fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((list) => list.map((m) => (m.id === id ? fn(m) : m)));

  async function ask(text: string, general = false) {
    if (!text.trim() || busy) return;
    const draftId = `draft-${crypto.randomUUID()}`;
    setMessages((list) => [
      ...list,
      ...(general
        ? []
        : [{ id: `q-${draftId}`, role: "user" as const, content: text, citations: [], general: false, feedback: null }]),
      { id: draftId, role: "assistant", content: "", citations: [], general, feedback: null, status: general ? "writing" : "searching", streaming: true },
    ]);
    setQuestion("");
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const wasNew = chatIdRef.current === null;
    let currentId = draftId;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, chatId: chatIdRef.current, question: text, documentIds, general }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const message = ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal mengirim pertanyaan.";
        update(draftId, (m) => ({ ...m, error: message, status: null, streaming: false }));
        return;
      }

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as ChatEvent;
          const id = currentId;
          switch (e.t) {
            case "meta":
              chatIdRef.current = e.chatId;
              break;
            case "status":
              update(id, (m) => ({ ...m, status: e.s }));
              break;
            case "text":
              update(id, (m) => ({ ...m, status: null, content: m.content + e.text }));
              break;
            case "cite":
              update(id, (m) => ({ ...m, citations: [...m.citations, e.citation] }));
              break;
            case "done":
              update(id, (m) => ({ ...m, id: e.messageId, noAnswer: e.noAnswer, general: e.general, streaming: false, status: null }));
              currentId = e.messageId;
              break;
            case "error":
              update(id, (m) => ({ ...m, error: e.message, streaming: false, status: null }));
              break;
          }
        }
      }
    } catch (err) {
      const aborted = (err as Error).name === "AbortError";
      update(currentId, (m) => ({
        ...m,
        streaming: false,
        status: null,
        error: aborted ? undefined : "Koneksi terputus. Coba lagi.",
        content: aborted && m.content ? `${m.content}\n\n_(Dihentikan.)_` : m.content,
      }));
    } finally {
      setBusy(false);
      abortRef.current = null;
      if (wasNew && chatIdRef.current) {
        // Percakapan baru: pasang di URL dan perbarui daftar riwayat.
        router.replace(`/app/c/${courseId}?chat=${chatIdRef.current}`, { scroll: false });
      }
      router.refresh();
    }
  }

  const askedBefore = (index: number) => {
    for (let i = index - 1; i >= 0; i--) if (messages[i]!.role === "user") return messages[i]!.content;
    return "";
  };

  const starterPrompts = [
    "Apa saja konsep utama yang dibahas di materi ini?",
    "Rangkum definisi dan istilah penting yang sering keluar di ujian.",
    "Jelaskan bagian yang paling sulit di materi ini dengan contoh sederhana.",
  ];

  return (
    <div className="flex min-h-[calc(100dvh-8.5rem)] flex-col">
      <div className="flex-1">
        {messages.length === 0 ? (
          <div className="max-w-[66ch] pt-2 sm:pt-6">
            <p className="font-mono text-meta text-ink-muted">Catatan tanya jawab</p>
            <h2 className="mt-2 font-display text-h2 text-ink">Tanya apa saja tentang {courseName}.</h2>
            <p className="mt-2 text-body text-ink-muted">
              Jawaban diambil langsung dari PDF yang kamu centang di kiri, lengkap dengan halaman sumbernya. Klik nomor
              sitasi untuk membuka halamannya.
            </p>
            {enabled && (
              <div className="mt-6">
                <p className="font-mono text-meta text-ink-muted">Atau mulai dari pertanyaan ini</p>
                <div className="mt-2.5 flex flex-col gap-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={busy || selectedCount === 0}
                      onClick={() => void ask(prompt)}
                      className="flex items-center justify-between gap-3 rounded-md border border-rule bg-surface px-4 py-3 text-left text-ui text-ink shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-accent/50 hover:bg-accent-soft/40 disabled:pointer-events-none disabled:opacity-50"
                    >
                      <span>{prompt}</span>
                      <ArrowUp className="size-4 shrink-0 rotate-45 text-ink-muted" strokeWidth={1.5} aria-hidden />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <ol className="flex max-w-[72ch] flex-col gap-7 pb-8">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <li key={m.id} className="rounded-md border border-rule bg-surface px-4 py-3">
                  <p className="font-mono text-meta text-ink-muted">Kamu</p>
                  <p className="mt-1 whitespace-pre-wrap text-body text-ink">{m.content}</p>
                </li>
              ) : (
                <li key={m.id}>
                  <AnswerBlock
                    message={m}
                    onOpenCitation={onOpenCitation}
                    onAskGeneral={() => ask(askedBefore(i), true)}
                    onFeedback={async (value) => {
                      update(m.id, (x) => ({ ...x, feedback: value }));
                      const res = await setFeedback(m.id, value);
                      if (!res.ok) toast({ tone: "danger", title: res.error });
                    }}
                  />
                </li>
              ),
            )}
          </ol>
        )}
        <div ref={endRef} />
      </div>

      <div className="sticky bottom-14 -mx-1 bg-paper px-1 pb-4 pt-3 lg:bottom-0">
        {enabled ? (
          <form
            className="max-w-[72ch] rounded-md border border-rule bg-surface shadow-[0_1px_2px_rgb(26_26_24/0.04)] transition-colors focus-within:border-accent"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-2.5 py-1.5">
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" onClick={onSummarize}>
                  <FileText /> Ringkas dokumen
                </Button>
                <Button size="sm" variant="ghost" onClick={onCreateQuiz}>
                  <ListChecks /> Buat kuis
                </Button>
                {messages.some((m) => m.role === "assistant" && !m.streaming && m.citations.length > 0) && (
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => ask("Jelaskan jawaban terakhir dengan lebih sederhana, pakai contoh.")}>
                    Jelaskan lebih sederhana
                  </Button>
                )}
              </div>
              <span
                className={cn(
                  "rounded-sm px-1.5 py-0.5 font-mono text-meta",
                  selectedCount === 0 ? "bg-danger-soft text-danger" : "bg-paper text-ink-muted",
                )}
              >
                {selectedCount === 0 ? "Belum ada materi dicentang" : `${selectedCount}/${totalReadyCount} materi aktif`}
              </span>
            </div>
            <div className="flex items-end gap-2 p-2.5">
              <label htmlFor="ask" className="sr-only">
                Pertanyaan
              </label>
              <textarea
                id="ask"
                ref={inputRef}
                rows={1}
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void ask(question);
                  }
                }}
                placeholder={`Tanya tentang materi ${courseName}…`}
                maxLength={2000}
                className="max-h-[200px] min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-ui text-ink placeholder:text-ink-muted focus-visible:outline-none"
              />
              {busy ? (
                <Button size="icon" variant="secondary" aria-label="Hentikan jawaban" onClick={() => abortRef.current?.abort()}>
                  <Square />
                </Button>
              ) : (
                <Button
                  size="icon"
                  variant="primary"
                  type="submit"
                  aria-label="Kirim pertanyaan"
                  disabled={!question.trim() || selectedCount === 0}
                >
                  <ArrowUp />
                </Button>
              )}
            </div>
          </form>
        ) : (
          <p className="max-w-[72ch] rounded-md border border-rule bg-surface px-4 py-3 text-small text-ink-muted">
            Tanya jawab belum aktif. Isi <code className="font-mono text-meta text-ink">OPENROUTER_API_KEY</code> di{" "}
            <code className="font-mono text-meta text-ink">.env.local</code>, lalu nyalakan ulang server.
          </p>
        )}
        {enabled && (
          <p className="mt-2 hidden items-center gap-1.5 text-meta text-ink-muted sm:flex">
            <Kbd>Enter</Kbd> kirim <span aria-hidden>·</span> <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> baris baru{" "}
            <span aria-hidden>·</span> <Kbd>/</Kbd> fokus ke sini
          </p>
        )}
      </div>
    </div>
  );
}

function AnswerBlock({
  message: m,
  onOpenCitation,
  onAskGeneral,
  onFeedback,
}: {
  message: ChatMessage;
  onOpenCitation: (c: StoredCitation) => void;
  onAskGeneral: () => void;
  onFeedback: (value: 1 | -1 | null) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [, startTransition] = useTransition();
  const byNumber = new Map(m.citations.map((c) => [c.n, c]));
  const docCount = new Set(m.citations.map((c) => c.documentId)).size;
  const open = (c: CitationData) => {
    const full = byNumber.get(c.n);
    if (full) onOpenCitation(full);
  };

  return (
    <div>
      <p className="font-mono text-meta text-ink-muted">
        {m.general
          ? "Di luar materi · dari pengetahuan umum"
          : m.status === "searching"
            ? "Mencari di materi…"
            : m.citations.length > 0
              ? `Dari ${m.citations.length} kutipan · ${docCount} dokumen`
              : m.streaming
                ? "Menulis jawaban…"
                : "Tanpa sumber dari materi"}
      </p>

      <article
        className={cn(
          "mt-2 border-l-2 pl-4 text-body text-ink",
          m.general ? "border-dashed border-ink-muted" : "border-rule",
        )}
        aria-busy={m.streaming || undefined}
      >
        {m.status && !m.content ? (
          <p className="flex items-center gap-2 font-mono text-meta text-ink-muted">
            <span aria-hidden className="size-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
            {m.status === "searching" ? "Mencari di materi…" : "Menulis jawaban…"}
          </p>
        ) : (
          <div className="answer">
          <ReactMarkdown
            components={{
              a: ({ href, children }) => {
                const match = href?.match(/^#cite-(\d+)$/);
                if (match) {
                  const c = byNumber.get(Number(match[1]));
                  return c ? <CitationMark citation={c} onOpen={open} /> : null;
                }
                return (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">
                    {children}
                  </a>
                );
              },
              img: () => null,
              h1: ({ children }) => <p className="font-semibold">{children}</p>,
              h2: ({ children }) => <p className="font-semibold">{children}</p>,
              h3: ({ children }) => <p className="font-semibold">{children}</p>,
            }}
          >
            {m.content}
          </ReactMarkdown>
          </div>
        )}

        {m.error && (
          <p role="alert" className="text-small text-danger">
            {m.error}
          </p>
        )}

        {!m.streaming && m.citations.length > 0 && (
          <SourceList citations={m.citations} onOpen={open} />
        )}
      </article>

      {!m.streaming && !m.error && m.content && (
        <div className="mt-2 flex flex-wrap items-center gap-1 pl-3">
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              await navigator.clipboard.writeText(plain(m.content));
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check /> : <Copy />} {copied ? "Tersalin" : "Salin"}
          </Button>
          {!m.id.startsWith("draft-") && (
            <>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Jawaban ini membantu"
                aria-pressed={m.feedback === 1}
                className={cn(m.feedback === 1 && "text-accent")}
                onClick={() => startTransition(() => onFeedback(m.feedback === 1 ? null : 1))}
              >
                <ThumbsUp />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Jawaban ini tidak membantu"
                aria-pressed={m.feedback === -1}
                className={cn(m.feedback === -1 && "text-danger")}
                onClick={() => startTransition(() => onFeedback(m.feedback === -1 ? null : -1))}
              >
                <ThumbsDown />
              </Button>
            </>
          )}
          {m.noAnswer && (
            <Button size="sm" variant="secondary" className="ml-2" onClick={onAskGeneral}>
              Jawab dari pengetahuan umum
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
