"use client";

import Image from "next/image";
import { useState } from "react";

export interface HeaderSearchProps {
  location: string;
  radiusLabel: string;
  onLocationClick: () => void;
  placeholder?: string;
  onSearch?: (query: string) => void;
}

/** The header's search bar (Figma "Global Search"): the place + radius picker, the free-text field, then "Rechercher". */
export function HeaderSearch({
  location,
  radiusLabel,
  onLocationClick,
  placeholder = "Rechercher une promo, un produit ou une épicerie ...",
  onSearch,
}: HeaderSearchProps) {
  const [query, setQuery] = useState("");

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch?.(query);
      }}
      className="flex h-9 w-full max-w-[672px] items-stretch overflow-hidden border border-mk-line bg-surface p-px"
    >
      <button
        type="button"
        onClick={onLocationClick}
        className="flex shrink-0 items-center gap-1.5 border-r border-mk-line/60 pr-[13px] pl-3 text-left hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground-strong"
      >
        <Image src="/figma/home/header-location.svg" alt="" width={16} height={16} />
        <span className="flex flex-col">
          <span className="sr-only">Lieu de recherche : </span>
          <span className="text-xs leading-4 font-semibold whitespace-nowrap text-mk-ink">{location}</span>
          <span className="text-[10px] leading-[10px] whitespace-nowrap text-ink-muted">
            <span className="sr-only">, </span>
            {radiusLabel}
          </span>
          <span className="sr-only">. Modifier</span>
        </span>
        <Image src="/figma/home/header-chevron-down.svg" alt="" width={14} height={14} />
      </button>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        aria-label="Rechercher une promo, un produit ou une épicerie"
        className="min-w-0 flex-1 bg-transparent px-3 text-xs text-mk-ink outline-none placeholder:text-ink-muted"
      />
      <button
        type="submit"
        className="flex shrink-0 items-center gap-1.5 bg-foreground px-4 text-xs leading-4 font-medium text-white hover:bg-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
      >
        <Image src="/figma/home/header-search.svg" alt="" width={16} height={16} />
        <span className="max-lg:sr-only">Rechercher</span>
      </button>
    </form>
  );
}
