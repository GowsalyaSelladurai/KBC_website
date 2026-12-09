
"use client";

import { useState } from "react";
import {
  LayoutDashboard,
  BookOpen,
  Radio,
  Video,
  Trophy,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
} from "lucide-react";

type StudentSidebarProps = {
  activeItem: string;
  onNavigate: (value: string) => void;
  coursesCount?: number;
  liveClassesCount?: number | null;
  certificatesCount?: number | null;
};

const navigation = [
  {
    id: "dashboard",
    label: "Overview",
    icon: LayoutDashboard,
  },
  {
    id: "courses",
    label: "My Courses",
    icon: BookOpen,
    countKey: "coursesCount",
  },
  {
    id: "live",
    label: "Live Classes",
    icon: Radio,
    countKey: "liveClassesCount",
  },
  {
    id: "rec",
    label: "Recordings",
    icon: Video,
  },
  {
    id: "leaderboard",
    label: "Leaderboard",
    icon: Trophy,
  },
];

export default function StudentSidebar({
  activeItem,
  onNavigate,
  coursesCount = 0,
  liveClassesCount = 0,
}: StudentSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const counts: Record<string, number> = {
    coursesCount,
    liveClassesCount: liveClassesCount ?? 0,
  };

  const handleNavigate = (id: string) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <>
      <div className="flex h-20 items-center justify-between border-b border-[#C9A45C]/20 px-5">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C9A45C] text-black">
            <GraduationCap size={23} />
          </div>

          {!collapsed && (
            <div className="min-w-0">
              <h2 className="whitespace-nowrap font-serif text-lg font-bold tracking-wide text-[#E8D8B5]">
                KBC ACADEMY
              </h2>
              <p className="text-[10px] tracking-[2px] text-[#C9A45C]/70">
                STUDENT PORTAL
              </p>
            </div>
          )}
        </div>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden rounded-lg p-2 text-[#C9A45C] transition hover:bg-[#C9A45C]/15 lg:block"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>

        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-2 text-[#C9A45C] lg:hidden"
          aria-label="Close menu"
        >
          <X size={20} />
        </button>
      </div>

      <div className="px-4 py-7">
        {!collapsed && (
          <p className="mb-4 px-3 text-[10px] font-semibold tracking-[2px] text-[#C9A45C]/50">
            LEARNING MENU
          </p>
        )}

        <nav className="space-y-2">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = activeItem === item.id;
            const count = item.countKey ? counts[item.countKey] : undefined;

            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-all duration-300 ${
                  active
                    ? "border border-[#C9A45C]/30 bg-gradient-to-r from-[#C9A45C]/25 to-[#C9A45C]/5 text-[#F5D995] shadow-[0_4px_20px_rgba(201,164,92,0.08)]"
                    : "border border-transparent text-white/60 hover:border-[#C9A45C]/20 hover:bg-[#C9A45C]/10 hover:text-[#E8D8B5]"
                }`}
              >
                <Icon
                  size={20}
                  className={`shrink-0 ${
                    active
                      ? "text-[#D8B56B]"
                      : "text-white/50 group-hover:text-[#C9A45C]"
                  }`}
                />

                {!collapsed && (
                  <>
                    <span className="flex-1 whitespace-nowrap text-sm font-medium">
                      {item.label}
                    </span>

                    {count !== undefined && (
                      <span className="rounded-full bg-[#C9A45C]/15 px-2 py-0.5 text-xs text-[#D8B56B]">
                        {count}
                      </span>
                    )}

                    {active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#D8B56B]" />
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {!collapsed && (
        <div className="mt-auto p-4">
          <div className="rounded-2xl border border-[#C9A45C]/20 bg-gradient-to-br from-[#C9A45C]/10 to-transparent p-4">
            <Trophy className="mb-2 text-[#C9A45C]" size={22} />
            <p className="text-sm font-semibold text-[#E8D8B5]">
              Keep Learning!
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white/45">
              Complete lessons and improve your skills.
            </p>
          </div>
        </div>
      )}
    </>
  );

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-40 rounded-xl border border-[#C9A45C]/30 bg-[#151515] p-3 text-[#D8B56B] shadow-lg lg:hidden"
        aria-label="Open student menu"
      >
        <Menu size={22} />
      </button>

      {/* Desktop sidebar */}
      <aside
        className={`relative hidden min-h-screen shrink-0 flex-col border-r border-[#C9A45C]/20 bg-[#111313] transition-all duration-300 lg:flex ${
          collapsed ? "w-[82px]" : "w-[260px]"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            className="absolute inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu overlay"
          />

          <aside className="relative flex h-full w-[280px] flex-col border-r border-[#C9A45C]/20 bg-[#111313] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
