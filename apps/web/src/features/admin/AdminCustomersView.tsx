"use client";

import { ADMIN_USER_FILTERS, type AdminUserDetail, type AdminUserFilter, type AdminUserRow, type AdminUsersPage } from "@42markets/contracts";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatPrice } from "@/src/lib/format";
import { adminApi, AdminApiError } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { formatDateTime, formatShortDate, MEMBER_ROLE_LABELS, orderPill, USER_ROLE_LABELS } from "./admin-labels";
import { AdminMessagesView } from "./AdminMessagesView";
import { AdminPage, useAdminSummary } from "./AdminShell";
import { DeleteUserAccount } from "./DeleteUserAccount";
import {
  AdminCard,
  AdminCardHeader,
  AdminEmpty,
  AdminError,
  AdminPagination,
  AdminPill,
  AdminSearch,
  AdminSkeletonBlock,
  AdminSkeletonRows,
  AdminTable,
  adminButtonClass,
  ConfirmDialog,
  FilterTabs,
  Initials,
  rowTone,
  Td,
  Th,
} from "./ui/admin-ui";
import { adminListQuery, useAdminListParams } from "./use-admin-params";

const FILTER_LABELS: Record<AdminUserFilter, string> = { all: "Tous", customers: "Clients", merchants: "Commerçants", admins: "Administrateurs", disabled: "Désactivés" };
const LIMIT = 20;
type View = "comptes" | "messages";

/** Figma "Clients & Support": accounts (detail, disable / enable, delete) and the contact form's messages. */
export function AdminCustomersView() {
  const params = useAdminListParams(ADMIN_USER_FILTERS);
  const view: View = params.searchParams.get("vue") === "messages" ? "messages" : "comptes";
  const summary = useAdminSummary();
  const newMessages = summary.data?.newContactRequests ?? 0;

  return (
    <AdminPage title="Clients & Support">
      <div role="tablist" aria-label="Rubrique" className="flex gap-6 border-b border-(--merchant-line)">
        {(
          [
            ["comptes", "Comptes"],
            ["messages", "Messages de contact"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={view === value}
            onClick={() => params.update({ vue: value === "comptes" ? null : value, filtre: null, q: null, client: null })}
            className={`-mb-px border-b-2 pb-3 text-[15px] font-semibold ${view === value ? "border-foreground text-(--merchant-ink)" : "border-transparent text-ink-muted hover:text-foreground"}`}
          >
            {label}
            {value === "messages" && newMessages > 0 && (
              <span className="ml-2 rounded-full bg-[#fff7d6] px-2 py-0.5 text-xs font-bold text-foreground-strong">
                {newMessages}
                <span className="sr-only"> non traité(s)</span>
              </span>
            )}
          </button>
        ))}
      </div>
      {view === "messages" ? <AdminMessagesView /> : <AccountsPanel params={params} />}
    </AdminPage>
  );
}

function AccountsPanel({ params }: { params: ReturnType<typeof useAdminListParams<AdminUserFilter>> }) {
  const users = useQuery({
    queryKey: ["admin", "users", params.filter, params.q, params.cursor],
    queryFn: () => adminApi<AdminUsersPage>(`users?${adminListQuery({ filter: params.filter, q: params.q, cursor: params.cursor, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
  });
  const selectedId = params.searchParams.get("client");
  const select = (id: string | null) => params.update({ client: id, page: params.cursor });

  return (
    <div className={`grid items-start gap-6 ${selectedId ? "xl:grid-cols-[minmax(0,1fr)_400px]" : ""}`}>
      <AdminCard>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--merchant-line-soft) px-6 py-5">
          <FilterTabs
            label="Filtrer les comptes"
            value={params.filter}
            onChange={params.setFilter}
            options={ADMIN_USER_FILTERS.map((value) => ({ value, label: FILTER_LABELS[value], count: users.data?.counts[value] }))}
          />
          <AdminSearch label="Rechercher un compte" placeholder="Nom, e-mail…" value={params.q} onSearch={params.setQ} />
        </div>
        {users.isError ? (
          <div className="p-6">
            <AdminError onRetry={() => users.refetch()}>Impossible de charger les comptes.</AdminError>
          </div>
        ) : users.data && users.data.users.length === 0 ? (
          <AdminEmpty title="Aucun compte" icon="user">
            {params.q ? `Aucun résultat pour « ${params.q} ».` : "Aucun compte dans cette catégorie."}
          </AdminEmpty>
        ) : (
          <AdminTable caption="Comptes de la plateforme" minWidth={820}>
            <thead>
              <tr>
                <Th>Compte</Th>
                <Th>Rôle</Th>
                <Th align="right">Commandes</Th>
                <Th>Statut</Th>
                <Th align="right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            {!users.data ? (
              <AdminSkeletonRows columns={5} />
            ) : (
              <tbody className={users.isPlaceholderData ? "opacity-60" : ""}>
                {users.data.users.map((user) => (
                  <UserRow key={user.id} user={user} selected={user.id === selectedId} onSelect={() => select(user.id)} />
                ))}
              </tbody>
            )}
          </AdminTable>
        )}
        {users.data && (
          <AdminPagination cursor={params.cursor} limit={LIMIT} totalCount={users.data.totalCount} shownCount={users.data.users.length} noun={["compte", "comptes"]} onCursorChange={params.setCursor} />
        )}
      </AdminCard>
      {selectedId && <UserPanel userId={selectedId} onClose={() => select(null)} />}
    </div>
  );
}

function userStatusPill(user: Pick<AdminUserRow, "isActive" | "isDeleted" | "emailVerified">) {
  if (user.isDeleted) return <AdminPill tone="neutral">Supprimé (RGPD)</AdminPill>;
  if (!user.isActive) return <AdminPill tone="danger">Désactivé</AdminPill>;
  if (!user.emailVerified) return <AdminPill tone="warning">E-mail non vérifié</AdminPill>;
  return <AdminPill tone="success">Actif</AdminPill>;
}

function UserRow({ user, selected, onSelect }: { user: AdminUserRow; selected: boolean; onSelect: () => void }) {
  const name = `${user.firstName} ${user.lastName}`.trim() || user.email;
  return (
    <tr className={`border-t border-(--merchant-line-soft) ${rowTone(null, selected)}`}>
      <Td>
        <div className="flex items-center gap-3">
          <Initials name={name} />
          <div className="min-w-0">
            <p className="font-semibold text-(--merchant-ink)">{name}</p>
            <p className="break-all text-xs text-ink-muted">{user.email}</p>
          </div>
        </div>
      </Td>
      <Td>
        <p className="font-medium text-(--merchant-ink)">{USER_ROLE_LABELS[user.role]}</p>
        {user.shops.length > 0 && <p className="text-xs text-ink-muted">{user.shops.map((shop) => `${shop.name} (${MEMBER_ROLE_LABELS[shop.role]})`).join(", ")}</p>}
      </Td>
      <Td align="right">
        <p className="font-semibold tabular-nums text-(--merchant-ink)">{user.ordersCount}</p>
        {user.totalSpent > 0 && <p className="text-xs text-ink-muted">{formatPrice(user.totalSpent)} retirés</p>}
      </Td>
      <Td>
        {userStatusPill(user)}
        <p className="mt-1 text-xs text-ink-muted">Inscrit le {formatShortDate(user.createdAtIso)}</p>
      </Td>
      <Td align="right">
        <button type="button" onClick={onSelect} aria-pressed={selected} className={adminButtonClass(selected ? "dark" : "outline", "sm")}>
          Fiche<span className="sr-only"> de {name}</span>
        </button>
      </Td>
    </tr>
  );
}

function UserPanel({ userId, onClose }: { userId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [confirmingRole, setConfirmingRole] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const user = useQuery({
    queryKey: ["admin", "users", "detail", userId],
    queryFn: () => adminApi<AdminUserDetail>(`users/${encodeURIComponent(userId)}`),
    retry: (count, error) => !(error instanceof AdminApiError && error.status === 404) && count < 2,
  });
  const toggle = useMutation({
    mutationFn: (isActive: boolean) => adminApi<AdminUserDetail>(`users/${encodeURIComponent(userId)}`, { method: "PATCH", body: { isActive } }),
    onSuccess: (_, isActive) => {
      toast.show(isActive ? "Compte réactivé : la personne peut de nouveau se connecter." : "Compte désactivé : ses sessions sont fermées et elle ne peut plus se connecter.", "success");
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (error) => toast.show(error.message, "error"),
  });

  const role = useMutation({
    mutationFn: (isAdmin: boolean) => adminApi<AdminUserDetail>(`users/${encodeURIComponent(userId)}/role`, { method: "PUT", body: { isAdmin } }),
    onSuccess: (_, isAdmin) => {
      toast.show(
        isAdmin
          ? "Compte nommé administrateur : l'espace admin s'ouvre à sa prochaine connexion."
          : "Rôle administrateur retiré : ses sessions sont fermées et l'espace admin ne lui est plus accessible.",
        "success",
      );
      setConfirmingRole(false);
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "platform"] });
    },
    onError: (error) => toast.show(error.message, "error"),
  });

  useEffect(() => {
    if (user.data) headingRef.current?.focus();
  }, [user.data?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- focus once per opened account

  const data = user.data;
  const name = data ? `${data.firstName} ${data.lastName}`.trim() || data.email : "";
  const canToggle = data && !data.isDeleted && data.role !== "ADMIN";
  const isAdmin = data?.role === "ADMIN";
  const roleBlocker = !data || isAdmin ? null : !data.isActive ? "Réactivez d'abord le compte pour pouvoir le nommer administrateur." : !data.emailVerified ? "L'adresse e-mail doit être vérifiée avant de pouvoir nommer ce compte administrateur." : null;

  return (
    <AdminCard as="article" aria-labelledby="user-panel-title" className="xl:sticky xl:top-24">
      <AdminCardHeader
        id="user-panel-title"
        title={
          <span ref={headingRef} tabIndex={-1} className="outline-none">
            {data ? name : "Fiche compte"}
          </span>
        }
        subtitle={data ? `${USER_ROLE_LABELS[data.role]} • inscrit le ${formatShortDate(data.createdAtIso)}` : undefined}
        action={
          <button type="button" onClick={onClose} aria-label="Fermer la fiche" className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-[#faf2f1]">
            <Icon name="close" size={18} decorative />
          </button>
        }
      />
      {user.isPending && (
        <div className="p-6">
          <AdminSkeletonBlock className="h-48" />
        </div>
      )}
      {user.isError && (
        <div className="p-6">
          <AdminError onRetry={() => user.refetch()}>{user.error instanceof AdminApiError && user.error.status === 404 ? "Compte introuvable." : "Impossible de charger la fiche."}</AdminError>
        </div>
      )}
      {data && (
        <>
          <dl className="flex flex-col gap-2 px-6 py-5 text-sm">
            <PanelRow label="Statut">{userStatusPill(data)}</PanelRow>
            <PanelRow label="E-mail">
              <a href={`mailto:${data.email}`} className="break-all underline underline-offset-2">
                {data.email}
              </a>
            </PanelRow>
            <PanelRow label="Téléphone">{data.phone ?? "—"}</PanelRow>
            <PanelRow label="Connexion">{data.signInMethods.length ? data.signInMethods.map((method) => (method === "GOOGLE" ? "Google" : "Mot de passe")).join(" + ") : "—"}</PanelRow>
            <PanelRow label="Commandes">
              {data.ordersCount}
              {data.totalSpent > 0 && <> • {formatPrice(data.totalSpent)} retirés</>}
            </PanelRow>
            {data.shops.length > 0 && (
              <PanelRow label="Épiceries">
                {data.shops.map((shop) => (
                  <Link key={shop.id} href={`${routes.admin.shops}?q=${encodeURIComponent(shop.name)}`} className="block underline underline-offset-2">
                    {shop.name} ({MEMBER_ROLE_LABELS[shop.role]})
                  </Link>
                ))}
              </PanelRow>
            )}
          </dl>

          <div className="border-t border-(--merchant-line-soft) px-6 py-5">
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">Dernières commandes</h3>
            {data.recentOrders.length === 0 ? (
              <p className="text-sm text-ink-muted">Aucune commande.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.recentOrders.map((order) => {
                  const pill = orderPill(order);
                  return (
                    <li key={order.id} className="flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <Link href={routes.admin.order(order.id)} className="font-semibold text-(--merchant-ink) hover:underline">
                          {order.reference}
                        </Link>
                        <p className="truncate text-xs text-ink-muted">
                          {order.shop.name} • {formatDateTime(order.createdAtIso)}
                        </p>
                      </div>
                      <AdminPill tone={pill.tone}>{pill.label}</AdminPill>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-(--merchant-line-soft) px-6 py-5">
            {canToggle ? (
              data.isActive ? (
                <button type="button" onClick={() => setConfirming(true)} className={adminButtonClass("danger-outline", "md", "w-full")}>
                  Désactiver le compte
                </button>
              ) : (
                <button type="button" onClick={() => setConfirming(true)} className={adminButtonClass("dark", "md", "w-full")}>
                  Réactiver le compte
                </button>
              )
            ) : (
              <p className="text-xs text-ink-muted">
                {data.isDeleted ? "Compte supprimé à la demande de la personne : rien à modifier." : "Un compte administrateur ne se désactive pas depuis cet écran."}
              </p>
            )}
          </div>

          {!data.isDeleted && (
            <div className="border-t border-(--merchant-line-soft) px-6 py-5">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">Rôle administrateur</h3>
              {roleBlocker ? (
                <p className="text-xs text-ink-muted">{roleBlocker}</p>
              ) : (
                <>
                  <p className="mb-3 text-xs text-ink-muted">
                    {isAdmin ? "Ce compte a accès à tout l'espace d'administration." : "Donne accès à tout l'espace d'administration : épiceries, commandes, comptes, catalogue, finances et paramètres."}
                  </p>
                  <button type="button" onClick={() => setConfirmingRole(true)} className={adminButtonClass(isAdmin ? "danger-outline" : "outline", "md", "w-full")}>
                    {isAdmin ? "Retirer le rôle administrateur" : "Nommer administrateur"}
                  </button>
                </>
              )}
            </div>
          )}

          {!data.isDeleted && <DeleteUserAccount key={data.id} user={data} />}

          <ConfirmDialog
            open={confirmingRole}
            title={isAdmin ? `Retirer le rôle administrateur à ${name} ?` : `Nommer ${name} administrateur ?`}
            confirmLabel={isAdmin ? "Retirer le rôle" : "Nommer administrateur"}
            tone={isAdmin ? "danger" : "dark"}
            pending={role.isPending}
            onClose={() => setConfirmingRole(false)}
            onConfirm={() => role.mutate(!isAdmin)}
          >
            {isAdmin ? (
              <p>La personne perd l’accès à l’espace d’administration tout de suite et est déconnectée de ses appareils. Son compte client et ses épiceries restent intacts.</p>
            ) : (
              <p>
                {data.email} pourra tout voir et tout modifier dans l’espace d’administration, y compris nommer ou retirer d’autres administrateurs. L’accès s’ouvre à sa prochaine
                connexion.
              </p>
            )}
          </ConfirmDialog>

          <ConfirmDialog
            open={confirming}
            title={data.isActive ? `Désactiver le compte de ${name} ?` : `Réactiver le compte de ${name} ?`}
            confirmLabel={data.isActive ? "Désactiver" : "Réactiver"}
            tone={data.isActive ? "danger" : "dark"}
            pending={toggle.isPending}
            onClose={() => setConfirming(false)}
            onConfirm={() => toggle.mutate(!data.isActive)}
          >
            {data.isActive ? (
              <p>
                La personne est déconnectée de tous ses appareils et ne peut plus se connecter ni commander. Ses commandes passées et ses données sont conservées. Vous pourrez réactiver le
                compte à tout moment.
              </p>
            ) : (
              <p>La personne pourra de nouveau se connecter avec ses identifiants habituels.</p>
            )}
          </ConfirmDialog>
        </>
      )}
    </AdminCard>
  );
}

function PanelRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-medium text-(--merchant-ink)">{children}</dd>
    </div>
  );
}
