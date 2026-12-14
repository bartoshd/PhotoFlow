"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Responsive row-first masonry layout:
 * Distributes items left-to-right across 1 (mobile), 2 (sm), or 3 (lg) flex columns
 * so sequential numbering (001, 002, 003...) reads naturally across rows while
 * keeping mixed portrait/landscape natural aspect ratios intact.
 */
export function MasonryGrid<T>({
  items,
  getKey,
  renderItem,
  className,
}: {
  items: T[];
  getKey: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  className?: string;
}) {
  const [colCount, setColCount] = useState<1 | 2 | 3 | null>(null);

  useEffect(() => {
    const lgQuery = window.matchMedia("(min-width: 1024px)");
    const smQuery = window.matchMedia("(min-width: 640px)");

    const update = () => {
      if (lgQuery.matches) setColCount(3);
      else if (smQuery.matches) setColCount(2);
      else setColCount(1);
    };

    update();
    lgQuery.addEventListener("change", update);
    smQuery.addEventListener("change", update);
    return () => {
      lgQuery.removeEventListener("change", update);
      smQuery.removeEventListener("change", update);
    };
  }, []);

  if (colCount === null || colCount === 1) {
    return (
      <div
        className={cn(
          "grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3",
          className
        )}
      >
        {items.map((item, idx) => (
          <div key={getKey(item)}>{renderItem(item, idx)}</div>
        ))}
      </div>
    );
  }

  const columns: Array<Array<{ item: T; index: number }>> = Array.from(
    { length: colCount },
    () => []
  );
  items.forEach((item, index) => {
    columns[index % colCount].push({ item, index });
  });

  return (
    <div
      className={cn(
        "grid items-start gap-4",
        colCount === 2 ? "grid-cols-2" : "grid-cols-3",
        className
      )}
    >
      {columns.map((col, colIdx) => (
        <div key={colIdx} className="flex flex-col gap-4">
          {col.map(({ item, index }) => (
            <div key={getKey(item)}>{renderItem(item, index)}</div>
          ))}
        </div>
      ))}
    </div>
  );
}
