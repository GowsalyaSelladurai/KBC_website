
import React from "react";

interface ResponsiveContainerProps {
  children: React.ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl" | "full";
}

const sizes = {
  sm: "max-w-3xl",
  md: "max-w-5xl",
  lg: "max-w-6xl",
  xl: "max-w-7xl",
  full: "max-w-none",
};

export default function ResponsiveContainer({
  children,
  className = "",
  size = "xl",
}: ResponsiveContainerProps) {
  return (
    <div
      className={`
        mx-auto
        w-full
        min-w-0
        px-4
        sm:px-5
        md:px-6
        lg:px-8
        ${sizes[size]}
        ${className}
      `}
    >
      {children}
    </div>
  );
}
