"use client";

import type { CreateMerchantStockItemInput, MerchantAisleDto, MerchantStockItemDto } from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Container } from "@/src/components/layout/Container/Container";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { FormSelectField } from "@/src/components/molecules/FormSelectField/FormSelectField";
import { FormTextareaField } from "@/src/components/molecules/FormTextareaField/FormTextareaField";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import { merchantApi, MerchantApiError } from "@/src/lib/backend/merchant-api";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";
import { uploadsRepository } from "@/src/services/uploads.repository";

import { MerchantPageHeader } from "./MerchantPageHeader";

const EMPTY = { name: "", aisleSlug: "", packagingLabel: "", price: "", stockQuantity: "", stockUnit: "pièces", origin: "", description: "" };

/** Parses "3,50" as well as "3.50" — French keyboards type a comma. */
function parseDecimal(value: string): number {
  return Number(value.replace(",", ".").trim());
}

/** "Ajouter un produit": everything a product needs to be sold, photo included. Promotions and expiry dates are set afterwards on the product page. */
export function MerchantProductCreateView() {
  const [values, setValues] = useState(EMPTY);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();

  const aisles = useQuery({ queryKey: ["merchant-stock", "aisles"], queryFn: async () => (await merchantApi<{ aisles: MerchantAisleDto[] }>("aisles")).aisles });

  const create = useMutation({
    mutationFn: (body: CreateMerchantStockItemInput) => merchantApi<MerchantStockItemDto>("products", { method: "POST", body }),
    onSuccess: (product) => {
      queryClient.invalidateQueries({ queryKey: ["merchant-stock"] });
      toast.show(`« ${product.name} » ajouté au catalogue.`, "success");
      router.push(routes.commercant.stockDetail(product.id));
    },
    onError: (error) => {
      if (error instanceof MerchantApiError) setFieldErrors(Object.fromEntries(error.fieldErrors.map((fieldError) => [fieldError.field, fieldError.message])));
      toast.show(error.message, "error");
    },
  });

  function update(key: keyof typeof EMPTY, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: "" }));
  }

  async function pickPhoto(file: File) {
    setIsUploading(true);
    try {
      setImageUrl(await uploadsRepository.uploadShopImage(file));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "L'envoi a échoué.", "error");
    } finally {
      setIsUploading(false);
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const price = parseDecimal(values.price);
    const stockQuantity = Number(values.stockQuantity);
    if (values.name.trim().length < 2) errors.name = "Indiquez le nom du produit.";
    if (!values.aisleSlug) errors.aisleSlug = "Choisissez un rayon.";
    if (!values.packagingLabel.trim()) errors.packagingLabel = "Ex. : « 500 g », « la pièce ».";
    if (!Number.isFinite(price) || price <= 0) errors.price = "Prix invalide.";
    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) errors.stockQuantity = "Quantité invalide.";
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    create.mutate({
      name: values.name,
      aisleSlug: values.aisleSlug,
      packagingLabel: values.packagingLabel,
      price,
      stockQuantity,
      stockUnit: values.stockUnit || "pièces",
      origin: values.origin.trim() || null,
      description: values.description,
      imageUrl,
    });
  }

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:mx-auto md:max-w-2xl md:pb-12">
      <MerchantPageHeader title="Ajouter un produit" backHref={routes.commercant.stocks} />
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Card variant="elevated" className="flex items-center gap-4">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-catalog-chip">
            {imageUrl ? (
              <ProductImage src={imageUrl} alt="Photo du produit" aspectRatio="1/1" sizes="96px" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <Icon name="upload" size={28} decorative />
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-foreground-strong">Photo du produit</p>
            <p className="text-xs text-muted-foreground">JPEG, PNG ou WebP, 5 Mo maximum. Une vraie photo de votre rayon vend mieux.</p>
            <PhotoPickButton onPick={pickPhoto} disabled={isUploading} className="w-fit rounded-full border border-border px-4 py-1.5 text-sm font-semibold text-foreground-strong hover:bg-catalog-chip">
              {isUploading ? "Envoi…" : imageUrl ? "Changer la photo" : "Ajouter une photo"}
            </PhotoPickButton>
          </div>
        </Card>

        <Card variant="elevated" className="flex flex-col gap-1">
          <FormField label="Nom du produit" value={values.name} onChange={(event) => update("name", event.target.value)} error={fieldErrors.name} placeholder="Ex. : Gombos frais" />
          <FormSelectField
            label="Rayon"
            value={values.aisleSlug}
            onChange={(value) => update("aisleSlug", value)}
            options={(aisles.data ?? []).map((aisle) => ({ value: aisle.slug, label: aisle.label }))}
            placeholder={aisles.isLoading ? "Chargement…" : "Choisir un rayon"}
            error={fieldErrors.aisleSlug}
          />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <FormField label="Conditionnement" value={values.packagingLabel} onChange={(event) => update("packagingLabel", event.target.value)} error={fieldErrors.packagingLabel} placeholder="500 g, la pièce…" />
            <FormField label="Prix (€)" inputMode="decimal" value={values.price} onChange={(event) => update("price", event.target.value)} error={fieldErrors.price} placeholder="3,50" />
            <FormField label="Quantité en stock" inputMode="numeric" value={values.stockQuantity} onChange={(event) => update("stockQuantity", event.target.value)} error={fieldErrors.stockQuantity} placeholder="12" />
            <FormField label="Unité de stock" value={values.stockUnit} onChange={(event) => update("stockUnit", event.target.value)} error={fieldErrors.stockUnit} />
          </div>
          <FormField label="Origine (facultatif)" value={values.origin} onChange={(event) => update("origin", event.target.value)} error={fieldErrors.origin} placeholder="Côte d'Ivoire" />
          <FormTextareaField label="Description (facultatif)" value={values.description} onChange={(event) => update("description", event.target.value)} error={fieldErrors.description} rows={4} />
        </Card>

        <Button type="submit" variant="primary-lg" disabled={create.isPending || isUploading}>
          {create.isPending ? "Ajout…" : "Ajouter au catalogue"}
        </Button>
      </form>
    </Container>
  );
}
