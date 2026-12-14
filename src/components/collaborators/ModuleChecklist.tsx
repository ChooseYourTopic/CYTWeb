"use client";

import { Check } from "lucide-react";
import type { ModuleCatalogItem } from "@/lib/api";

// A checkbox grid for picking which of a topic's modules to grant. Presentational —
// the parent owns the selected-slug set.
export function ModuleChecklist({
  catalog,
  selected,
  onToggle,
  disabled,
}: {
  catalog: ModuleCatalogItem[];
  selected: string[];
  onToggle: (slug: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
      {catalog.map((m) => {
        const on = selected.includes(m.slug);
        return (
          <button
            key={m.slug}
            type="button"
            role="checkbox"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onToggle(m.slug)}
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[12.5px] transition-colors disabled:opacity-60 ${
              on
                ? "border-brand bg-brand/5 text-ink"
                : "border-line bg-panel text-mut hover:border-[#31384c]"
            }`}
          >
            <span
              className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded border ${
                on ? "border-brand bg-brand" : "border-line"
              }`}
            >
              {on ? <Check size={10} className="text-bg" /> : null}
            </span>
            {m.label}
          </button>
        );
      })}
    </div>
  );
}
