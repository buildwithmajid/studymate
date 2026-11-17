import type { Metadata } from "next";
import { googleEnabled } from "@/lib/auth";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <>
      <h1 className="font-display text-h2 text-ink">Masuk</h1>
      <p className="mb-8 mt-2 text-ui text-ink-muted">Lanjutkan belajar dari materi yang sudah kamu unggah.</p>
      <AuthForm mode="login" googleEnabled={googleEnabled} />
    </>
  );
}
