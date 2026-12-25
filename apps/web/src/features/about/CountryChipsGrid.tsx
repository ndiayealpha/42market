"use client";

import Link from "next/link";
import { useState } from "react";

import { routes } from "@/src/lib/routing/routes";

import type { OriginChip } from "./about.constants";

/** Chips shown before "…" — the Figma's first rows. */
const VISIBLE_COUNT = 15;

function CountryTile({ chip }: { chip: OriginChip }) {
  return (
    <Link
      href={`${routes.main.epiceries}?origine=${encodeURIComponent(chip.origin)}`}
      className="inline-flex items-center gap-1.5 bg-mk-page px-3 py-2 text-sm font-semibold text-mk-brown transition-colors duration-150 hover:bg-mk-sand motion-reduce:transition-none"
    >
      <span aria-hidden>{chip.emoji}</span>
      {chip.label}
    </Link>
  );
}

/** Origins the listed shops really carry, each one linking to the épiceries filtered on it. */
export function CountryChipsGrid({ chips }: { chips: OriginChip[] }) {
  const [expanded, setExpanded] = useState(false);
  const hasMore = chips.length > VISIBLE_COUNT;
  const shown = expanded ? chips : chips.slice(0, VISIBLE_COUNT);

  return (
    <ul role="list" className="flex flex-wrap items-center justify-center gap-2">
      {shown.map((chip) => (
        <li key={chip.origin}>
          <CountryTile chip={chip} />
        </li>
      ))}
      {hasMore && !expanded && (
        <li>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="Afficher les autres origines"
            className="inline-flex h-9 items-center bg-mk-page px-3 text-sm font-bold text-mk-brown hover:bg-mk-sand"
          >
            …
          </button>
        </li>
      )}
    </ul>
  );
}
