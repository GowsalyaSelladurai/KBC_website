"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Award,
  LayoutDashboard,
  BookOpen,
  Radio,
  PlayCircle,
  Search,
  GraduationCap,
  Headphones,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
} from "lucide-react";

type SidebarProps = {
  activeItem: string;
  onNavigate?: (item: string) => void;
  coursesCount?: number | null;
  liveClassesCount?: number | null;
  certificatesCount?: number | null;
  courseCount?: number | null;
  studentName?: string;
};

type MenuItem = {
  id: string;
  name: string;
  icon: typeof LayoutDashboard;
  href?: string;
};

const baseMenuGroups: { title: string; items: MenuItem[] }[] = [
  {
    title: "LEARNING SPACE",
    items: [
      { id: "dashboard", name: "Overview", icon: LayoutDashboard },
      { id: "courses", name: "My Courses", icon: BookOpen },
      { id: "live", name: "Live Classes", icon: Radio },
      { id: "rec", name: "Recordings", icon: PlayCircle },
      {
        id: "certificates",
        name: "Certificates",
        icon: Award,
        href: "/student/certificates",
      },
    ],
  },
];

export default function Sidebar({
  activeItem,
  onNavigate,
  coursesCount = null,
  liveClassesCount = null,
  certificatesCount = null,
}: SidebarProps) {
  const pathname = usePathname() || "";
  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(true);

  // CTRL + B KEYBOARD SHORTCUT
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;

      if (
        event.ctrlKey &&
        event.key.toLowerCase() === "b" &&
        !event.repeat &&
        !target?.isContentEditable &&
        target?.tagName !== "INPUT" &&
        target?.tagName !== "TEXTAREA"
      ) {
        event.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const countById: Record<string, number | null | undefined> = {
    courses: coursesCount,
    live: liveClassesCount,
    certificates: certificatesCount,
  };

  const filteredGroups = baseMenuGroups
    .map((group) => ({
      ...group,
      items: group.items
        .map((item) => ({
          ...item,
          count: countById[item.id] ?? null,
        }))
        .filter((item) =>
          item.name.toLowerCase().includes(search.toLowerCase()),
        ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      {/* FIXED SIDEBAR */}

      <aside
        aria-label="Student navigation"
        aria-hidden={!isOpen}
        className={`
        font-jakarta
          sidebar-gold-border
          fixed left-0 top-[80px] z-50
          flex h-[calc(100dvh-80px)]
          w-[260px] flex-col
          overflow-hidden
          rounded-r-[30px]
          border border-l-0 border-[#C9A45C]/40
          bg-[#121414]/90
          backdrop-blur-2xl
          shadow-[10px_0_45px_rgba(0,0,0,0.45)]
          transition-all duration-500 ease-in-out
          ${
            isOpen ? "translate-x-0 opacity-100" : "-translate-x-full opacity-0"
          }
        `}
      >
        {/* GLASS AMBIENT LIGHT */}

        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-24 -top-20 h-64 w-64 rounded-full bg-[#C9A45C]/15 blur-[100px]" />

          <div className="absolute -bottom-24 -right-20 h-64 w-64 rounded-full bg-[#E8CA82]/15 blur-[100px]" />

          <div className="absolute inset-0 bg-gradient-to-br from-white/[0.05] via-transparent to-[#C9A45C]/[0.05]" />
        </div>

        {/* TOP GOLD SHINE */}

        <div className="pointer-events-none absolute left-0 top-0 h-[2px] w-full overflow-hidden">
          <div className="gold-top-shine h-full w-1/2 bg-gradient-to-r from-transparent via-[#FFF1B8] to-transparent shadow-[0_0_15px_#E8CA82]" />
        </div>

        {/* HEADER */}

        <div className="flex h-[74px] shrink-0 items-center justify-between border-b border-[#C9A45C]/25 bg-white/[0.025] px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#C9A45C]/70 bg-[#141515] p-1 shadow-[0_0_20px_rgba(201,164,92,0.25)]">
              <Image
                src="/kavyas-logo.png"
                alt="Kavyas Beauty Academy"
                width={40}
                height={40}
                priority
                className="h-full w-full rounded-lg object-contain"
              />
            </div>

            <div className="min-w-0">
              <h2
                className={`font-cormorant whitespace-nowrap text-lg font-bold tracking-[0.1em] text-[#F7F1E5]`}
              >
                STUDENT PORTAL
              </h2>

              <p className="mt-0.5 whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.25em] text-[#C9A45C]">
                Beauty Academy
              </p>
            </div>
          </div>

          {/* CLOSE BUTTON */}

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close sidebar"
            title="Close sidebar (Ctrl + B)"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#C9A45C]/30 bg-white/[0.03] text-[#E8CA82] transition-all duration-300 hover:border-[#E8CA82] hover:bg-[#C9A45C]/20 hover:shadow-[0_0_15px_rgba(201,164,92,0.25)]"
          >
            <PanelLeftClose size={17} />
          </button>
        </div>

        {/* SEARCH BAR */}

        <div className="px-3.5 pb-4 pt-5">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#C9A45C]/30 bg-white/[0.045] px-3 py-2.5 backdrop-blur-xl transition-all duration-300 focus-within:border-[#E8CA82] focus-within:bg-white/[0.08] focus-within:shadow-[0_0_20px_rgba(201,164,92,0.15)]">
            <Search size={15} className="shrink-0 text-[#C9A45C]" />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search menu..."
              aria-label="Search navigation menu"
              className="w-full min-w-0 bg-transparent text-xs text-[#F7F1E5] outline-none placeholder:text-[#B5AEA2]/50"
            />
          </div>
        </div>

        {/* NAVIGATION */}

        <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 pb-5 sidebar-scrollbar">
          {filteredGroups.map((group) => (
            <div key={group.title}>
              <div className="mb-3 flex items-center gap-2 px-2">
                <span className="h-px w-3 bg-[#C9A45C]" />

                <p className="text-[9.5px] font-bold tracking-[0.22em] text-[#B5AEA2]/75">
                  {group.title}
                </p>

                <span className="h-px flex-1 bg-gradient-to-r from-[#C9A45C]/35 to-transparent" />
              </div>

              <div className="space-y-1.5">
                {group.items.map((item) => {
                  const onCertificatesRoute =
                    pathname === "/student/certificates" ||
                    pathname.startsWith("/student/certificates/");
                  const isActive = item.href
                    ? pathname === item.href ||
                      pathname.startsWith(`${item.href}/`)
                    : !onCertificatesRoute && activeItem === item.id;
                  const Icon = item.icon;

                  const itemClassName = `
                        group relative flex w-full
                        items-center justify-between
                        overflow-hidden rounded-xl
                        border px-3.5 py-3
                        text-left transition-all duration-300
                        ${
                          isActive
                            ? "border-[#C9A45C]/60 bg-gradient-to-r from-[#C9A45C]/25 via-[#C9A45C]/10 to-white/[0.02] text-[#F7F1E5] shadow-[0_0_20px_rgba(201,164,92,0.12),inset_0_0_15px_rgba(201,164,92,0.06)]"
                            : "border-transparent text-[#B5AEA2] hover:border-[#C9A45C]/35 hover:bg-white/[0.05] hover:text-[#F7F1E5] hover:shadow-[0_0_18px_rgba(201,164,92,0.12)]"
                        }
                      `;

                  const itemInner = (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-[#FFF1B8] to-[#C69C4B] shadow-[0_0_12px_#E8CA82]" />
                      )}

                      <div className="flex items-center gap-3 overflow-hidden">
                        <Icon
                          size={18}
                          className={`
                            shrink-0 transition-all duration-300
                            ${
                              isActive
                                ? "text-[#E8CA82] drop-shadow-[0_0_6px_rgba(232,202,130,0.5)]"
                                : "text-[#C9A45C]/80 group-hover:scale-110 group-hover:text-[#E8CA82]"
                            }
                          `}
                        />

                        <span
                          className={`truncate text-sm ${isActive ? "font-semibold" : "font-medium"}`}
                        >
                          {item.name}
                        </span>
                      </div>

                      {typeof item.count === "number" && item.count > 0 && (
                        <span
                          className={`
                            ml-2 shrink-0 rounded-full px-2 py-0.5
                            text-[10px] font-bold
                            ${
                              isActive
                                ? "bg-gradient-to-r from-[#E8CA82] to-[#C69C4B] text-[#121414]"
                                : "border border-[#C9A45C]/30 bg-[#C9A45C]/10 text-[#E8CA82]"
                            }
                          `}
                        >
                          {item.count}
                        </span>
                      )}
                    </>
                  );

                  if (item.href) {
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        className={itemClassName}
                      >
                        {itemInner}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate?.(item.id)}
                      aria-current={isActive ? "page" : undefined}
                      className={itemClassName}
                    >
                      {itemInner}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* SUPPORT CARD */}

        <div className="shrink-0 border-t border-[#C9A45C]/25 bg-white/[0.025] p-3.5">
          <div className="rounded-2xl border border-[#C9A45C]/35 bg-gradient-to-br from-white/[0.07] via-[#C9A45C]/[0.06] to-[#121414]/80 p-3.5 shadow-[0_0_20px_rgba(201,164,92,0.08)] backdrop-blur-xl">
            <div className="flex items-center gap-2.5">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#C9A45C]/30 bg-[#C9A45C]/15 text-[#E8CA82]">
                <GraduationCap size={16} />
              </div>

              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#F7F1E5]">
                  Need Mentor Help?
                </p>

                <p className="truncate text-[10px] text-[#B5AEA2]">
                  Live beauty & makeup support
                </p>
              </div>

              <Sparkles size={14} className="shrink-0 text-[#E8CA82]" />
            </div>

            <button
              type="button"
              onClick={() => onNavigate?.("support")}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#C9A45C]/50 bg-[#C9A45C]/[0.07] py-2 text-xs font-semibold text-[#E8CA82] transition-all duration-300 hover:border-[#E8CA82] hover:bg-[#E8CA82] hover:text-[#121414] hover:shadow-[0_0_20px_rgba(201,164,92,0.3)]"
            >
              <Headphones size={13} />
              Contact Instructor
            </button>
          </div>

          <p className="mt-3 text-center text-[9px] tracking-wider text-[#B5AEA2]/50">
            CTRL + B TO TOGGLE SIDEBAR
          </p>
        </div>
      </aside>

      {/* LAYOUT SPACER
          Keeps dashboard content beside the fixed sidebar.
      */}

      <div
        aria-hidden="true"
        className="hidden shrink-0 transition-[width] duration-500 ease-in-out md:block"
        style={{
          width: isOpen ? "260px" : "0px",
        }}
      />

      {/* FLOATING OPEN BUTTON */}

      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open sidebar"
          title="Open sidebar (Ctrl + B)"
          className={`
          font-jakarta
            fixed left-3 top-[94px] z-[60]
            grid h-11 w-11 place-items-center
            rounded-2xl border border-[#C9A45C]/60
            bg-[#121414]/90 text-[#E8CA82]
            shadow-[0_0_25px_rgba(201,164,92,0.25)]
            backdrop-blur-2xl
            transition-all duration-300
            hover:scale-105
            hover:border-[#E8CA82]
            hover:bg-[#C9A45C]/20
            hover:shadow-[0_0_25px_rgba(201,164,92,0.4)]
          `}
        >
          <PanelLeftOpen size={20} />
        </button>
      )}
    </>
  );
}
