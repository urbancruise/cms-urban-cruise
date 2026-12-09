export const WEBSITE_PAGE_PERMISSIONS = {
  about: "urbancruise.about.view",
  testimonials: "urbancruise.testimonials.view",
  partner: "urbancruise.partner.view",
  contact: "urbancruise.contact.view",
  careers: "urbancruise.careers.view",
  offerPopup: "urbancruise.offerpopup.view",
} as const;

export const WEBSITE_FAQS_PERMISSION = "urbancruise.faqs.view";

export const WEBSITE_CONTACT_INQUIRIES_PERMISSION =
  "urbancruise.contactinquiries.view";

export const WEBSITE_PAGE_PERMISSION_KEYS = [
  ...Object.values(WEBSITE_PAGE_PERMISSIONS),
  WEBSITE_CONTACT_INQUIRIES_PERMISSION,
];
