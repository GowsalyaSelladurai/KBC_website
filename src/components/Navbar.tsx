
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Video,
  Radio,
  CalendarDays,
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
} from "lucide-react";

import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
} from "next/font/google";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const navigation = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Students", href: "/admin/students", icon: Users },
      { label: "Courses & Programs", href: "/admin/courses", icon: GraduationCap },
      { label: "Live Classes", href: "/admin/live", icon: Radio },
      { label: "Video Library", href: "/admin/videos", icon: Video },
      { label: "Appointments", href: "/admin/appointments", icon: CalendarDays },
      { label: "Salon Services", href: "/admin/salon-services", icon: Scissors },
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

const pub = [
  { href: "/", label: "Home", icon: Home },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/login", label: "Student Login", icon: LogIn },
];

const stu = [
  { href: "/student", label: "My Learning", icon: GraduationCap },
  { href: "/live", label: "Live Classes", icon: Radio },
];

export default function Navbar({
  isStudent = false,
}: {
  isStudent?: boolean;
}) {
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

  useEffect(() => {
    setOpen(false);
  }, [p]);

  // STUDENT NAVBAR
  if (inStu) {
    return (
      <>
        <nav
          className={`${jakarta.className} fixed inset-x-0 top-0 z-[9999] isolate w-full border-b border-[#C9A45C]/25 bg-[#0D0E0E]/[0.97] shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl`}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E5C17B]/70 to-transparent" />

          <div className="relative mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:h-20 sm:px-5 md:px-12">
            <Link
              href="/student"
              onClick={() => setOpen(false)}
              className="group flex min-w-0 shrink-0 items-center gap-2 sm:gap-3"
            >
              <motion.div
                whileHover={{ scale: 1.05, rotate: -3 }}
                transition={{ type: "spring", stiffness: 300 }}
                className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#C9A45C]/70 bg-[#141515] p-1 shadow-[0_0_18px_rgba(201,164,92,0.15)] sm:h-12 sm:w-12"
              >
                <Image
                  src="/logo.jpeg"
                  alt="Kavyas Beauty Centre"
                  fill
                  sizes="(max-width: 640px) 40px, 48px"
                  className="object-contain"
                />
              </motion.div>

              <div className="min-w-0 leading-tight">
                <h1 className={`${cormorant.className} truncate text-xl font-bold tracking-[0.10em] text-[#F7F1E5] sm:text-2xl sm:tracking-[0.12em]`}>
                  KAVYAS
                </h1>
                <p className="mt-1 whitespace-nowrap text-[8px] font-semibold tracking-[0.18em] text-[#D4AF6A] sm:text-[9px] sm:tracking-[0.24em]">
                  BEAUTY CENTRE
                </p>
              </div>
            </Link>

            {/* DESKTOP STUDENT MENU */}
            <div className="hidden items-center gap-1 rounded-full border border-[#C9A45C]/25 bg-[#171818]/90 p-1.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.3)] md:flex">
              {links.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors duration-300 lg:px-5 ${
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
                        whileHover={{ y: -2, scale: 1.1 }}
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

            {/* DESKTOP LOGOUT */}
            <div className="hidden shrink-0 md:block">
              <Link
                href="/"
                className="group flex items-center gap-2 rounded-full border border-[#C9A45C]/50 bg-[#171818] px-4 py-3 text-sm font-semibold text-[#F7F1E5] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#E8CA82] hover:to-[#C69C4B] hover:text-[#171717] lg:px-5"
              >
                <LogOut size={16} />
                Log out
              </Link>
            </div>

            {/* MOBILE MENU BUTTON */}
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="student-mobile-menu"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#C9A45C]/40 bg-[#171818] text-[#E5C17B] shadow-sm transition-all hover:bg-[#252522] sm:h-11 sm:w-11 md:hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={open ? "close" : "menu"}
                  initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                  transition={{ duration: 0.18 }}
                >
                  {open ? <X size={22} /> : <Menu size={22} />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>

          {/* MOBILE STUDENT MENU */}
          <AnimatePresence>
            {open && (
              <motion.div
                id="student-mobile-menu"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden md:hidden"
              >
                <div className="border-t border-[#C9A45C]/25 bg-[#0D0E0E] px-4 pb-5 pt-4 sm:px-5">
                  <div className="flex flex-col gap-2">
                    {links.map((item, index) => {
                      const active = isActive(item.href);
                      const Icon = item.icon;

                      return (
                        <motion.div
                          key={item.href}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.06 }}
                        >
                          <Link
                            href={item.href}
                            onClick={() => setOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-h-12 items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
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

                  <div className="mt-4 border-t border-[#C9A45C]/20 pt-4">
                    <Link
                      href="/"
                      onClick={() => setOpen(false)}
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#C9A45C]/50 bg-[#171818] py-3 text-sm font-semibold text-[#E5C17B] transition-all hover:bg-[#252522]"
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

        {/* SPACE RESERVED FOR FIXED STUDENT NAVBAR */}
        <div aria-hidden="true" className="h-16 sm:h-20" />
      </>
    );
  }

  // PUBLIC NAVBAR
  return (
    <>
      <nav className="fixed inset-x-0 top-0 z-[9999] isolate w-full border-b border-line bg-ink/95 shadow-sm backdrop-blur-xl">
        <div className="wrap relative flex h-16 items-center justify-between gap-2 sm:h-20 sm:gap-3">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="group flex min-w-0 shrink items-center gap-2 font-serif font-bold text-gold sm:gap-3"
          >
            <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-visible rounded-full bg-transparent transition-all duration-300 group-hover:scale-105 sm:h-16 sm:w-16">
              <Image
                src="/kavyas-logo.png"
                alt="Kavyas Beauty Center Logo"
                fill
                priority
                sizes="(max-width: 640px) 48px, 64px"
                className="object-contain drop-shadow-[0_0_8px_rgba(239,232,168,0.75)] transition-all duration-300 group-hover:drop-shadow-[0_0_16px_rgba(239,232,168,1)]"
              />
            </span>
            <span className="truncate text-sm font-bold tracking-wide sm:text-lg">
              Kavyas Beauty Center
            </span>
          </Link>

          <div className="hidden shrink-0 items-center gap-1 md:flex lg:gap-2">
            {pub.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 lg:px-4 ${
                    active
                      ? "bg-gold/10 text-gold"
                      : "text-mute hover:bg-gold/5 hover:text-gold"
                  }`}
                >
                  <Icon size={16} />
                  {item.label}
                </Link>
              );
            })}

            <Link
              href="/courses"
              className="btn btn-sm ml-2 inline-flex items-center gap-2 whitespace-nowrap"
            >
              Enroll Now
              <ArrowRight size={15} />
            </Link>
          </div>

          <button
            type="button"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
            aria-controls="public-mobile-menu"
            onClick={() => setOpen((value) => !value)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-white/5 text-gold transition-all duration-200 hover:border-gold/50 hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold md:hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={open ? "close" : "menu"}
                initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                transition={{ duration: 0.16 }}
              >
                {open ? <X size={22} /> : <Menu size={22} />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>

        {/* PUBLIC MOBILE MENU */}
        <AnimatePresence>
          {open && (
            <motion.div
              id="public-mobile-menu"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden border-t border-line bg-ink shadow-[0_16px_30px_rgba(0,0,0,0.25)] md:hidden"
            >
              <div className="wrap flex flex-col gap-2 py-4">
                {pub.map((item, index) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;

                  return (
                    <motion.div
                      key={item.href}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-12 items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                          active
                            ? "border-gold/30 bg-gold/10 text-gold"
                            : "border-transparent text-mute hover:border-gold/20 hover:bg-white/5 hover:text-gold"
                        }`}
                      >
                        <Icon size={18} />
                        {item.label}
                      </Link>
                    </motion.div>
                  );
                })}

                <Link
                  href="/courses"
                  onClick={() => setOpen(false)}
                  className="btn mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-center"
                >
                  Explore Courses
                  <ArrowRight size={17} />
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* SPACE RESERVED FOR FIXED PUBLIC NAVBAR */}
      <div aria-hidden="true" className="h-16 sm:h-20" />
    </>
  );
}
