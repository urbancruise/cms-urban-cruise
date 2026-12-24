import { z } from "zod";

export const OFFER_POPUP_LAYOUT_ITEMS = [
  "leftVehicleTitle",
  "leftOfferLabel",
  "leftTagline",
  "leftOfferAmount",
  "leftVehicleImage",
  "leftBenefit0",
  "leftBenefit1",
  "leftBenefit2",
  "leftBenefit3",
  "formLogo",
  "formIntro",
  "formHeadline",
  "formDivider",
  "formDescription",
  "formNameField",
  "formPhoneField",
  "formSubmit",
  "formSecurity",
] as const;

const OfferPopupItemPositionSchema = z.object({
  x: z.number().min(-100).max(100),
  y: z.number().min(-100).max(100),
});

const OfferPopupLayoutPositionsSchema = z.object({
  leftVehicleTitle: OfferPopupItemPositionSchema.optional(),
  leftOfferLabel: OfferPopupItemPositionSchema.optional(),
  leftTagline: OfferPopupItemPositionSchema.optional(),
  leftOfferAmount: OfferPopupItemPositionSchema.optional(),
  leftVehicleImage: OfferPopupItemPositionSchema.optional(),
  leftBenefit0: OfferPopupItemPositionSchema.optional(),
  leftBenefit1: OfferPopupItemPositionSchema.optional(),
  leftBenefit2: OfferPopupItemPositionSchema.optional(),
  leftBenefit3: OfferPopupItemPositionSchema.optional(),
  formLogo: OfferPopupItemPositionSchema.optional(),
  formIntro: OfferPopupItemPositionSchema.optional(),
  formHeadline: OfferPopupItemPositionSchema.optional(),
  formDivider: OfferPopupItemPositionSchema.optional(),
  formDescription: OfferPopupItemPositionSchema.optional(),
  formNameField: OfferPopupItemPositionSchema.optional(),
  formPhoneField: OfferPopupItemPositionSchema.optional(),
  formSubmit: OfferPopupItemPositionSchema.optional(),
  formSecurity: OfferPopupItemPositionSchema.optional(),
});

export const OfferPopupLayoutSchema = z.object({
  desktop: OfferPopupLayoutPositionsSchema.optional(),
  mobile: OfferPopupLayoutPositionsSchema.optional(),
});

export type OfferPopupLayoutItem = (typeof OFFER_POPUP_LAYOUT_ITEMS)[number];
export type OfferPopupLayout = z.infer<typeof OfferPopupLayoutSchema>;
export type OfferPopupLayoutPosition = z.infer<
  typeof OfferPopupItemPositionSchema
>;
export type OfferPopupLayoutDevice = "desktop" | "mobile";
