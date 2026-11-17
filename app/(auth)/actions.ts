"use server";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth, googleEnabled } from "@/lib/auth";

export type AuthState = {
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "password", string>>;
  values?: { name?: string; email?: string };
};

const email = z.email("Format email belum benar. Contoh: nama@kampus.ac.id").trim().toLowerCase();

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Isi nama kamu.").max(80, "Nama terlalu panjang."),
  email,
  password: z.string().min(8, "Password minimal 8 karakter.").max(128, "Password terlalu panjang."),
});

const signInSchema = z.object({
  email,
  password: z.string().min(1, "Isi password kamu."),
});

function fieldErrors(error: z.ZodError): AuthState["fieldErrors"] {
  const out: AuthState["fieldErrors"] = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof NonNullable<AuthState["fieldErrors"]>;
    out[key] ??= issue.message;
  }
  return out;
}

function errorCode(err: unknown): string | undefined {
  if (!isAPIError(err)) return undefined;
  const body = err.body as { code?: string } | undefined;
  return body?.code;
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { name: raw.name, email: raw.email };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    await auth.api.signUpEmail({ body: parsed.data, headers: await headers() });
  } catch (err) {
    const code = errorCode(err);
    if (code === "USER_ALREADY_EXISTS" || code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      return { fieldErrors: { email: "Email ini sudah terdaftar. Masuk saja?" }, values };
    }
    console.error("[auth] signUp gagal", code ?? err);
    return { error: "Pendaftaran gagal karena masalah di server. Coba lagi sebentar.", values };
  }
  redirect("/app");
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { email: raw.email };
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    await auth.api.signInEmail({ body: parsed.data, headers: await headers() });
  } catch (err) {
    const code = errorCode(err);
    if (code === "INVALID_EMAIL_OR_PASSWORD") {
      return { error: "Email atau password salah.", values };
    }
    console.error("[auth] signIn gagal", code ?? err);
    return { error: "Gagal masuk karena masalah di server. Coba lagi sebentar.", values };
  }
  redirect("/app");
}

export async function signInWithGoogle() {
  if (!googleEnabled) redirect("/login");
  const res = await auth.api.signInSocial({
    body: { provider: "google", callbackURL: "/app" },
    headers: await headers(),
  });
  if (!res.url) redirect("/login");
  redirect(res.url);
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}
