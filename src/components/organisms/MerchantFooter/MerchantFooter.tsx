/** Minimal desktop-only site chrome footer for the merchant back-office (`hidden md:block`) — mobile stays carried entirely by `MerchantBottomNav`. */
export function MerchantFooter() {
  return (
    <footer className="hidden border-t border-border bg-surface md:block">
      <div className="mx-auto max-w-[1280px] px-4 py-4 text-xs text-muted-foreground sm:px-6 xl:px-0">
        © {new Date().getFullYear()} 42 Markets — Espace Commerçant
      </div>
    </footer>
  );
}
