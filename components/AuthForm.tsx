"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await send(mode, Object.fromEntries(new FormData(e.currentTarget)));
  }

  // The shared demo account (created by prisma/seed.ts on every start), so visitors can try it in one click.
  const tryDemo = () => send("login", { email: "demo@example.com", password: "demo-password" });

  async function send(action: "login" | "register", body: Record<string, FormDataEntryValue>) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/auth/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      router.push("/dashboard");
      router.refresh();
    } else {
      setError((await res.json().catch(() => ({}))).error ?? "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={onSubmit} className="card w-full max-w-sm space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold"><img src="/icon.svg" alt="" width={26} height={26} /> Portfolio Tracker</h1>
          <p className="text-sm text-slate-400">{isRegister ? "Create your account" : "Sign in to your portfolio"}</p>
        </div>
        {isRegister && (
          <label className="block space-y-1 text-sm">
            <span>Name</span>
            <input name="name" required className="input" autoComplete="name" />
          </label>
        )}
        <label className="block space-y-1 text-sm">
          <span>Email</span>
          <input name="email" type="email" required className="input" autoComplete="email" />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Password</span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            className="input"
            autoComplete={isRegister ? "new-password" : "current-password"}
          />
        </label>
        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
        <button className="btn w-full" disabled={busy}>
          {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
        </button>
        {!isRegister && (
          <button type="button" className="w-full rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800" disabled={busy} onClick={tryDemo}>
            Try the demo account
          </button>
        )}
        <p className="text-center text-sm text-slate-400">
          {isRegister ? (
            <>Already have an account? <Link className="text-emerald-400" href="/login">Sign in</Link></>
          ) : (
            <>New here? <Link className="text-emerald-400" href="/register">Create an account</Link></>
          )}
        </p>
      </form>
    </main>
  );
}
