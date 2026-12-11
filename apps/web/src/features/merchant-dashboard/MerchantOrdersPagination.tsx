import { paginationRange } from "@/src/domain/merchant-orders";

export interface MerchantOrdersPaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  /** Orders on the current page. */
  shownCount: number;
  onPageChange: (page: number) => void;
}

const PAGER = "flex h-8 min-w-8 items-center justify-center border px-3 text-[13px] disabled:pointer-events-none disabled:opacity-50";

/** "Affichage de 1 à 9 sur 45 commandes" + Précédent / pages / Suivant (Figma table footer). */
export function MerchantOrdersPagination({ page, pageSize, totalCount, shownCount, onPageChange }: MerchantOrdersPaginationProps) {
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const from = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = (page - 1) * pageSize + shownCount;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] text-ink-muted" aria-live="polite">
        Affichage de{" "}
        <strong className="font-semibold text-foreground-strong">
          {from} à {to}
        </strong>{" "}
        sur <strong className="font-semibold text-foreground-strong">{totalCount}</strong> commande{totalCount > 1 ? "s" : ""}
      </p>
      {pageCount > 1 && (
        <nav aria-label="Pagination des commandes" className="flex items-center gap-2">
          <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} className={`${PAGER} border-(--merchant-line) bg-auth-input-tint text-foreground`}>
            Précédent
          </button>
          {paginationRange(page, pageCount).map((entry, index) =>
            entry === null ? (
              <span key={`gap-${index}`} className="px-1 text-ink-muted" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                aria-label={`Page ${entry}`}
                aria-current={entry === page ? "page" : undefined}
                className={`${PAGER} ${entry === page ? "border-foreground bg-foreground font-semibold text-white" : "border-(--merchant-line) bg-surface text-foreground"}`}
              >
                {entry}
              </button>
            )
          )}
          <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= pageCount} className={`${PAGER} border-(--merchant-line) bg-surface text-foreground`}>
            Suivant
          </button>
        </nav>
      )}
    </div>
  );
}
