"use client";

import Image from "next/image";
import { useRef, useState, type DragEvent } from "react";

import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { computeOrderTotal, computePackingProgress, pluralize, type MerchantOrder } from "@/src/domain/merchant-orders";
import { formatPrice, formatTime } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";
import { IMAGE_UPLOAD_RULES } from "@42markets/contracts";

import { MerchantOrderIcon } from "./MerchantOrderIcons";
import { MerchantButton, MerchantButtonLink, MerchantPanel, OrderAvatar, OrderPill } from "./MerchantOrderUi";
import { MerchantPageHeader } from "./MerchantPageHeader";

export type MerchantOrderPackingStep = "pack" | "photo";

export interface MerchantOrderPackingTemplateProps {
  order: MerchantOrder;
  step: MerchantOrderPackingStep;
  onStepChange: (step: MerchantOrderPackingStep) => void;
  onToggleItem: (itemId: string, isPacked: boolean) => void;
  /** "Tout cocher": packs every available article not packed yet. */
  onPackAll: () => void;
  /** Every available article is packed (articles marked missing are not handed over). */
  allPacked: boolean;
  onReady: () => void;
  isSavingReady: boolean;
  /** Uploads the chosen photo; resolves once stored. */
  onUploadPhoto: (file: File) => void;
  isUploadingPhoto: boolean;
  photoError?: string;
  onRemovePhoto: () => void;
}

const ACCEPT = IMAGE_UPLOAD_RULES.mimeTypes.join(",");
const MAX_MB = Math.round(IMAGE_UPLOAD_RULES.maxBytes / 1024 / 1024);

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

/** The photo already stored for this order (packing card, handover check). */
export function PackingPhotoPreview({ photo, order }: { photo: NonNullable<MerchantOrder["packingPhoto"]>; order: Pick<MerchantOrder, "number"> }) {
  return (
    <div className="relative aspect-[262/178] w-full overflow-hidden bg-catalog-chip">
      <Image src={photo.src} alt={`Photo du colis de la commande ${order.number}`} fill sizes="(min-width: 1024px) 262px, 100vw" className="object-cover" unoptimized />
      <span className="absolute bottom-2 left-2 rounded-full bg-foreground-strong/70 px-3 py-1 text-xs text-white">Photo du colis • {formatTime(photo.takenAtIso)}</span>
    </div>
  );
}

function PackingStep({
  order,
  onStepChange,
  onToggleItem,
  onPackAll,
  allPacked,
  onReady,
  isSavingReady,
  onRemovePhoto,
  isUploadingPhoto,
}: MerchantOrderPackingTemplateProps) {
  const progress = computePackingProgress(order);
  const remaining = progress.total - progress.packed;
  const photo = order.packingPhoto;

  return (
    <div className="flex flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <MerchantPageHeader
        title={`Préparation #${order.number}`}
        backHref={routes.commercant.orderDetail(order.id)}
        backLabel="Retour au détail de la commande"
        pill={allPacked ? { label: `${progress.packed}/${progress.total} emballés`, tone: "success", icon: "check-circle" } : { label: `${progress.packed}/${progress.total} emballés`, tone: "highlight" }}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-heading text-[28px] font-bold leading-tight text-(--merchant-ink) md:text-[32px]">Préparation &amp; Preuve photo</h2>
          <p className="text-[15px] text-ink-muted">
            {allPacked
              ? photo
                ? "Tous les articles sont emballés et la photo du colis est validée."
                : "Tous les articles sont emballés. La photo du colis reste facultative."
              : "Cochez chaque article emballé puis ajoutez la photo du colis fermé."}
          </p>
        </div>
        {allPacked ? (
          <OrderPill tone="ready" icon={<Icon name="check-circle" size={16} decorative />} className="px-3.5 py-2 text-sm">
            Prêt à finaliser
          </OrderPill>
        ) : (
          <div className="flex w-56 flex-col gap-2 pt-2">
            <p className="flex justify-between text-xs font-semibold text-foreground">
              <span>Progression</span>
              <span>{progress.percent}%</span>
            </p>
            <span role="progressbar" aria-label="Progression de l'emballage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} className="block h-2 rounded-full bg-catalog-chip">
              <span className="block h-full rounded-full bg-foreground" style={{ width: `${progress.percent}%` }} />
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_304px]">
        <MerchantPanel className="flex min-h-[400px] flex-col">
          <div className="flex flex-wrap items-center gap-3 bg-auth-input-tint px-6 py-4">
            <h3 className="font-heading text-xl font-semibold text-(--merchant-ink)">À emballer ({pluralize(order.items.length, "article")})</h3>
            {allPacked ? (
              <span className="ml-auto text-xs font-semibold text-catalog-success">100% vérifié</span>
            ) : (
              <>
                <span className="text-xs font-semibold text-ink-muted">{pluralize(remaining, "restant")}</span>
                <MerchantButton tone="outline" size="sm" className="ml-auto" icon={<MerchantOrderIcon name="check-double" size={14} />} onClick={onPackAll}>
                  Tout cocher
                </MerchantButton>
              </>
            )}
          </div>
          <ul>
            {order.items.map((item) => (
              <li key={item.id} className={item.isPacked ? "bg-auth-input-tint/50" : ""}>
                <label className={`flex items-center gap-5 px-5 py-5 ${item.isAvailable ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}>
                  <Checkbox
                    size={20}
                    checked={item.isPacked}
                    disabled={!item.isAvailable}
                    onChange={(event) => onToggleItem(item.id, event.target.checked)}
                    aria-label={`${item.name} emballé`}
                    className="[&>span]:rounded-none [&>span]:peer-checked:!border-catalog-success [&>span]:peer-checked:!bg-catalog-success"
                  />
                  <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="64px" className="hidden h-16 w-16 shrink-0 sm:block" />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-heading text-[17px] font-semibold text-foreground-strong ${item.isPacked ? "line-through" : ""}`}>
                      {item.name} (x{item.quantity})
                    </span>
                    <span className="block truncate text-xs text-ink-muted">{item.unitLabel}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`font-heading text-[17px] font-semibold text-foreground-strong ${item.isAvailable ? "" : "line-through"}`}>{formatPrice(item.quantity * item.unitPrice)}</span>
                    <span className={`text-xs font-semibold ${item.isAvailable ? "text-catalog-success" : "text-catalog-danger"}`}>
                      {!item.isAvailable ? "Indisponible" : item.isPacked ? "Emballé" : "À prendre"}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </MerchantPanel>

        <div className="flex flex-col gap-6">
          <MerchantPanel className="flex flex-col gap-6 p-5">
            <div className="flex items-center gap-4">
              <OrderAvatar name={order.customerName} size={48} className="border border-(--merchant-line) bg-surface" />
              <div className="min-w-0">
                <p className="truncate font-heading text-xl font-semibold text-foreground-strong">{order.customerName}</p>
                <p className="text-xs text-ink-muted">
                  Retrait prévu à {formatTime(order.pickupAtIso)} • #{order.number}
                </p>
              </div>
            </div>
            <p className="flex items-center justify-between gap-2">
              <span className="text-[15px] text-foreground">Total commande</span>
              <span className="font-heading text-2xl font-bold text-foreground-strong">{formatPrice(computeOrderTotal(order))}</span>
            </p>
          </MerchantPanel>

          <MerchantPanel className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-xl font-semibold text-foreground-strong">Preuve photo</h3>
              {photo ? (
                <OrderPill tone="ready" icon={<MerchantOrderIcon name="check" size={12} />}>
                  Validée
                </OrderPill>
              ) : (
                <OrderPill tone="neutral" className="bg-catalog-chip text-foreground">
                  Optionnelle
                </OrderPill>
              )}
            </div>
            {photo ? (
              <>
                <PackingPhotoPreview photo={photo} order={order} />
                <div className="flex gap-2">
                  <MerchantButton tone="soft" className="flex-1" icon={<Icon name="upload" size={16} decorative />} onClick={() => onStepChange("photo")}>
                    Remplacer le fichier
                  </MerchantButton>
                  <MerchantButton tone="outline" aria-label="Retirer la photo" icon={<Icon name="trash" size={16} decorative />} onClick={onRemovePhoto} disabled={isUploadingPhoto} />
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 border border-dashed border-catalog-line-strong bg-auth-input-tint px-5 py-6 text-center">
                <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-full bg-catalog-chip text-foreground">
                  <MerchantOrderIcon name="cloud-upload" size={24} />
                </span>
                <p className="text-[15px] font-semibold text-foreground-strong">Importer une photo du colis</p>
                <p className="text-xs text-ink-muted">Facultatif : glissez un fichier ou parcourez votre dossier.</p>
                <MerchantButton tone="cream" icon={<Icon name="upload" size={16} decorative />} onClick={() => onStepChange("photo")} className="w-full">
                  Importer une photo
                </MerchantButton>
              </div>
            )}
          </MerchantPanel>

          <div className="flex flex-col gap-3">
            <MerchantButton tone="dark" size="lg" className="w-full" icon={<Icon name="package" size={18} decorative />} onClick={onReady} disabled={!allPacked || isSavingReady} aria-busy={isSavingReady}>
              {isSavingReady ? "Enregistrement…" : "Prêt pour le retrait"}
            </MerchantButton>
            {!allPacked && <p className="text-center text-xs text-ink-muted">Cochez tous les articles disponibles pour finaliser.</p>}
            <MerchantButtonLink href={`${routes.commercant.orderRefusal(order.id)}?etape=articles`} tone="danger-outline" size="lg" className="w-full" icon={<MerchantOrderIcon name="warning" size={18} />}>
              Signaler un produit manquant
            </MerchantButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Figma "Prendre photo du colis": pick (or drop) one image, check it, then store it on the order. */
function PhotoStep({ order, onStepChange, onUploadPhoto, isUploadingPhoto, photoError }: MerchantOrderPackingTemplateProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setDragging] = useState(false);

  function choose(next: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setLocalError(null);
    if (!next) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    if (!(IMAGE_UPLOAD_RULES.mimeTypes as readonly string[]).includes(next.type)) {
      setLocalError("Format non accepté : JPG, PNG ou WEBP.");
      return;
    }
    if (next.size > IMAGE_UPLOAD_RULES.maxBytes) {
      setLocalError(`Fichier trop lourd : ${MAX_MB} Mo maximum.`);
      return;
    }
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files?.[0] ?? null);
  }

  const error = localError ?? photoError;

  return (
    <div className="mx-auto flex w-full max-w-[896px] flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <MerchantPageHeader title="Détails de la commande" onBack={() => onStepChange("pack")} backLabel="Retour à la préparation" />

      <MerchantPanel className="flex flex-wrap items-center justify-between gap-4 px-6 py-6">
        <div>
          <h2 className="font-heading text-[32px] font-bold leading-10 text-(--merchant-ink)">#{order.number}</h2>
          <p className="text-[17px] text-ink-muted">
            {order.customerName} • Click &amp; Collect {formatTime(order.pickupAtIso)}
          </p>
        </div>
        <OrderPill tone="cream" icon={<Icon name="refresh" size={14} decorative />} className="uppercase">
          En cours
        </OrderPill>
      </MerchantPanel>

      <MerchantPanel className="flex flex-col gap-6 p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-heading text-2xl font-semibold text-(--merchant-ink)">Importer une photo du colis</h3>
            <p className="mt-1 text-[15px] text-foreground">Facultatif — ajoutez un cliché du colis fermé : il sera montré au moment de la remise.</p>
          </div>
          <OrderPill tone="neutral" className="bg-catalog-chip text-foreground">
            Optionnel
          </OrderPill>
        </div>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center gap-3 border border-dashed px-6 py-8 text-center ${isDragging ? "border-foreground bg-catalog-chip" : "border-catalog-line-strong bg-auth-input-tint"}`}
        >
          <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-catalog-chip text-foreground">
            <MerchantOrderIcon name="cloud-upload" size={26} />
          </span>
          <p className="font-heading text-lg font-semibold text-foreground-strong">Glissez-déposez votre photo ici</p>
          <p className="text-xs text-ink-muted">Formats acceptés : JPG, PNG, WEBP • Taille max {MAX_MB} Mo</p>
          <input
            ref={inputRef}
            id="packing-photo-input"
            type="file"
            accept={ACCEPT}
            className="sr-only"
            onChange={(event) => {
              choose(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
          <MerchantButton tone="cream" size="lg" icon={<MerchantOrderIcon name="folder" size={18} />} onClick={() => inputRef.current?.click()}>
            Parcourir mes fichiers
          </MerchantButton>
        </div>

        {error && (
          <p role="alert" className="text-sm text-catalog-danger">
            {error}
          </p>
        )}

        {file && previewUrl && (
          <div className="flex items-center gap-4 bg-auth-input-tint p-4">
            {/* A local preview (blob URL): next/image can't optimize it. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="" className="h-16 w-20 shrink-0 border border-(--merchant-line) object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-foreground-strong">{file.name}</p>
              <p className="flex items-center gap-1 text-xs text-catalog-success">
                <Icon name="check-circle" size={14} decorative />
                Fichier prêt • {formatSize(file.size)}
              </p>
            </div>
            <MerchantButton tone="danger-outline" size="sm" icon={<Icon name="trash" size={14} decorative />} onClick={() => choose(null)}>
              Retirer
            </MerchantButton>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <MerchantButton tone="soft" size="lg" onClick={() => onStepChange("pack")} disabled={isUploadingPhoto}>
            Passer cette étape
          </MerchantButton>
          <MerchantButton tone="dark" size="lg" icon={<MerchantOrderIcon name="check" size={18} />} onClick={() => file && onUploadPhoto(file)} disabled={!file || isUploadingPhoto} aria-busy={isUploadingPhoto}>
            {isUploadingPhoto ? "Envoi…" : "Valider le fichier"}
          </MerchantButton>
        </div>
      </MerchantPanel>
    </div>
  );
}

export function MerchantOrderPackingTemplate(props: MerchantOrderPackingTemplateProps) {
  return props.step === "photo" ? <PhotoStep {...props} /> : <PackingStep {...props} />;
}
