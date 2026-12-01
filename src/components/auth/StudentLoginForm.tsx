
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, GraduationCap, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { api } from "@/lib/client";
import Notice from "@/components/ui/Notice";

export default function StudentLoginForm() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    setActivated(new URLSearchParams(window.location.search).get("activated") === "1");
  }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setErr(null);
    setCode(null);
    try {
      const data = await api("/api/auth/login", "POST", { identifier: id, password: pw, expectedRole: "student" });
      router.push(data.role === "admin" ? "/admin" : "/student");
      router.refresh();
    } catch (error: any) {
      setErr(error.message);
      setCode(error.code ?? null);
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#101211] px-4 py-10 text-[#f5f3e8] sm:px-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_15%,rgba(245,215,110,0.12),transparent_35%),radial-gradient(ellipse_at_90%_90%,rgba(245,215,110,0.07),transparent_34%)]" />
      <div className="pointer-events-none absolute -right-24 top-12 h-80 w-80 rounded-full border border-[#f5d76e]/10" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full border border-[#f5d76e]/10" />

      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#514a32] bg-[#191c1a]/95 shadow-[0_30px_100px_rgba(0,0,0,0.5)] lg:grid-cols-[1fr_1fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-[linear-gradient(145deg,#29271e,#171a18_72%)] p-10 lg:flex xl:p-14">
          <div className="absolute -bottom-20 -left-16 h-72 w-72 rounded-full bg-[#f5d76e]/[0.08] blur-3xl" />
          <div className="relative">
            <div className="mb-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f5d76e]/35 bg-[#f5d76e]/10 text-[#ffe98a]"><GraduationCap size={29} /></div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.26em] text-[#f5d76e]">KBC Saloon Academy</p>
            <h1 className="max-w-md font-serif text-4xl font-semibold leading-tight text-[#fff4c4] xl:text-5xl">Learn. Practice.<br />Create your future.</h1>
            <p className="mt-5 max-w-sm text-sm leading-7 text-[#aaa995]">Continue your learning journey with your courses, lessons and academy resources.</p>
          </div>
          <div className="relative grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#49422d] bg-black/20 p-4"><BookOpen size={20} className="mb-3 text-[#f5d76e]" /><p className="text-sm font-medium text-[#eee7ce]">Your courses</p><p className="mt-1 text-xs text-[#99988c]">Pick up where you left off</p></div>
            <div className="rounded-2xl border border-[#49422d] bg-black/20 p-4"><ShieldCheck size={20} className="mb-3 text-[#f5d76e]" /><p className="text-sm font-medium text-[#eee7ce]">Secure learning</p><p className="mt-1 text-xs text-[#99988c]">Your account, your progress</p></div>
          </div>
        </div>

        <div className="flex items-center px-6 py-10 sm:px-10 lg:px-12 xl:px-14">
          <form onSubmit={submit} className="mx-auto w-full max-w-md">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#f5d76e]/35 bg-[#f5d76e]/10 text-[#ffe98a]"><GraduationCap size={24} /></div>
              <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f5d76e]">KBC Saloon Academy</p><p className="text-xs text-[#99988c]">Student learning portal</p></div>
            </div>

            <div className="mb-8">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#f5d76e]/20 bg-[#f5d76e]/[0.07] px-3 py-1.5 text-xs font-medium text-[#f5d76e]"><GraduationCap size={14} /> STUDENT PORTAL</div>
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#fff4c4] sm:text-4xl">Welcome back!</h2>
              <p className="mt-2 text-sm leading-6 text-[#aaa995]">Sign in to continue learning and growing your skills.</p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#c8c2ad]" htmlFor="student-identifier">Email or phone</label>
                <div className="relative"><Mail size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#aaa995]" /><input id="student-identifier" className="w-full rounded-xl border border-[#41443b] bg-[#101311] py-3.5 pl-11 pr-4 text-sm text-[#f5f3e8] outline-none transition placeholder:text-[#77786e] focus:border-[#e5c65e] focus:ring-2 focus:ring-[#e5c65e]/10" value={id} onChange={(event) => setId(event.target.value)} autoComplete="username" placeholder="Enter your email or phone" required /></div>
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#c8c2ad]" htmlFor="student-password">Password</label>
                <div className="relative"><LockKeyhole size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#aaa995]" /><input id="student-password" className="w-full rounded-xl border border-[#41443b] bg-[#101311] py-3.5 pl-11 pr-4 text-sm text-[#f5f3e8] outline-none transition placeholder:text-[#77786e] focus:border-[#e5c65e] focus:ring-2 focus:ring-[#e5c65e]/10" type="password" value={pw} onChange={(event) => setPw(event.target.value)} autoComplete="current-password" placeholder="Enter your password" required /></div>
              </div>
            </div>

            <div className="my-5 flex items-start gap-3 rounded-xl border border-[#49422d] bg-[#f5d76e]/[0.045] p-3.5"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#f5d76e]" /><p className="text-xs leading-5 text-[#aaa995]">Videos play on one device at a time. Logging in here signs you out of other devices.</p></div>
            <Notice msg={err ? { ok: false, t: err } : activated ? { ok: true, t: "Your account is activated. Please log in." } : null} />
            {code === "NOT_ACTIVATED" && <p className="mb-3 mt-3 text-sm"><Link href="/activate" className="font-medium text-[#f5d76e] underline-offset-4 hover:underline">Verify &amp; Activate Account →</Link></p>}
            <button className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f5d76e] to-[#e9c354] px-5 py-3.5 text-sm font-bold text-[#171812] shadow-[0_8px_24px_rgba(229,198,94,0.16)] transition hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60" disabled={busy}>{busy ? "Logging in…" : "Login to Student Portal"}{!busy && <span aria-hidden="true">→</span>}</button>
            <p className="mt-7 text-center text-xs text-[#85867b]">Keep learning · Keep creating · KBC Saloon Academy</p>
          </form>
        </div>
      </section>
    </main>
  );
}