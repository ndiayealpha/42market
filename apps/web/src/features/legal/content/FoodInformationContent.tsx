import { LEGAL_DOCUMENTS, LEGAL_ENTITY } from "@/src/config/legal-entity";
import { routes } from "@/src/lib/routing/routes";

import {
  LegalBox,
  LegalDocument,
  LegalLead,
  LegalLink,
  LegalMeta,
  LegalNote,
  LegalP,
  LegalRevision,
  LegalRule,
  LegalSection,
  LegalTerms,
  LegalToc,
} from "../LegalDocument";

/** The 14 allergens of Annex II of Regulation (EU) n° 1169/2011, with common examples. */
const ALLERGENS: Array<[string, string]> = [
  ["Céréales contenant du gluten", "blé, seigle, orge, avoine, épeautre, kamut et produits à base de ces céréales (farines, semoules, pâtes)."],
  ["Crustacés", "crevettes, crabes, écrevisses, homards, y compris séchés ou en poudre."],
  ["Œufs", "œufs et produits à base d'œufs (pâtisseries, beignets, pâtes fraîches, sauces)."],
  ["Poissons", "poissons frais, séchés, salés ou fumés, sauces et condiments à base de poisson."],
  ["Arachides", "cacahuètes, pâtes et beurres d'arachide, huile d'arachide non raffinée, sauces à l'arachide."],
  ["Soja", "fèves de soja, tofu, sauces soja et produits à base de soja."],
  ["Lait", "lait et produits à base de lait, y compris le lactose (fromages, laits caillés, ghee, beurre)."],
  ["Fruits à coque", "amandes, noisettes, noix, noix de cajou, noix de pécan, noix du Brésil, pistaches, noix de macadamia et produits dérivés."],
  ["Céleri", "céleri en branche, en graines ou en poudre, bouillons et assaisonnements."],
  ["Moutarde", "graines de moutarde, moutarde, condiments et sauces qui en contiennent."],
  ["Graines de sésame", "graines, tahini, huile de sésame, produits de boulangerie et assaisonnements."],
  ["Anhydride sulfureux et sulfites", "à partir de 10 mg/kg ou 10 mg/l (fruits secs, certains vins et conserves)."],
  ["Lupin", "graines et farine de lupin, produits de boulangerie qui en contiennent."],
  ["Mollusques", "calmars, seiches, moules, escargots, coquillages, y compris séchés."],
];

const TOC = [
  { id: "allergenes", label: "01. Les 14 allergènes à déclaration obligatoire" },
  { id: "tracabilite", label: "02. Traçabilité, origine et dates" },
  { id: "conservation-retrait", label: "03. Conservation & retrait Click & Collect" },
  { id: "allegations", label: "04. Mentions Bio, Halal, origine et terroir" },
];

/** Figma "Informations Alimentaires, Allergènes (INCO) & Traçabilité Sanitaire" — kept to what the platform actually holds (no allergen field per product, no cold-chain or lot management). */
export function FoodInformationContent() {
  const { site } = LEGAL_ENTITY;

  return (
    <LegalDocument title="Informations alimentaires">
      <LegalMeta>
        <LegalRevision version={LEGAL_DOCUMENTS.version} updatedAt={LEGAL_DOCUMENTS.updatedAt} />
      </LegalMeta>
      <header className="border-l-4 border-foreground-strong pl-5">
        <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Guide réglementaire &amp; sécurité des denrées</p>
        <h1 className="mt-2 font-heading text-[30px] leading-tight font-bold text-foreground-strong sm:text-[40px]">
          Informations Alimentaires, Allergènes (INCO) &amp; Traçabilité
        </h1>
      </header>
      <LegalLead>
        Repères sur l&apos;information alimentaire, les allergènes et la traçabilité des produits vendus par les épiceries partenaires. {site.name} est une place de marché : chaque épicerie
        reste responsable de ses produits, de leur étiquetage et des informations qu&apos;elle publie.
      </LegalLead>
      <div className="mt-6">
        <LegalToc items={TOC} />
      </div>
      <LegalRule />

      <LegalSection id="allergenes" size="lg" eyebrow="01 / Réglementation INCO" title="Les 14 allergènes à déclaration obligatoire" reference="Règlement (UE) n° 1169/2011">
        <LegalP>
          Le règlement européen (UE) n° 1169/2011 (« INCO ») impose aux professionnels de signaler la présence de 14 allergènes dans les denrées qu&apos;ils vendent, préemballées ou non. Les
          épiceries sont tenues de respecter cette obligation et de renseigner leurs clients.
        </LegalP>
        <LegalBox>
          <strong className="text-foreground-strong">Sur {site.name} :</strong> la fiche d&apos;un produit comporte une rubrique « Déclaration allergènes &amp; valeurs nutritionnelles ». Elle reprend
          l&apos;information communiquée par l&apos;épicerie ; lorsqu&apos;aucune n&apos;est disponible (le cas général à ce jour), la fiche indique « Informations non communiquées, contactez
          l&apos;épicerie ». Si vous avez une allergie,
          demandez la composition à l&apos;épicerie avant de commander (ses coordonnées figurent sur sa page) et vérifiez toujours l&apos;étiquette du produit au moment du retrait.
        </LegalBox>
        <ul className="flex list-disc flex-col gap-2 pl-6 text-[15px] leading-relaxed text-foreground">
          {ALLERGENS.map(([name, examples]) => (
            <li key={name}>
              <strong className="font-semibold text-foreground-strong">{name} :</strong> {examples}
            </li>
          ))}
        </ul>
        <LegalP>
          <strong className="text-foreground-strong">Produits vendus en vrac ou reconditionnés en boutique :</strong> les épices, farines, gari ou cossettes divisés ou mis en sachets par
          l&apos;épicerie restent soumis aux règles d&apos;information du consommateur, notamment la mention des allergènes et du risque éventuel de contamination croisée. L&apos;épicerie en est
          responsable.
        </LegalP>
      </LegalSection>

      <LegalSection id="tracabilite" size="lg" eyebrow="02 / Traçabilité" title="Traçabilité, origine et dates (Règlement CE n° 178/2002)" reference="Règlement (CE) n° 178/2002">
        <LegalP>
          La législation alimentaire européenne impose à chaque professionnel d&apos;être en mesure d&apos;identifier ses fournisseurs et ses clients. Cette obligation incombe à l&apos;épicerie, qui
          vend et remet les produits : {site.name} n&apos;achète, ne stocke ni ne distribue les denrées et ne gère pas les lots.
        </LegalP>
        <LegalTerms
          indent={false}
          items={[
            {
              label: "Origine",
              text: "l'épicerie peut indiquer l'origine de chaque produit sur sa fiche. Lorsqu'elle l'a renseignée, l'origine s'affiche sur la fiche ; sinon aucune origine n'est affichée.",
            },
            {
              label: "DLC et DDM",
              text: "la date limite de consommation (DLC) concerne la sécurité sanitaire : un produit dont la DLC est dépassée ne doit pas être remis. La date de durabilité minimale (DDM) concerne la qualité. La date applicable figure sur l'emballage du produit que vous retirez : contrôlez-la au comptoir. L'épicerie peut signaler un produit à date courte et le proposer à prix réduit (offres anti-gaspi).",
            },
            {
              label: "Rappels de produits",
              text: (
                <>
                  les rappels officiels sont publiés sur <LegalLink href="https://rappel.conso.gouv.fr">rappel.conso.gouv.fr</LegalLink> (RappelConso). Pour toute question sur un produit acheté,
                  contactez l&apos;épicerie ou écrivez-nous depuis le <LegalLink href={`${routes.main.contact}?motif=probleme`}>formulaire de contact</LegalLink>.
                </>
              ),
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="conservation-retrait" size="lg" eyebrow="03 / Conservation" title="Conservation & modalités de retrait Click & Collect">
        <LegalP>
          Le retrait s&apos;effectue exclusivement en boutique, sur le créneau choisi ; il n&apos;y a pas de livraison. Jusqu&apos;à la remise, la conservation de votre commande relève de
          l&apos;épicerie, qui doit respecter la réglementation d&apos;hygiène applicable à ses produits.
        </LegalP>
        <LegalTerms
          indent={false}
          items={[
            {
              label: "Après le retrait",
              text: "il vous appartient de respecter la chaîne du froid et les conditions de conservation indiquées sur l'emballage. Pour les produits frais ou surgelés, un sac isotherme est recommandé si le trajet est long.",
            },
            {
              label: "Rappel de retrait",
              text: "lorsque votre commande est prête, vous en êtes informé ; un rappel vous est envoyé environ 30 minutes avant la fin du créneau si elle n'a pas été retirée.",
            },
            {
              label: "Commande non retirée",
              text: (
                <>
                  elle est annulée automatiquement 24 heures après la fin du créneau et les produits sont remis en rayon (voir l&apos;
                  <LegalLink href={`${routes.main.termsOfSale}#article-5`}>article 5 des CGU/CGV</LegalLink>).
                </>
              ),
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="allegations" size="lg" eyebrow="04 / Allégations" title="Mentions Bio, Halal, origine et terroir" reference="Art. L.121-1 C. conso">
        <LegalP>
          Les mentions commerciales qui figurent sur une fiche produit (« bio », « halal », origine, producteur local…) sont saisies par l&apos;épicerie, sous sa responsabilité. {site.name}{" "}
          n&apos;attribue aucun label et ne vérifie pas les certificats : ces mentions doivent être exactes, faute de quoi elles peuvent constituer une pratique commerciale trompeuse.
        </LegalP>
        <LegalTerms
          indent={false}
          items={[
            {
              label: "Agriculture biologique",
              text: "un produit ne peut être présenté comme biologique que s'il est certifié conformément au règlement (UE) 2018/848 ; l'épicerie doit pouvoir justifier de cette certification.",
            },
            {
              label: "Halal",
              text: "il n'existe pas de label halal officiel délivré par l'État : la mention repose sur la certification d'un organisme privé, dont l'épicerie doit pouvoir justifier.",
            },
            {
              label: "Origine et producteurs locaux",
              text: "l'origine ou la provenance annoncée doit correspondre à la réalité. En cas de doute, interrogez l'épicerie ou signalez-le depuis le formulaire de contact.",
            },
          ]}
        />
      </LegalSection>

      <LegalRule />
      <LegalNote>
        <strong>Textes de référence :</strong> Règlement (CE) n° 178/2002 (législation alimentaire générale) ; Règlement (CE) n° 852/2004 (hygiène des denrées alimentaires) ; Règlement (UE) n°
        1169/2011 (information des consommateurs sur les denrées alimentaires - INCO) ; Règlement (UE) 2018/848 (production biologique) ; Code de la consommation (articles L. 412-1 et suivants).
      </LegalNote>
      <LegalNote>{site.name} répond aux demandes des autorités de contrôle compétentes (DDPP, DGCCRF) pour tout contrôle ou signalement de non-conformité.</LegalNote>
    </LegalDocument>
  );
}
