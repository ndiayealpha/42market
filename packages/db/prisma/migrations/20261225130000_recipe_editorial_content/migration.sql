-- Recipe page (Figma "Détail recette"): editorial content for the recipes that
-- lacked it (sub-title, ideal pairing, required equipment, tips & substitutions).
-- Idempotent and non-destructive: every UPDATE only fills a value that is
-- absent (NULL, JSON null or empty) and never overwrites an existing one, so
-- editors' content and re-runs are safe. The per-step durations, chef's
-- secret and the UNESCO badge of the ceebu jën were already in place and are
-- left alone. No heritage badge is added to any other recipe.

-- rougail-saucisses-fume
UPDATE "recipes" SET "subtitle" = $txt$Le grand classique de la cuisine réunionnaise$txt$
  WHERE "slug" = 'rougail-saucisses-fume' AND COALESCE("subtitle", '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('pairingTip', $txt$Riz blanc, grains rouges et achards de légumes$txt$::text)
  WHERE "slug" = 'rougail-saucisses-fume' AND COALESCE("content" ->> 'pairingTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('equipmentTip', $txt$Grande sauteuse à couvercle$txt$::text)
  WHERE "slug" = 'rougail-saucisses-fume' AND COALESCE("content" ->> 'equipmentTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('substitutionTip', $txt$Pas de combava sous la main ? Remplacez-le par le zeste fin d'un citron vert et un filet de son jus. Le piment se dose selon votre goût : retirez les graines pour un rougail plus doux, ou ajoutez-en un second pour le relever.$txt$::text)
  WHERE "slug" = 'rougail-saucisses-fume' AND COALESCE("content" ->> 'substitutionTip', '') = '';

-- colombo-cabri-christophines
UPDATE "recipes" SET "subtitle" = $txt$Le curry créole des Antilles, parfumé à la poudre de colombo$txt$
  WHERE "slug" = 'colombo-cabri-christophines' AND COALESCE("subtitle", '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('pairingTip', $txt$Riz blanc créole et rondelles de citron vert$txt$::text)
  WHERE "slug" = 'colombo-cabri-christophines' AND COALESCE("content" ->> 'pairingTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('equipmentTip', $txt$Grande cocotte en fonte à couvercle$txt$::text)
  WHERE "slug" = 'colombo-cabri-christophines' AND COALESCE("content" ->> 'equipmentTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('substitutionTip', $txt$Pas de cabri ? L'épaule d'agneau coupée en morceaux se cuisine de la même façon, avec un temps de mijotage proche. Sans bois d'Inde, une feuille de laurier et une pincée de quatre-épices donnent un parfum voisin. Les christophines peuvent être remplacées par des courgettes, ajoutées en toute fin de cuisson.$txt$::text)
  WHERE "slug" = 'colombo-cabri-christophines' AND COALESCE("content" ->> 'substitutionTip', '') = '';

-- couscous-berbere-7-legumes
UPDATE "recipes" SET "subtitle" = $txt$Semoule à la vapeur, agneau et bouillon safrané$txt$
  WHERE "slug" = 'couscous-berbere-7-legumes' AND COALESCE("subtitle", '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('equipmentTip', $txt$Couscoussier, ou grande marmite surmontée d'un panier vapeur$txt$::text)
  WHERE "slug" = 'couscous-berbere-7-legumes' AND COALESCE("content" ->> 'equipmentTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('substitutionTip', $txt$Pas d'agneau ? Des morceaux de poulet fermier conviennent : raccourcissez le mijotage de la viande. Pour une version végétarienne, doublez les pois chiches et prolongez de quelques minutes la cuisson des légumes. Les légumes peuvent varier selon la saison : gardez l'équilibre entre légumes racines et légumes tendres.$txt$::text)
  WHERE "slug" = 'couscous-berbere-7-legumes' AND COALESCE("content" ->> 'substitutionTip', '') = '';

-- attieke-grand-lahou-poisson-braise
UPDATE "recipes" SET "subtitle" = $txt$Le poisson braisé et son attiéké, classique de la cuisine ivoirienne$txt$
  WHERE "slug" = 'attieke-grand-lahou-poisson-braise' AND COALESCE("subtitle", '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('pairingTip', $txt$Jus de gingembre frais bien glacé$txt$::text)
  WHERE "slug" = 'attieke-grand-lahou-poisson-braise' AND COALESCE("content" ->> 'pairingTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('equipmentTip', $txt$Four ou grill, et passoire à vapeur$txt$::text)
  WHERE "slug" = 'attieke-grand-lahou-poisson-braise' AND COALESCE("content" ->> 'equipmentTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('substitutionTip', $txt$Pas de tilapia ? Une daurade ou un bar entier se braisent de la même façon : ajustez le temps à l'épaisseur du poisson. À défaut d'attiéké, de la semoule de couscous fine, humidifiée puis passée à la vapeur, s'en rapproche par la texture.$txt$::text)
  WHERE "slug" = 'attieke-grand-lahou-poisson-braise' AND COALESCE("content" ->> 'substitutionTip', '') = '';

-- jollof-rice-poulet-party
UPDATE "recipes" SET "subtitle" = $txt$Le riz « party » rouge et parfumé d'Afrique de l'Ouest$txt$
  WHERE "slug" = 'jollof-rice-poulet-party' AND COALESCE("subtitle", '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('pairingTip', $txt$Salade fraîche de chou et de concombre$txt$::text)
  WHERE "slug" = 'jollof-rice-poulet-party' AND COALESCE("content" ->> 'pairingTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('equipmentTip', $txt$Grande casserole à fond épais et à couvercle bien ajusté$txt$::text)
  WHERE "slug" = 'jollof-rice-poulet-party' AND COALESCE("content" ->> 'equipmentTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('substitutionTip', $txt$Pas de piment scotch bonnet ? Un piment habanero, de la même famille, convient : ajoutez-le entier au coulis et retirez-le avant de servir pour un plat relevé sans excès. Les bananes plantains peuvent être remplacées par des patates douces dorées à la poêle.$txt$::text)
  WHERE "slug" = 'jollof-rice-poulet-party' AND COALESCE("content" ->> 'substitutionTip', '') = '';

-- mafe-onctueux-boeuf-pate-arachide
UPDATE "recipes" SET "subtitle" = $txt$La sauce arachide, grand classique d'Afrique de l'Ouest$txt$
  WHERE "slug" = 'mafe-onctueux-boeuf-pate-arachide' AND COALESCE("subtitle", '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('pairingTip', $txt$Riz blanc nature et jus de bissap glacé$txt$::text)
  WHERE "slug" = 'mafe-onctueux-boeuf-pate-arachide' AND COALESCE("content" ->> 'pairingTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('equipmentTip', $txt$Cocotte en fonte à couvercle$txt$::text)
  WHERE "slug" = 'mafe-onctueux-boeuf-pate-arachide' AND COALESCE("content" ->> 'equipmentTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('substitutionTip', $txt$Pas de bœuf ? L'agneau ou des cuisses de poulet désossées se cuisinent de la même façon : raccourcissez le mijotage pour le poulet. À défaut de pâte d'arachide, prenez du beurre de cacahuète nature, sans sucre ajouté, en le délayant bien dans le bouillon.$txt$::text)
  WHERE "slug" = 'mafe-onctueux-boeuf-pate-arachide' AND COALESCE("content" ->> 'substitutionTip', '') = '';

-- poulet-yassa-oignons-caramelises
UPDATE "recipes" SET "subtitle" = $txt$Le classique sénégalais aux oignons fondants et au citron$txt$
  WHERE "slug" = 'poulet-yassa-oignons-caramelises' AND COALESCE("subtitle", '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('equipmentTip', $txt$Grande sauteuse ou cocotte à couvercle$txt$::text)
  WHERE "slug" = 'poulet-yassa-oignons-caramelises' AND COALESCE("content" ->> 'equipmentTip', '') = '';
UPDATE "recipes" SET "content" = "content" || jsonb_build_object('substitutionTip', $txt$Pas de citrons verts ? Du jus de citron jaune convient, à doser un peu moins généreusement. Pour un yassa plus relevé, ajoutez un piment entier, sans le percer, pendant le mijotage et retirez-le au service.$txt$::text)
  WHERE "slug" = 'poulet-yassa-oignons-caramelises' AND COALESCE("content" ->> 'substitutionTip', '') = '';
