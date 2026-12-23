import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  aggregateMixTotals,
  buildMixSlices,
  canonicalTreatmentName,
  mapRetailBrand,
  mapRetailBrandByCode,
  mapTreatmentSection,
  TREATMENT_SECTION_COLORS,
  TREATMENT_SECTION_ORDER,
  UNMAPPED_LABEL,
} from "@/lib/item-groups";

const KNOWN_TREATMENTS = [
  "AI Stress Relief",
  "Abhyanga 60 min",
  "Asian Foot Massage 60 Min",
  "Asian Head Massage",
  "Asian Head Massage 60",
  "BALINESE MASSAGE 60MINS",
  "Back Neck and Scalp Massage",
  "Balinese Massage 60",
  "Balinese Massage 90",
  "Chavana Massage 1 hr / 60 mins",
  "Elemis Body Nectar Nourishing Wrap - Frangipani",
  "Elemis Intensely Cleansing Salt Scrub - Lime and",
  "Elemis Pro-Collagen Age Defy",
  "Elemis Pro-Glow Smooth",
  "Express Massage",
  "Fancy Foot Work 60",
  "Foot Massage",
  "Frangipani Body Glow",
  "Harmony 1 hr 45 Mins",
  "Heaven And Earth",
  "Honeymoon Package",
  "Mandara Massage 60",
  "Mandara Massage 90 Min",
  "Pure Nature Facial 60",
  "SHIROBHYANGAM",
  "Spa Discovery",
  "Spa Membership Card",
  "Tension Relief Massage 90",
  "Traditional Body Treatment 45 min",
  "Warm Stone Massage 60",
  "Yin and Yang",
  "Gift Certificate",
] as const;

/** Names that still map via explicit overrides or clear family keywords (no SKU). */
const KNOWN_RETAIL_BY_NAME = [
  "balinese herbal massage oil 100ml with box",
  "kit: pro-collagen prep & replenish routine",
  "mandara lavender massage & body oil 100ml",
  "mandara lemongrass massage & body oil 100ml",
  "mandara mango massage & body oil 100ml",
  "mandara sakura massage & body oil 100ml",
  "mandara spice massage",
  "ms flower power conditioner 300ml",
  "ms flower power shampoo 300ml",
  "ms flower power spray 350ml",
  "pro-collagen black cherry cleansing balm 100g",
  "pro-collagen energising marine cleanser 150ml",
  "pro-radiance hand and nail cream 100 ml",
] as const;

/** Legacy name-only rows that should no longer fall through to Elemis. */
const NAME_ONLY_UNMAPPED_RETAIL = [
  "aloe vera after sun body gel 200g",
  "balancing lavender toner 200ml",
  "calm sea salt bath 200 g",
  "coconut body scrub cream 200g",
  "frangipani fragrant oil 15ml",
  "frangipani monoi body cream 200ml",
  "frangipani monoi salt glow body scrub 490g",
  "glow sea salt bath 200 g",
  "instant refreshing gel 150 ml",
  "jasmine body lotion 250ml",
  "kakadu plum lip balm spf50+ 10ml",
  "lemongrass essential oil 15ml",
  "mango body lotion 250ml",
  "mango body scrub cream 200g",
  "mango hand & body wash 200ml",
  "rose geranium essential oil 15ml",
  "skin nourishing shower cream 300 ml",
  "tropical blossom sea salt bath 200 g",
  "tropical body mask cream 200g",
] as const;

describe("item-groups treatment mapping", () => {
  it("maps known menu packages and Elemis treatments", () => {
    assert.equal(mapTreatmentSection("Yin and Yang"), "Packages");
    assert.equal(mapTreatmentSection("Honeymoon Package"), "Packages");
    assert.equal(mapTreatmentSection("Elemis Pro-Collagen Age Defy"), "Elemis");
    assert.equal(mapTreatmentSection("Pure Nature Facial 60"), "Face of Mandara");
    assert.equal(mapTreatmentSection("Balinese Massage 60"), "Body of Mandara");
    assert.equal(mapTreatmentSection("Express Massage"), "Enhancements");
    assert.equal(mapTreatmentSection("SHIROBHYANGAM"), "More of Mandara");
    assert.equal(mapTreatmentSection("Gift Certificate"), "Gift Certificate");
  });

  it("maps every known treatment name away from Unmapped", () => {
    const unmapped: string[] = [];
    for (const name of KNOWN_TREATMENTS) {
      const section = mapTreatmentSection(name);
      if (section === UNMAPPED_LABEL) unmapped.push(name);
    }
    assert.deepEqual(unmapped, [], `Unmapped treatments: ${unmapped.join(", ")}`);
  });
});

describe("item-groups Wellness Programs and Little Wellness Rituals (Tenille, 27 Nov 2026)", () => {
  it("maps Wellness Programs by name and by WL code", () => {
    assert.equal(mapTreatmentSection("Island Coconut Reset"), "Wellness Programs");
    assert.equal(mapTreatmentSection("Island Wellness Escape Experience"), "Wellness Programs");
    assert.equal(mapTreatmentSection("Royal Healing Retreat"), "Wellness Programs");
    assert.equal(mapTreatmentSection("Some New Program", { itemCode: "WLNEW" }), "Wellness Programs");
  });

  it("maps every Chavana Little Wellness Rituals menu item and LWR code", () => {
    for (const name of [
      "Mother and Daughter Moment",
      "Mother and Daugther Moment",
      "Father and Son Timeout",
      "Little Star Journey",
      "Island Fruity Glow",
      "Tropical Toes",
      "Heavenly Hands",
      "Cucumber Hydrating Facial",
      "Soothing Coconut Scrub & Conditioner",
      "Back, Neck & Scalp Massage",
      "Shoulder, Hand & Foot Massage",
      "Coconut Oil Head & Shoulder Massage",
      "Bubble Bath",
    ]) {
      assert.equal(mapTreatmentSection(name), "Little Wellness Rituals", name);
    }
    assert.equal(mapTreatmentSection("Anything", { itemCode: "LWR011" }), "Little Wellness Rituals");
    assert.equal(mapTreatmentSection("Cucumber Hydrating Facial", { itemCode: "LWR07" }), "Little Wellness Rituals");
  });

  it("does not pull ordinary menu items into the new sections", () => {
    assert.equal(mapTreatmentSection("Back Neck and Scalp Massage", { itemCode: "BNSM" }), "Enhancements");
    assert.equal(mapTreatmentSection("Pure Nature Facial 60", { itemCode: "F72" }), "Face of Mandara");
    assert.equal(mapTreatmentSection("Honeymoon Package", { itemCode: "P69" }), "Packages");
  });

  it("rolls the new sections up in the mix totals", () => {
    const result = aggregateMixTotals([
      { category: "treatment", itemName: "Island Fruity Glow", itemCode: "LWR04", netSales: 58.27 },
      { category: "treatment", itemName: "Island Coconut Reset", itemCode: "WLICR", netSales: 100 },
    ]);
    assert.equal(result.treatments["Little Wellness Rituals"], 58.27);
    assert.equal(result.treatments["Wellness Programs"], 100);
    assert.deepEqual(result.unmappedTreatmentNames, []);
  });

  it("maps Samapura and WAFG suppliers to their brands", () => {
    assert.equal(mapRetailBrand("samapura bracelet", { itemCode: "BRCS001" }), "Samapura");
    assert.equal(mapRetailBrand("samapura bracelet"), "Samapura");
    assert.equal(mapRetailBrand("bracelet", { supplier: "Samapura" }), "Samapura");
    assert.equal(mapRetailBrand("some lip balm", { supplier: "WAFG" }), "We Are Feel Good");
    assert.equal(mapRetailBrand("coconut lip balm spf50+", { itemCode: "SS105" }), "We Are Feel Good");
  });
});

describe("item-groups retail mapping", () => {
  it("maps Mandara, Elemis, and Milk Shake lines by name", () => {
    assert.equal(mapRetailBrand("mandara mango massage & body oil 100ml"), "Mandara Spa (Alodia)");
    assert.equal(mapRetailBrand("pro-collagen energising marine cleanser 150ml"), "Elemis");
    assert.equal(mapRetailBrand("ms flower power shampoo 300ml"), "Milk Shake");
  });

  it("maps retail by SKU prefix when present", () => {
    assert.equal(mapRetailBrand("tropical blossom sea salt bath 200 g", { itemCode: "26MS34" }), "Mandara Spa (Alodia)");
    assert.equal(mapRetailBrand("glow sea salt bath 200 g", { itemCode: "26MS33" }), "Mandara Spa (Alodia)");
    assert.equal(
      mapRetailBrand("kakadu plum lip balm spf50+ 10ml", { itemCode: "WAFG003" }),
      "We Are Feel Good",
    );
    assert.equal(mapRetailBrand("pro-collagen energising marine cleanser 150ml", { itemCode: "ELMRRP001" }), "Elemis");
    assert.equal(
      mapRetailBrand("ms flower power conditioner 300ml", { itemCode: "MSH002", supplier: "Mandaraspa" }),
      "Milk Shake",
    );
    assert.equal(mapRetailBrandByCode("ALO1001"), "Mandara Spa (Alodia)");
    assert.equal(mapRetailBrandByCode("782910"), "Elemis");
  });

  it("maps every known retail name (clear families) away from Unmapped", () => {
    const unmapped: string[] = [];
    for (const name of KNOWN_RETAIL_BY_NAME) {
      const brand = mapRetailBrand(name);
      if (brand === UNMAPPED_LABEL) unmapped.push(name);
    }
    assert.deepEqual(unmapped, [], `Unmapped retail: ${unmapped.join(", ")}`);
  });

  it("leaves ambiguous legacy name-only rows as Unmapped", () => {
    for (const name of NAME_ONLY_UNMAPPED_RETAIL) {
      assert.equal(mapRetailBrand(name), UNMAPPED_LABEL, name);
    }
  });
});

describe("aggregateMixTotals", () => {
  it("rolls up net sales and lists unmapped names", () => {
    const result = aggregateMixTotals([
      { category: "treatment", itemName: "Balinese Massage 60", netSales: 100 },
      { category: "retail", itemName: "mandara mango massage & body oil 100ml", netSales: 40 },
      { category: "treatment", itemName: "Unknown Menu Line", netSales: 10 },
    ]);
    assert.equal(result.treatments["Body of Mandara"], 100);
    assert.equal(result.retail["Mandara Spa (Alodia)"], 40);
    assert.deepEqual(result.unmappedTreatmentNames, ["Unknown Menu Line"]);
    assert.deepEqual(result.unmappedRetailNames, []);
  });

  it("uses SKU when aggregating retail mix", () => {
    const result = aggregateMixTotals([
      {
        category: "retail",
        itemName: "glow sea salt bath 200 g",
        itemCode: "26MS33",
        netSales: 25,
      },
    ]);
    assert.equal(result.retail["Mandara Spa (Alodia)"], 25);
    assert.deepEqual(result.unmappedRetailNames, []);
  });
});
describe("Tenille Keats fixes, 28 Nov 2026", () => {
  it("files Sultry Citrus Body Buff as a Package, by name and by SKU", () => {
    assert.equal(mapTreatmentSection("Sultry Citrus Body Buff"), "Packages");
    assert.equal(mapTreatmentSection("anything", { itemCode: "P44" }), "Packages");
  });

  it("files Smooth Down 15 mnt (the 45 to 60 minute upgrade charge) as an Enhancement add-on", () => {
    assert.equal(mapTreatmentSection("Smooth Down 15 mnt"), "Enhancements");
    assert.equal(mapTreatmentSection("Smooth Down 15 mnt", { itemCode: "B09" }), "Enhancements");
  });

  it("keeps Flight Recovery under its own name, separate from Jet Lag Recovery", () => {
    for (const name of ["Flight Recovery", "flight recovery"]) {
      assert.equal(canonicalTreatmentName(name), "Flight Recovery", name);
    }
    assert.equal(canonicalTreatmentName("Flight Recovery", "HYRICE03"), "Flight Recovery");
    assert.equal(canonicalTreatmentName("Whatever", "HYRICE03"), "Whatever");
    for (const name of ["Jet Lag Recovery", "Jet Lag Recovery, duration 90mins.", "Jet Lag"]) {
      assert.equal(canonicalTreatmentName(name), "Jet Lag Recovery", name);
    }
    assert.equal(canonicalTreatmentName("Balinese Massage 60", "B116"), "Balinese Massage 60");
    assert.equal(mapTreatmentSection("Flight Recovery", { itemCode: "HYRICE03" }), "Packages");
    assert.equal(mapTreatmentSection("Flight Recovery"), "Packages");
    for (const name of [
      "Jet Lag Recovery",
      "Jet Lag Recovery, duration 90mins.",
      "Jet Lag Recovery, duration 60mins.",
      "jet lag recovery, duration 90mins.",
      "Jet Lag",
    ]) {
      assert.equal(mapTreatmentSection(name), "Packages", name);
    }
    assert.equal(mapTreatmentSection("Jet Lag Recovery, duration 90mins.", { itemCode: "JLAG90" }), "Packages");
    const jetLagRollup = aggregateMixTotals([
      {
        category: "treatment",
        itemName: "Jet Lag Recovery, duration 90mins.",
        itemCode: "JLAG90",
        netSales: 2265.74,
      },
    ]);
    assert.equal(jetLagRollup.treatments.Packages, 2265.74);
    assert.deepEqual(jetLagRollup.unmappedTreatmentNames, []);
  });

  it("files the other Normatec treatments away from Unmapped", () => {
    assert.equal(mapTreatmentSection("Normatec Recovery Boots", { itemCode: "HYRICE01" }), "More of Mandara");
    assert.equal(mapTreatmentSection("Quick Fix Muscle Release", { itemCode: "HYRICE02" }), "More of Mandara");
  });

  it("files every Wellness Programs SKU in the Steiners master list, including ones that end in a digit", () => {
    const codes = ["WLCAJ", "WLCTJ", "WLCWE", "WLDRP", "WLHH", "WLICR", "WLIRR", "WLIWSE", "WLRBM", "WLRR2", "WLRRG", "WLRR1", "WLRHR", "WLSS", "WLSCR", "WLSHH", "WLCAR", "WLESJ", "WLPP", "WLVS"];
    for (const code of codes) assert.equal(mapTreatmentSection("x", { itemCode: code }), "Wellness Programs", code);
  });

  it("files every Wellness Programs name in the Steiners master list by name when the SKU is missing", () => {
    const names = ["Chakra Awakening Journey", "Chavana Therapy Journey", "Chavana Wellness Experience", "Detox Reset Program", "Harmony Haven", "Island Coconut Reset", "Island Rejuvenation Ritual", "Island Wellness Escape Experience", "Rebalance Body", "Rebalance and Renew", "Relax, Reset, Glow", "Reset and Restore", "Royal Healing Retreat", "Serenity Shift", "Signature Chavana Ritual", "Soul Harmony Healing", "The Core Alignment Reset", "The Elemental Serenity Journey", "The Peace Practise", "The Vitality Sequence"];
    for (const name of names) assert.equal(mapTreatmentSection(name), "Wellness Programs", name);
  });

  it("files every Little Wellness Rituals SKU and name variant", () => {
    for (const code of ["LWR01", "LWR02", "LWR03", "LWR04", "LWR05", "LWR06", "LWR07", "LWR08", "LWR09", "LWR10", "LWR011", "LWR012"]) {
      assert.equal(mapTreatmentSection("x", { itemCode: code }), "Little Wellness Rituals", code);
    }
    for (const name of ["Mother and Daugther Moment", "Mother and Daughter Moment", "Litter Star Journey", "Little Star Journey", "Soothing Coconut Scrub and Conditioner", "Soothing Coconut Scrub & Conditioner", "Bubble Bath"]) {
      assert.equal(mapTreatmentSection(name), "Little Wellness Rituals", name);
    }
  });
});

describe("Gift Certificate treatment heading (Tenille)", () => {
  it("lists Gift Certificate as its own section before Unmapped", () => {
    assert.ok(TREATMENT_SECTION_ORDER.includes("Gift Certificate"));
    assert.equal(TREATMENT_SECTION_ORDER.at(-1), UNMAPPED_LABEL);
    assert.equal(TREATMENT_SECTION_ORDER.at(-2), "Gift Certificate");
    assert.equal(TREATMENT_SECTION_COLORS["Gift Certificate"].label, "Gift Certificate");
    assert.notEqual(TREATMENT_SECTION_COLORS["Gift Certificate"].color, TREATMENT_SECTION_COLORS.Unmapped.color);
  });

  it("maps Gift Certificate name variants onto the Gift Certificate heading", () => {
    for (const name of [
      "Gift Certificate",
      "Gift Certificates",
      "GIFT CERTIFICATE",
      "gift certificate",
      "  Gift  Certificate  ",
      "Gift-Certificate",
      "Spa Gift Certificate",
    ]) {
      assert.equal(mapTreatmentSection(name), "Gift Certificate", name);
      assert.equal(canonicalTreatmentName(name), "Gift Certificate", name);
    }
  });

  it("leaves Padbhyangam unmapped", () => {
    assert.equal(mapTreatmentSection("Padbhyangam"), UNMAPPED_LABEL);
    assert.equal(canonicalTreatmentName("Padbhyangam"), "Padbhyangam");
  });

  it("rolls Gift Certificate into its own mix slice and keeps Padbhyangam unmapped", () => {
    const result = aggregateMixTotals([
      { category: "treatment", itemName: "Gift Certificate", netSales: 300 },
      { category: "treatment", itemName: "GIFT CERTIFICATES", netSales: 112 },
      { category: "treatment", itemName: "Padbhyangam", netSales: 50 },
      { category: "treatment", itemName: "Balinese Massage 60", netSales: 100 },
    ]);
    assert.equal(result.treatments["Gift Certificate"], 412);
    assert.equal(result.treatments.Unmapped, 50);
    assert.equal(result.treatments["Body of Mandara"], 100);
    assert.deepEqual(result.unmappedTreatmentNames, ["Padbhyangam"]);

    const slices = buildMixSlices("treatment", result.treatments);
    const gift = slices.find((slice) => slice.id === "Gift Certificate");
    const unmapped = slices.find((slice) => slice.id === "Unmapped");
    assert.equal(gift?.netSales, 412);
    assert.equal(unmapped?.netSales, 50);
    assert.equal(
      slices.reduce((sum, slice) => sum + slice.netSales, 0),
      562,
    );
    assert.equal(gift?.sharePct, Math.round((412 / 562) * 1000) / 10);
  });
});

describe("Ayurveda treatment heading (Tenille, Meedhupparu only)", () => {
  const meedhu = { locationId: "meedhupparu", locationName: "Meedhupparu" };
  const vadoo = { locationId: "vadoo", locationName: "Vadoo" };

  it("lists Ayurveda as its own section after Enhancements", () => {
    assert.ok(TREATMENT_SECTION_ORDER.includes("Ayurveda"));
    assert.equal(TREATMENT_SECTION_ORDER[TREATMENT_SECTION_ORDER.indexOf("Enhancements") + 1], "Ayurveda");
    assert.equal(TREATMENT_SECTION_ORDER.at(-1), UNMAPPED_LABEL);
    assert.equal(TREATMENT_SECTION_COLORS.Ayurveda.label, "Ayurveda");
    assert.notEqual(TREATMENT_SECTION_COLORS.Ayurveda.color, TREATMENT_SECTION_COLORS.Unmapped.color);
    assert.notEqual(TREATMENT_SECTION_COLORS.Ayurveda.color, TREATMENT_SECTION_COLORS["More of Mandara"].color);
  });

  it("maps Meedhupparu Ayurveda packages and single treatments, including duration spellings", () => {
    for (const name of [
      "Ayurvedic Serenity Journey",
      "Ayurvedic Serenity Journey 90 mins",
      "Ayurvedic Head & Sole Revival",
      "Ayurvedic Head and Sole Revival",
      "Ayurvedic Head & Sole Revival, duration 90mins.",
      "Abhyanga",
      "Abhyanga 60 min",
      "Abhyanga 90 mins",
      "ABHYANGA 60MINS",
      "Shirodhara",
      "Shirodhara 60",
      "Shirodhara, duration 60mins.",
      "Padabhyangam",
      "Padabhyangam 60 mins",
      "Padbhyangam",
      "Padbhyangam 60 min",
      "Padabyangam",
      "Shirobhyangam",
      "SHIROBHYANGAM",
      "Shirobhyangam 30 mins",
      "Yoga",
      "Yoga 30 mins",
      "Meditation",
      "Meditation, duration 30mins.",
    ]) {
      assert.equal(mapTreatmentSection(name, meedhu), "Ayurveda", name);
    }
    assert.equal(
      mapTreatmentSection("Padbhyangam", { locationName: "Mandara Spa Meedhupparu" }),
      "Ayurveda",
    );
  });

  it("does not classify the same names as Ayurveda at other spas", () => {
    assert.equal(mapTreatmentSection("Yoga", vadoo), "More of Mandara");
    assert.equal(mapTreatmentSection("Meditation", vadoo), "More of Mandara");
    assert.equal(mapTreatmentSection("Abhyanga 60 min", vadoo), "Body of Mandara");
    assert.equal(mapTreatmentSection("SHIROBHYANGAM", vadoo), "More of Mandara");
    assert.equal(mapTreatmentSection("Shirodhara", vadoo), "More of Mandara");
    assert.equal(mapTreatmentSection("Padabhyangam", vadoo), "More of Mandara");
    assert.equal(mapTreatmentSection("Padbhyangam", vadoo), UNMAPPED_LABEL);
    assert.equal(mapTreatmentSection("Ayurvedic Serenity Journey", vadoo), "Packages");
    assert.equal(mapTreatmentSection("Yoga"), "More of Mandara");
    assert.equal(mapTreatmentSection("Padbhyangam"), UNMAPPED_LABEL);
    assert.equal(mapTreatmentSection("Balinese Massage 60", meedhu), "Body of Mandara");
  });

  it("rolls Meedhupparu Ayurveda into its own mix slice and leaves other spas unchanged", () => {
    const result = aggregateMixTotals([
      {
        category: "treatment",
        itemName: "Padbhyangam",
        netSales: 140,
        locationId: "meedhupparu",
        locationName: "Meedhupparu",
      },
      {
        category: "treatment",
        itemName: "Padabhyangam 60 mins",
        netSales: 155,
        locationId: "meedhupparu",
        locationName: "Meedhupparu",
      },
      {
        category: "treatment",
        itemName: "Yoga",
        netSales: 65,
        locationId: "meedhupparu",
        locationName: "Meedhupparu",
      },
      {
        category: "treatment",
        itemName: "Yoga",
        netSales: 65,
        locationId: "vadoo",
        locationName: "Vadoo",
      },
      {
        category: "treatment",
        itemName: "Padbhyangam",
        netSales: 40,
        locationId: "vadoo",
        locationName: "Vadoo",
      },
    ]);
    assert.equal(result.treatments.Ayurveda, 360);
    assert.equal(result.treatments["More of Mandara"], 65);
    assert.equal(result.treatments.Unmapped, 40);
    assert.deepEqual(result.unmappedTreatmentNames, ["Padbhyangam"]);

    const slices = buildMixSlices("treatment", result.treatments);
    const ayurveda = slices.find((slice) => slice.id === "Ayurveda");
    assert.equal(ayurveda?.netSales, 360);
    assert.equal(
      slices.reduce((sum, slice) => sum + slice.netSales, 0),
      465,
    );
  });
});
