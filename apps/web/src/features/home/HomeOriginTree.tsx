"use client";

import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { RailCheck } from "@/src/components/molecules/RailFilters/RailFilters";
import type { OriginContinentGroup } from "@/src/domain/store-origins";

export interface HomeOriginTreeProps {
  groups: OriginContinentGroup[];
  selected: string[];
  onToggle: (origin: string) => void;
}

/**
 * "Explorer par origine" as a collapsible tree, continent → country. The
 * continent with the most shops is open at first (and any continent holding a
 * checked country); the counts are real shops. No "peuple" level: the data
 * has none.
 */
export function HomeOriginTree({ groups, selected, onToggle }: HomeOriginTreeProps) {
  const [manual, setManual] = useState<Record<string, boolean>>({});

  return (
    <div className="flex flex-col gap-[4.5px]">
      {groups.map((group, index) => {
        const checkedCount = group.origins.filter((option) => selected.includes(option.origin)).length;
        const open = manual[group.continent] ?? (index === 0 || checkedCount > 0);
        const listId = `home-origins-${group.continent}`;
        return (
          <div key={group.continent} className="flex flex-col gap-[4.5px]">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => setManual((current) => ({ ...current, [group.continent]: !open }))}
              className="flex w-full items-center gap-1.5 text-left text-[11px] leading-[16.5px] font-semibold text-mk-brown outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
            >
              <Icon name={open ? "chevron-down" : "chevron-right"} size={14} className="shrink-0 text-mk-muted" />
              <span className="min-w-0 flex-1 truncate">{group.label}</span>
              {!open && checkedCount > 0 && (
                <span className="bg-mk-cocoa px-1.5 text-[10px] leading-[15px] font-bold text-white" aria-label={`${checkedCount} sélectionné${checkedCount > 1 ? "s" : ""}`}>
                  {checkedCount}
                </span>
              )}
              <span className="shrink-0 text-[10px] leading-[15px] font-normal text-mk-muted">{group.storeCount}</span>
            </button>
            <div id={listId} hidden={!open} className="flex flex-col gap-[4.5px] pb-[3px] pl-5">
              {group.origins.map((option) => (
                <RailCheck key={option.origin} checked={selected.includes(option.origin)} onChange={() => onToggle(option.origin)} count={option.count}>
                  {option.origin}
                </RailCheck>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
