
import React from "react";

interface ResponsiveSectionProps {
  children: React.ReactNode;
  className?: string;
  spacing?: "sm" | "md" | "lg" | "xl";
  fullWidth?: boolean;
  id?: string;
}

const spacingStyles = {
  sm: "py-6 sm:py-8 md:py-10",
  md: "py-8 sm:py-10 md:py-14",
  lg: "py-10 sm:py-14 md:py-20",
  xl: "py-12 sm:py-16 md:py-24",
};

export default function ResponsiveSection({
  children,
  className = "",
  spacing = "lg",
  fullWidth = false,
  id,
}: ResponsiveSectionProps) {
  return (
    <section
      id={id}
      className={`
        relative
        w-full
        min-w-0
        ${spacingStyles[spacing]}
        ${fullWidth ? "" : "overflow-hidden"}
        ${className}
      `}
    >
      {children}
    </section>
  );
}
