
import React from "react";

interface ResponsivePageProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  maxWidth?: "lg" | "xl" | "2xl" | "full";
  padding?: "none" | "sm" | "md" | "lg";
}

const maxWidths = {
  lg: "max-w-6xl",
  xl: "max-w-7xl",
  "2xl": "max-w-[1536px]",
  full: "max-w-none",
};

const paddings = {
  none: "px-0",
  sm: "px-3 sm:px-4",
  md: "px-4 sm:px-5 md:px-6",
  lg: "px-4 sm:px-6 lg:px-8",
};

export default function ResponsivePage({
  children,
  className = "",
  contentClassName = "",
  maxWidth = "2xl",
  padding = "md",
}: ResponsivePageProps) {
  return (
    <main
      className={`
        relative
        min-h-screen
        w-full
        min-w-0
        overflow-x-clip
        ${className}
      `}
    >
      <div
        className={`
          mx-auto
          w-full
          min-w-0
          ${maxWidths[maxWidth]}
          ${paddings[padding]}
          ${contentClassName}
        `}
      >
        {children}
      </div>
    </main>
  );
}
