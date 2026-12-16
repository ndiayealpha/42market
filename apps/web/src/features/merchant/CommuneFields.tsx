"use client";

import type { CommunesResponse } from "@42markets/contracts";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

import { FormField } from "@/src/components/molecules/FormField/FormField";
import { communeErrors, findCommune, toCommuneOptions, type CommuneOption } from "@/src/domain/merchant";
import { useCommunesByName } from "@/src/hooks/useMerchantApplicationChecks";

interface CommuneFieldsProps {
  city: string;
  postalCode: string;
  onCityChange: (city: string) => void;
  onPostalCodeChange: (postalCode: string) => void;
  /** A suggestion picked: sets both fields at once. */
  onPick: (option: CommuneOption) => void;
  /** The communes behind the typed postal code (undefined until it has 5 digits). */
  postalCommunes: CommunesResponse | undefined;
  errors: { city?: string; postalCode?: string };
  postalCodeHint?: ReactNode;
}

/**
 * "Ville" + "Code Postal", each filling the other from geo.api.gouv.fr:
 * a town typed first suggests "Saint-Étienne · 42000 / 42100 / 42230";
 * a postal code typed first fills the town when only one matches, or
 * offers its communes. A mismatch shows once the town field is left.
 */
export function CommuneFields({ city, postalCode, onCityChange, onPostalCodeChange, onPick, postalCommunes, errors, postalCodeHint }: CommuneFieldsProps) {
  const listboxId = useId();
  const [cityFocused, setCityFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const postalMatch = postalCommunes ? findCommune(postalCommunes.communes, city) : undefined;
  // The postal code already pins the town down: no need to search by name.
  const searchByName = cityFocused && !postalMatch && !(postalCommunes?.available && postalCommunes.communes.length > 0);
  const nameSearch = useCommunesByName(city, searchByName);
  const options = searchByName && nameSearch.data ? toCommuneOptions(nameSearch.data.communes) : [];
  const open = options.length > 0;

  const live = communeErrors({ city, postalCode }, postalCommunes);
  // Only once the applicant has left the town field: no red while still typing it.
  const cityError = errors.city ?? (cityFocused ? undefined : live.city);
  const postalCodeError = errors.postalCode ?? live.postalCode;
  const postalChoices = postalCommunes?.available && !postalMatch && (postalCommunes.communes.length > 1 || city.trim()) ? postalCommunes.communes : [];

  function pick(option: CommuneOption) {
    onPick(option);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => (current + step + options.length) % options.length);
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      pick(options[activeIndex]);
    } else if (event.key === "Escape") {
      setCityFocused(false);
    }
  }

  return (
    <>
      <div className="relative">
        <FormField
          label="Ville"
          placeholder="Ex: Saint-Étienne"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={open && activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
          value={city}
          onChange={(event) => {
            onCityChange(event.target.value);
            setActiveIndex(-1);
          }}
          onFocus={() => setCityFocused(true)}
          onBlur={() => setCityFocused(false)}
          onKeyDown={handleKeyDown}
          error={cityError}
        />
        {open && (
          <ul
            id={listboxId}
            role="listbox"
            aria-label="Communes suggérées"
            className="absolute inset-x-0 top-[calc(100%-1rem)] z-20 max-h-64 overflow-y-auto rounded-md border border-border bg-surface py-1 shadow-card"
          >
            {options.map((option, index) => (
              <li
                key={`${option.city}-${option.postalCode}`}
                id={`${listboxId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                // mousedown, not click: the input must not lose focus (and close the list) first.
                onMouseDown={(event) => {
                  event.preventDefault();
                  pick(option);
                }}
                onMouseEnter={() => setActiveIndex(index)}
                className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm text-foreground-strong ${index === activeIndex ? "bg-mk-page" : ""}`}
              >
                <span className="truncate">{option.city}</span>
                <span className="shrink-0 text-xs text-ink-muted">{option.postalCode}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <FormField
        label="Code Postal"
        placeholder="42000"
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={5}
        value={postalCode}
        onChange={(event) => onPostalCodeChange(event.target.value.replace(/\D/g, ""))}
        error={postalCodeError}
        hint={postalCodeHint}
      />
      {postalChoices.length > 0 && (
        <div className="-mt-3 flex flex-wrap items-center gap-2 sm:col-span-2">
          <span className="text-xs text-ink-muted">Communes du {postalCode} :</span>
          {postalChoices.map((commune) => (
            <button
              key={commune.name}
              type="button"
              onClick={() => pick({ city: commune.name, postalCode })}
              className="rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground-strong hover:bg-mk-page"
            >
              {commune.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
