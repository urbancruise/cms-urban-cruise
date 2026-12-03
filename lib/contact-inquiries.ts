import { z } from "zod";

export const ContactInquirySubmissionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z
    .string()
    .trim()
    .min(7)
    .max(20)
    .regex(/^\+?[0-9\s()-]+$/, "Enter a valid phone number"),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  location: z.string().trim().min(1).max(100),
  source: z.string().trim().min(1).max(100),
  message: z.string().trim().min(1).max(5000),
  page_path: z
    .string()
    .trim()
    .min(1)
    .max(512)
    .startsWith("/")
    .refine((value) => !value.startsWith("//")),
});

function citySlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getContactInquiryPageCity(
  pagePath: string,
  activeCities: string[]
): string | null {
  let firstSegment: string;
  try {
    firstSegment =
      new URL(pagePath, "http://localhost").pathname
        .split("/")
        .filter(Boolean)[0] ?? "";
    firstSegment = decodeURIComponent(firstSegment);
  } catch {
    return null;
  }

  const slug = citySlug(firstSegment);
  if (slug === "contact-urban-cruise") {
    return activeCities.find((name) => citySlug(name) === "global") ?? null;
  }

  const alias = slug === "gurugram" ? "gurgaon" : slug === "gurgaon" ? "gurugram" : "";
  return (
    activeCities.find((name) => citySlug(name) === slug) ??
    (alias ? activeCities.find((name) => citySlug(name) === alias) : null) ??
    null
  );
}
