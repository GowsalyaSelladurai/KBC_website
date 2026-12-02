
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import {
  LayoutDashboard,
  CalendarDays,
  Users,
  GraduationCap,
  Video,
  Radio,
  ClipboardList,
  Wallet,
  Receipt,
  Scissors,
  UserRoundCog,
  Package,
  ChartNoAxesCombined,
  Bell,
  ShieldCheck,
  Award,
  MessageSquareText,
  Settings,
} from "lucide-react";

// ==========================================
// ADMIN SIDEBAR NAVIGATION DATA
// ==========================================

export const navigation = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Appointments", href: "/admin/appointments", icon: CalendarDays },
      { label: "Salon Services", href: "/admin/salon-services", icon: Scissors },
      { label: "Students", href: "/students", icon: Users },
      { label: "Courses & Programs", href: "/courses", icon: GraduationCap },
      { label: "Video Library", href: "/videos", icon: Video },
      { label: "Live Classes", href: "/live-classes", icon: Radio },
      { label: "Enrollments", href: "/enrollments", icon: ClipboardList },
    ],
  },
  {
    title: "BUSINESS MANAGEMENT",
    items: [
      { label: "Revenue & Income", href: "/admin/revenue", icon: Wallet },
      { label: "Expenses & Payments", href: "/admin/expenses-payments", icon: Receipt },
      { label: "Staff & Instructors", href: "/admin/staff", icon: UserRoundCog },
      { label: "Inventory & Products", href: "/admin/inventory", icon: Package },
      { label: "Customers", href: "/admin/customers", icon: Users },
      { label: "Reports & Analytics", href: "/admin/reports", icon: ChartNoAxesCombined },
    ],
  },
  {
    title: "SYSTEM MANAGEMENT",
    items: [
      { label: "Notifications", href: "/admin/notifications", icon: Bell },
      { label: "Security & Devices", href: "/admin/security", icon: ShieldCheck },
      { label: "Certificates & Documents", href: "/admin/documents", icon: Award },
      { label: "Enquiries & Leads", href: "/admin/enquiries", icon: MessageSquareText },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

// ==========================================
// PUBLIC NAVIGATION
// ==========================================

const pub = [
  ["/", "Home"],
  ["/courses", "Courses"],
  ["/login", "Student Login"],
];

// ==========================================
// STUDENT NAVIGATION
// ==========================================

const stu = [
  ["/student", "My Learning"],
];

// ==========================================
// NAVBAR COMPONENT
// ==========================================

export default function Navbar() {
  const p = usePathname();
  const [o, setO] = useState(false);

  const inStu =
    p.startsWith("/student") || p.startsWith("/watch");

  return (
    <nav className="sticky top-0 z-30 border-b border-line bg-ink/95 backdrop-blur-md">
      <div className="wrap flex h-20 items-center justify-between gap-3">

        {/* =====================================
            BRAND LOGO
        ===================================== */}

        <Link
          href="/"
          className="group flex min-w-0 shrink-0 items-center gap-3 font-serif font-bold text-gold"
        >
          {/* TRANSPARENT LOGO WITH GOLDEN GLOW */}

          <span
            className="
              relative grid h-16 w-16 shrink-0
              place-items-center
              overflow-visible
              rounded-full
              bg-transparent
              transition-all duration-300
              group-hover:scale-110
              sm:h-20 sm:w-20
            "
          >
            <img
              src="/kavyas-logo.png"
              alt="Kavyas Beauty Center Logo"
              className="
                h-full w-full
                object-contain
                drop-shadow-[0_0_8px_rgba(239,232,168,0.75)]
                transition-all duration-300
                group-hover:drop-shadow-[0_0_16px_rgba(239,232,168,1)]
              "
            />
          </span>

          {/* UPDATED BRAND NAME */}

          <span className="truncate text-base font-bold tracking-wide sm:text-lg">
            Kavyas Beauty Center
          </span>
        </Link>

        {/* =====================================
            MOBILE MENU BUTTON
        ===================================== */}

        <button
          aria-label="Menu"
          aria-expanded={o}
          className="rounded-lg border border-line px-3 py-1.5 transition-colors hover:border-gold hover:text-gold md:hidden"
          onClick={() => setO(!o)}
        >
          ☰
        </button>

        {/* =====================================
            NAVIGATION LINKS
        ===================================== */}

        <div
          className={`${
            o ? "flex" : "hidden"
          } absolute left-0 right-0 top-20 flex-col gap-1 border-b border-line bg-ink p-4 md:static md:flex md:flex-row md:items-center md:border-0 md:bg-transparent md:p-0`}
        >
          {(inStu ? stu : pub).map(([h, l]) => (
            <Link
              key={h}
              href={h}
              onClick={() => setO(false)}
              className={`rounded-lg px-3 py-2 text-sm transition-colors ${
                p === h
                  ? "text-gold"
                  : "text-mute hover:text-gold"
              }`}
            >
              {l}
            </Link>
          ))}

          {/* =====================================
              STUDENT LOGOUT / ENROLLMENT
          ===================================== */}

          {inStu ? (
            <Link
              href="/"
              className="btn-o btn-sm"
              onClick={() => setO(false)}
            >
              Log out
            </Link>
          ) : (
            <Link
              href="/courses"
              className="btn btn-sm"
              onClick={() => setO(false)}
            >
              Enroll Now
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
