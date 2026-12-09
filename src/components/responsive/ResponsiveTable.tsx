
import React from "react";

interface ResponsiveTableProps {
  children: React.ReactNode;
  className?: string;
  minWidth?: string;
}

export default function ResponsiveTable({
  children,
  className = "",
  minWidth = "700px",
}: ResponsiveTableProps) {
  return (
    <div
      className={`
        w-full
        min-w-0
        overflow-x-auto
        overscroll-x-contain
        rounded-xl
        border
        border-[#C9A45C]/20
        bg-white
        shadow-sm
        ${className}
      `}
    >
      <table
        className="w-full border-collapse text-left"
        style={{ minWidth }}
      >
        {children}
      </table>
    </div>
  );
}
