
"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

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
  Home,
  BookOpen,
  LogIn,
  Menu,
  X,
  ArrowRight,
  LogOut,
  Sparkles,
} from "lucide-react";

import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
} from "next/font/google";

// ==========================================
// STUDENT NAVBAR FONTS
// ==========================================

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// ==========================================
// ADMIN SIDEBAR NAVIGATION DATA
// ==========================================

export const navigation = [
  {
    title: "MAIN MENU",
    items: [
      {
        label: "Dashboard",
        href: "/admin",
        icon: LayoutDashboard,
      },
      {
        label: "Appointments",
        href: "/admin/appointments",
        icon: CalendarDays,
      },
      {
        label: "Salon Services",
        href: "/admin/salon-services",
        icon: Scissors,
      },
      {
        label: "Students",
        href: "/admin/students",
        icon: Users,
      },
      {
        label: "Courses & Programs",
        href: "/admin/courses",
        icon: GraduationCap,
      },
      {
        label: "Video Library",
        href: "/admin/videos",
        icon: Video,
      },
      {
        label: "Live Classes",
        href: "/admin/live",
        icon: Radio,
      },
      {
        label: "Enrollments",
        href: "admin/enrollments",
        icon: ClipboardList,
      },
    ],
  },

  {
    title: "BUSINESS MANAGEMENT",
    items: [
      {
        label: "Revenue & Income",
        href: "/admin/revenue",
        icon: Wallet,
      },
      {
        label: "Expenses & Payments",
        href: "/admin/expenses-payments",
        icon: Receipt,
      },
      {
        label: "Staff & Instructors",
        href: "/admin/staff",
        icon: UserRoundCog,
      },
      {
        label: "Inventory & Products",
        href: "/admin/inventory",
        icon: Package,
      },
      {
        label: "Customers",
        href: "/admin/customers",
        icon: Users,
      },
      {
        label: "Reports & Analytics",
        href: "/admin/reports",
        icon: ChartNoAxesCombined,
      },
    ],
  },

  {
    title: "SYSTEM MANAGEMENT",
    items: [
      {
        label: "Notifications",
        href: "/admin/notifications",
        icon: Bell,
      },
      {
        label: "Security & Devices",
        href: "/admin/security",
        icon: ShieldCheck,
      },
      {
        label: "Certificates & Documents",
        href: "/admin/documents",
        icon: Award,
      },
      {
        label: "Enquiries & Leads",
        href: "/admin/enquiries",
        icon: MessageSquareText,
      },
      {
        label: "Settings",
        href: "/admin/settings",
        icon: Settings,
      },
    ],
  },
];

// ==========================================
// PUBLIC NAVIGATION
// ==========================================

const pub = [
  { href: "/", label: "Home", icon: Home },
  { href: "/courses", label: "Courses", icon: BookOpen },
  
  { href: "/login", label: "Student Login", icon: LogIn },
];

// ==========================================
// STUDENT NAVIGATION
// ==========================================

const stu = [
  { href: "/student", label: "My Learning", icon: GraduationCap },
  { href: "/live", label: "Live Classes", icon: Radio },
];

// ==========================================
// NAVBAR COMPONENT
// ==========================================

export default function Navbar({ isStudent = false }: { isStudent?: boolean }) {
  const p = usePathname();
  const [open, setOpen] = useState(false);

  const isCourseOrStudentRoute =
    p.startsWith("/courses") ||
    p.startsWith("/student") ||
    p.startsWith("/learn") ||
    p.startsWith("/watch");

  const inStu = p !== "/" && isStudent && isCourseOrStudentRoute;

  const links = inStu ? stu : pub;

  const isActive = (href: string) => {
    if (href === "/") return p === "/";
    return p === href || p.startsWith(href + "/");
  };

  // ==========================================
  // STUDENT DASHBOARD NAVBAR
  // ==========================================

  if (inStu) {
    return (
      <nav
        className={`${jakarta.className} sticky top-0 z-50 w-full border-b border-[#C9A45C]/25 bg-[#0D0E0E]/95 shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl`}
      >
        {/* GOLD SHIMMER TOP LINE */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E5C17B]/70 to-transparent" />

        <div className="relative mx-auto flex h-20 w-full max-w-[1600px] items-center justify-between px-5 md:px-12">

          {/* STUDENT BRAND */}
          <Link
            href="/student"
            onClick={() => setOpen(false)}
            className="group flex shrink-0 items-center gap-3"
          >
            <motion.div
              whileHover={{
                scale: 1.05,
                rotate: -3,
              }}
              transition={{
                type: "spring",
                stiffness: 300,
              }}
              className="relative h-12 w-12 overflow-hidden rounded-xl border border-[#C9A45C]/70 bg-[#141515] p-1 shadow-[0_0_18px_rgba(201,164,92,0.15)]"
            >
              <Image
                src="/logo.jpeg"
                alt="Kavyas Beauty Centre"
                fill
                sizes="48px"
                className="object-contain"
              />
            </motion.div>

            <div className="leading-tight">
              <h1
                className={`${cormorant.className} text-2xl font-bold tracking-[0.12em] text-[#F7F1E5]`}
              >
                KAVYAS
              </h1>

              <p className="mt-1 text-[9px] font-semibold tracking-[0.24em] text-[#D4AF6A]">
                BEAUTY CENTRE
              </p>
            </div>
          </Link>

          {/* STUDENT DESKTOP NAVIGATION */}
          <div className="hidden items-center gap-1 rounded-full border border-[#C9A45C]/25 bg-[#171818]/90 p-1.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.3)] md:flex">
            {links.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors duration-300 ${
                    active
                      ? "text-[#171717]"
                      : "text-[#B5AEA2] hover:text-[#F7F1E5]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="kbc-navbar-indicator"
                      className="absolute inset-0 rounded-full border border-[#E5C17B]/60 bg-gradient-to-r from-[#E8CA82] via-[#D8B464] to-[#C69C4B] shadow-[0_3px_14px_rgba(201,164,92,0.25)]"
                      transition={{
                        type: "spring",
                        stiffness: 350,
                        damping: 28,
                      }}
                    />
                  )}

                  <span className="relative z-10 flex items-center gap-2">
                    <motion.span
                      whileHover={{
                        y: -2,
                        scale: 1.1,
                      }}
                      transition={{ duration: 0.2 }}
                    >
                      <Icon
                        size={16}
                        className={
                          active
                            ? "text-[#171717]"
                            : "text-[#D4AF6A]"
                        }
                      />
                    </motion.span>

                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* STUDENT DESKTOP LOGOUT */}
          <div className="hidden md:block">
            <Link
              href="/"
              className="group flex items-center gap-2 rounded-full border border-[#C9A45C]/50 bg-[#171818] px-5 py-3 text-sm font-semibold text-[#F7F1E5] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#E8CA82] hover:to-[#C69C4B] hover:text-[#171717]"
            >
              <LogOut size={16} />
              Log out
            </Link>
          </div>

          {/* STUDENT MOBILE MENU BUTTON */}
          <button
            onClick={() => setOpen(!open)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="grid h-11 w-11 place-items-center rounded-xl border border-[#C9A45C]/40 bg-[#171818] text-[#E5C17B] shadow-sm transition-all hover:bg-[#252522] md:hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={open ? "close" : "menu"}
                initial={{
                  opacity: 0,
                  rotate: -45,
                  scale: 0.7,
                }}
                animate={{
                  opacity: 1,
                  rotate: 0,
                  scale: 1,
                }}
                exit={{
                  opacity: 0,
                  rotate: 45,
                  scale: 0.7,
                }}
                transition={{ duration: 0.18 }}
              >
                {open ? <X size={22} /> : <Menu size={22} />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>

        {/* STUDENT MOBILE MENU */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{
                opacity: 0,
                height: 0,
              }}
              animate={{
                opacity: 1,
                height: "auto",
              }}
              exit={{
                opacity: 0,
                height: 0,
              }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden md:hidden"
            >
              <div className="border-t border-[#C9A45C]/25 bg-[#0D0E0E]/98 px-5 pb-5 pt-4">

                {/* MOBILE NAVIGATION LINKS */}
                <div className="flex flex-col gap-2">
                  {links.map((item, index) => {
                    const active = isActive(item.href);
                    const Icon = item.icon;

                    return (
                      <motion.div
                        key={item.href}
                        initial={{
                          opacity: 0,
                          x: -10,
                        }}
                        animate={{
                          opacity: 1,
                          x: 0,
                        }}
                        transition={{
                          delay: index * 0.06,
                        }}
                      >
                        <Link
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                            active
                              ? "border-[#C9A45C]/50 bg-gradient-to-r from-[#E8CA82] to-[#C69C4B] text-[#171717]"
                              : "border-transparent text-[#C7C0B4] hover:border-[#C9A45C]/30 hover:bg-[#191A19]"
                          }`}
                        >
                          <Icon size={18} />
                          {item.label}
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>

                {/* MOBILE LOGOUT */}
                <div className="mt-4 border-t border-[#C9A45C]/20 pt-4">
                  <Link
                    href="/"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#C9A45C]/50 bg-[#171818] py-3 text-sm font-semibold text-[#E5C17B] transition-all hover:bg-[#252522]"
                  >
                    <LogOut size={17} />
                    Log out
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    );
  }

  // ==========================================
  // PUBLIC NAVBAR - ORIGINAL DESIGN PRESERVED
  // ==========================================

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



        {/* PUBLIC MOBILE MENU BUTTON */}
        <button
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="rounded-lg border border-line px-3 py-1.5 md:hidden"
          onClick={() => setOpen(!open)}
        >
          {open ? "✕" : "☰"}
        </button>

        {/* PUBLIC NAVIGATION LINKS */}
        <div
          className={`${
            open ? "flex" : "hidden"
          } absolute left-0 right-0 top-16 flex-col gap-1 border-b border-line bg-ink p-4 md:static md:flex md:flex-row md:items-center md:border-0 md:p-0`}
        >
          {pub.map((item) => {
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm ${
                  active
                    ? "text-gold"
                    : "text-mute hover:text-gold"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {/* PUBLIC ENROLL BUTTON */}
          <Link
            href="/courses"
            onClick={() => setOpen(false)}
            className="btn btn-sm"
          >
            Enroll Now
          </Link>
        </div>
      </div>
    </nav>
  );
}