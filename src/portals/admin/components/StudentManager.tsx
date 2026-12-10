
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, GraduationCap, Mail, Phone, Plus, RefreshCw, Search, ShieldCheck, Trash2, UserRound, Users } from "lucide-react";
import Modal from "@/shared/components/ui/Modal";
import Notice from "@/shared/components/ui/Notice";
import { api } from "@/shared/utils/client";

type CaptureRestrictionSummary = {
  restrictionId: number;
  courseId: number;
  courseName: string;
  status: string;
  attemptCount: number;
  restrictedAt?: string | null;
  lastReason?: string | null;
};

type S = {
  id: number;
  name: string;
  email: string;
  phone: string;
  status: string;
  blocked_at?: string | null;
  block_reason?: string | null;
  courses: { enrollmentId: number; name: string; active: boolean; payment: string }[];
  capture_restrictions?: CaptureRestrictionSummary[];
};

type Course = { id: number; name: string; days: number };

type PaginationMeta = {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

type StudentStats = {
  total: number;
  active: number;
  pending: number;
};

export default function StudentManager({
  students,
  courses,
  pagination,
  initialSearch = "",
  stats,
}: {
  students: S[];
  courses: Course[];
  pagination?: PaginationMeta;
  initialSearch?: string;
  stats?: StudentStats;
}) {
  const router = useRouter();
  const [form, setForm] = useState<any>(null);
  const [message, setMessage] = useState<{ ok: boolean; t: string } | null>(null);
  const [search, setSearch] = useState(initialSearch);

  const navigateStudents = (nextPage: number, nextSearch: string) => {
    const qs = new URLSearchParams();
    if (nextPage > 1) qs.set("page", String(nextPage));
    if (nextSearch.trim()) qs.set("search", nextSearch.trim());
    const suffix = qs.toString();
    router.push(suffix ? `/admin/students?${suffix}` : "/admin/students");
  };

  const run = async (fn: () => Promise<any>, done: (data: any) => string) => {
    try {
      const data = await fn();
      setMessage({ ok: true, t: done(data) });
      router.refresh();
      return true;
    } catch (error: any) {
      setMessage({ ok: false, t: error.message });
      return false;
    }
  };

  const save = async () => {
    const body = { name: form.name, email: form.email, phone: form.phone };
    const saved = form.id
      ? await run(() => api(`/api/admin/students/${form.id}`, "PUT", body), () => "Student details updated successfully.")
      : await run(() => api("/api/admin/students", "POST", { ...body, courseId: form.courseId, paymentStatus: form.paymentStatus, reference: form.reference }), (data) => {
          const payment = data.paymentStatus === "paid" ? "Payment recorded." : "Payment is pending — course access starts once you mark it paid.";
          if (data.created) return `New account created for ${data.account.name}. ${payment} Use “Resend code” to send the WhatsApp activation OTP.`;
          return `Added to the existing account of ${data.account.name} (existing courses are unchanged). ${payment}`;
        });
    if (saved) setForm(null);
  };

  const visibleStudents = pagination
    ? students
    : students.filter((student) =>
        `${student.name} ${student.email} ${student.phone}`.toLowerCase().includes(search.toLowerCase()),
      );
  const totalCount = stats?.total ?? students.length;
  const activeCount =
    stats?.active ?? students.filter((student) => student.status === "active").length;
  const pendingCount =
    stats?.pending ?? students.filter((student) => student.status === "pending").length;
  const filteredTotal = pagination?.totalCount ?? visibleStudents.length;

  return (
    <section className="space-y-6 text-[#f5f3e8]">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#e7cb70]">Academy management</p>
          <h1 className="font-serif text-3xl font-semibold text-[#fff0b0] sm:text-4xl">Students</h1>
          <p className="mt-2 text-sm text-[#aaa995]">Manage student accounts, course enrolments and device access.</p>
        </div>
        <button className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-gradient-to-r from-[#f5d76e] to-[#e9c354] px-5 py-3 text-sm font-bold text-[#171812] shadow-lg shadow-[#e9c354]/10 transition hover:-translate-y-0.5 hover:brightness-105 sm:self-auto" onClick={() => { setMessage(null); setForm({ id: 0, name: "", email: "", phone: "", courseId: courses[0]?.id, paymentStatus: "paid", reference: "" }); }}><Plus size={17} /> Enroll student</button>
      </div>

      <Notice msg={!form ? message : null} />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#4b4634] bg-gradient-to-br from-[#24251f] to-[#191c1a] p-5 shadow-lg shadow-black/10">
          <div className="flex items-center justify-between"><span className="text-sm text-[#aaa995]">Total students</span><Users size={19} className="text-[#e9cf78]" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums text-[#fff0b0]">{totalCount}</p>
          <p className="mt-1 text-xs text-[#85867b]">Registered academy accounts</p>
        </div>
        <div className="rounded-2xl border border-[#35483a] bg-gradient-to-br from-[#202820] to-[#191c1a] p-5 shadow-lg shadow-black/10">
          <div className="flex items-center justify-between"><span className="text-sm text-[#aaa995]">Active accounts</span><ShieldCheck size={19} className="text-[#a8d2a6]" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums text-[#c7e5bd]">{activeCount}</p>
          <p className="mt-1 text-xs text-[#85867b]">Students ready to sign in</p>
        </div>
        <div className="rounded-2xl border border-[#55462e] bg-gradient-to-br from-[#2a251d] to-[#191c1a] p-5 shadow-lg shadow-black/10">
          <div className="flex items-center justify-between"><span className="text-sm text-[#aaa995]">Awaiting activation</span><UserRound size={19} className="text-[#e8bd72]" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums text-[#f0ce91]">{pendingCount}</p>
          <p className="mt-1 text-xs text-[#85867b]">Accounts yet to be activated</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#41443b] bg-[#191c1a]/95 shadow-xl shadow-black/10">
        <div className="flex flex-col gap-4 border-b border-[#393d36] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div><h2 className="font-serif text-xl font-semibold text-[#fff0b0]">Students list</h2><p className="mt-1 text-xs text-[#929387]">{filteredTotal} student{filteredTotal === 1 ? "" : "s"} in your academy</p></div>
          <form
            className="flex w-full items-center gap-2 sm:max-w-sm"
            onSubmit={(event) => {
              event.preventDefault();
              if (pagination) navigateStudents(1, search);
            }}
          >
            <div className="relative flex-1"><Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#85867b]" /><input aria-label="Search students" className="w-full rounded-xl border border-[#41443b] bg-[#101311] py-2.5 pl-10 pr-4 text-sm text-[#f5f3e8] outline-none placeholder:text-[#77786e] focus:border-[#d9bd63]" placeholder="Search name, email or phone" value={search} onChange={(event) => { const next = event.target.value; setSearch(next); if (pagination && next === "" && initialSearch !== "") navigateStudents(1, ""); }} /></div>
            {pagination && <button type="submit" className="rounded-xl border border-[#514a32] bg-[#222521] px-3.5 py-2.5 text-xs font-semibold text-[#e9cf78] transition hover:border-[#d9bd63]">Search</button>}
          </form>
        </div>

        {visibleStudents.length === 0 ? (
          <div className="px-6 py-14 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#514a32] bg-[#f5d76e]/[0.07] text-[#e9cf78]"><GraduationCap size={23} /></div><p className="font-medium text-[#eee7ce]">{students.length ? "No students match your search" : "No students yet"}</p><p className="mt-1 text-sm text-[#929387]">{students.length ? "Try another name, email or phone number." : "Enroll your first student to get started."}</p></div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-[#222521] text-[11px] uppercase tracking-[0.12em] text-[#aaa995]"><tr><th className="px-5 py-4 font-semibold">Student</th><th className="px-5 py-4 font-semibold">Contact</th><th className="px-5 py-4 font-semibold">Courses & access</th><th className="px-5 py-4 text-right font-semibold">Actions</th></tr></thead>
                <tbody className="divide-y divide-[#343830]">
                  {visibleStudents.map((student) => <tr key={student.id} className="transition hover:bg-[#ffffff]/[0.025]">
                    <td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#514a32] bg-[#f5d76e]/[0.08] text-sm font-semibold text-[#e9cf78]">{student.name?.trim()?.charAt(0)?.toUpperCase() || "S"}</div><div><p className="font-medium text-[#f1eddd]">{student.name}</p><p className="mt-1 text-xs text-[#85867b]">Student ID · {student.id}</p><div className="mt-1.5 flex flex-wrap gap-1.5"><span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-medium ${student.status === "disabled" ? "border-rose-500/40 bg-rose-500/10 text-rose-300" : student.status === "pending" ? "border-[#705b35] bg-[#3a3020] text-[#e8c887]" : "border-[#496044] bg-[#263326] text-[#c4dfb6]"}`}>Account: {student.status === "disabled" ? "Blocked" : student.status === "pending" ? "Pending" : "Active"}</span>{(student.capture_restrictions ?? []).some((cr) => cr.status === "RESTRICTED") ? (student.capture_restrictions ?? []).filter((cr) => cr.status === "RESTRICTED").map((cr) => <span key={cr.courseId} className="inline-flex items-center rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-300">Course Capture: Restricted ({cr.courseName} · {cr.attemptCount} attempts)</span>) : <span className="inline-flex items-center rounded-md border border-[#41443b] bg-[#222521] px-2 py-0.5 text-[10px] text-[#aaa995]">Course Capture: Normal</span>}</div></div></div></td>
                    <td className="px-5 py-4"><p className="flex items-center gap-2 text-sm text-[#d8d5c8]"><Mail size={13} className="shrink-0 text-[#aaa995]" />{student.email || "—"}</p><p className="mt-2 flex items-center gap-2 text-xs text-[#929387]"><Phone size={13} className="shrink-0" />{student.phone || "—"}</p></td>
                    <td className="px-5 py-4"><div className="flex max-w-[340px] flex-wrap gap-1.5">{student.courses.length ? student.courses.map((course) => <span key={course.enrollmentId} className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] ${course.active ? "border-[#496044] bg-[#263326] text-[#c4dfb6]" : "border-[#514a32] bg-[#2b281f] text-[#d5c18b]"}`} title={course.payment === "pending" ? "Payment pending" : course.active ? "Active access" : "Expired access"}>{course.name}{course.payment === "pending" ? " · Payment pending" : course.active ? "" : " · Expired"}{course.payment === "pending" && <button className="ml-2 underline underline-offset-2" onClick={() => confirm(`Mark ${course.name} as paid and start access?`) && run(() => api(`/api/admin/enrollments/${course.enrollmentId}/mark-paid`, "POST", {}), () => "Marked as paid — course access started")}>Mark paid</button>}</span>) : <span className="text-xs text-[#85867b]">No course enrolments</span>}</div></td>
                    <td className="px-5 py-4"><div className="flex flex-wrap justify-end gap-2"><button className="rounded-lg border border-[#75643b] px-3 py-1.5 text-xs font-medium text-[#e9cf78] transition hover:bg-[#f5d76e]/10" onClick={() => { setMessage(null); setForm(student); }}>Edit</button>{student.status === "pending" && <button className="rounded-lg border border-[#51513d] px-3 py-1.5 text-xs text-[#d5d0b9] transition hover:bg-white/5" onClick={() => run(() => api<{ otpWhatsappUrl: string | null; destination: string }>(`/api/admin/students/${student.id}/resend-activation`, "POST"), (data) => { if (data.otpWhatsappUrl) { window.open(data.otpWhatsappUrl, "_blank", "noopener,noreferrer"); return `WhatsApp activation OTP (valid for 2 hours) prepared for ${data.destination}`; } return "Student phone number is missing or invalid for WhatsApp"; })}>Resend code</button>}<button className="inline-flex items-center gap-1.5 rounded-lg border border-[#51513d] px-3 py-1.5 text-xs text-[#d5d0b9] transition hover:border-[#a88d4b] hover:bg-white/5" onClick={() => run(() => api(`/api/admin/students/${student.id}/reset-device`, "POST"), () => "Device reset — the student can log in on a new device")}><RefreshCw size={12} /> Reset device</button><button className="inline-flex items-center gap-1.5 rounded-lg border border-[#75433d] px-3 py-1.5 text-xs text-[#e5a49b] transition hover:bg-[#8b3d35]/15" onClick={() => confirm(`Remove ${student.name}?\n\nThis permanently deletes the student's account, login credentials, enrolments, progress and OTP records. Payment records are kept for accounts. This cannot be undone.`) && run(() => api(`/api/admin/students/${student.id}`, "DELETE"), () => `${student.name} was removed. Their login credentials no longer work.`)}><Trash2 size={12} /> Remove</button></div></td>
                  </tr>)}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#343830] md:hidden">
              {visibleStudents.map((student) => <article key={student.id} className="space-y-4 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#514a32] bg-[#f5d76e]/[0.08] font-semibold text-[#e9cf78]">{student.name?.trim()?.charAt(0)?.toUpperCase() || "S"}</div><div className="min-w-0"><p className="truncate font-medium text-[#f1eddd]">{student.name}</p><p className="mt-0.5 text-xs text-[#85867b]">Student ID · {student.id}</p></div></div>{student.status === "pending" && <span className="shrink-0 rounded-full border border-[#705b35] bg-[#3a3020] px-2.5 py-1 text-[10px] font-medium text-[#e8c887]">Awaiting activation</span>}</div>
                <div className="space-y-2 text-xs text-[#b9b6a8]"><p className="flex items-center gap-2 break-all"><Mail size={13} className="shrink-0 text-[#aaa995]" />{student.email || "—"}</p><p className="flex items-center gap-2"><Phone size={13} className="shrink-0 text-[#aaa995]" />{student.phone || "—"}</p></div>
                <div><p className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#929387]"><BookOpen size={13} /> Courses & access</p><div className="flex flex-wrap gap-1.5">{student.courses.length ? student.courses.map((course) => <span key={course.enrollmentId} className={`rounded-lg border px-2.5 py-1 text-[11px] ${course.active ? "border-[#496044] bg-[#263326] text-[#c4dfb6]" : "border-[#514a32] bg-[#2b281f] text-[#d5c18b]"}`}>{course.name}{course.payment === "pending" ? " · Payment pending" : course.active ? "" : " · Expired"}{course.payment === "pending" && <button className="ml-1 underline" onClick={() => confirm(`Mark ${course.name} as paid and start access?`) && run(() => api(`/api/admin/enrollments/${course.enrollmentId}/mark-paid`, "POST", {}), () => "Marked as paid — course access started")}>Mark paid</button>}</span>) : <span className="text-xs text-[#85867b]">No course enrolments</span>}</div></div>
                <div className="flex flex-wrap gap-2 border-t border-[#343830] pt-3"><button className="rounded-lg border border-[#75643b] px-3 py-2 text-xs font-medium text-[#e9cf78]" onClick={() => { setMessage(null); setForm(student); }}>Edit</button>{student.status === "pending" && <button className="rounded-lg border border-[#51513d] px-3 py-2 text-xs text-[#d5d0b9]" onClick={() => run(() => api<{ otpWhatsappUrl: string | null; destination: string }>(`/api/admin/students/${student.id}/resend-activation`, "POST"), (data) => { if (data.otpWhatsappUrl) { window.open(data.otpWhatsappUrl, "_blank", "noopener,noreferrer"); return `WhatsApp activation OTP (valid for 2 hours) prepared for ${data.destination}`; } return "Student phone number is missing or invalid for WhatsApp"; })}>Resend code</button>}<button className="inline-flex items-center gap-1.5 rounded-lg border border-[#51513d] px-3 py-2 text-xs text-[#d5d0b9]" onClick={() => run(() => api(`/api/admin/students/${student.id}/reset-device`, "POST"), () => "Device reset — the student can log in on a new device")}><RefreshCw size={12} /> Reset device</button><button className="inline-flex items-center gap-1.5 rounded-lg border border-[#75433d] px-3 py-2 text-xs text-[#e5a49b]" onClick={() => confirm(`Remove ${student.name}?\n\nThis permanently deletes the student's account, login credentials, enrolments, progress and OTP records. Payment records are kept for accounts. This cannot be undone.`) && run(() => api(`/api/admin/students/${student.id}`, "DELETE"), () => `${student.name} was removed. Their login credentials no longer work.`)}><Trash2 size={12} /> Remove</button></div>
              </article>)}
            </div>
            {pagination && pagination.totalCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#343830] px-5 py-3.5 text-xs text-[#aaa995]">
                <p>
                  Page <span className="font-semibold text-[#fff0b0]">{pagination.page}</span> of{" "}
                  <span className="font-semibold text-[#fff0b0]">{pagination.totalPages}</span>{" "}
                  <span>({pagination.totalCount} matching students)</span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => navigateStudents(Math.max(1, pagination.page - 1), search)}
                    className="rounded-lg border border-[#51513d] px-3 py-1.5 font-semibold text-[#d5d0b9] transition hover:border-[#a88d4b] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() =>
                      navigateStudents(Math.min(pagination.totalPages, pagination.page + 1), search)
                    }
                    className="rounded-lg border border-[#51513d] px-3 py-1.5 font-semibold text-[#d5d0b9] transition hover:border-[#a88d4b] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {form && <Modal onClose={() => setForm(null)}>
        <div className="mb-5"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d8bd68]">Student management</p><h3 className="mt-1 font-serif text-2xl font-semibold text-[#fff0b0]">{form.id ? "Edit student" : "Enroll student"}</h3><p className="mt-1 text-sm text-[#aaa995]">Enter the student&apos;s account details below.</p></div>
        <Notice msg={message} />
        <div className="space-y-3">{(["name", "email", "phone"] as const).map((key) => <div key={key}><label className="mb-1.5 block text-xs font-medium capitalize text-[#c8c2ad]">{key}</label><input className="w-full rounded-xl border border-[#41443b] bg-[#101311] px-3.5 py-3 text-sm text-[#f5f3e8] outline-none focus:border-[#d9bd63]" value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></div>)}</div>
        {!form.id && <div className="mt-3 space-y-3"><div><label className="mb-1.5 block text-xs font-medium text-[#c8c2ad]">Course plan</label><select className="w-full rounded-xl border border-[#41443b] bg-[#101311] px-3.5 py-3 text-sm text-[#f5f3e8] outline-none focus:border-[#d9bd63]" value={form.courseId} onChange={(event) => setForm({ ...form, courseId: +event.target.value })}>{courses.map((course) => <option key={course.id} value={course.id}>{course.name} ({course.days}d)</option>)}</select></div><div><label className="mb-1.5 block text-xs font-medium text-[#c8c2ad]">Payment</label><select className="w-full rounded-xl border border-[#41443b] bg-[#101311] px-3.5 py-3 text-sm text-[#f5f3e8] outline-none focus:border-[#d9bd63]" value={form.paymentStatus} onChange={(event) => setForm({ ...form, paymentStatus: event.target.value })}><option value="paid">Paid at the academy (cash / UPI)</option><option value="pending">Payment pending</option></select></div><div><label className="mb-1.5 block text-xs font-medium text-[#c8c2ad]">Payment reference (optional)</label><input className="w-full rounded-xl border border-[#41443b] bg-[#101311] px-3.5 py-3 text-sm text-[#f5f3e8] outline-none focus:border-[#d9bd63]" value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} /></div></div>}
        <button className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f5d76e] to-[#e9c354] px-5 py-3 text-sm font-bold text-[#171812] transition hover:brightness-105" onClick={save}>{form.id ? "Save changes" : "Enroll student"}</button>
        {form.id > 0 && (
          <div className="mt-5 space-y-3 border-t border-[#393d36] pt-4 text-xs">
            <div className="rounded-xl border border-[#393d36] bg-[#141715] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#aaa995]">Account Status</p>
                  <p className="mt-1 font-semibold text-[#f1eddd]">
                    {form.status === "disabled" ? "Blocked" : form.status === "pending" ? "Pending Activation" : "Active"}
                  </p>
                  {form.status === "disabled" && form.block_reason && (
                    <p className="mt-1 text-rose-300">Reason: {form.block_reason}</p>
                  )}
                </div>
                {form.status === "disabled" ? (
                  <button
                    type="button"
                    className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                    onClick={async () => {
                      if (!confirm(`Unblock ${form.name}'s account? Course-level capture restrictions will remain independent.`)) return;
                      const ok = await run(() => api(`/api/admin/students/${form.id}/status`, "POST", { action: "unblock" }), () => `${form.name}'s account was unblocked.`);
                      if (ok) setForm(null);
                    }}
                  >
                    Unblock Account
                  </button>
                ) : (
                  <button
                    type="button"
                    className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25"
                    onClick={async () => {
                      if (!confirm(`Block ${form.name}'s account? They will be signed out immediately and prevented from logging in.`)) return;
                      const ok = await run(() => api(`/api/admin/students/${form.id}/status`, "POST", { action: "block" }), () => `${form.name}'s account was blocked.`);
                      if (ok) setForm(null);
                    }}
                  >
                    Block Account
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#393d36] bg-[#141715] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#aaa995]">Course Capture Restrictions</p>
              {(form.capture_restrictions ?? []).filter((cr: CaptureRestrictionSummary) => cr.status === "RESTRICTED").length === 0 ? (
                <p className="mt-1 text-[#929387]">Normal — no restricted courses.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {(form.capture_restrictions ?? [])
                    .filter((cr: CaptureRestrictionSummary) => cr.status === "RESTRICTED")
                    .map((cr: CaptureRestrictionSummary) => (
                      <div key={cr.courseId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-200">
                        <div>
                          <p className="font-semibold">{cr.courseName}</p>
                          <p className="text-[11px] text-rose-300/90">Attempts: {cr.attemptCount}{cr.lastReason ? ` · Reason: ${cr.lastReason}` : ""}</p>
                        </div>
                        <button
                          type="button"
                          className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                          onClick={async () => {
                            if (!confirm(`Resume course access for ${form.name} in ${cr.courseName}?`)) return;
                            const ok = await run(() => api("/api/admin/course-capture-alerts", "POST", { id: -cr.restrictionId, action: "resume" }), () => `Course access resumed for ${cr.courseName}.`);
                            if (ok) setForm(null);
                          }}
                        >
                          Resume Course Access
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>}
    </section>
  );
}