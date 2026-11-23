import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/misc";
import { getCourse, listFlashcards, listQuizzes } from "@/lib/dal";
import { FlashcardDeck } from "./flashcard-deck";

type Props = PageProps<"/app/c/[courseId]/flashcards">;

export default function FlashcardsPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[760px]" aria-busy>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-8 h-8 w-56" />
          <Skeleton className="mt-6 h-56" />
        </div>
      }
    >
      <FlashcardsLoader params={params} />
    </Suspense>
  );
}

async function FlashcardsLoader({ params }: Pick<Props, "params">) {
  const { courseId } = await params;
  const [course, cards, quizzes] = await Promise.all([
    getCourse(courseId),
    listFlashcards(courseId),
    listQuizzes(courseId),
  ]);
  if (!course) notFound();

  const now = new Date().getTime();
  return (
    <>
      <title>{`Flashcard · ${course.name} · StudyMate`}</title>
      <FlashcardDeck
        courseId={course.id}
        courseName={course.name}
        hasQuizzes={quizzes.length > 0}
        cards={cards.map((c) => ({
          id: c.id,
          front: c.front,
          back: c.back,
          citation: c.citation,
          repetitions: c.repetitions,
          intervalDays: c.intervalDays,
          easeFactor: c.easeFactor,
          due: c.nextReviewAt.getTime() <= now,
          nextReviewIso: c.nextReviewAt.toISOString(),
        }))}
      />
    </>
  );
}
