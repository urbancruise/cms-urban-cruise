import { z } from "zod";

export const OFFER_POPUP_TYPOGRAPHY_GROUPS = [
  {
    label: "Offer artwork",
    items: [
      { key: "leftVehicleTitle", label: "Vehicle title" },
      { key: "leftOfferLabel", label: "Offer label" },
      { key: "leftTagline", label: "Tagline" },
      { key: "leftOfferAmount", label: "Offer amount" },
    ],
  },
  {
    label: "Form",
    items: [
      { key: "formIntro", label: "Form intro" },
      { key: "formHeadline", label: "Form headline" },
      { key: "formDescription", label: "Form description" },
      { key: "formNameField", label: "Name field" },
      { key: "formPhoneField", label: "Phone field" },
      { key: "formSubmit", label: "Get Offer button" },
      { key: "formSecurity", label: "Security note" },
    ],
  },
] as const;

export const OFFER_POPUP_FONT_WEIGHTS = [400, 500, 600, 700, 800, 900] as const;
export const OFFER_POPUP_FONT_FAMILIES = [
  { value: "inherit", label: "Default" },
  { value: "Arial, sans-serif", label: "Arial" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "'Trebuchet MS', sans-serif", label: "Trebuchet MS" },
  { value: "Verdana, sans-serif", label: "Verdana" },
] as const;

const OfferPopupTextStyleSchema = z
  .object({
    fontSize: z.number().int().min(8).max(72).optional(),
    fontWeight: z.number().int().min(400).max(900).multipleOf(100).optional(),
    fontStyle: z.enum(["normal", "italic"]).optional(),
    fontFamily: z
      .enum([
        "inherit",
        "Arial, sans-serif",
        "Georgia, serif",
        "'Trebuchet MS', sans-serif",
        "Verdana, sans-serif",
      ])
      .optional(),
  })
  .strict();

export const OfferPopupTypographySchema = z
  .object({
    leftVehicleTitle: OfferPopupTextStyleSchema.optional(),
    leftOfferLabel: OfferPopupTextStyleSchema.optional(),
    leftTagline: OfferPopupTextStyleSchema.optional(),
    leftOfferAmount: OfferPopupTextStyleSchema.optional(),
    formIntro: OfferPopupTextStyleSchema.optional(),
    formHeadline: OfferPopupTextStyleSchema.optional(),
    formDescription: OfferPopupTextStyleSchema.optional(),
    formNameField: OfferPopupTextStyleSchema.optional(),
    formPhoneField: OfferPopupTextStyleSchema.optional(),
    formSubmit: OfferPopupTextStyleSchema.optional(),
    formSecurity: OfferPopupTextStyleSchema.optional(),
  })
  .strict();

export type OfferPopupTypographyItem =
  (typeof OFFER_POPUP_TYPOGRAPHY_GROUPS)[number]["items"][number]["key"];
export type OfferPopupTypography = z.infer<typeof OfferPopupTypographySchema>;
export type OfferPopupTextStyle = z.infer<typeof OfferPopupTextStyleSchema>;
