-- Sub-aisles become a curated list per aisle (contracts' CATALOG_SUBCATEGORIES).
-- Existing variants (case, accents, plural "s", "Infusion") take the canonical
-- label; a value outside the list is left as it is. Additive and idempotent.
WITH canonical (category_slug, variant, label) AS (
  VALUES
    ('assaisonnements', 'Bouillons et cubes', 'Bouillons et cubes'),
    ('assaisonnements', 'Huiles alimentaires', 'Huiles alimentaires'),
    ('assaisonnements', 'Olives et condiments', 'Olives et condiments'),
    ('assaisonnements', 'Pâtes et purées de condiments', 'Pâtes et purées de condiments'),
    ('assaisonnements', 'Sauces', 'Sauces'),
    ('assaisonnements', 'Sauces piquantes', 'Sauces piquantes'),
    ('assaisonnements', 'Vinaigres et jus de citron', 'Vinaigres et jus de citron'),
    ('boissons', 'Alcool', 'Alcool'),
    ('boissons', 'Boissons maltées', 'Boissons maltées'),
    ('boissons', 'Boissons sans alcool', 'Boissons sans alcool'),
    ('boissons', 'Boissons traditionnelles et exotiques', 'Boissons traditionnelles et exotiques'),
    ('boissons', 'Infusions et thés', 'Infusions et thés'),
    ('conserves', 'Conserves de légumes', 'Conserves de légumes'),
    ('conserves', 'Conserves de poissons et fruits de mer', 'Conserves de poissons et fruits de mer'),
    ('conserves', 'Conserves de tomates', 'Conserves de tomates'),
    ('conserves', 'Légumes en bocaux', 'Légumes en bocaux'),
    ('conserves', 'Plats cuisinés', 'Plats cuisinés'),
    ('conserves', 'Préparations culinaires diverses', 'Préparations culinaires diverses'),
    ('conserves', 'Soupes et préparations salées', 'Soupes et préparations salées'),
    ('epices', 'Épices pures', 'Épices pures'),
    ('epices', 'Herbes et aromates', 'Herbes et aromates'),
    ('epices', 'Mélanges d''épices', 'Mélanges d''épices'),
    ('epices', 'Piments', 'Piments'),
    ('epices', 'Poivres', 'Poivres'),
    ('epices', 'Sels et assaisonnements secs', 'Sels et assaisonnements secs'),
    ('feculents', 'Céréales', 'Céréales'),
    ('feculents', 'Farines et fécules', 'Farines et fécules'),
    ('feculents', 'Pâtes et nouilles', 'Pâtes et nouilles'),
    ('feculents', 'Produits dérivés du maïs', 'Produits dérivés du maïs'),
    ('feculents', 'Préparations et spécialités africaines', 'Préparations et spécialités africaines'),
    ('feculents', 'Purées et flocons', 'Purées et flocons'),
    ('feculents', 'Riz', 'Riz'),
    ('feculents', 'Semoule de manioc', 'Semoule de manioc'),
    ('feculents', 'Semoules et couscous', 'Semoules et couscous'),
    ('fruits', 'Arachides et cacahuètes', 'Arachides et cacahuètes'),
    ('fruits', 'Fruits secs et séchés', 'Fruits secs et séchés'),
    ('fruits', 'Graines', 'Graines'),
    ('fruits', 'Mélanges de fruits secs', 'Mélanges de fruits secs'),
    ('fruits', 'Noix et fruits à coque', 'Noix et fruits à coque'),
    ('produits-laitiers', 'Laits concentrés', 'Laits concentrés'),
    ('produits-laitiers', 'Laits en poudre', 'Laits en poudre'),
    ('produits-laitiers', 'Laits végétaux', 'Laits végétaux'),
    ('produits-laitiers', 'Préparations culinaires diverses', 'Préparations culinaires diverses'),
    ('legumes', 'Légumes secs', 'Légumes secs'),
    ('non-alimentaire', 'Autres produits du quotidien', 'Autres produits du quotidien'),
    ('pains-patisseries', 'Galettes et pains plats', 'Galettes et pains plats'),
    ('poissons-fruits-de-mer', 'Secs et fumés', 'Secs et fumés'),
    ('poissons-fruits-de-mer', 'Surgelés', 'Surgelés'),
    ('snacks-confiseries', 'Chips de plantain', 'Chips de plantain'),
    ('snacks-confiseries', 'Chips et snacks salés', 'Chips et snacks salés'),
    ('snacks-confiseries', 'Confiseries', 'Confiseries'),
    ('snacks-confiseries', 'Confiseries orientales', 'Confiseries orientales'),
    ('snacks-confiseries', 'Fruits en snacks', 'Fruits en snacks'),
    ('snacks-confiseries', 'Maïs grillé', 'Maïs grillé'),
    ('viandes', 'Fraîches et surgelées', 'Fraîches et surgelées'),
    ('viandes', 'Séchées et fumées', 'Séchées et fumées'),
    ('viandes', 'Viandes en conserve', 'Viandes en conserve'),
    ('aides-culinaires', 'Aides à la pâtisserie', 'Aides à la pâtisserie'),
    ('aides-culinaires', 'Arômes alimentaires', 'Arômes alimentaires'),
    ('aides-culinaires', 'Miel', 'Miel'),
    ('aides-culinaires', 'Préparations culinaires diverses', 'Préparations culinaires diverses'),
    ('aides-culinaires', 'Sucres et édulcorants', 'Sucres et édulcorants'),
    ('boissons', 'Infusion', 'Infusions et thés')
)
UPDATE catalog_products AS sheet
SET subcategory = canonical.label
FROM canonical
WHERE sheet.category_slug = canonical.category_slug
  AND sheet.subcategory <> canonical.label
  AND regexp_replace(
    translate(
      replace(replace(replace(lower(btrim(regexp_replace(sheet.subcategory, '\s+', ' ', 'g'))), 'œ', 'oe'), 'æ', 'ae'), '’', ''''),
      'àâäáãéèêëíìîïóòôöõúùûüçñ',
      'aaaaaeeeeiiiiooooouuuucn'
    ),
    '([a-z0-9]{2,})s\M', '\1', 'g'
  )
    = regexp_replace(
    translate(
      replace(replace(replace(lower(btrim(regexp_replace(canonical.variant, '\s+', ' ', 'g'))), 'œ', 'oe'), 'æ', 'ae'), '’', ''''),
      'àâäáãéèêëíìîïóòôöõúùûüçñ',
      'aaaaaeeeeiiiiooooouuuucn'
    ),
    '([a-z0-9]{2,})s\M', '\1', 'g'
  );

CREATE INDEX IF NOT EXISTS "catalog_products_category_slug_subcategory_idx" ON "catalog_products" ("category_slug", "subcategory");
