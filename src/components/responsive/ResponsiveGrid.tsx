
import React from "react";

interface ResponsiveGridProps {
  children: React.ReactNode;
  className?: string;
  mobile?: 1 | 2;
  tablet?: 1 | 2 | 3;
  desktop?: 1 | 2 | 3 | 4 | 5 | 6;
  gap?: 2 | 3 | 4 | 5 | 6 | 8;
}

export default function ResponsiveGrid({
  children,
  className = "",
  mobile = 1,
  tablet = 2,
  desktop = 4,
  gap = 6,
}: ResponsiveGridProps) {
  const columns = {
    1: "grid-cols-1",
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-4",
    5: "grid-cols-5",
    6: "grid-cols-6",
  };

  const gaps = {
    2: "gap-2",
    3: "gap-3",
    4: "gap-4",
    5: "gap-5",
    6: "gap-6",
    8: "gap-8",
  };

  return (
    <div
      className={`
        grid
        ${columns[mobile]}
        sm:${columns[mobile]}
        md:${columns[tablet]}
        xl:${columns[desktop]}
        ${gaps[gap]}
        w-full
        min-w-0
        ${className}
      `}
    >
      {children}
    </div>
  );
}
