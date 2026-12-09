
import React from "react";

interface ResponsiveTextProps {
  children: React.ReactNode;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  size?: "hero" | "xl" | "lg" | "md" | "sm";
  className?: string;
}

const sizeStyles = {
  hero: "text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl",
  xl: "text-2xl sm:text-3xl md:text-4xl lg:text-5xl",
  lg: "text-xl sm:text-2xl md:text-3xl lg:text-4xl",
  md: "text-base sm:text-lg md:text-xl lg:text-2xl",
  sm: "text-sm sm:text-base md:text-lg",
};

export default function ResponsiveText({
  children,
  as = "p",
  size = "md",
  className = "",
}: ResponsiveTextProps) {
  const Component = as;

  return (
    <Component
      className={`
        ${sizeStyles[size]}
        leading-tight
        break-words
        max-w-full
        ${className}
      `}
    >
      {children}
    </Component>
  );
}
