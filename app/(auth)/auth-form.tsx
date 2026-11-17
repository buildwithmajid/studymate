"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { signIn, signInWithGoogle, signUp, type AuthState } from "./actions";

type Mode = "login" | "register";

export function AuthForm({ mode, googleEnabled }: { mode: Mode; googleEnabled: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? signIn : signUp, {});
  const fe = state.fieldErrors ?? {};

  return (
    <div className="flex flex-col gap-6">
      {googleEnabled && (
        <>
          <form action={signInWithGoogle}>
            <Button type="submit" className="w-full">
              <GoogleMark /> Lanjut dengan Google
            </Button>
          </form>
          <div className="flex items-center gap-3 font-mono text-meta text-ink-muted">
            <span className="h-px flex-1 bg-rule" />
            atau dengan email
            <span className="h-px flex-1 bg-rule" />
          </div>
        </>
      )}

      <form action={action} noValidate className="flex flex-col gap-4">
        {state.error && (
          <p role="alert" className="rounded-sm border-l-2 border-danger bg-danger-soft px-3 py-2 text-small text-ink">
            {state.error}
          </p>
        )}

        {mode === "register" && (
          <Field id="name" label="Nama" error={fe.name}>
            {(a11y) => (
              <Input {...a11y} name="name" autoComplete="name" defaultValue={state.values?.name} required />
            )}
          </Field>
        )}

        <Field id="email" label="Email" error={fe.email}>
          {(a11y) => (
            <Input
              {...a11y}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nama@kampus.ac.id"
              defaultValue={state.values?.email}
              required
            />
          )}
        </Field>

        <Field
          id="password"
          label="Password"
          error={fe.password}
          hint={mode === "register" ? "Minimal 8 karakter." : undefined}
        >
          {(a11y) => (
            <Input
              {...a11y}
              name="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
            />
          )}
        </Field>

        <Button
          type="submit"
          variant="primary"
          className="mt-2 w-full"
          pending={pending}
          pendingLabel={mode === "login" ? "Memeriksa…" : "Membuat akun…"}
        >
          {mode === "login" ? "Masuk" : "Buat akun"}
        </Button>
      </form>

      <p className="text-small text-ink-muted">
        {mode === "login" ? "Belum punya akun? " : "Sudah punya akun? "}
        <Link
          href={mode === "login" ? "/register" : "/login"}
          className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
        >
          {mode === "login" ? "Daftar" : "Masuk"}
        </Link>
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4Z" />
    </svg>
  );
}
