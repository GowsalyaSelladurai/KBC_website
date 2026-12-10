"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  KeyRound,
  MessageCircle,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import Notice from "@/shared/components/ui/Notice";
import { api } from "@/shared/utils/client";

type RequestItem = {
  id: number;
  courseId: number;
  courseTitle: string;
  courseCode: string | null;
  durationDays: number;
  price: number;
};

type VerificationSummary = {
  id: number;
  transactionRef: string | null;
  verifiedAmount: number;
  status: string;
  notes: string | null;
  verifiedAt: string;
} | null;

type CaptureRestrictionSummary = {
  restrictionId: number;
  courseId: number;
  courseName: string;
  status: string;
  attemptCount: number;
  restrictedAt?: string | null;
  lastReason?: string | null;
};

type EnrollmentRequestRow = {
  id: number;
  reference_code: string;
  student_name: string;
  student_email: string;
  student_phone: string;
  matched_user_id: number | null;
  resolved_user_id?: number | null;
  matched_user_status: string | null;
  has_activation_otp?: boolean;
  status: "pending" | "approved" | "rejected";
  total_amount: number;
  created_at: string;
  approved_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  items: RequestItem[];
  latest_verification: VerificationSummary;
  capture_restrictions?: CaptureRestrictionSummary[];
};

type AcademyConfig = {
  whatsappNumber: string;
};

function AccountStatusBadge({
  userStatus,
}: {
  userStatus: string | null | undefined;
}) {
  if (userStatus === "active") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#43835B] shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-[#43835B]" />
        Active
      </span>
    );
  }
  if (userStatus === "disabled") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-rose-700 shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
        Blocked
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C9A45C]/45 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#765A2A] shadow-sm">
      <span className="h-1.5 w-1.5 rounded-full bg-[#C9A45C]" />
      Pending Activation
    </span>
  );
}

function EnrollmentStatusBadge({
  status,
}: {
  status: EnrollmentRequestRow["status"];
}) {
  if (status === "approved") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#43835B] shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-[#43835B]" />
        Enrolled
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-rose-700 shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C9A45C]/45 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#765A2A] shadow-sm">
      <span className="h-1.5 w-1.5 rounded-full bg-[#C9A45C]" />
      Payment Pending
    </span>
  );
}

function formatInr(amount: number) {
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

type PaginationInfo = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
};

type StatsInfo = {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
};

export default function EnrollmentRequestsManager({
  initialRequests = [],
  initialPagination,
  initialStats,
  initialConfig,
}: {
  initialRequests?: EnrollmentRequestRow[];
  initialPagination?: PaginationInfo;
  initialStats?: StatsInfo;
  initialConfig?: { whatsappNumber?: string | null } | null;
}) {
  const router = useRouter();
  const [requests, setRequests] =
    useState<EnrollmentRequestRow[]>(initialRequests);
  const [pagination, setPagination] = useState<PaginationInfo>(
    initialPagination ?? {
      page: 1,
      pageSize: 20,
      total: initialRequests.length,
      totalPages: 1,
      hasPrev: false,
      hasNext: false,
    },
  );
  const [stats, setStats] = useState<StatsInfo>(
    initialStats ?? {
      total: initialRequests.length,
      pending: initialRequests.filter((r) => r.status === "pending").length,
      approved: initialRequests.filter((r) => r.status === "approved").length,
      rejected: initialRequests.filter((r) => r.status === "rejected").length,
    },
  );
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setRequests(initialRequests);
    if (initialPagination) setPagination(initialPagination);
    if (initialStats) setStats(initialStats);
  }, [initialRequests, initialPagination, initialStats]);
  const [config, setConfig] = useState<AcademyConfig>({
    whatsappNumber: initialConfig?.whatsappNumber ?? "",
  });
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<number>(initialPagination?.page ?? 1);
  const didMountFilterRef = useRef(false);
  const latestRequestIdRef = useRef(0);
  const stateRef = useRef({ page, filter, query, pageSize: pagination.pageSize });
  stateRef.current = { page, filter, query, pageSize: pagination.pageSize };
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [selected, setSelected] = useState<EnrollmentRequestRow | null>(null);
  const [confirmTarget, setConfirmTarget] =
    useState<EnrollmentRequestRow | null>(null);
  const [receivedAmount, setReceivedAmount] = useState("");
  const [utrRef, setUtrRef] = useState("");
  const [confirmNotes, setConfirmNotes] = useState("");
  const [confirmedCheck, setConfirmedCheck] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<EnrollmentRequestRow | null>(
    null,
  );
  const [rejectReason, setRejectReason] = useState("");

  const [regenConfirmTarget, setRegenConfirmTarget] =
    useState<EnrollmentRequestRow | null>(null);

  const [otpWhatsappModal, setOtpWhatsappModal] = useState<{
    studentName: string;
    studentEmail: string;
    referenceCode: string;
    otpWhatsappUrl: string;
  } | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [cfgWhatsapp, setCfgWhatsapp] = useState(
    initialConfig?.whatsappNumber ?? "",
  );

  const openSettingsModal = async () => {
    setSettingsOpen(true);
    setSettingsError(null);
    setCfgWhatsapp(config.whatsappNumber);
    setSettingsLoading(true);
    try {
      const res = await api<{ whatsappNumber?: string | null }>(
        "/api/admin/enrollment-settings",
      );
      const normalized = { whatsappNumber: res?.whatsappNumber ?? "" };
      setConfig(normalized);
      setCfgWhatsapp(normalized.whatsappNumber);
    } catch (err: any) {
      setSettingsError(
        err?.message || "Could not load the latest Academy WhatsApp settings.",
      );
    } finally {
      setSettingsLoading(false);
    }
  };

  const fetchRequestsPage = useCallback(
    async (opts?: {
      page?: number;
      status?: string;
      search?: string;
      skipRouterRefresh?: boolean;
    }) => {
      const requestId = ++latestRequestIdRef.current;
      const targetPage = opts?.page ?? stateRef.current.page;
      const targetStatus = opts?.status ?? stateRef.current.filter;
      const targetSearch = opts?.search ?? stateRef.current.query;
      const targetPageSize = stateRef.current.pageSize || 20;

      setRefreshing(true);
      try {
        const qs = new URLSearchParams({
          page: String(targetPage),
          pageSize: String(targetPageSize),
          status: targetStatus,
          search: targetSearch.trim(),
        });
        const data = await api<{
          requests?: EnrollmentRequestRow[];
          pagination?: PaginationInfo;
          stats?: StatsInfo;
          config?: { whatsappNumber?: string | null } | null;
        }>(`/api/admin/enrollment-requests?${qs.toString()}`);
        if (requestId !== latestRequestIdRef.current) {
          return;
        }
        if (Array.isArray(data?.requests)) {
          const nextRequests = data.requests;
          setRequests(nextRequests);
          setSelected((prev) =>
            prev
              ? (nextRequests.find((item) => item.id === prev.id) ?? prev)
              : null,
          );
        }
        if (data?.pagination) {
          setPagination(data.pagination);
          setPage(data.pagination.page);
        }
        if (data?.stats) {
          setStats(data.stats);
        }
        if (data && "config" in data) {
          setConfig({ whatsappNumber: data.config?.whatsappNumber ?? "" });
        }
        if (!opts?.skipRouterRefresh) {
          router.refresh();
        }
            } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to connect to the server.";

        setMsg({
          ok: false,
          t: `Could not refresh enrollment requests: ${message}. Please check the server connection and try again.`,
        });

        console.error("[EnrollmentRequestsManager] Refresh failed:", err);
      } finally {
        if (requestId === latestRequestIdRef.current) {
          setRefreshing(false);
        }
      }
    },
    [router],
  );

  const refreshData = useCallback(async () => {
    await fetchRequestsPage();
  }, [fetchRequestsPage]);

  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshData();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [refreshData]);

  useEffect(() => {
    if (!didMountFilterRef.current) {
      didMountFilterRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      setPage(1);
      void fetchRequestsPage({
        page: 1,
        status: filter,
        search: query,
        skipRouterRefresh: true,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filter, query, fetchRequestsPage]);

  const filtered = requests;

  const openConfirmModal = (r: EnrollmentRequestRow) => {
    setConfirmTarget(r);
    setReceivedAmount(String(r.total_amount));
    setUtrRef("");
    setConfirmNotes("");
    setConfirmedCheck(false);
    setMsg(null);
  };

  const parsedReceivedAmount = Number(receivedAmount);
  const canConfirm =
    Boolean(confirmTarget) &&
    confirmedCheck &&
    receivedAmount.trim() !== "" &&
    Number.isFinite(parsedReceivedAmount) &&
    parsedReceivedAmount >= 0 &&
    !busy;

  const submitConfirmAndApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmTarget || !canConfirm) return;

    setBusy(true);
    setMsg(null);
    try {
      const res = await api<{
        referenceCode: string;
        account: { name: string; status: string; created: boolean };
        enrollments: { courseTitle: string; action: string }[];
        otpWhatsappUrl: string | null;
      }>(`/api/admin/enrollment-requests/${confirmTarget.id}/approve`, "POST", {
        confirmed: true,
        receivedAmount: parsedReceivedAmount,
        transactionRef: utrRef.trim() || null,
        notes: confirmNotes.trim() || null,
      });

      const targetRef = confirmTarget;
      setConfirmTarget(null);
      setSelected(null);
      await refreshData();

      const skipped = res.enrollments
        .filter((item) => item.action === "skipped_active")
        .map((item) => item.courseTitle);
      const summary = skipped.length
        ? `Payment confirmed & courses enabled for ${res.referenceCode}. Existing active access preserved for: ${skipped.join(", ")}.`
        : `Payment confirmed & ${res.enrollments.length} course(s) enabled for ${res.referenceCode}.`;

      setMsg({ ok: true, t: summary });

      if (res.otpWhatsappUrl) {
        window.open(res.otpWhatsappUrl, "_blank", "noopener,noreferrer");
        setOtpWhatsappModal({
          studentName: targetRef.student_name,
          studentEmail: targetRef.student_email,
          referenceCode: res.referenceCode,
          otpWhatsappUrl: res.otpWhatsappUrl,
        });
      }
    } catch (err: any) {
      setMsg({
        ok: false,
        t: err?.message || "Could not confirm payment and enable courses.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusy(true);
    setMsg(null);
    try {
      await api(
        `/api/admin/enrollment-requests/${rejectTarget.id}/reject`,
        "POST",
        { reason: rejectReason },
      );
      const code = rejectTarget.reference_code;
      setRejectTarget(null);
      setRejectReason("");
      await refreshData();
      setMsg({ ok: true, t: `Rejected request ${code}.` });
    } catch (err: any) {
      setMsg({ ok: false, t: err?.message || "Rejection failed." });
    } finally {
      setBusy(false);
    }
  };

  const handleSendActivationOtp = async (r: EnrollmentRequestRow) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api<{ otpWhatsappUrl: string | null }>(
        `/api/admin/enrollment-requests/${r.id}/activation-otp`,
        "POST",
        {},
      );
      await refreshData();
      if (res.otpWhatsappUrl) {
        window.open(res.otpWhatsappUrl, "_blank", "noopener,noreferrer");
        setOtpWhatsappModal({
          studentName: r.student_name,
          studentEmail: r.student_email,
          referenceCode: r.reference_code,
          otpWhatsappUrl: res.otpWhatsappUrl,
        });
      } else {
        setMsg({
          ok: false,
          t: "Student phone number is missing or invalid for WhatsApp.",
        });
      }
    } catch (err: any) {
      setMsg({
        ok: false,
        t: err?.message || "Could not generate activation OTP.",
      });
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setSettingsError(null);
    try {
      const res = await api<{ whatsappNumber?: string | null }>(
        "/api/admin/enrollment-settings",
        "PUT",
        {
          whatsappNumber: cfgWhatsapp || null,
        },
      );
      const nextConfig: AcademyConfig = {
        whatsappNumber: res?.whatsappNumber ?? "",
      };
      setConfig(nextConfig);
      setCfgWhatsapp(nextConfig.whatsappNumber);
      setSettingsOpen(false);
      setMsg({ ok: true, t: "Academy WhatsApp settings saved." });
    } catch (err: any) {
      const message = err?.message || "Failed to save settings.";
      setSettingsError(message);
      setMsg({ ok: false, t: message });
    } finally {
      setBusy(false);
    }
  };

  const studentWhatsappUrl = (phone: string, text: string) => {
    const digits = phone.replace(/\D/g, "");
    const normalized = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="relative mx-auto w-full min-w-0 max-w-[1600px] space-y-5 bg-[#FAF5ED] px-4 py-4 text-[#211E18] sm:px-5 sm:py-5 lg:px-7 lg:py-6">
      {/* HERO HEADER */}
      <div className="relative space-y-4">
        <div className="rounded-2xl border border-[#E8DCC8] bg-[#FBF8F1] shadow-[0_2px_12px_rgba(61,47,25,0.035)]">
          <div className="flex flex-col justify-between gap-4 px-5 py-5 sm:px-6 sm:py-6 lg:flex-row lg:items-center lg:px-8 lg:py-6">
            <div className="max-w-2xl min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#96733A]">
                ACADEMY MANAGEMENT / ENROLLMENT REQUESTS
              </p>

              <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#211E18] sm:text-4xl lg:text-[42px] lg:leading-[1.08]">
                Enrollment Requests
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#756D60] sm:text-[15px]">
                Review WhatsApp course requests, confirm manual UPI payments,
                and send student activation OTPs.
              </p>

              <div className="mt-4 h-px w-14 bg-[#B99555]" />
            </div>

            <div className="flex shrink-0 lg:self-center">
              <button
                type="button"
                onClick={() => void openSettingsModal()}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#C6A66B] bg-[#E9D9AD] px-4 py-2.5 text-xs font-semibold text-[#342A19] shadow-sm transition-colors hover:bg-[#E2CEA0]"
              >
                <Settings className="h-4 w-4 shrink-0" />
                <span>Academy WhatsApp Settings</span>
              </button>
            </div>
          </div>
        </div>

        {/* Warning when Academy WhatsApp number is not configured */}
        {!config.whatsappNumber && (
          <div className="rounded-xl border border-amber-200 bg-[#FFF8E8] px-4 py-3 text-xs leading-relaxed text-amber-900">
            Academy WhatsApp number is not configured yet. Click{" "}
            <strong>Academy WhatsApp Settings</strong> to configure it so
            students can send enrollment requests directly on WhatsApp.
          </div>
        )}

        <Notice variant="light" msg={msg} />

        {/* Statistics Cards */}
        <div className="grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Total Requests",
              value: stats.total,
              icon: <ClipboardList className="h-6 w-6" />,
              iconTone: "text-[#98702E]",
            },
            {
              label: "Pending Confirmation",
              value: stats.pending,
              icon: <Clock3 className="h-6 w-6" />,
              iconTone: "text-[#98702E]",
            },
            {
              label: "Approved",
              value: stats.approved,
              icon: <CheckCircle2 className="h-6 w-6" />,
              iconTone: "text-[#43835B]",
            },
            {
              label: "Rejected",
              value: stats.rejected,
              icon: <XCircle className="h-6 w-6" />,
              iconTone: "text-rose-700",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-[#E9E0D1] bg-white px-4 py-3.5 shadow-[0_2px_10px_rgba(45,36,22,0.035)] transition hover:border-[#D5C19B] hover:shadow-[0_5px_16px_rgba(45,36,22,0.06)]"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E9DFC9] bg-[#F8F2E6] ${stat.iconTone}`}
              >
                {stat.icon}
              </div>
              <div className="h-10 w-px shrink-0 bg-[#E8DDC9]" />
              <div className="min-w-0">
                <p className="font-serif text-[28px] font-semibold leading-none tabular-nums text-[#211E18]">
                  {String(stat.value).padStart(2, "0")}
                </p>
                <p className="mt-1.5 text-xs font-medium leading-snug text-[#777064]">
                  {stat.label}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filters & Search */}
      <div className="rounded-xl border border-[#E9E0D1] bg-white p-3 shadow-[0_2px_10px_rgba(45,36,22,0.03)] sm:p-3.5">
        <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              { key: "all", label: "All" },
              { key: "pending", label: "Pending Confirmation" },
              { key: "approved", label: "Approved" },
              { key: "rejected", label: "Rejected" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  filter === tab.key
                    ? "border border-[#C9A45C] bg-[#E9D9AD] text-[#342A19] shadow-sm"
                    : "border border-[#E9E1D4] bg-[#FBF9F4] text-[#71695D] hover:border-[#C9A45C] hover:text-[#342A19]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex w-full items-center gap-2 xl:w-auto">
            <div className="relative min-w-0 flex-1 xl:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777064]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search reference, student, email, phone, course..."
                className="w-full min-w-0 rounded-lg border border-[#E8E0D3] bg-[#FBF9F4] py-2.5 pl-10 pr-9 text-sm text-[#211E18] outline-none placeholder:text-[#918879] transition focus:border-[#C9A45C] focus:ring-2 focus:ring-[#C9A45C]/15"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    setPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-xs font-semibold text-[#777064] transition hover:text-[#211E18]"
                >
                  ×
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void refreshData()}
              aria-label="Refresh enrollment requests"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E8E0D3] bg-[#FBF9F4] px-3 py-2.5 text-xs font-semibold text-[#62594E] transition hover:border-[#C9A45C] hover:text-[#342A19] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Card List */}
      <div className="space-y-4 xl:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-[20px] border border-[#EADCC4] bg-white px-5 py-10 text-center text-sm text-[#777064]">
            No enrollment requests found.
          </div>
        ) : (
          filtered.map((r) => (
            <div
              key={r.id}
              className="space-y-3.5 rounded-[20px] border border-[#EADCC4] bg-white p-5 shadow-[0_8px_24px_rgba(18,20,20,0.05)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-xs font-bold text-[#98702E]">
                      {r.reference_code}
                    </p>
                    <span className="text-[11px] text-[#8E8577]">
                      · {new Date(r.created_at).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  <p className="mt-1 break-words font-serif text-lg font-semibold text-[#121414]">
                    {r.student_name}
                  </p>
                  <p className="break-words text-xs text-[#62594E]">
                    {r.student_phone}
                  </p>
                  <p className="break-all text-xs text-[#8E8577]">
                    {r.student_email}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#777064]">
                      Account:
                    </span>
                    <AccountStatusBadge userStatus={r.matched_user_status} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#777064]">
                      Enrollment:
                    </span>
                    <EnrollmentStatusBadge status={r.status} />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#EFE5D5] bg-[#FAF5ED]/70 p-3.5 text-xs">
                <div className="space-y-1.5">
                  {r.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3"
                    >
                      <span className="min-w-0 break-words font-medium text-[#121414]">
                        {item.courseTitle}
                        {item.courseCode ? ` (${item.courseCode})` : ""}
                      </span>
                      <span className="shrink-0 font-semibold text-[#765A2A]">
                        {formatInr(item.price)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-[#E8D5B4] pt-2 font-bold text-[#121414]">
                  <span>Total</span>
                  <span>{formatInr(r.total_amount)}</span>
                </div>
              </div>

              {r.latest_verification && (
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#43835B]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    Admin Confirmed (
                    {formatInr(r.latest_verification.verifiedAmount)})
                  </span>
                  {r.latest_verification.transactionRef && (
                    <p className="mt-0.5 break-all font-mono text-[11px] text-[#62594E]">
                      UTR: {r.latest_verification.transactionRef}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelected(r)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A45C]/55 bg-[#FAF5ED] px-3 py-2 text-xs font-semibold text-[#765A2A] transition hover:border-[#C9A45C] hover:bg-white"
                >
                  <Eye className="h-3.5 w-3.5 shrink-0 text-[#98702E]" />
                  Details
                </button>

                {r.status === "pending" && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openConfirmModal(r)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-3 py-2 text-xs font-bold text-[#121414] disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Confirm Payment &amp; Enable Courses
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setRejectTarget(r)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                    >
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                      Reject
                    </button>
                  </>
                )}

                {r.status === "approved" &&
                  r.matched_user_status === "pending" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        r.has_activation_otp
                          ? setRegenConfirmTarget(r)
                          : void handleSendActivationOtp(r)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-3 py-2 text-xs font-bold text-[#121414] shadow-sm transition hover:brightness-95 disabled:opacity-40"
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0" />
                      {r.has_activation_otp
                        ? "Regenerate Activation OTP"
                        : "Send Activation OTP"}
                    </button>
                  )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-xl border border-[#E9E0D1] bg-white shadow-[0_3px_14px_rgba(45,36,22,0.04)] xl:block">
        <div className="overflow-x-auto">
          <table className="w-full table-auto text-left text-xs">
            <thead className="border-b border-[#E9E0D1] bg-[#F8F4EB] text-[10px] font-semibold uppercase tracking-[0.13em] text-[#807767]">
              <tr>
                <th className="px-3.5 py-3.5">Request</th>
                <th className="px-3.5 py-3.5">Student</th>
                <th className="px-3.5 py-3.5">Courses &amp; Total</th>
                <th className="px-3.5 py-3.5">Account Status</th>
                <th className="px-3.5 py-3.5">Enrollment &amp; Payment</th>
                <th className="px-3.5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EADF]">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-12 text-center text-sm text-[#777064]"
                >
                  No enrollment requests found.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr
                  key={r.id}
                  className="align-top transition-colors hover:bg-[#FBF8F1]"
                >
                  <td className="px-3.5 py-3.5">
                    <p className="font-mono font-semibold text-[#98702E]">
                      {r.reference_code}
                    </p>
                    <p className="mt-1 text-[11px] text-[#62594E]">
                      {new Date(r.created_at).toLocaleDateString("en-IN")}
                    </p>
                  </td>
                  <td className="max-w-[220px] px-3.5 py-3.5">
                    <p className="break-words font-semibold text-[#121414]">
                      {r.student_name}
                    </p>
                    <p className="mt-0.5 break-words text-[#62594E]">
                      {r.student_phone}
                    </p>
                    <p className="break-all text-[#8E8577]">
                      {r.student_email}
                    </p>
                  </td>
                  <td className="px-3.5 py-3.5">
                    <div className="space-y-1.5">
                      {r.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center gap-1.5"
                        >
                          <span className="break-words font-medium text-[#121414]">
                            {item.courseTitle}
                          </span>
                          {item.courseCode && (
                            <span className="rounded-md border border-[#C9A45C]/35 bg-[#FAF5ED] px-1.5 py-0.5 text-[10px] font-semibold text-[#765A2A]">
                              {item.courseCode}
                            </span>
                          )}
                          <span className="text-[#8E8577]">
                            ({formatInr(item.price)})
                          </span>
                        </div>
                      ))}
                      <p className="pt-1 font-semibold text-[#121414]">
                        Total: {formatInr(r.total_amount)}
                      </p>
                    </div>
                  </td>
                  <td className="px-3.5 py-3.5">
                    <AccountStatusBadge userStatus={r.matched_user_status} />
                  </td>
                  <td className="px-3.5 py-3.5">
                    <div className="space-y-2">
                      <EnrollmentStatusBadge status={r.status} />
                      {r.latest_verification ? (
                        <div>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#43835B]">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                            Admin Confirmed (
                            {formatInr(r.latest_verification.verifiedAmount)})
                          </span>
                          {r.latest_verification.transactionRef && (
                            <p className="mt-0.5 break-all font-mono text-[11px] text-[#62594E]">
                              UTR: {r.latest_verification.transactionRef}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-[#8E8577]">Awaiting confirmation</p>
                      )}
                    </div>
                  </td>
                  <td className="px-3.5 py-3.5 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelected(r)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#C9A45C]/55 bg-[#FAF5ED] px-3 py-1.5 font-semibold text-[#765A2A] transition hover:border-[#C9A45C] hover:bg-white"
                      >
                        <Eye className="h-3.5 w-3.5 shrink-0 text-[#98702E]" />
                        Details
                      </button>

                      {r.status === "pending" && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openConfirmModal(r)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-3 py-1.5 font-bold text-[#121414] shadow-sm transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            Confirm Payment &amp; Enable Courses
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setRejectTarget(r)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 transition hover:bg-rose-100"
                          >
                            <XCircle className="h-3.5 w-3.5 shrink-0" />
                            Reject
                          </button>
                        </>
                      )}

                      {r.status === "approved" &&
                        r.matched_user_status === "pending" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              r.has_activation_otp
                                ? setRegenConfirmTarget(r)
                                : void handleSendActivationOtp(r)
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-3 py-1.5 font-bold text-[#121414] shadow-sm transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <KeyRound className="h-3.5 w-3.5 shrink-0" />
                            {r.has_activation_otp
                              ? "Regenerate Activation OTP"
                              : "Send Activation OTP"}
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* Pagination Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9E0D1] bg-white px-4 py-3 text-xs text-[#62594E] shadow-[0_2px_10px_rgba(45,36,22,0.03)]">
        <p>
          Showing{" "}
          <span className="font-semibold text-[#121414]">
            {pagination.total === 0
              ? 0
              : (pagination.page - 1) * pagination.pageSize + 1}
          </span>
          {" – "}
          <span className="font-semibold text-[#121414]">
            {Math.min(
              pagination.page * pagination.pageSize,
              pagination.total,
            )}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-[#121414]">
            {pagination.total}
          </span>{" "}
          requests
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!pagination.hasPrev || refreshing}
            onClick={() => {
              const prevPage = Math.max(1, pagination.page - 1);
              setPage(prevPage);
              void fetchRequestsPage({
                page: prevPage,
                skipRouterRefresh: true,
              });
            }}
            className="rounded-xl border border-[#E8D5B4] bg-[#FBF6EE] px-3.5 py-2 font-semibold text-[#121414] transition hover:border-[#C9A45C] disabled:cursor-not-allowed disabled:opacity-45"
          >
            ← Previous
          </button>
          <span className="px-2 font-semibold text-[#121414]">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={!pagination.hasNext || refreshing}
            onClick={() => {
              const nextPage = Math.min(
                pagination.totalPages,
                pagination.page + 1,
              );
              setPage(nextPage);
              void fetchRequestsPage({
                page: nextPage,
                skipRouterRefresh: true,
              });
            }}
            className="rounded-xl border border-[#E8D5B4] bg-[#FBF6EE] px-3.5 py-2 font-semibold text-[#121414] transition hover:border-[#C9A45C] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Next →
          </button>
        </div>
      </div>

      {/* Request Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#121414]/55 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-[#EADCC4] bg-[#FFFCF8] p-6 text-[#121414] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-[#98702E]">
                  {selected.reference_code}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold">
                  {selected.student_name}
                </h2>
                <p className="mt-0.5 text-xs text-[#62594E]">
                  {selected.student_phone} · {selected.student_email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="rounded-full border border-[#EADCC4] bg-white p-2 text-[#62594E] hover:bg-[#FAF5ED]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-[#EADCC4] bg-[#FAF5ED]/70 p-4 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777064]">
                  Account Status
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <AccountStatusBadge userStatus={selected.matched_user_status} />
                  {(selected.resolved_user_id ?? selected.matched_user_id) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const targetUserId =
                          selected.resolved_user_id ?? selected.matched_user_id;
                        if (!targetUserId) return;
                        const isBlocked =
                          selected.matched_user_status === "disabled";
                        if (
                          !window.confirm(
                            isBlocked
                              ? `Unblock account login for ${selected.student_name}? Existing course capture restrictions will remain unchanged.`
                              : `Block account login for ${selected.student_name}? This immediately ends active sessions and prevents login without deleting course records.`,
                          )
                        ) {
                          return;
                        }
                        setBusy(true);
                        setMsg(null);
                        try {
                          await api(
                            `/api/admin/students/${targetUserId}/status`,
                            "POST",
                            { action: isBlocked ? "unblock" : "block" },
                          );
                          await refreshData();
                          setMsg({
                            ok: true,
                            t: isBlocked
                              ? `Account unblocked for ${selected.student_name}.`
                              : `Account blocked for ${selected.student_name}.`,
                          });
                        } catch (err: any) {
                          setMsg({
                            ok: false,
                            t:
                              err?.message ||
                              "Could not update student account status.",
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                        selected.matched_user_status === "disabled"
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                      }`}
                    >
                      {selected.matched_user_status === "disabled"
                        ? "Unblock Account"
                        : "Block Account"}
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777064]">
                  Enrollment Status
                </p>
                <EnrollmentStatusBadge status={selected.status} />
              </div>

              <div className="space-y-2 border-t border-[#EADCC4] pt-3 sm:col-span-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777064]">
                  Course Capture Status
                </p>
                {(() => {
                  const nonOk = (selected.capture_restrictions ?? []).filter(
                    (cr) => cr.status !== "OK",
                  );
                  if (nonOk.length === 0) {
                    return (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#43835B] shadow-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#43835B]" />
                        Normal
                      </span>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      {nonOk.map((cr) => (
                        <div
                          key={cr.courseId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs"
                        >
                          <div className="space-y-0.5">
                            <p className="font-semibold text-rose-800">
                              {cr.courseName} —{" "}
                              {cr.status === "RESTRICTED"
                                ? "Restricted"
                                : cr.status}
                            </p>
                            <p className="text-[11px] text-rose-700">
                              Attempts: {cr.attemptCount}
                              {cr.lastReason
                                ? ` · Reason: ${cr.lastReason}`
                                : ""}
                            </p>
                            {cr.restrictedAt && (
                              <p className="text-[11px] text-[#62594E]">
                                Restricted:{" "}
                                {new Date(cr.restrictedAt).toLocaleString(
                                  "en-IN",
                                  { dateStyle: "medium", timeStyle: "short" },
                                )}
                              </p>
                            )}
                          </div>

                          {cr.status === "RESTRICTED" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                if (
                                  !window.confirm(
                                    `Resume course access for ${selected.student_name} in ${cr.courseName}? Account status will remain independent.`,
                                  )
                                ) {
                                  return;
                                }
                                setBusy(true);
                                setMsg(null);
                                try {
                                  await api(
                                    "/api/admin/course-capture-alerts",
                                    "POST",
                                    {
                                      id: -cr.restrictionId,
                                      action: "resume",
                                    },
                                  );
                                  await refreshData();
                                  setMsg({
                                    ok: true,
                                    t: `Course access resumed for ${cr.courseName}.`,
                                  });
                                } catch (err: any) {
                                  setMsg({
                                    ok: false,
                                    t:
                                      err?.message ||
                                      "Could not resume course access.",
                                  });
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
                            >
                              Resume Course Access
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[#EADCC4] bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777064]">
                Requested Courses ({selected.items.length})
              </p>
              <div className="mt-2.5 space-y-2 text-xs">
                {selected.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between border-b border-[#EFE5D5] pb-2 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-[#121414]">
                        {item.courseTitle}
                      </p>
                      <p className="text-[#777064]">
                        {item.courseCode || "N/A"} · {item.durationDays} Days
                      </p>
                    </div>
                    <span className="font-semibold text-[#121414]">
                      {formatInr(item.price)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between border-t border-[#EADCC4] pt-2.5 text-sm font-bold">
                <span>Total Amount</span>
                <span>{formatInr(selected.total_amount)}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={studentWhatsappUrl(
                  selected.student_phone,
                  `Hello ${selected.student_name}, regarding your KBC Academy enrollment request (${selected.reference_code}) for ${formatInr(selected.total_amount)}. Please complete your payment using the details shared here and reply once paid.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-[#0F2417] transition hover:brightness-95"
              >
                <MessageCircle className="h-4 w-4" />
                Message Student on WhatsApp
              </a>

              {selected.status === "pending" && (
                <button
                  type="button"
                  onClick={() => openConfirmModal(selected)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-4 py-2.5 text-xs font-bold text-[#121414]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Payment &amp; Enable Courses
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Admin Payment Confirmation & Approval Modal */}
      {confirmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#121414]/55 p-4 backdrop-blur-sm"
          onClick={() => !busy && setConfirmTarget(null)}
        >
          <form
            onSubmit={submitConfirmAndApprove}
            className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-[24px] border border-[#EADCC4] bg-[#FFFCF8] p-6 text-[#121414] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs font-bold text-[#98702E]">
                  {confirmTarget.reference_code}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold">
                  Confirm Payment &amp; Enable Courses
                </h2>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmTarget(null)}
                aria-label="Close confirmation"
                className="rounded-full border border-[#EADCC4] bg-white p-2 text-[#62594E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#EADCC4] bg-white p-4 text-xs">
              <p className="font-semibold text-[#121414]">
                {confirmTarget.student_name}
              </p>
              <p className="text-[#62594E]">
                {confirmTarget.student_phone} · {confirmTarget.student_email}
              </p>
              <div className="mt-3 space-y-1 border-t border-[#EFE5D5] pt-2">
                {confirmTarget.items.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>
                      {item.courseTitle}
                      {item.courseCode ? ` (${item.courseCode})` : ""}
                    </span>
                    <span className="font-medium">{formatInr(item.price)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between border-t border-[#EADCC4] pt-2 text-sm font-bold">
                <span>Total Requested Amount</span>
                <span>{formatInr(confirmTarget.total_amount)}</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-amount"
                className="mb-1 block text-xs font-semibold text-[#4C473F]"
              >
                Amount Received (INR)
              </label>
              <input
                id="confirm-amount"
                type="number"
                step="0.01"
                min="0"
                required
                value={receivedAmount}
                onChange={(e) => setReceivedAmount(e.target.value)}
                className="w-full rounded-xl border border-[#EADCC4] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C9A45C]"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-utr"
                className="mb-1 block text-xs font-semibold text-[#4C473F]"
              >
                UPI Transaction Reference / UTR (optional)
              </label>
              <input
                id="confirm-utr"
                type="text"
                value={utrRef}
                onChange={(e) => setUtrRef(e.target.value)}
                placeholder="Optional UPI / Bank UTR for record-keeping"
                className="w-full rounded-xl border border-[#EADCC4] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C9A45C]"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-notes"
                className="mb-1 block text-xs font-semibold text-[#4C473F]"
              >
                Notes (optional)
              </label>
              <textarea
                id="confirm-notes"
                rows={2}
                value={confirmNotes}
                onChange={(e) => setConfirmNotes(e.target.value)}
                placeholder="Optional admin notes..."
                className="w-full rounded-xl border border-[#EADCC4] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#C9A45C]"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[#C9A45C]/50 bg-[#FAF5ED]/70 p-3.5 text-xs">
              <input
                type="checkbox"
                checked={confirmedCheck}
                onChange={(e) => setConfirmedCheck(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#121414]"
              />
              <span className="font-medium leading-relaxed text-[#121414]">
                I have independently verified that this payment was received.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmTarget(null)}
                className="rounded-xl border border-[#EADCC4] bg-white px-4 py-2.5 text-xs font-semibold text-[#121414]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canConfirm}
                className="rounded-xl border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-4 py-2.5 text-xs font-bold text-[#121414] shadow-sm transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? "Confirming…" : "Confirm Payment & Enable Courses"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#121414]/55 p-4 backdrop-blur-sm"
          onClick={() => !busy && setRejectTarget(null)}
        >
          <form
            onSubmit={handleReject}
            className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[24px] border border-[#EADCC4] bg-[#FFFCF8] p-6 text-[#121414] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-serif text-xl font-semibold">
              Reject Request {rejectTarget.reference_code}
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4C473F]">
                Reason (optional)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Reason for rejecting this request..."
                className="w-full rounded-xl border border-[#EADCC4] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#C9A45C]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-[#EADCC4] bg-white px-4 py-2.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-semibold text-white"
              >
                {busy ? "Rejecting…" : "Confirm Reject"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Regenerate OTP Confirmation Modal */}
      {regenConfirmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#121414]/55 p-4 backdrop-blur-sm"
          onClick={() => !busy && setRegenConfirmTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="regen-otp-title"
            className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[24px] border border-[#EADCC4] bg-[#FFFCF8] p-6 text-[#121414] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="regen-otp-title" className="font-serif text-xl font-semibold">
              Regenerate Activation OTP?
            </h2>
            <p className="text-xs leading-relaxed text-[#62594E]">
              Generating a new OTP will immediately invalidate the student&apos;s
              previous OTP, even if it has not expired. The new OTP will be
              valid for 2 hours.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setRegenConfirmTarget(null)}
                className="rounded-xl border border-[#EADCC4] bg-white px-4 py-2.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const target = regenConfirmTarget;
                  setRegenConfirmTarget(null);
                  void handleSendActivationOtp(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-4 py-2.5 text-xs font-bold text-[#121414] disabled:opacity-50"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {busy ? "Generating…" : "Generate & Open WhatsApp"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Activation OTP Modal */}
      {otpWhatsappModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#121414]/55 p-4 backdrop-blur-sm"
          onClick={() => setOtpWhatsappModal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-[24px] border border-[#EADCC4] bg-[#FFFCF8] p-6 text-[#121414] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-serif text-xl font-semibold">
              Send Activation OTP via WhatsApp
            </h2>
            <p className="text-xs leading-relaxed text-[#62594E]">
              A 6-digit single-use activation OTP (valid for 2 hours) has been
              prepared for <strong>{otpWhatsappModal.studentName}</strong> (
              {otpWhatsappModal.studentEmail}) for enrollment{" "}
              <strong className="font-mono text-[#98702E]">
                {otpWhatsappModal.referenceCode}
              </strong>
              . Click below if WhatsApp did not open automatically, then press
              Send in WhatsApp.
            </p>

            <div className="flex flex-wrap gap-2">
              <a
                href={otpWhatsappModal.otpWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-[#0F2417]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Open WhatsApp to Send OTP
              </a>
              <button
                type="button"
                onClick={() => setOtpWhatsappModal(null)}
                className="ml-auto rounded-xl border border-[#EADCC4] bg-white px-4 py-2.5 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#121414]/55 p-4 backdrop-blur-sm"
          onClick={() => !busy && setSettingsOpen(false)}
        >
          <form
            onSubmit={saveSettings}
            className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[24px] border border-[#EADCC4] bg-[#FFFCF8] p-6 text-[#121414] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-serif text-xl font-semibold">
              Academy WhatsApp Settings
            </h2>

            {settingsLoading && (
              <p className="text-xs text-[#777064]">
                Loading current WhatsApp setting…
              </p>
            )}

            {settingsError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                {settingsError}
              </div>
            )}

            <div>
              <label
                htmlFor="cfg-wa-number"
                className="mb-1 block text-xs font-semibold text-[#4C473F]"
              >
                Official KBC WhatsApp Number (with country code)
              </label>
              <input
                id="cfg-wa-number"
                type="text"
                disabled={settingsLoading || busy}
                value={cfgWhatsapp}
                onChange={(e) => setCfgWhatsapp(e.target.value)}
                placeholder="e.g. 919876543210"
                className="w-full rounded-xl border border-[#EADCC4] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C9A45C] disabled:opacity-60"
              />
              <p className="mt-1.5 text-[11px] text-[#777064]">
                Enter 10–15 digits including country code (e.g.{" "}
                <code>919876543210</code>). Leave blank to disable the direct
                WhatsApp link.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setSettingsOpen(false)}
                className="rounded-xl border border-[#EADCC4] bg-white px-4 py-2.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || settingsLoading}
                className="rounded-xl border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-4 py-2.5 text-xs font-bold text-[#121414] disabled:opacity-50"
              >
                {busy ? "Saving…" : "Save Settings"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
