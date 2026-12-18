This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

## SEO management setup

Run `database.sql` against the CMS database to create the SEO tables. The script
uses `CREATE TABLE IF NOT EXISTS`, so it can also be re-run on an existing
database to add tables that are missing.

The Google Search Console and Google Analytics reports use a Google service
account. Enable the Search Console API and Google Analytics Data API in Google
Cloud, add the service-account email as a user in the Search Console property
and GA4 property, then configure this server-only environment variable:

```text
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account","client_email":"...","private_key":"..."}
```

Keep the complete service-account JSON in the deployment environment; do not
commit it or expose it as a `NEXT_PUBLIC_*` variable. Set the Search Console
property URL and GA4 property ID under SEO Settings. Core Web Vitals measurements
use real PageSpeed Insights field data; `GOOGLE_PAGESPEED_API_KEY` is optional
but recommended to avoid public API quota limits. Enable the PageSpeed Insights
API in Google Cloud, create an API key restricted to that API, and set
`GOOGLE_PAGESPEED_API_KEY` in the server environment (or `.env.local` for local
development). Restart the app after changing the environment. Each measurement
run issues at most two PageSpeed requests concurrently. Only pages with
available field data receive numeric Core Web Vitals results.

## Jim Corbett services editor

The CMS sidebar's **Our Services** page manages the service cards displayed on
the Jim Corbett website page. Select a city (including **Global**), edit the
**Our Services** section, edit its heading and vehicle cards, then publish the
entry to show the saved content on the corresponding Jim Corbett page. Other
Jim Corbett page sections are managed separately from the same section dropdown.
Draft or archived content does not replace the website's fallback content.

## Website blog CMS

The Website Blog editor stores posts with a title, editable URL slug, paragraph, uploaded image,
one or more vehicle categories, one or more cities, and draft/published status.
The paragraph field supports rich-text formatting and inline image uploads.
For an existing CMS database, run
`migrations/20261103_create_website_blogs.sql` followed by
`migrations/20261103_add_website_blog_cities.sql` and
`migrations/20261104_add_website_blog_slug.sql`. Run
`migrations/20261104_create_website_blog_hero.sql` and
`migrations/20261104_create_website_blog_heroes.sql` to enable city-specific
editable blog heroes on an existing database. The latter copies any existing
blog hero to each active city that does not already have one. New databases get
the blog and city-specific hero tables from `database.sql`. Published posts
appear on assigned city blog pages; the global `/blog` page continues to show
all published posts. The **Manage Page Sections** editor stores Hero,
OurTrustedPartner, and VehicleRentalServiceInIndia content together in each
city's blog hero JSON record. The public `GET /api/public/blogs?city=<slug>`
response returns these sections in its `hero.partners` and `hero.network`
properties; a request without a city uses the `Global` city configuration.
The Urban Cruise website uses its server-side `CMS_API_URL` and `CMS_API_KEY`
to load them.

Website and city images are stored in Cloudinary. Removing or replacing an image
only removes its CMS reference; the asset is retained so an already-deployed
static website export does not break before it is rebuilt and redeployed with
the new CMS content. Remove obsolete Cloudinary assets only after no deployed
website export refers to them.

## Chatbot operations

The **Chatbot** sidebar has separate **24×7 Chat** (`/admin/chatbot`) and **Video Chat**
(`/admin/chatbot/video-chat`) pages. 24×7 Chat manages shared FAQs, categories, the daytime
conversation inbox, CMS Agent roster, business hours, holiday overrides, and automated FAQ
transcripts. Video Chat manages live and scheduled video calls and their transcripts. Both pages use
the chatbot schema in the existing `urban_cruise` database.
Apply chatbot database changes from the chatbot repository with
`npm run db:migrate`; migration `006_cms_chatbot_operations.sql` links conversations to CMS users
and grants `chatbot.manage` to the existing `Agent` role. Create, activate, and deactivate agent
accounts through CMS Users; only users with the `Agent` role are listed in the roster. Daytime agent
replies are available according to the chatbot schedule in Asia/Kolkata, and conversations are
retained for 90 days. Automated FAQ conversations can be reviewed read-only; active video calls can
be accepted from Video Chat and their in-call chat transcripts are retained with the conversation.
The 24×7 inbox opens to all recent conversations by default; use the status and location filters to
narrow the list.
Sessions are labeled `FAQ` or `Agent Chat` in the inbox; escalation changes an FAQ session to
`Agent Chat`, and the label remains saved after closure. Run `npm run db:migrate` in the chatbot
repository to apply migration `011_session_conversation_type.sql`.
Agents can create a one-time participant invite from an active call; invite links expire after 24
hours and use `WEBSITE_ORIGIN` to open on the public website. Opt-in call recordings are kept on
the requesting browser; after recording stops, a download link remains available in the call.
Standalone chatbot-agent accounts are assigned one active city in the Chatbot **Agents** panel and
can access only that city's 24×7 chats and video calls. FAQ entries can be assigned to one or more
cities and **Global**; a FAQ can be available globally and in selected cities at the same time. A
matching city FAQ takes precedence over a global FAQ, with the global answer used as fallback. Apply the chatbot
repository's migrations `010_city_scoped_agents_and_faqs.sql` and `012_faq_multiple_locations.sql`
before using these city assignment and FAQ controls.

Live inbox updates and agent replies use the separate Socket.IO process in the chatbot repository.
Set the same server-only `CHATBOT_REALTIME_SECRET` in the CMS and chatbot environments, and set
`CHATBOT_REALTIME_URL` to the internal realtime service URL in both. Set
`NEXT_PUBLIC_CHAT_REALTIME_URL` to the browser-reachable Socket.IO URL in the CMS, chatbot, and
website environments. Start the chatbot's `npm run dev:realtime` process alongside its Next.js
server for local development. The CMS retains polling as a fallback.

The public SEO API (`/api/public/seo?path=/your-page`) returns page metadata,
global defaults, active structured data, saved page content and image SEO data,
robots directives, and public verification/tracking IDs. The Urban Cruise
website consumes this API server-side for its existing routes and renders page
metadata in the HTML `<head>` and configured schemas as JSON-LD. Configure the
website's server-only `CMS_API_URL` and `CMS_API_KEY` to connect it to this CMS.
The CMS sitemap and `robots.txt` routes use the SEO records and saved robots
directives from the database.

## About Us page API

For an existing database, run [`migrations/20261203_seed_global_city.sql`](./migrations/20261203_seed_global_city.sql)
to ensure the active `Global` city exists before publishing global page content.
Run [`migrations/20261203_create_website_about_content.sql`](./migrations/20261203_create_website_about_content.sql)
on an existing CMS database. Content can then be edited under **Urban Cruise Website → About Us**;
the role needs the `urbancruise.about.view` permission. Save as **Published** for the public website
to display the changes. Content is stored per CMS city, including the `Global` city for
`/about-urban-cruise`.

The public endpoint is `GET /api/public/about?city=delhi` (replace `delhi` with the CMS city slug)
and requires the server-side CMS API key in the `x-api-key` header. The JSON `content` object has
these top-level sections: `hero`, `about`, `story`, `officesTeam`, `partners`, and `network`.
Their fields correspond to the About page components in the website. The website fetches this API
server-side using `CMS_API_URL` and `CMS_API_KEY`; keep the API key out of browser code. The
authenticated CMS endpoint supports `GET /api/admin/website/about?city_id=<id>` and
`PUT /api/admin/website/about` with `{ "cityId": <id>, "content": {}, "status": "published" }`.

## Offer Popup API

For an existing database, run
[`migrations/20261209_create_website_offer_popups.sql`](./migrations/20261209_create_website_offer_popups.sql).
Offers are edited per city under **Urban Cruise Website → Offer Popup**. The assigned role needs
the `urbancruise.offerpopup.view` permission. Publish an offer for it to appear on the website;
when a city has no published offer, its published **Global** offer is used.

The public endpoint is `GET /api/public/offer-popup?city=delhi` and requires the website's
server-side CMS API key in the `x-api-key` header. The authenticated CMS endpoints are
`GET /api/admin/website/offer-popup?city_id=<id>` and
`PUT /api/admin/website/offer-popup` with `{ "cityId": <id>, "content": { "headline": "...",
"offerAmount": "...", "description": "...", "leftPanel": { "logoUrl": "...",
"backgroundImageUrl": "...", "vehicleImageUrl": "...", "vehicleTitle": "...",
"offerLabel": "...", "tagline": "...", "benefits": ["...", "...", "...", "..."] } },
"status": "published" }`. The left-panel images and text are editable per city. If an image is
unset, the website uses its built-in artwork. The website proxies the public CMS request
server-side so the CMS API key is not exposed to browsers.

## Careers page API

Careers page content is stored per CMS city, including the `Global` city for
`/careers-at-urban-cruise`. The Careers card is available from the Website About Us
admin page and contains `hero`, `about`, `whyJoin`, `perks`, `hiringProcess`,
`partners`, and `network` sections. The **Sales Role Page**, **IT Role Page**, **Human Resources
Role Page**, **Digital Marketing Role Page**, **Operations Role Page**, and
**Accounts & Finance Role Page** editors add city-specific role content under
`salesPage`, `itPage`, `humanResourcesPage`, `digitalMarketingPage`,
`operationsPage`, and `accountsFinancePage`, respectively.

The public endpoint is `GET /api/public/careers?city=delhi` and requires the
server-side CMS API key in the `x-api-key` header. The website fetches it server-side
using `CMS_API_URL` and `CMS_API_KEY`. The authenticated CMS endpoints are
`GET /api/admin/website/careers?city_id=<id>` and
`PUT /api/admin/website/careers` with
`{ "cityId": <id>, "content": {}, "status": "published" }`.

The **WhyJoin** editor manages the heading, description, center image and its alt
text, plus the perk cards (`icon`, `title`, and `text`). The icon values are
`growth`, `ideas`, `career`, and `team`; cards are stored in
`content.whyJoin.items`.

The **HiringProcess** editor controls the section heading and description,
step-indicator and button labels, and the ordered `content.hiringProcess.steps`
list. Each step has an `icon` (`apply`, `screening`, `interview`, `offer`, or
`onboarding`), `title`, and `text`; steps can be added and removed.

The six department cards on the Careers page are stored in
`content.perks.departments` as `{ "id", "icon", "title", "description" }`
entries. The IDs keep each card linked to its matching role page; icon, title,
and hover description are editable in the CMS. The `hoverHint`, `cardEyebrow`,
and `cardLinkLabel` fields control the shared card hint, back label, and action
text.

The `salesPage`, `itPage`, `humanResourcesPage`, `digitalMarketingPage`,
`operationsPage`, and `accountsFinancePage` content objects include `hero`,
`openingsSection`, `openings`, `benefits`, `role`, `responsibilities`,
`qualities`, `growth`, and `opportunity`.
The editors can change hero images and copy, job opening cards and application
form copy, the benefit strip, overview paragraphs and bullets, callout/highlight
content, responsibility cards, qualities, career-growth steps, and the final
career-opportunity CTA. The Human Resources and Accounts & Finance role editors
include an overview callout and icon-based quality cards. Use `{city}` in the hero
eyebrow or opportunity heading to insert the selected city name. Role pages
continue to use their existing website content when optional CMS fields are
empty. The existing top-level `partners` and `network` sections also appear on
these role pages.

## Testimonials page API

Run [`migrations/20261203_create_website_testimonials_content.sql`](./migrations/20261203_create_website_testimonials_content.sql)
on an existing CMS database. Content can then be edited from the **Testimonials Page** card on **Urban Cruise Website → About Us**;
the role needs the `urbancruise.testimonials.view` permission. Save as **Published** for the public
website to display the changes. Content is stored per CMS city, including `Global` for `/testimonials`.

The public endpoint is `GET /api/public/testimonials?city=delhi` and requires the server-side CMS API
key in the `x-api-key` header. Its `content` object has four top-level sections: `hero`,
`testimonials`, `partners`, and `network`, corresponding to the Testimonials page's Hero,
TestimonialsSection, OurTrustedPartner, and DelhiVehicleRentalServiceInIndia components. Review
cards are stored in `testimonials.items`. The authenticated CMS endpoints are
`GET /api/admin/website/testimonials?city_id=<id>` and `PUT /api/admin/website/testimonials` with
`{ "cityId": <id>, "content": {}, "status": "published" }`.

## FAQs page API

Run [`migrations/20261204_create_website_faqs_content.sql`](./migrations/20261204_create_website_faqs_content.sql)
on an existing CMS database. Content can be edited per city under **Urban Cruise Website → FAQs**;
the role needs the `urbancruise.faqs.view` permission. Save as **Published** for the public website
to display the changes. Content is stored per CMS city, including **Global** for `/faqs`.

The public endpoint is `GET /api/public/faqs?city=delhi` and requires the server-side CMS API key
in the `x-api-key` header. The `content` object has four sections: `hero`, `faqs`, `partners`, and
`network`, corresponding to Hero, the FAQ categories and questions, OurTrustedPartner, and
VehicleRentalServiceInIndia. The authenticated CMS endpoints are
`GET /api/admin/website/faqs?city_id=<id>` and `PUT /api/admin/website/faqs` with
`{ "cityId": <id>, "content": { "faqs": { "categories": [], "items": [] } }, "status": "published" }`.

## Partner page API

Run [`migrations/20261203_create_website_partner_content.sql`](./migrations/20261203_create_website_partner_content.sql)
on an existing CMS database. Content can be edited from the **Partner Program Page** card on
**Urban Cruise Website → About Us**; the role needs the `urbancruise.partner.view` permission.
Save as **Published** to display the changes on the website. Content is stored per CMS city,
including **Global** for `/partner-program`.

The public endpoint is `GET /api/public/partner?city=delhi` and requires the server-side CMS API
key in the `x-api-key` header. The `content` object has six sections: `hero`, `about`,
`partnershipProgram`, `partnershipProgramContact`, `partners`, and `network`, corresponding to
Hero, About, PartnershipProgram, PartnershipProgramContact, OurTrustedPartner, and
VehicleRentalServiceInIndia. The authenticated CMS endpoints are
`GET /api/admin/website/partner?city_id=<id>` and `PUT /api/admin/website/partner` with
`{ "cityId": <id>, "content": {}, "status": "published" }`.

## Contact Us page API

Run [`migrations/20261203_create_website_contact_content.sql`](./migrations/20261203_create_website_contact_content.sql)
on an existing CMS database. Content can be edited from the **Contact Us Page** card on
**Urban Cruise Website → About Us**; the role needs the `urbancruise.contact.view` permission.
Save as **Published** to display the changes on the website. Content is stored per CMS city,
including **Global** for `/contact-urban-cruise`.

The public endpoint is `GET /api/public/contact?city=delhi` and requires the server-side CMS API
key in the `x-api-key` header. The `content` object has four sections: `hero`, `contactForm`,
`partners`, and `network`, corresponding to Hero, ContactForm, OurTrustedPartner, and
VehicleRentalServiceInIndia. Contact numbers, email addresses, and office locations are managed
inside `contactForm`. The authenticated CMS endpoints are
`GET /api/admin/website/contact?city_id=<id>` and `PUT /api/admin/website/contact` with
`{ "cityId": <id>, "content": {}, "status": "published" }`.

## Contact inquiries inbox

Run [`migrations/20261203_create_website_contact_inquiries.sql`](./migrations/20261203_create_website_contact_inquiries.sql)
on an existing database. The Urban Cruise website posts contact form submissions to
`POST /api/contact`, which forwards the name, phone, email, selected location, source, message,
and submitting page path to the CMS using the server-side API key. Submissions appear under
**Urban Cruise Website → Contact Inquiries**. Grant the separate
`urbancruise.contactinquiries.view` permission for the user's assigned city; this permission
does not grant access to edit Contact Us page content. The CMS must have the active city for the
submitting page, including **Global** for `/contact-urban-cruise`. The public CMS endpoint is
`POST /api/public/contact-inquiries`; the protected admin list is
`GET /api/admin/website/contact-inquiries?city_id=<id>`. Apply
[`migrations/20261203_seed_global_city.sql`](./migrations/20261203_seed_global_city.sql) on an
existing database if the active **Global** city has not already been added.

## Website cache revalidation

After a successful CMS website-content change, the CMS calls the website's
`/api/revalidate` endpoint to immediately expire the website's tagged content
and affected paths. Configure `WEBSITE_ORIGIN` and `REVALIDATE_SECRET` in the
CMS server environment, and configure the exact same `REVALIDATE_SECRET` in
the website server environment. Keep this secret server-only; do not use a
`NEXT_PUBLIC_*` variable. For local development, set `WEBSITE_ORIGIN` to the
website's local origin, such as `http://localhost:3000`, and restart both apps
after changing the environment.

For local development, set `WEBSITE_ORIGIN` to the website's local origin, such as
`http://localhost:3000`. To allow additional browser origins (for example, production and sandbox),
set `WEBSITE_ORIGINS` to a comma-separated list of exact origins with no paths, such as
`https://www.urbancruise.in,https://sandbox.urbancruise.in`. Restart the CMS after changing either
variable.

## Get a Quote API

Run the `quote_requests` section in `database.sql` to create the table before
using these endpoints. Quote APIs use the CMS API key for website-to-CMS
requests; keep that key on the website server and never expose it in browser
code.

1. When the customer clicks **Verify**, save their contact details:

   `POST /api/public/quotes`

   ```json
   {
     "full_name": "A Customer",
     "phone_number": "+91 9876543210",
     "page_url": "/gurugram/get-a-quotation-route-infomation"
   }
   ```

   Send the key in the `x-api-key` header. The response includes `quote_id` and
   a one-time `quote_token`; keep both temporarily for the next step. This step
   saves a draft only; it does not perform OTP verification. Send the city for
   The CMS reads the first URL path segment (here, `gurugram`) and matches it
   against active CMS cities. Browser requests can use the `Referer` header;
   server-to-server website requests should include `page_url` as shown. This
   website location is separate from the trip's pickup and drop-off addresses.

2. On **Submit Enquiry**, send the rest of the form to
   `PUT /api/public/quotes/{quote_id}` with the same `x-api-key` and the
   returned `x-quote-token` header:

   ```json
   {
     "full_name": "A Customer",
     "phone_number": "+91 9876543210",
     "email": "customer@example.com",
     "message": "Optional request",
     "page_url": "/gurugram/get-a-quotation-route-infomation",
     "pickup_address": "Delhi",
     "pickup_date": "2026-11-15",
     "drop_address": "Manali",
     "drop_date": "2026-11-18",
     "travel_itinerary": "Delhi - Manali - Shimla - Delhi",
     "passenger_count": 3,
     "luggage_count": 2,
     "vehicle_category": "Premium",
     "vehicle_name": "Tempo Traveller"
   }
   ```

   Vehicle categories are `Economy`, `Premium`, `Royal`, and `Royal VIP`.
   Include `page_url` in website-to-CMS requests when they are sent server to
   server. The CMS derives the city from its first path segment and stores the
   matching active city name.
   `vehicle_name` is not a fixed list, so the website can add fleet options
   such as Tempo Traveller, Urbania, Mini Bus, Luxury Bus, Semi/Sleeper Bus,
   Luxury Car/SUV, SUV, and Car without changing this API.

CMS admins can manage quotes with the authenticated admin API:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/admin/quotes?status=submitted&city=Delhi&date_from=2026-11-01&date_to=2026-11-30&limit=50&offset=0` | List/search/filter quotes by website city and inclusive received-date range; response includes active city options |
| `GET` | `/api/admin/quotes?city=__unassigned__` | List quotes whose website city has not been provided |
| `POST` | `/api/admin/quotes` | Create a complete quote |
| `GET` | `/api/admin/quotes/{id}` | Read one quote |
| `PUT` | `/api/admin/quotes/{id}` | Update quote fields |
| `DELETE` | `/api/admin/quotes/{id}` | Delete a quote |

The Get a Quote admin list displays six requests per page and supports
previous/next navigation.

These admin endpoints require the CMS admin login cookie. A phone number is
only recorded at the first step; connect an OTP provider separately if actual
phone ownership verification is required.

The Get a Quote admin page displays a toast when a customer verifies their
contact details and another when they submit the completed quote. For an
existing database, run
[`migrations/20261102_create_quote_request_events.sql`](./migrations/20261102_create_quote_request_events.sql)
to enable quote event notifications. Keep the page open to receive new alerts.

For an existing database, run
[`migrations/20261031_add_quote_city.sql`](./migrations/20261031_add_quote_city.sql)
once before deploying this version. Existing quote rows have no website-city
value; only newly submitted quotes (or rows manually backfilled with the
correct website city) can be filtered by their website location.

## Get a Quick Call API

Run [`migrations/20261102_create_quick_call_requests.sql`](./migrations/20261102_create_quick_call_requests.sql)
on an existing database before using the quick call form. Submit the website
form to `POST /api/public/quick-calls` with the CMS API key in the `x-api-key`
header and a JSON body containing `name` and `phone_number`:

```json
{
  "name": "A Customer",
  "phone_number": "+91 9876543210"
}
```

For city-wise filtering, include `page_url` when the request is sent server to
server. Browser requests can use the `Referer` header. The CMS matches the first
URL path segment to an active city. An optional `city` can also be sent when
there is no city in the page URL:

```json
{
  "name": "A Customer",
  "phone_number": "+91 9876543210",
  "page_url": "/gurugram/get-a-quick-call"
}
```

Keep the API key on the website server; do not expose it in browser code. The
admin submissions list is available under **Urban Cruise Website → Get a Quick
Call** and requires the `urbancruise.quickcalls.view` permission. On an existing
database, run [`migrations/20261102_add_quick_call_city.sql`](./migrations/20261102_add_quick_call_city.sql)
to add city storage. Requests submitted before this change have no city and
appear under **City not provided**.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/public/quick-calls` | Save a website quick call request |
| `GET` | `/api/admin/quick-calls?search=...&city=Delhi&date_from=2026-11-01&date_to=2026-11-30&limit=50&offset=0` | List/search/filter quick call requests by city and inclusive date range |
| `PUT` | `/api/admin/quick-calls/:id` | Update a request's name, phone number, or city (admin only) |
| `DELETE` | `/api/admin/quick-calls/:id` | Delete a request (admin only) |

The Get a Quick Call admin list displays nine requests per page and supports
previous/next navigation.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
