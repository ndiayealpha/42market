"use client";

import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import { uploadsRepository } from "@/src/services/uploads.repository";
import { useToast } from "@/src/providers/toast-provider";

export interface ProductPhotosEditorProps {
  /** Every photo in display order — the first one is the product's main photo (cards, cart, search). */
  photos: string[];
  /** The first photo belongs to the shared 42 Markets sheet: shown, but it can't be removed, moved or replaced here. */
  mainLocked?: boolean;
  /** Most photos in all, main one included. */
  max: number;
  onChange: (photos: string[]) => void;
  /** Lets a surrounding form hold its submit while photos are still uploading. */
  onUploadingChange?: (isUploading: boolean) => void;
  disabled?: boolean;
  productName: string;
}

const TILE_BUTTON =
  "flex size-6 items-center justify-center rounded-full bg-[#221412]/85 text-white disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground-strong";

/** Moves one entry of `list` by `delta` positions (clamped to the list). */
export function movePhoto(list: string[], index: number, delta: number): string[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/**
 * A product's photos (main + extras): add several at once, reorder, remove.
 * Uploads run one after the other (a phone on a weak network shouldn't push
 * 7 files at once); the list only changes once they're all stored.
 */
export function ProductPhotosEditor({ photos, mainLocked = false, max, onChange, onUploadingChange, disabled = false, productName }: ProductPhotosEditorProps) {
  const toast = useToast();
  const [uploadingCount, setUploadingCount] = useState(0);
  const isUploading = uploadingCount > 0;
  const room = Math.max(0, max - photos.length);
  const firstMovable = mainLocked ? 1 : 0;

  async function addFiles(files: File[]) {
    const accepted = files.slice(0, room);
    if (files.length > room) toast.show(`${max} photos au maximum : ${files.length - room} photo(s) ignorée(s).`, "error");
    if (accepted.length === 0) return;
    setUploadingCount(accepted.length);
    onUploadingChange?.(true);
    const uploaded: string[] = [];
    try {
      for (const file of accepted) {
        try {
          uploaded.push(await uploadsRepository.uploadShopImage(file));
        } catch (error) {
          toast.show(error instanceof Error ? `${file.name} : ${error.message}` : "L'envoi a échoué.", "error");
        }
        setUploadingCount((count) => count - 1);
      }
      if (uploaded.length > 0) onChange([...photos, ...uploaded]);
    } finally {
      setUploadingCount(0);
      onUploadingChange?.(false);
    }
  }

  const locked = disabled || isUploading;

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-3" aria-label={`Photos de ${productName}`}>
        {photos.map((src, index) => {
          const isMain = index === 0;
          const movable = index >= firstMovable;
          return (
            <li key={`${src}-${index}`} className="relative size-[88px] shrink-0 border border-catalog-line bg-surface">
              <ProductImage src={src} alt={`${productName} — photo ${index + 1}`} aspectRatio="1/1" sizes="88px" className="h-full w-full" />
              {isMain && (
                <span className="absolute bottom-1 left-1 rounded-full bg-foreground-strong px-1.5 py-px text-[10px] font-bold text-white">Principale</span>
              )}
              {movable && (
                <div className="absolute top-1 right-1 left-1 flex justify-between">
                  <div className="flex gap-1">
                    {index > firstMovable && (
                      <button type="button" className={TILE_BUTTON} disabled={locked} onClick={() => onChange(movePhoto(photos, index, -1))} aria-label={`Avancer la photo ${index + 1}`}>
                        <Icon name="chevron-left" size={12} decorative />
                      </button>
                    )}
                    {index < photos.length - 1 && (
                      <button type="button" className={TILE_BUTTON} disabled={locked} onClick={() => onChange(movePhoto(photos, index, 1))} aria-label={`Reculer la photo ${index + 1}`}>
                        <Icon name="chevron-right" size={12} decorative />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className={TILE_BUTTON}
                    disabled={locked}
                    onClick={() => onChange(photos.filter((_, photoIndex) => photoIndex !== index))}
                    aria-label={`Retirer la photo ${index + 1}`}
                  >
                    <Icon name="close" size={12} decorative />
                  </button>
                </div>
              )}
            </li>
          );
        })}
        {room > 0 && (
          <li>
            <PhotoPickButton
              onPickMany={(files) => void addFiles(files)}
              disabled={locked}
              className="flex size-[88px] flex-col items-center justify-center gap-1 border border-dashed border-catalog-line-strong bg-surface text-center text-[11px] font-semibold text-foreground-strong hover:bg-catalog-chip disabled:opacity-60"
            >
              <Icon name={isUploading ? "upload" : "plus"} size={18} decorative />
              {isUploading ? `Envoi… (${uploadingCount})` : photos.length === 0 ? "Ajouter des photos" : "Ajouter"}
            </PhotoPickButton>
          </li>
        )}
      </ul>
      <p className="text-xs text-ink-muted">
        {photos.length}/{max} photos · JPEG, PNG ou WebP, 5 Mo maximum chacune.{" "}
        {mainLocked ? "La photo principale vient de la fiche 42 Markets ; ajoutez vos propres photos à la suite." : "La première photo est la principale ; utilisez les flèches pour changer l'ordre."}
      </p>
    </div>
  );
}
