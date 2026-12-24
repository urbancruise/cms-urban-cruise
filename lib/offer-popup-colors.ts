import { z } from "zod";

const HexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Use a 6-digit hex color");

export const OfferPopupColorsSchema = z
  .object({
    leftPanelBackground: HexColorSchema.optional(),
    formBackground: HexColorSchema.optional(),
    headingText: HexColorSchema.optional(),
    bodyText: HexColorSchema.optional(),
    offerAccent: HexColorSchema.optional(),
    buttonBackground: HexColorSchema.optional(),
    fieldBackground: HexColorSchema.optional(),
    fieldBorder: HexColorSchema.optional(),
  })
  .strict();

export interface OfferPopupColors {
  leftPanelBackground: string;
  formBackground: string;
  headingText: string;
  bodyText: string;
  offerAccent: string;
  buttonBackground: string;
  fieldBackground: string;
  fieldBorder: string;
}

export type OfferPopupColorKey = keyof OfferPopupColors;

export const DEFAULT_OFFER_POPUP_COLORS: OfferPopupColors = {
  leftPanelBackground: "#bdeaff",
  formBackground: "#ffffff",
  headingText: "#078b36",
  bodyText: "#142236",
  offerAccent: "#078b36",
  buttonBackground: "#078b36",
  fieldBackground: "#ffffff",
  fieldBorder: "#cbd5e1",
};
