"use client";

import type { ShopReadinessItemDto, ShopReadinessItemKey } from "@42markets/contracts";
import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useShopReadiness } from "@/src/hooks/useShopReadiness";
import { routes } from "@/src/lib/routing/routes";

/** Where each missing item gets fixed. */
const ITEM_HREF: Partial<Record<ShopReadinessItemKey, string>> = {
  "opening-hours": routes.commercant.profile,
  phone: routes.commercant.profile,
  products: routes.commercant.stocks,
  "reachable-manager": routes.commercant.team,
  "card-payments": routes.commercant.payouts,
  push: "#dashboard-alerts",
  "alert-test": "#dashboard-alerts",
};

const CARD = "flex flex-col border border-(--merchant-line) bg-surface p-6";
const PRIMARY = "bg-(--merchant-ink) px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40";
const SOFT = "border border-catalog-line-strong bg-[#faf2f1] px-4 py-2 text-sm font-semibold text-(--merchant-ink) transition-colors hover:bg-catalog-chip disabled:opacity-50";

function ChecklistItem({ item }: { item: ShopReadinessItemDto }) {
  const href = item.done ? undefined : ITEM_HREF[item.key];
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span
        aria-hidden
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${item.done ? "bg-catalog-success text-white" : item.required ? "border-2 border-catalog-danger" : "border-2 border-catalog-line-strong"}`}
      >
        {item.done ? "✓" : ""}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-(--merchant-ink)">
          {item.label}
          {!item.required && <span className="ml-2 text-xs font-normal text-catalog-text-secondary">Recommandé</span>}
          <span className="sr-only">{item.done ? " — fait" : " — à faire"}</span>
        </span>
        <span className="text-xs text-catalog-text-secondary">{item.detail}</span>
      </span>
      {href && (
        <Link href={href} className="shrink-0 text-xs font-semibold text-(--merchant-ink) underline">
          Compléter
        </Link>
      )}
    </li>
  );
}

/**
 * Dashboard card. Before opening: the "prête à recevoir des commandes"
 * checklist and "Ouvrir ma boutique" (apps/api refuses it until every
 * required item is done). Once online: pause / resume new orders, and the
 * recommendations still open. `canManage`: owner or manager (apps/api checks too).
 */
export function MerchantReadinessCard({ canManage }: { canManage: boolean }) {
  const { readiness, open, pause, resume } = useShopReadiness();
  if (!readiness) return null;

  const missingRequired = readiness.items.filter((item) => item.required && !item.done).length;
  const pendingRecommendations = readiness.items.filter((item) => !item.required && !item.done);
  const approved = readiness.items.find((item) => item.key === "approved")?.done ?? false;

  if (readiness.isOnline) {
    const paused = readiness.ordersPausedAtIso !== null;
    return (
      <section aria-labelledby="dashboard-readiness" className={`${CARD} gap-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h3 id="dashboard-readiness" className="font-heading text-xl font-semibold text-(--merchant-ink)">
              {paused ? "Commandes en pause" : "Boutique en ligne"}
            </h3>
            <p className="text-xs text-catalog-text-secondary">
              {paused
                ? "Votre boutique reste visible mais les clients ne peuvent plus commander. Les commandes déjà reçues suivent leur cours."
                : "Les clients voient votre boutique et peuvent commander."}
            </p>
          </div>
          {canManage &&
            (paused ? (
              <button type="button" className={PRIMARY} disabled={resume.isPending} onClick={() => resume.mutate()}>
                Reprendre les commandes
              </button>
            ) : (
              <button type="button" className={SOFT} disabled={pause.isPending} onClick={() => pause.mutate()}>
                Mettre en pause les commandes
              </button>
            ))}
        </div>
        {pendingRecommendations.length > 0 && (
          <ul role="list" className="divide-y divide-(--merchant-line) border-t border-(--merchant-line)">
            {pendingRecommendations.map((item) => (
              <ChecklistItem key={item.key} item={item} />
            ))}
          </ul>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby="dashboard-readiness" className={`${CARD} gap-3 border-catalog-danger/40`}>
      <div className="flex flex-col gap-1">
        <h3 id="dashboard-readiness" className="font-heading text-xl font-semibold text-(--merchant-ink)">
          Prête à recevoir des commandes ?
        </h3>
        <p className="text-sm text-catalog-text-secondary">
          Votre boutique n&apos;est pas encore visible des clients.{" "}
          {missingRequired > 0
            ? `Encore ${missingRequired} étape${missingRequired > 1 ? "s" : ""} obligatoire${missingRequired > 1 ? "s" : ""} avant de l'ouvrir.`
            : "Tout est prêt : vous pouvez l'ouvrir."}
        </p>
      </div>
      <ul role="list" className="divide-y divide-(--merchant-line)">
        {readiness.items.map((item) => (
          <ChecklistItem key={item.key} item={item} />
        ))}
      </ul>
      {canManage ? (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={`${PRIMARY} inline-flex items-center gap-2`} disabled={!readiness.canOpen || open.isPending} onClick={() => open.mutate()}>
            <Icon name="check-circle" size={16} decorative />
            Ouvrir ma boutique
          </button>
          {!approved && <span className="text-xs text-catalog-text-secondary">Possible une fois votre dossier validé par notre équipe.</span>}
        </div>
      ) : (
        <p className="text-xs text-catalog-text-secondary">Seuls le propriétaire et les gérants peuvent ouvrir la boutique.</p>
      )}
    </section>
  );
}
