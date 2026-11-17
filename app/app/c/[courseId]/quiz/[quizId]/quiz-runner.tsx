"use client";

import { ArrowLeft, Check, RotateCcw, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { SourceList } from "@/components/workspace/citation";
import type { ViewerTarget } from "@/components/workspace/pdf-viewer";
import { cn } from "@/lib/cn";
import { selfMark, submitAttempt, type GradedAnswer } from "../../quiz-actions";

const PdfViewer = dynamic(() => import("@/components/workspace/pdf-viewer"), { ssr: false });

type Question = { id: string; type: "mcq" | "short"; prompt: string; options: string[] };
const LETTERS = ["A", "B", "C", "D"];

export function QuizRunner({
  courseId,
  courseName,
  quiz,
  questions,
}: {
  courseId: string;
  courseName: string;
  quiz: { id: string; title: string; difficulty: string };
  questions: Question[];
}) {
  const toast = useToast();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ attemptId: string; graded: GradedAnswer[] } | null>(null);
  const [submitting, startSubmit] = useTransition();
  const [viewer, setViewer] = useState<ViewerTarget | null>(null);
  const shortRef = useRef<HTMLInputElement>(null);

  const q = questions[index]!;
  const last = index === questions.length - 1;
  const answeredCount = questions.filter((x) => (answers[x.id] ?? "").trim()).length;

  const finish = useCallback(() => {
    startSubmit(async () => {
      const res = await submitAttempt({
        quizId: quiz.id,
        answers: questions.map((x) => ({ questionId: x.id, given: answers[x.id] ?? "" })),
      });
      if (!res.ok) return void toast({ tone: "danger", title: res.error });
      setResult({ attemptId: res.attemptId, graded: res.graded });
      window.scrollTo({ top: 0 });
    });
  }, [answers, questions, quiz.id, toast]);

  const next = useCallback(() => {
    if (last) finish();
    else setIndex((i) => i + 1);
  }, [last, finish]);

  // Keyboard: 1–4 pilih opsi, Enter lanjut, ← kembali.
  useEffect(() => {
    if (result) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).tagName === "INPUT";
      if (!typing && q.type === "mcq" && /^[1-4]$/.test(e.key)) {
        setAnswers((a) => ({ ...a, [q.id]: String(Number(e.key) - 1) }));
      } else if (e.key === "Enter" && !e.isComposing && (answers[q.id] ?? "").trim()) {
        e.preventDefault();
        next();
      } else if (!typing && e.key === "ArrowLeft" && index > 0) {
        setIndex((i) => i - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, answers, index, next, result]);

  useEffect(() => {
    if (q.type === "short" && !result) shortRef.current?.focus();
  }, [q, result]);

  if (result) {
    return (
      <Results
        courseId={courseId}
        courseName={courseName}
        quiz={quiz}
        questions={questions}
        result={result}
        onRetry={() => {
          setAnswers({});
          setIndex(0);
          setResult(null);
        }}
        onOpen={setViewer}
        viewer={viewer}
      />
    );
  }

  return (
    <div className="mx-auto max-w-[720px]">
      <Link href={`/app/c/${courseId}`} className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" strokeWidth={1.5} /> {courseName}
      </Link>

      <div className="mt-6 flex items-baseline justify-between gap-4">
        <p className="truncate font-mono text-meta text-ink-muted">
          {quiz.title} · {quiz.difficulty}
        </p>
        <p className="shrink-0 font-mono text-meta text-ink-muted">
          {index + 1} / {questions.length}
        </p>
      </div>
      <div className="mt-2 h-0.5 w-full overflow-hidden rounded-full bg-rule" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index + 1}>
        <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
      </div>

      <h1 className="mt-10 font-display text-h2 text-ink">{q.prompt}</h1>

      {q.type === "mcq" ? (
        <div role="radiogroup" aria-label="Pilihan jawaban" className="mt-8 flex flex-col gap-2">
          {q.options.map((opt, i) => {
            const checked = answers[q.id] === String(i);
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => setAnswers((a) => ({ ...a, [q.id]: String(i) }))}
                className={cn(
                  "flex items-start gap-3 rounded-md border bg-surface px-4 py-3 text-left text-body text-ink transition-colors duration-150",
                  checked ? "border-accent bg-accent-soft" : "border-rule hover:border-ink-muted",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-6 shrink-0 place-items-center rounded-sm border font-mono text-meta",
                    checked ? "border-accent bg-accent text-on-accent" : "border-rule text-ink-muted",
                  )}
                >
                  {LETTERS[i]}
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-8">
          <label htmlFor={`a-${q.id}`} className="text-small font-medium text-ink">
            Jawabanmu
          </label>
          <Input
            id={`a-${q.id}`}
            ref={shortRef}
            className="mt-1.5 h-11 text-body"
            value={answers[q.id] ?? ""}
            onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
            placeholder="Satu sampai beberapa kata"
            maxLength={200}
            autoComplete="off"
          />
        </div>
      )}

      <div className="mt-10 flex items-center justify-between gap-3">
        <Button variant="ghost" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
          Sebelumnya
        </Button>
        <div className="flex items-center gap-3">
          {last && <span className="font-mono text-meta text-ink-muted">{answeredCount}/{questions.length} terjawab</span>}
          <Button variant={last ? "primary" : "secondary"} onClick={next} pending={submitting} pendingLabel="Menilai…">
            {last ? "Selesai & lihat hasil" : (answers[q.id] ?? "").trim() ? "Lanjut" : "Lewati"}
          </Button>
        </div>
      </div>

      <p className="mt-6 hidden items-center gap-1.5 text-meta text-ink-muted sm:flex">
        {q.type === "mcq" && (
          <>
            <Kbd>1</Kbd>–<Kbd>4</Kbd> pilih <span aria-hidden>·</span>
          </>
        )}
        <Kbd>Enter</Kbd> lanjut <span aria-hidden>·</span> <Kbd>←</Kbd> sebelumnya
      </p>
    </div>
  );
}

function Results({
  courseId,
  courseName,
  quiz,
  questions,
  result,
  onRetry,
  onOpen,
  viewer,
}: {
  courseId: string;
  courseName: string;
  quiz: { id: string; title: string };
  questions: Question[];
  result: { attemptId: string; graded: GradedAnswer[] };
  onRetry: () => void;
  onOpen: (t: ViewerTarget | null) => void;
  viewer: ViewerTarget | null;
}) {
  const [graded, setGraded] = useState(result.graded);
  const [, startTransition] = useTransition();
  const byId = new Map(graded.map((g) => [g.questionId, g]));
  const score = graded.filter((g) => g.result === "correct").length;
  const unsure = graded.filter((g) => g.result === "unsure").length;

  const mark = (questionId: string, correct: boolean) => {
    setGraded((list) => list.map((g) => (g.questionId === questionId ? { ...g, result: correct ? "correct" : "wrong" } : g)));
    startTransition(async () => {
      await selfMark(result.attemptId, questionId, correct);
    });
  };

  return (
    <div className="mx-auto max-w-[720px]">
      <Link href={`/app/c/${courseId}`} className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" strokeWidth={1.5} /> {courseName}
      </Link>

      <div className="mt-8 border-b border-rule pb-8">
        <p className="font-mono text-meta text-ink-muted">{quiz.title}</p>
        <p className="mt-3 font-display text-h1 text-ink">
          {score} <span className="text-ink-muted">/ {graded.length}</span>
        </p>
        <p className="mt-1 text-ui text-ink-muted">
          {Math.round((score / graded.length) * 100)}% benar
          {unsure > 0 && ` · ${unsure} jawaban isian perlu kamu nilai sendiri`}
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="primary" onClick={onRetry}>
            <RotateCcw /> Ulangi kuis
          </Button>
          <Link
            href={`/app/c/${courseId}`}
            className="inline-flex h-9 items-center rounded-sm border border-rule bg-surface px-3.5 text-ui font-medium text-ink hover:border-ink-muted"
          >
            Kembali ke materi
          </Link>
        </div>
      </div>

      <ol className="flex flex-col">
        {questions.map((q, i) => {
          const g = byId.get(q.id)!;
          const givenText =
            q.type === "mcq" ? (g.given ? `${LETTERS[Number(g.given)]}. ${q.options[Number(g.given)]}` : "Tidak dijawab") : g.given || "Tidak dijawab";
          const keyText = q.type === "mcq" && g.answerIndex !== null ? `${LETTERS[g.answerIndex]}. ${g.answer}` : g.answer;
          return (
            <li key={q.id} className="border-b border-rule py-6">
              <div className="flex items-start gap-3">
                <span className="mt-1 w-6 shrink-0 font-mono text-meta text-ink-muted">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-4">
                    <p className="text-body font-medium text-ink">{q.prompt}</p>
                    <ResultTag result={g.result} />
                  </div>
                  <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-ui">
                    <dt className="font-mono text-meta leading-[1.375rem] text-ink-muted">Jawabanmu</dt>
                    <dd className={cn(g.result === "wrong" ? "text-danger" : "text-ink")}>{givenText}</dd>
                    {g.result !== "correct" && (
                      <>
                        <dt className="font-mono text-meta leading-[1.375rem] text-ink-muted">Kunci</dt>
                        <dd className="text-ink">{keyText}</dd>
                      </>
                    )}
                  </dl>
                  {g.result === "unsure" && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-small text-ink-muted">Bandingkan dengan kunci:</span>
                      <Button size="sm" onClick={() => mark(q.id, true)}>
                        <Check /> Jawabanku benar
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => mark(q.id, false)}>
                        <X /> Salah
                      </Button>
                    </div>
                  )}
                  <div className="mt-4 border-l-2 border-rule pl-4">
                    <p className="text-ui text-ink">{g.explanation}</p>
                    <SourceList
                      citations={[g.citation]}
                      onOpen={() =>
                        onOpen({
                          documentId: g.citation.documentId,
                          title: g.citation.documentTitle,
                          page: g.citation.page,
                          quote: g.citation.quote,
                          nonce: Date.now(),
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {viewer && (
        <>
          <div aria-hidden className="fixed inset-0 z-30 bg-ink/20" onClick={() => onOpen(null)} />
          <div role="dialog" aria-label={`Dokumen ${viewer.title}`} className="fixed inset-y-0 right-0 z-40 w-full max-w-[640px] border-l border-rule shadow-float">
            <PdfViewer key={`${viewer.documentId}-${viewer.nonce}`} target={viewer} onClose={() => onOpen(null)} />
          </div>
        </>
      )}
    </div>
  );
}

function ResultTag({ result }: { result: GradedAnswer["result"] }) {
  const map = {
    correct: { label: "Benar", cls: "text-accent", dot: "bg-accent" },
    wrong: { label: "Salah", cls: "text-danger", dot: "bg-danger" },
    unsure: { label: "Nilai sendiri", cls: "text-ink-muted", dot: "border border-ink-muted" },
  }[result];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 font-mono text-meta", map.cls)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", map.dot)} />
      {map.label}
    </span>
  );
}
