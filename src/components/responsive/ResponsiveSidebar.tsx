
"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface ResponsiveSidebarProps {
  children: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
  width?: "sm" | "md" | "lg";
  side?: "left" | "right";
  className?: string;
}

const widths = {
  sm: "w-64",
  md: "w-72",
  lg: "w-80",
};

export default function ResponsiveSidebar({
  children,
  isOpen,
  onClose,
  width = "md",
  side = "left",
  className = "",
}: ResponsiveSidebarProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  const position = side === "left" ? "left-0" : "right-0";
  const hiddenPosition =
    side === "left" ? "-translate-x-full" : "translate-x-full";

  return (
    <>
      {/* Mobile background overlay */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`
          fixed inset-0 z-[90] bg-black/60
          backdrop-blur-sm transition-opacity duration-300
          lg:hidden
          ${isOpen
            ? "visible opacity-100"
            : "invisible opacity-0 pointer-events-none"
          }
        `}
      />

      {/* Responsive sidebar */}
      <aside
        aria-label="Sidebar navigation"
        aria-hidden={!isOpen}
        className={`
          fixed top-0 z-[100]
          flex h-dvh flex-col
          bg-[#121414] text-[#FAF5ED]
          border-r border-[#C9A45C]/20
          shadow-2xl
          transition-transform duration-300 ease-in-out
          ${position}
          ${widths[width]}
          ${isOpen ? "translate-x-0" : hiddenPosition}
          lg:sticky lg:top-0 lg:z-30
          lg:h-screen lg:shrink-0
          lg:translate-x-0
          ${className}
        `}
      >
        {/* Mobile sidebar header */}
        <div className="
          flex h-16 shrink-0 items-center
          justify-between border-b border-[#C9A45C]/20
          px-5 lg:hidden
        ">
          <span className="font-semibold tracking-wide text-[#C9A45C]">
            KBC Academy
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="
              flex h-11 w-11 items-center justify-center
              rounded-full hover:bg-[#C9A45C]/15
              focus-visible:outline-none
              focus-visible:ring-2 focus-visible:ring-[#C9A45C]
            "
          >
            <X size={21} />
          </button>
        </div>

        {/* Navigation content */}
        <div className="
          min-h-0 flex-1 overflow-y-auto
          overscroll-contain p-4
        ">
          {children}
        </div>
      </aside>
    </>
  );
}
