
"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface ResponsiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl";
  showCloseButton?: boolean;
}

const widths = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
};

export default function ResponsiveModal({
  isOpen,
  onClose,
  children,
  title,
  maxWidth = "lg",
  showCloseButton = true,
}: ResponsiveModalProps) {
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

  if (!isOpen) return null;

  return (
    <div
      className="
        fixed inset-0 z-[100]
        flex items-end justify-center
        bg-black/60 backdrop-blur-sm
        sm:items-center sm:p-4
      "
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
        className={`
          relative flex w-full min-w-0 flex-col
          max-h-[95dvh] overflow-hidden
          rounded-t-2xl bg-[#FAF5ED]
          shadow-2xl
          sm:max-h-[90dvh] sm:rounded-2xl
          ${widths[maxWidth]}
        `}
      >
        {(title || showCloseButton) && (
          <div className="
            flex shrink-0 items-center justify-between
            gap-3 border-b border-[#C9A45C]/25
            px-4 py-4 sm:px-6
          ">
            {title && (
              <h2 className="min-w-0 text-lg font-semibold text-[#25211B] sm:text-xl">
                {title}
              </h2>
            )}

            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="
                  flex h-11 w-11 shrink-0 items-center justify-center
                  rounded-full text-[#25211B]
                  transition hover:bg-[#C9A45C]/15
                  focus-visible:outline-none
                  focus-visible:ring-2 focus-visible:ring-[#C9A45C]
                "
              >
                <X size={20} />
              </button>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
}
