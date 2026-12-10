import type { ComponentType } from "react";
import {
  WEBSITE_CONTACT_INQUIRIES_PERMISSION,
  WEBSITE_FAQS_PERMISSION,
  WEBSITE_PAGE_PERMISSIONS,
} from "@/lib/website-page-permissions";
import {
  MdOutlineBarChart,
  MdOutlineGroup,
  MdOutlineLocationCity,
  MdOutlinePerson,
  MdOutlineAdminPanelSettings,
  MdOutlineHistory,
  MdOutlinePublic,
  MdOutlineHome,
  MdOutlineDirectionsCar,
  MdOutlineContactSupport,
  MdOutlinePhone,
  MdOutlineSearch,
  MdOutlineArticle,
  MdOutlineChat,
} from "react-icons/md";

export interface PermissionGroup {
  key: string;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  children?: PermissionGroup[];
  permKey?: string;
}

export const WEBSITE_PERMISSION_TREE: PermissionGroup[] = [
  {
    key: "urbancruisewebsite.view",
    label: "Urban Cruise Website",
    icon: MdOutlinePublic,
    permKey: "urbancruisewebsite.view",
    children: [
      {
        key: "urbancruise.home.view",
        label: "Website Home",
        icon: MdOutlineHome,
        permKey: "urbancruise.home.view",
        children: [
          {
            key: "urbancruise.home.hero.view",
            label: "Hero",
            permKey: "urbancruise.home.hero.view",
          },
          {
            key: "urbancruise.home.quickcall.view",
            label: "Get a Quick Call",
            permKey: "urbancruise.home.quickcall.view",
          },
          {
            key: "urbancruise.home.about.view",
            label: "About",
            permKey: "urbancruise.home.about.view",
          },
          {
            key: "urbancruise.home.howitworks.view",
            label: "How It Works",
            permKey: "urbancruise.home.howitworks.view",
          },
          {
            key: "urbancruise.home.services.view",
            label: "We Offer Best Services",
            permKey: "urbancruise.home.services.view",
          },
          {
            key: "urbancruise.home.groupsize.view",
            label: "Vehicle For Every Group Size",
            permKey: "urbancruise.home.groupsize.view",
          },
          {
            key: "urbancruise.home.tempotraveller.view",
            label: "Tempo Traveller For Every Occasion",
            permKey: "urbancruise.home.tempotraveller.view",
          },
          {
            key: "urbancruise.home.whychoose.view",
            label: "Why Choose Urban Cruise",
            permKey: "urbancruise.home.whychoose.view",
          },
          {
            key: "urbancruise.home.testimonials.view",
            label: "Testimonials",
            permKey: "urbancruise.home.testimonials.view",
          },
          {
            key: "urbancruise.home.faqs.view",
            label: "FAQs",
            permKey: "urbancruise.home.faqs.view",
          },
          {
            key: "urbancruise.home.locations.view",
            label: "Service Locations",
            permKey: "urbancruise.home.locations.view",
          },
          {
            key: "urbancruise.home.partners.view",
            label: "Our Trusted Partners",
            permKey: "urbancruise.home.partners.view",
          },
          {
            key: "urbancruise.home.downloadapp.view",
            label: "Download Our App",
            permKey: "urbancruise.home.downloadapp.view",
          },
        ],
      },
      {
        key: WEBSITE_PAGE_PERMISSIONS.about,
        label: "About Us",
        permKey: WEBSITE_PAGE_PERMISSIONS.about,
      },
      {
        key: WEBSITE_PAGE_PERMISSIONS.offerPopup,
        label: "Offer Popup",
        permKey: WEBSITE_PAGE_PERMISSIONS.offerPopup,
      },
      {
        key: WEBSITE_PAGE_PERMISSIONS.careers,
        label: "Careers",
        permKey: WEBSITE_PAGE_PERMISSIONS.careers,
      },
      {
        key: WEBSITE_FAQS_PERMISSION,
        label: "FAQs",
        permKey: WEBSITE_FAQS_PERMISSION,
      },
      {
        key: WEBSITE_PAGE_PERMISSIONS.testimonials,
        label: "Testimonials",
        permKey: WEBSITE_PAGE_PERMISSIONS.testimonials,
      },
      {
        key: WEBSITE_PAGE_PERMISSIONS.partner,
        label: "Partner Program",
        permKey: WEBSITE_PAGE_PERMISSIONS.partner,
      },
      {
        key: WEBSITE_PAGE_PERMISSIONS.contact,
        label: "Contact Us",
        permKey: WEBSITE_PAGE_PERMISSIONS.contact,
      },
      {
        key: WEBSITE_CONTACT_INQUIRIES_PERMISSION,
        label: "Contact Inquiries",
        permKey: WEBSITE_CONTACT_INQUIRIES_PERMISSION,
      },
      {
        key: "urbancruise.vehicles.view",
        label: "Website Vehicles",
        icon: MdOutlineDirectionsCar,
        permKey: "urbancruise.vehicles.view",
        children: [
          {
            key: "urbancruise.vehicles.carsuvs.view",
            label: "Car & SUVs",
            permKey: "urbancruise.vehicles.carsuvs.view",
            children: [
              {
                key: "urbancruise.vehicles.ertiga.view",
                label: "Ertiga",
                permKey: "urbancruise.vehicles.ertiga.view",
              },
              {
                key: "urbancruise.vehicles.innova.view",
                label: "Innova Crysta",
                permKey: "urbancruise.vehicles.innova.view",
              },
              {
                key: "urbancruise.vehicles.hycross.view",
                label: "Hycross",
                permKey: "urbancruise.vehicles.hycross.view",
              },
            ],
          },
          {
            key: "urbancruise.vehicles.luxury.view",
            label: "Luxury Cars, SUVs, Vans",
            permKey: "urbancruise.vehicles.luxury.view",
            children: [
              {
                key: "urbancruise.vehicles.luxurycars.view",
                label: "Luxury Cars & SUVs",
                permKey: "urbancruise.vehicles.luxurycars.view",
              },
              {
                key: "urbancruise.vehicles.sprinter.view",
                label: "Mercedes Sprinter",
                permKey: "urbancruise.vehicles.sprinter.view",
              },
              {
                key: "urbancruise.vehicles.luxuryvans.view",
                label: "Luxury Vans",
                permKey: "urbancruise.vehicles.luxuryvans.view",
              },
            ],
          },
          {
            key: "urbancruise.vehicles.tempo.view",
            label: "Tempo Traveller",
            permKey: "urbancruise.vehicles.tempo.view",
            children: [
              {
                key: "urbancruise.vehicles.tempotraveller.view",
                label: "Tempo Traveller",
                permKey: "urbancruise.vehicles.tempotraveller.view",
              },
              {
                key: "urbancruise.vehicles.maharaja.view",
                label: "Maharaja Tempo Traveller",
                permKey: "urbancruise.vehicles.maharaja.view",
              },
            ],
          },
          {
            key: "urbancruise.vehicles.urbania.view",
            label: "Urbania",
            permKey: "urbancruise.vehicles.urbania.view",
            children: [
              {
                key: "urbancruise.vehicles.urbania.main.view",
                label: "Urbania",
                permKey: "urbancruise.vehicles.urbania.main.view",
              },
            ],
          },
          {
            key: "urbancruise.vehicles.minibus.view",
            label: "Mini Bus",
            permKey: "urbancruise.vehicles.minibus.view",
            children: [
              {
                key: "urbancruise.vehicles.minibus.main.view",
                label: "Mini Bus",
                permKey: "urbancruise.vehicles.minibus.main.view",
              },
            ],
          },
          {
            key: "urbancruise.vehicles.luxurybuses.view",
            label: "Luxury Buses",
            permKey: "urbancruise.vehicles.luxurybuses.view",
            children: [
              {
                key: "urbancruise.vehicles.luxurybus.view",
                label: "Luxury Bus",
                permKey: "urbancruise.vehicles.luxurybus.view",
              },
              {
                key: "urbancruise.vehicles.volvo.view",
                label: "Volvo Bus",
                permKey: "urbancruise.vehicles.volvo.view",
              },
              {
                key: "urbancruise.vehicles.bharatbenz.view",
                label: "Bharat Benz Bus",
                permKey: "urbancruise.vehicles.bharatbenz.view",
              },
              {
                key: "urbancruise.vehicles.washroom.view",
                label: "Bus With Washroom",
                permKey: "urbancruise.vehicles.washroom.view",
              },
              {
                key: "urbancruise.vehicles.sleeper.view",
                label: "Sleeper | Semi Sleeper Bus",
                permKey: "urbancruise.vehicles.sleeper.view",
              },
            ],
          },
        ],
      },
      {
        key: "urbancruise.services.view",
        label: "Our Services",
        icon: MdOutlinePublic,
        permKey: "urbancruise.services.view",
        children: [
          {
            key: "urbancruise.services.jimcorbett.view",
            label: "Jim Corbett",
            permKey: "urbancruise.services.jimcorbett.view",
          },
          {
            key: "urbancruise.services.dodham.view",
            label: "Do Dham Yatra",
            permKey: "urbancruise.services.dodham.view",
          },
          {
            key: "urbancruise.services.chardham.view",
            label: "Char Dham Yatra",
            permKey: "urbancruise.services.chardham.view",
          },
          {
            key: "urbancruise.services.pilgrimage.view",
            label: "Pilgrimage Travel",
            permKey: "urbancruise.services.pilgrimage.view",
          },
          {
            key: "urbancruise.services.wedding.view",
            label: "Wedding Travel",
            permKey: "urbancruise.services.wedding.view",
          },
          {
            key: "urbancruise.services.corporate.view",
            label: "Corporate Travel",
            permKey: "urbancruise.services.corporate.view",
          },
          {
            key: "urbancruise.services.vacations.view",
            label: "Vacations",
            permKey: "urbancruise.services.vacations.view",
          },
          {
            key: "urbancruise.services.localtravel.view",
            label: "Local Travel",
            permKey: "urbancruise.services.localtravel.view",
          },
        ],
      },
      {
        key: "urbancruise.quotes.view",
        label: "Get a Quote",
        icon: MdOutlineContactSupport,
        permKey: "urbancruise.quotes.view",
      },
      {
        key: "urbancruise.quickcalls.view",
        label: "Get a Quick Call",
        icon: MdOutlinePhone,
        permKey: "urbancruise.quickcalls.view",
      },
      {
        key: "urbancruise.blogs.view",
        label: "Blog",
        icon: MdOutlineArticle,
        permKey: "urbancruise.blogs.view",
      },
    ],
  },
];

export const CITY_PERMISSION_TREE: PermissionGroup[] = [
  {
    key: "chatbot.manage",
    label: "Chatbot support",
    icon: MdOutlineChat,
    permKey: "chatbot.manage",
  },
  ...WEBSITE_PERMISSION_TREE,
];

export const SEO_PERMISSION_TREE: PermissionGroup[] = [
  {
    key: "seo.view",
    label: "SEO",
    icon: MdOutlineSearch,
    permKey: "seo.view",
    children: [
      {
        key: "seo.dashboard.view",
        label: "SEO Dashboard",
        permKey: "seo.dashboard.view",
      },
      { key: "seo.pages.view", label: "Page SEO Management", permKey: "seo.pages.view" },
      {
        key: "seo.keywords.view",
        label: "Keyword Management",
        permKey: "seo.keywords.view",
      },
      {
        key: "seo.content.view",
        label: "SEO Content Editor",
        permKey: "seo.content.view",
      },
      { key: "seo.images.view", label: "Image SEO", permKey: "seo.images.view" },
      {
        key: "seo.technical.view",
        label: "Technical SEO",
        permKey: "seo.technical.view",
      },
      {
        key: "seo.sitemap.view",
        label: "Sitemap Management",
        permKey: "seo.sitemap.view",
      },
      {
        key: "seo.robots.view",
        label: "Robots.txt Management",
        permKey: "seo.robots.view",
      },
      {
        key: "seo.schema.view",
        label: "Schema / Structured Data",
        permKey: "seo.schema.view",
      },
      { key: "seo.urls.view", label: "URL Management", permKey: "seo.urls.view" },
      {
        key: "seo.internal_links.view",
        label: "Internal Linking",
        permKey: "seo.internal_links.view",
      },
      { key: "seo.gsc.view", label: "Google Search Console", permKey: "seo.gsc.view" },
      { key: "seo.ga.view", label: "Google Analytics", permKey: "seo.ga.view" },
      { key: "seo.cwv.view", label: "Core Web Vitals", permKey: "seo.cwv.view" },
      { key: "seo.audit.view", label: "SEO Audit", permKey: "seo.audit.view" },
      { key: "seo.issues.view", label: "SEO Issues Center", permKey: "seo.issues.view" },
      {
        key: "seo.social.view",
        label: "Open Graph / Social SEO",
        permKey: "seo.social.view",
      },
      { key: "seo.settings.view", label: "SEO Settings", permKey: "seo.settings.view" },
      { key: "seo.location.view", label: "Location SEO", permKey: "seo.location.view" },
    ],
  },
];

export const FULL_PERMISSION_TREE: PermissionGroup[] = [
  {
    key: "analytics.view",
    label: "Analytics",
    icon: MdOutlineBarChart,
    permKey: "analytics.view",
  },
  {
    key: "activity.view",
    label: "Activity",
    icon: MdOutlineHistory,
    permKey: "activity.view",
  },
  {
    key: "users.view",
    label: "Users",
    icon: MdOutlineGroup,
    permKey: "users.view",
    children: [
      {
        key: "users.add",
        label: "Add users",
        permKey: "users.add",
      },
      {
        key: "users.edit",
        label: "Edit users",
        permKey: "users.edit",
      },
      {
        key: "users.delete",
        label: "Delete users",
        permKey: "users.delete",
      },
    ],
  },
  {
    key: "roles.view",
    label: "Roles",
    icon: MdOutlineAdminPanelSettings,
    permKey: "roles.view",
    children: [
      {
        key: "roles.add",
        label: "Add roles",
        permKey: "roles.add",
      },
      {
        key: "roles.edit",
        label: "Edit roles",
        permKey: "roles.edit",
      },
      {
        key: "roles.delete",
        label: "Delete roles",
        permKey: "roles.delete",
      },
    ],
  },
  {
    key: "cities.view",
    label: "Cities",
    icon: MdOutlineLocationCity,
    permKey: "cities.view",
    children: [
      {
        key: "cities.add",
        label: "Add cities",
        permKey: "cities.add",
      },
      {
        key: "cities.edit",
        label: "Edit cities",
        permKey: "cities.edit",
      },
      {
        key: "cities.delete",
        label: "Delete cities",
        permKey: "cities.delete",
      },
    ],
  },
  {
    key: "chatbot.manage",
    label: "Chatbot",
    icon: MdOutlineChat,
    permKey: "chatbot.manage",
    children: [
      {
        key: "chatbot.chat.view",
        label: "24×7 Chat",
        permKey: "chatbot.chat.view",
      },
      {
        key: "chatbot.video.view",
        label: "Video Chat",
        permKey: "chatbot.video.view",
      },
    ],
  },
  ...WEBSITE_PERMISSION_TREE,
  ...SEO_PERMISSION_TREE,
  {
    key: "profile.view",
    label: "Profile",
    icon: MdOutlinePerson,
    permKey: "profile.view",
  },
];

export function collectAllKeys(nodes: PermissionGroup[]): string[] {
  const out: string[] = [];
  const walk = (list: PermissionGroup[]) => {
    list.forEach((n) => {
      if (n.permKey) out.push(n.permKey);
      if (n.children) walk(n.children);
    });
  };
  walk(nodes);
  return out;
}

export const ALL_FULL_KEYS = collectAllKeys(FULL_PERMISSION_TREE);
export const ALL_WEBSITE_KEYS = collectAllKeys(WEBSITE_PERMISSION_TREE);
export const ALL_SEO_KEYS = collectAllKeys(SEO_PERMISSION_TREE);
