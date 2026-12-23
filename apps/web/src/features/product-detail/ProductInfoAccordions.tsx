import type { ReactNode } from "react";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import type { AllergenInfo } from "@/src/domain/product-detail";

export interface ProductInfoAccordionsProps {
  characteristicRows: { label: string; value: string }[];
  allergens: AllergenInfo;
}

const NO_DATA_MESSAGE = "Informations non communiquées, contactez l'épicerie.";

function AccordionPanel({ icon, title, defaultOpen, children }: { icon: IconName; title: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group border border-mk-line bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 text-base font-semibold text-mk-brown sm:px-5 [&::-webkit-details-marker]:hidden">
        <Icon name={icon} size={18} className="shrink-0 text-mk-ink" decorative />
        <span className="flex-1">{title}</span>
        <Icon name="chevron-down" size={16} className="shrink-0 text-mk-ink transition-transform group-open:rotate-180 motion-reduce:transition-none" decorative />
      </summary>
      <div className="border-t border-mk-line px-4 py-4 text-sm sm:px-5">{children}</div>
    </details>
  );
}

/** No `Accordion` primitive exists in this repo — native `<details>`/`<summary>` is accessible and gets keyboard/toggle behavior for free. Figma "Détail produit": bordered panels, icon + chevron, "Label : valeur" rows. */
export function ProductInfoAccordions({ characteristicRows, allergens }: ProductInfoAccordionsProps) {
  const hasAllergenData = Boolean(allergens.allergensText) || Boolean(allergens.nutritionPer100g?.length);

  return (
    <div className="flex flex-col gap-3">
      <AccordionPanel icon="leaf" title="Caractéristiques & Origine" defaultOpen>
        {characteristicRows.length === 0 ? (
          <p className="text-mk-muted">{NO_DATA_MESSAGE}</p>
        ) : (
          <dl className="flex flex-col gap-2">
            {characteristicRows.map((row) => (
              <div key={row.label} className="flex flex-wrap gap-x-2">
                <dt className="font-semibold text-mk-brown">{row.label} :</dt>
                <dd className="text-mk-cocoa">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </AccordionPanel>

      <AccordionPanel icon="shield" title="Déclaration allergènes & Valeurs nutritionnelles (INCO)">
        <div className="flex flex-col gap-3">
          {!hasAllergenData && <p className="text-mk-muted">{NO_DATA_MESSAGE}</p>}
          {allergens.allergensText && <p className="text-mk-cocoa">{allergens.allergensText}</p>}
          {allergens.nutritionPer100g && allergens.nutritionPer100g.length > 0 && (
            <table className="w-full text-left">
              <caption className="sr-only">Valeurs nutritionnelles pour 100 g</caption>
              <thead>
                <tr>
                  <th scope="col" className="pb-1 font-semibold text-mk-brown">
                    Pour 100 g
                  </th>
                  <th scope="col" className="pb-1 text-right font-semibold text-mk-brown">
                    Valeur
                  </th>
                </tr>
              </thead>
              <tbody>
                {allergens.nutritionPer100g.map((row) => (
                  <tr key={row.label} className="border-t border-mk-line">
                    <td className="py-1.5 text-mk-muted">{row.label}</td>
                    <td className="py-1.5 text-right font-medium text-mk-brown">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </AccordionPanel>
    </div>
  );
}
