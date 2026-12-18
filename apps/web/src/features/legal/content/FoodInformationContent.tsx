import { LegalBox, LegalDocument, LegalLead, LegalNote, LegalP, LegalRule, LegalSection, LegalTerms } from "../LegalDocument";

const ALLERGENS: Array<[string, string]> = [
  ["Arachides", "Pâtes d'arachide artisanales, beurres purs, sauces pour mafé, huile brute non raffinée. Risque anaphylactique majeur rigoureusement surveillé."],
  ["Poissons", "Poissons séchés, salés ou fumés (Guedj, Koba, Tilapia, Mâchoiron), sauces nuoc-mâm et condiments marins fermentés."],
  ["Crustacés", "Crevettes séchées entières ou réduites en poudre (Ndjanga), crabes, écrevisses et pâtes traditionnelles."],
  ["Soja", "Tofu artisanal, fèves d'edamame, lécithines et sauces soja produites par fermentation naturelle."],
  ["Graines de sésame", "Tahini, huiles de pression, zaatar et graines pour panures ou pâtisseries."],
  ["Céréales contenant du gluten", "Blé, seigle, orge, épeautre, avec une attention spéciale portée aux ateliers mixtes manipulant farines de manioc ou d'igname."],
  ["Fruits à coque", "Amandes, pistaches, noix de cajou, noix de kola traitées en minoterie."],
  ["Lait et dérivés (lactose)", "Laits caillés, ghee traditionnel clarifié, fromages et caséines."],
  ["Céleri", "Poudres de céleri, bouillons déshydratés et assaisonnements pour marinades."],
  ["Moutarde", "Graines entières, condiments pilonnés et bases de sauces yassa."],
  ["Anhydride sulfureux et sulfites", "Conservateurs des fruits tropicaux séchés (ananas, mangues) au seuil supérieur à 10 mg/kg."],
  ["Œufs", "Pâtisseries, beignets reconditionnés, pâtes fraîches et émulsions traiteur."],
  ["Lupin", "Farines panifiables alternatives et graines préparées en saumure."],
  ["Mollusques", "Calmars, seiches séchées, coquillages frais et escargots d'eau douce."],
];

/** Figma "Informations Alimentaires, Allergènes (INCO) & Traçabilité Sanitaire". */
export function FoodInformationContent() {
  return (
    <LegalDocument title="Informations alimentaires">
      <header className="border-l-4 border-foreground-strong pl-5">
        <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Guide réglementaire &amp; sécurité des denrées</p>
        <h1 className="mt-2 font-heading text-[30px] leading-tight font-bold text-foreground-strong sm:text-[40px]">
          Informations Alimentaires, Allergènes (INCO) &amp; Traçabilité Sanitaire
        </h1>
      </header>
      <LegalLead>
        Engagements d&apos;hygiène, d&apos;étiquetage loyal et de traçabilité intégrale pour les denrées exotiques et locales distribuées auprès des épiceries partenaires de Saint-Étienne et de
        la métropole stéphanoise.
      </LegalLead>
      <LegalRule />

      <LegalSection id="allergenes" size="lg" eyebrow="01 / Réglementation INCO" title="Les 14 Allergènes Majeurs à Déclaration Obligatoire">
        <LegalP>
          En application stricte du Règlement européen UE n° 1169/2011 (INCO), toutes les denrées préemballées ou reconditionnées par nos commerçants affiliés font l&apos;objet d&apos;un
          étiquetage précis et exhaustif. Toute présence intentionnelle ou fortuite (traces accidentelles en atelier) est indiquée en caractères gras et distincts sur la fiche produit et le
          packaging.
        </LegalP>
        <ul className="flex list-disc flex-col gap-2 pl-6 text-[15px] leading-relaxed text-foreground">
          {ALLERGENS.map(([name, examples]) => (
            <li key={name}>
              <strong className="font-semibold text-foreground-strong">{name} :</strong> {examples}
            </li>
          ))}
        </ul>
        <LegalBox>
          <strong className="text-foreground-strong">Charte spécifique au reconditionnement en boutique :</strong> Pour les farines, cossettes de manioc, gari et épices divisés ou mis en
          sachets sur place, l&apos;artisan a l&apos;obligation légale d&apos;apposer une étiquette mentionnant la dénomination précise, le poids net, le lot, la DLC ou DDM et
          l&apos;avertissement formel d&apos;éventuelle contamination croisée (ex. « Conditionné dans un atelier manipulant arachides et sésame »).
        </LegalBox>
      </LegalSection>

      <LegalSection id="tracabilite" size="lg" eyebrow="02 / Chaîne de traçabilité sanitaire" title="Traçabilité DGCCRF et Respect des Dates (Règlement CE n° 178/2002)">
        <LegalP>
          La législation alimentaire européenne impose la traçabilité ascendante et descendante de toute denrée mise sur le marché. Chaque référence enregistrée sur 42 Markets est rattachée à
          son certificat phytosanitaire d&apos;origine, son lot d&apos;importation et son bordereau douanier.
        </LegalP>
        <LegalTerms
          indent={false}
          items={[
            {
              label: "Fret aérien et contrôle documentaire",
              text: "Pour les denrées périssables importées par voie aérienne (mangues fraîches, safous, corossols), la validation sanitaire est opérée dès l'arrivée aux aéroports de Roissy et de Lyon Saint-Exupéry avant tout transfert vers les points de vente de la Loire.",
            },
            {
              label: "Distinction stricte DLC et DDM",
              text: "La Date Limite de Consommation (DLC) revêt un caractère impératif pour la sécurité microbiologique. 42 Markets proscrit toute mise en vente de produits à DLC échue. Le système applique un blocage d'inventaire automatisé 48 heures avant échéance. Pour les produits secs dotés d'une Date de Durabilité Minimale (DDM), les lots approchant la date font l'objet d'un affichage explicite et transparent.",
            },
            {
              label: "Protocole d'alerte et de rappel en moins de 2 heures",
              text: "Dès la réception d'une alerte sanitaire (DGCCRF, RappelConso ou auto-contrôle d'un producteur), la référence est suspendue de la plateforme en temps réel et l'ensemble des acheteurs concernés sont avertis individuellement par messagerie prioritaire.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="chaine-du-froid" size="lg" eyebrow="03 / Intégrité thermique" title="Chaîne du Froid & Modalités de Retrait Click & Collect">
        <LegalP>
          La préservation de la qualité bactériologique et des propriétés organoleptiques impose une continuité absolue du froid jusqu&apos;à la remise en mains propres.
        </LegalP>
        <p className="text-[15px] font-semibold text-foreground-strong">Paliers de conservation contrôlés :</p>
        <LegalTerms
          items={[
            {
              label: "0°C à +4°C pour les produits ultra-frais",
              text: "Viandes, poissons, poissons fumés humides et préparations découpées sont maintenus en casiers frigorifiques ventilés et monitorés en continu.",
            },
            { label: "+8°C à +12°C pour les tubercules et fruits exotiques frais", text: "Température tempérée pour éviter la dégradation par le gel des plantains, gombos et ignames." },
            { label: "≤ -18°C pour les denrées surgelées", text: "Conservation en conservateurs négatifs à dégivrage automatique sans rupture de chaîne thermique." },
          ]}
        />
        <LegalTerms
          indent={false}
          items={[
            {
              label: "Responsabilité partagée du retrait Click & Collect",
              text: "Lorsqu'une commande comporte des articles réfrigérés, le client s'engage à effectuer le retrait dans l'heure suivant la notification de préparation ou à se munir d'un sac isotherme adapté pour assurer le maintien au froid jusqu'au domicile.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="allegations" size="lg" eyebrow="04 / Authentification des allégations" title="Certifications et Allégations : Halal, Bio & Terroirs">
        <LegalP>
          Afin de garantir une totale sincérité marchande et prévenir les fraudes ou ambiguïtés, aucune allégation commerciale n&apos;est admise sans justificatif vérifié auprès des organismes
          compétents.
        </LegalP>
        <LegalTerms
          indent={false}
          items={[
            {
              label: "Certification Halal",
              text: "Les viandes fraîches et salaisons signalées requièrent la justification d'un organisme certificateur agréé (ex. Grande Mosquée de Paris, Lyon ou organismes accrédités) avec traçabilité complète des découpes et abattoirs d'origine.",
            },
            {
              label: "Agriculture Biologique (AB)",
              text: "Les denrées certifiées Bio (épices, farines, café torréfié local) doivent présenter le logo Eurofeuille officiel et le numéro de certification de l'organisme agréé (Ecocert, Certipaq).",
            },
            {
              label: "Filières de proximité et maraîchage ligérien",
              text: "Les fruits et légumes locaux issus du bassin stéphanois et du massif du Pilat portent obligatoirement la mention du producteur, de la commune de récolte et de la distance kilométrique d'approvisionnement (inférieure à 80 km).",
            },
          ]}
        />
      </LegalSection>

      <LegalRule />
      <LegalNote>
        <strong>Textes de référence :</strong> Règlement (CE) n° 178/2002 (Législation alimentaire générale) ; Règlement (CE) n° 852/2004 (Hygiène des denrées) ; Règlement (UE) n° 1169/2011
        (Information des consommateurs sur les denrées alimentaires - INCO) ; Code de la Consommation (Articles L. 412-1 et suivants).
      </LegalNote>
      <LegalNote>42 Markets coopère de plein droit avec les services de la DDPP de la Loire pour tout contrôle sanitaire inopiné ou déclaration de non-conformité.</LegalNote>
    </LegalDocument>
  );
}
