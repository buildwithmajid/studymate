import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/misc";
import { getCourse, getQuiz } from "@/lib/dal";
import { QuizRunner } from "./quiz-runner";

type Props = PageProps<"/app/c/[courseId]/quiz/[quizId]">;

export default function QuizPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[720px]" aria-busy>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-10 h-8 w-[80%]" />
          <Skeleton className="mt-6 h-40" />
        </div>
      }
    >
      <Quiz params={params} />
    </Suspense>
  );
}

async function Quiz({ params }: Pick<Props, "params">) {
  const { courseId, quizId } = await params;
  const [course, data] = await Promise.all([getCourse(courseId), getQuiz(courseId, quizId)]);
  if (!course || !data) notFound();

  return (
    <>
      <title>{`${data.quiz.title} · StudyMate`}</title>
      <QuizRunner
        courseId={course.id}
        courseName={course.name}
        quiz={{ id: data.quiz.id, title: data.quiz.title, difficulty: data.quiz.difficulty }}
        // Tanpa kunci jawaban: kunci dikirim server setelah jawaban dinilai.
        questions={data.questions.map((q) => ({ id: q.id, type: q.type as "mcq" | "short", prompt: q.prompt, options: q.options }))}
      />
    </>
  );
}
