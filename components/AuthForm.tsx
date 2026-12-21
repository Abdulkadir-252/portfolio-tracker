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
    setBusy(true);
    setError(null);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/auth/${mode}`, {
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
          <h1 className="text-xl font-semibold">📈 Portfolio Tracker</h1>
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
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button className="btn w-full" disabled={busy}>
          {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
        </button>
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
