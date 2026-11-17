import type { Metadata } from "next";
import { googleEnabled } from "@/lib/auth";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Daftar" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="font-display text-h2 text-ink">Buat akun</h1>
      <p className="mb-8 mt-2 text-ui text-ink-muted">Gratis. Materi kamu hanya bisa dilihat oleh kamu.</p>
      <AuthForm mode="register" googleEnabled={googleEnabled} />
    </>
  );
}
