
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { api } from "@/shared/utils/client";
import Notice from "@/shared/components/ui/Notice";

export default function AdminLoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const result = await api<{ role: string }>("/api/auth/login", "POST", {
        identifier,
        password,
        expectedRole: "admin",
      });

      if (result.role !== "admin") {
        throw new Error("This account is not authorized to access the Admin Portal.");
      }

      router.replace("/admin");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Unable to sign in.");
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#101211] px-4 py-10 text-[#f5f3e8] sm:px-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_12%,rgba(245,215,110,0.13),transparent_38%),radial-gradient(ellipse_at_90%_85%,rgba(245,215,110,0.08),transparent_35%)]" />
      <div className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full border border-[#f5d76e]/10" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-80 w-80 rounded-full border border-[#f5d76e]/10" />

      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#5a5030]/60 bg-[#191c1a]/95 shadow-[0_30px_100px_rgba(0,0,0,0.5)] lg:grid-cols-[1.05fr_0.95fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[#393d36] bg-[linear-gradient(145deg,#25251e,#171a18_68%)] p-10 lg:flex xl:p-14">
          <div className="absolute -right-20 top-24 h-64 w-64 rounded-full bg-[#f5d76e]/[0.07] blur-3xl" />
          <div className="relative">
            <div className="mb-12 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f5d76e]/40 bg-[#f5d76e]/10 text-2xl text-[#ffe98a] shadow-[0_0_35px_rgba(245,215,110,0.12)]">♛</div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-[#f5d76e]">KBC Saloon Academy</p>
            <h1 className="max-w-md font-serif text-4xl font-semibold leading-tight text-[#fff4c4] xl:text-5xl">Your academy.<br />Your command.</h1>
            <p className="mt-5 max-w-sm text-sm leading-7 text-[#aaa995]">A dedicated workspace to manage students, courses and the academy experience.</p>
          </div>
          <div className="relative flex items-center gap-3 rounded-2xl border border-[#49422d] bg-black/20 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5d76e]/10 text-[#ffe98a]"><ShieldCheck size={20} /></div>
            <div><p className="text-sm font-medium text-[#eee7ce]">Administrator access</p><p className="mt-0.5 text-xs text-[#99988c]">Secure academy management portal</p></div>
          </div>
        </div>

        <div className="flex items-center px-6 py-10 sm:px-10 lg:px-12 xl:px-14">
          <form onSubmit={submit} className="mx-auto w-full max-w-md">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#f5d76e]/40 bg-[#f5d76e]/10 text-xl text-[#ffe98a]">♛</div>
              <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f5d76e]">KBC Saloon Academy</p><p className="text-xs text-[#99988c]">Administrator portal</p></div>
            </div>

            <div className="mb-8">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#f5d76e]/20 bg-[#f5d76e]/[0.07] px-3 py-1.5 text-xs font-medium text-[#f5d76e]"><Sparkles size={13} /> ADMINISTRATOR SIGN IN</div>
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#fff4c4] sm:text-4xl">Welcome back</h2>
              <p className="mt-2 text-sm leading-6 text-[#aaa995]">Sign in with your administrator credentials to continue.</p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#c8c2ad]" htmlFor="admin-identifier">Admin email or phone</label>
                <div className="relative">
                  <Mail size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#aaa995]" />
                  <input id="admin-identifier" className="w-full rounded-xl border border-[#41443b] bg-[#101311] py-3.5 pl-11 pr-4 text-sm text-[#f5f3e8] outline-none transition placeholder:text-[#77786e] focus:border-[#e5c65e] focus:ring-2 focus:ring-[#e5c65e]/10" value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" placeholder="Enter email or phone" required />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#c8c2ad]" htmlFor="admin-password">Password</label>
                <div className="relative">
                  <LockKeyhole size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#aaa995]" />
                  <input id="admin-password" className="w-full rounded-xl border border-[#41443b] bg-[#101311] py-3.5 pl-11 pr-4 text-sm text-[#f5f3e8] outline-none transition placeholder:text-[#77786e] focus:border-[#e5c65e] focus:ring-2 focus:ring-[#e5c65e]/10" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" placeholder="Enter your password" required />
                </div>
              </div>
            </div>

            <div className="mt-4"><Notice msg={error ? { ok: false, t: error } : null} /></div>
            <button className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f5d76e] to-[#e9c354] px-5 py-3.5 text-sm font-bold text-[#171812] shadow-[0_8px_24px_rgba(229,198,94,0.16)] transition hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60" disabled={busy}>
              {busy ? "Signing in…" : "Login to Admin Portal"}
              {!busy && <span aria-hidden="true">→</span>}
            </button>
            <p className="mt-7 text-center text-xs text-[#85867b]">Protected access · KBC Saloon Academy</p>
          </form>
        </div>
      </section>
    </main>
  );
}