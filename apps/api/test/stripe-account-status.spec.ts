import { stripeRequirementLabel, toStripeRequirements } from "@42markets/contracts";

import type { ConnectedAccountSnapshot } from "../src/payments/payment-gateway.js";
import { deriveStripeAccountStatus, disabledReasonLabel } from "../src/payments/stripe-account-status.js";

const base: ConnectedAccountSnapshot = {
  detailsSubmitted: true,
  chargesEnabled: false,
  payoutsEnabled: false,
  capabilities: { cardPayments: "inactive", transfers: "inactive" },
  requirements: { currentlyDue: [], pastDue: [], pendingVerification: [], eventuallyDue: [] },
  disabledReason: null,
};
const withRequirements = (requirements: Partial<ConnectedAccountSnapshot["requirements"]>): ConnectedAccountSnapshot => ({ ...base, requirements: { ...base.requirements, ...requirements } });

describe("deriveStripeAccountStatus", () => {
  it("ONBOARDING_REQUIRED until the form was submitted", () => {
    expect(deriveStripeAccountStatus({ ...withRequirements({ currentlyDue: ["business_type"] }), detailsSubmitted: false })).toBe("ONBOARDING_REQUIRED");
  });

  it("RESTRICTED when Stripe needs something now or it is overdue", () => {
    expect(deriveStripeAccountStatus(withRequirements({ currentlyDue: ["external_account"] }))).toBe("RESTRICTED");
    expect(deriveStripeAccountStatus({ ...withRequirements({ pastDue: ["representative.dob.day"] }), disabledReason: "requirements.past_due" })).toBe("RESTRICTED");
  });

  it("PENDING while Stripe verifies what was submitted", () => {
    expect(deriveStripeAccountStatus(withRequirements({ pendingVerification: ["representative.verification.document"] }))).toBe("PENDING");
    expect(deriveStripeAccountStatus({ ...base, capabilities: { cardPayments: "pending", transfers: "pending" } })).toBe("PENDING");
  });

  it("ENABLED only when card payments AND payouts are active", () => {
    const active = { ...base, chargesEnabled: true, capabilities: { cardPayments: "active" as const, transfers: "active" as const } };
    // Payouts still off (e.g. no bank account verified yet): not enabled.
    expect(deriveStripeAccountStatus(active)).toBe("PENDING");
    expect(deriveStripeAccountStatus({ ...active, payoutsEnabled: true })).toBe("ENABLED");
    // Something due later doesn't stop an active account.
    expect(deriveStripeAccountStatus({ ...active, payoutsEnabled: true, requirements: { ...base.requirements, eventuallyDue: ["company.tax_id"] } })).toBe("ENABLED");
  });

  it("DISABLED when Stripe rejected the account", () => {
    expect(deriveStripeAccountStatus({ ...base, disabledReason: "rejected.fraud" })).toBe("DISABLED");
    expect(deriveStripeAccountStatus({ ...base, chargesEnabled: true, payoutsEnabled: true, capabilities: { cardPayments: "active", transfers: "active" }, disabledReason: "rejected.other" })).toBe("DISABLED");
  });
});

describe("requirement and reason labels", () => {
  it("labels Stripe requirement keys in French, one entry per thing to provide", () => {
    expect(stripeRequirementLabel("business_profile.support_phone")).toBe("Téléphone du service client");
    expect(stripeRequirementLabel("person_1Abc.dob.day")).toBe("Informations d'une personne liée à l'entreprise");
    expect(stripeRequirementLabel("something.new")).toBe("Autre information demandée par Stripe");
    expect(toStripeRequirements(["representative.dob.day", "representative.dob.month", "representative.dob.year"])).toEqual([
      { key: "representative.dob.day", label: "Date de naissance du représentant légal" },
    ]);
  });

  it("explains disabled reasons", () => {
    expect(disabledReasonLabel(null)).toBeNull();
    expect(disabledReasonLabel("requirements.past_due")).toBe("Des informations demandées par Stripe n'ont pas été fournies à temps.");
    expect(disabledReasonLabel("something_new")).toBe("Stripe a suspendu les paiements sur ce compte.");
  });
});
