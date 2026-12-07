"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import {
  MdOutlineArticle,
  MdOutlineEdit,
  MdOutlineLocationOn,
  MdOutlineRefresh,
  MdOutlineVisibility,
} from "react-icons/md";
import { api } from "@/lib/api";
import { fetcher } from "@/lib/swr-config";
import { useAuth } from "@/app/context/AuthContext";
import { CardGridSkeleton } from "@/app/components/UI/PageSkeletons";
import {
  WEBSITE_PAGE_PERMISSION_KEYS,
  WEBSITE_PAGE_PERMISSIONS,
} from "@/lib/website-page-permissions";

const AboutUsEditorModal = dynamic(() =>
  import("@/app/components/UI/AboutUsEditorModal").then(
    (module) => module.AboutUsEditorModal
  )
);
const AboutUsPreviewModal = dynamic(() =>
  import("@/app/components/UI/AboutUsEditorModal").then(
    (module) => module.AboutUsPreviewModal
  )
);
const TestimonialsEditorModal = dynamic(() =>
  import("@/app/components/UI/TestimonialsEditorModal").then(
    (module) => module.TestimonialsEditorModal
  )
);
const TestimonialsPreviewModal = dynamic(() =>
  import("@/app/components/UI/TestimonialsEditorModal").then(
    (module) => module.TestimonialsPreviewModal
  )
);
const PartnerEditorModal = dynamic(() =>
  import("@/app/components/UI/PartnerEditorModal").then(
    (module) => module.PartnerEditorModal
  )
);
const PartnerPreviewModal = dynamic(() =>
  import("@/app/components/UI/PartnerEditorModal").then(
    (module) => module.PartnerPreviewModal
  )
);
const ContactEditorModal = dynamic(() =>
  import("@/app/components/UI/ContactEditorModal").then(
    (module) => module.ContactEditorModal
  )
);
const ContactPreviewModal = dynamic(() =>
  import("@/app/components/UI/ContactEditorModal").then(
    (module) => module.ContactPreviewModal
  )
);
const CareersEditorModal = dynamic(() =>
  import("@/app/components/UI/CareersEditorModal").then(
    (module) => module.CareersEditorModal
  )
);
const CareersPreviewModal = dynamic(() =>
  import("@/app/components/UI/CareersEditorModal").then(
    (module) => module.CareersPreviewModal
  )
);

type Status = "draft" | "published" | "archived";
type AboutPageContent = Record<string, unknown>;

interface City {
  id: number;
  name: string;
  state: string | null;
}

interface AboutRecord {
  content: AboutPageContent;
  status: Status;
  updated_at: string;
}

const EMPTY_CITIES: City[] = [];

export default function WebsiteAboutPage() {
  const pathname = usePathname();
  const isCareersRoute = pathname?.startsWith("/admin/website/careers");
  const { user, hasCityPermission } = useAuth();
  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [editingTestimonials, setEditingTestimonials] = useState(false);
  const [previewingTestimonials, setPreviewingTestimonials] = useState(false);
  const [savingTestimonials, setSavingTestimonials] = useState(false);
  const [testimonialsSaveError, setTestimonialsSaveError] = useState("");
  const [editingPartner, setEditingPartner] = useState(false);
  const [previewingPartner, setPreviewingPartner] = useState(false);
  const [savingPartner, setSavingPartner] = useState(false);
  const [partnerSaveError, setPartnerSaveError] = useState("");
  const [editingContact, setEditingContact] = useState(false);
  const [previewingContact, setPreviewingContact] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [contactSaveError, setContactSaveError] = useState("");
  const [editingCareers, setEditingCareers] = useState(false);
  const [previewingCareers, setPreviewingCareers] = useState(false);
  const [savingCareers, setSavingCareers] = useState(false);
  const [careersSaveError, setCareersSaveError] = useState("");

  const { data: citiesData, isLoading: citiesLoading } = useSWR<{
    cities: City[];
  }>("/api/admin/cities?active=true", fetcher);
  const allCities = citiesData?.cities ?? EMPTY_CITIES;
  const cities = useMemo(() => {
    if (!user) return [];
    if (user.roles?.includes("admin")) return allCities;
    const assigned = new Set((user.cities || []).map((city) => city.id));
    return allCities.filter((city) => assigned.has(city.id));
  }, [allCities, user]);

  const canAccessAnyPage = (cityId: number | null) =>
    WEBSITE_PAGE_PERMISSION_KEYS.some((permission) =>
      hasCityPermission(permission, cityId)
    );
  const accessibleCities = cities.filter((city) =>
    canAccessAnyPage(city.id)
  );
  const activeCityId =
    selectedCityId &&
    accessibleCities.some((city) => city.id === selectedCityId)
      ? selectedCityId
      : (accessibleCities[0]?.id ?? null);
  const canEdit = hasCityPermission(
    WEBSITE_PAGE_PERMISSIONS.about,
    activeCityId
  );
  const canEditTestimonials = hasCityPermission(
    WEBSITE_PAGE_PERMISSIONS.testimonials,
    activeCityId
  );
  const canEditPartner = hasCityPermission(
    WEBSITE_PAGE_PERMISSIONS.partner,
    activeCityId
  );
  const canEditContact = hasCityPermission(
    WEBSITE_PAGE_PERMISSIONS.contact,
    activeCityId
  );
  const canEditCareers = hasCityPermission(
    WEBSITE_PAGE_PERMISSIONS.careers,
    activeCityId
  );
  const hasAnyPagePermission =
    canEdit ||
    canEditTestimonials ||
    canEditPartner ||
    canEditContact ||
    canEditCareers;
  const {
    data,
    error: loadError,
    isLoading: contentLoading,
    mutate,
  } = useSWR<{ about: AboutRecord | null }>(
    activeCityId && canEdit
      ? `/api/admin/website/about?city_id=${activeCityId}`
      : null,
    fetcher
  );
  const record = data?.about ?? null;
  const {
    data: testimonialsData,
    error: testimonialsLoadError,
    isLoading: testimonialsLoading,
    mutate: mutateTestimonials,
  } = useSWR<{ testimonials: AboutRecord | null }>(
    activeCityId && canEditTestimonials
      ? `/api/admin/website/testimonials?city_id=${activeCityId}`
      : null,
    fetcher
  );
  const testimonialsRecord = testimonialsData?.testimonials ?? null;
  const {
    data: partnerData,
    error: partnerLoadError,
    isLoading: partnerLoading,
    mutate: mutatePartner,
  } = useSWR<{ partner: AboutRecord | null }>(
    activeCityId && canEditPartner
      ? `/api/admin/website/partner?city_id=${activeCityId}`
      : null,
    fetcher
  );
  const partnerRecord = partnerData?.partner ?? null;
  const {
    data: contactData,
    error: contactLoadError,
    isLoading: contactLoading,
    mutate: mutateContact,
  } = useSWR<{ contact: AboutRecord | null }>(
    activeCityId && canEditContact
      ? `/api/admin/website/contact?city_id=${activeCityId}`
      : null,
    fetcher
  );
  const contactRecord = contactData?.contact ?? null;
  const {
    data: careersData,
    error: careersLoadError,
    isLoading: careersLoading,
    mutate: mutateCareers,
  } = useSWR<{ careers: AboutRecord | null }>(
    activeCityId && canEditCareers
      ? `/api/admin/website/careers?city_id=${activeCityId}`
      : null,
    fetcher
  );
  const careersRecord = careersData?.careers ?? null;

  const save = async (
    content: AboutPageContent,
    status: Status
  ) => {
    if (!activeCityId) throw new Error("No city selected.");
    setSaving(true);
    setSaveError("");
    try {
      await api("/api/admin/website/about", {
        method: "PUT",
        body: { cityId: activeCityId, content, status },
      });
      await mutate();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save About Us.";
      setSaveError(message);
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const saveTestimonials = async (
    content: AboutPageContent,
    status: Status
  ) => {
    if (!activeCityId) throw new Error("No city selected.");
    setSavingTestimonials(true);
    setTestimonialsSaveError("");
    try {
      await api("/api/admin/website/testimonials", {
        method: "PUT",
        body: { cityId: activeCityId, content, status },
      });
      await mutateTestimonials();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not save Testimonials.";
      setTestimonialsSaveError(message);
      throw error;
    } finally {
      setSavingTestimonials(false);
    }
  };

  const savePartner = async (
    content: AboutPageContent,
    status: Status
  ) => {
    if (!activeCityId) throw new Error("No city selected.");
    setSavingPartner(true);
    setPartnerSaveError("");
    try {
      await api("/api/admin/website/partner", {
        method: "PUT",
        body: { cityId: activeCityId, content, status },
      });
      await mutatePartner();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save Partner.";
      setPartnerSaveError(message);
      throw error;
    } finally {
      setSavingPartner(false);
    }
  };

  const saveContact = async (
    content: AboutPageContent,
    status: Status
  ) => {
    if (!activeCityId) throw new Error("No city selected.");
    setSavingContact(true);
    setContactSaveError("");
    try {
      await api("/api/admin/website/contact", {
        method: "PUT",
        body: { cityId: activeCityId, content, status },
      });
      await mutateContact();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save Contact Us.";
      setContactSaveError(message);
      throw error;
    } finally {
      setSavingContact(false);
    }
  };

  const saveCareers = async (
    content: AboutPageContent,
    status: Status
  ) => {
    if (!activeCityId) throw new Error("No city selected.");
    setSavingCareers(true);
    setCareersSaveError("");
    try {
      await api("/api/admin/website/careers", {
        method: "PUT",
        body: { cityId: activeCityId, content, status },
      });
      await mutateCareers();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save Careers.";
      setCareersSaveError(message);
      throw error;
    } finally {
      setSavingCareers(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900">
            <MdOutlineArticle className="h-8 w-8 text-teal-600" />
            {isCareersRoute ? "Website Careers" : "Website About Us"}
          </h1>
          <p className="mt-1 text-slate-500">
            Manage the {isCareersRoute ? "Careers" : "About Us"} page content shown
            on the public website
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void mutate();
            void mutateTestimonials();
            void mutatePartner();
            void mutateContact();
            void mutateCareers();
          }}
          disabled={!activeCityId || contentLoading}
          className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 disabled:opacity-50"
          title="Refresh"
        >
          <MdOutlineRefresh className="h-5 w-5 text-slate-500" />
        </button>
      </div>

      {citiesLoading && <CardGridSkeleton count={5} />}

      {!citiesLoading && cities.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center">
          <MdOutlineLocationOn className="mx-auto h-12 w-12 text-slate-300" />
          <p className="mt-3 font-medium text-slate-500">
            You do not have access to any city.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Contact your administrator to request city access.
          </p>
        </div>
      )}

      {cities.length > 0 && (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              City:
            </span>
            {cities.map((city) => (
              <button
                type="button"
                key={city.id}
                onClick={() => {
                  setSelectedCityId(city.id);
                  setEditing(false);
                  setPreviewing(false);
                  setSaveError("");
                  setEditingTestimonials(false);
                  setPreviewingTestimonials(false);
                  setTestimonialsSaveError("");
                  setEditingPartner(false);
                  setPreviewingPartner(false);
                  setPartnerSaveError("");
                  setEditingContact(false);
                  setPreviewingContact(false);
                  setContactSaveError("");
                  setEditingCareers(false);
                  setPreviewingCareers(false);
                  setCareersSaveError("");
                }}
                disabled={!canAccessAnyPage(city.id)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  activeCityId === city.id
                    ? "bg-teal-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-teal-400"
                }`}
              >
                {city.name}
              </button>
            ))}
          </div>

          {!hasAnyPagePermission ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
              You do not have permission to view any website pages for this city.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-all hover:shadow-md">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">About Us Page</h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                      record?.status === "published"
                        ? "border-teal-200 bg-teal-50 text-teal-700"
                        : record?.status === "draft"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : record?.status === "archived"
                            ? "border-slate-200 bg-slate-100 text-slate-600"
                            : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {!canEdit
                      ? "no-access"
                      : contentLoading
                        ? "loading"
                        : loadError
                          ? "error"
                          : record?.status || "not-created"}
                  </span>
                </div>
                <p className="mb-1 font-mono text-xs text-slate-400">
                  {activeCityId === null
                    ? ""
                    : cities.find((city) => city.id === activeCityId)?.name}
                  {" · about-us"}
                </p>
                {record?.updated_at && (
                  <p className="text-[10px] text-slate-400">
                    Updated{" "}
                    {new Date(record.updated_at).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                )}
                {saveError && (
                  <p className="mt-2 text-xs text-red-600">{saveError}</p>
                )}
                {!canEdit && (
                  <p className="mt-2 text-xs text-amber-700">
                    You do not have About Us permission for this city.
                  </p>
                )}
                {canEdit && loadError && (
                  <p className="mt-2 text-xs text-red-600">
                    Could not load About Us content.
                  </p>
                )}

                <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewing(true)}
                    disabled={!record || !canEdit}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineVisibility className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSaveError("");
                      setEditing(true);
                    }}
                    disabled={!canEdit || contentLoading || !!loadError}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1.5 text-xs font-medium text-teal-700 transition-colors hover:border-teal-300 hover:bg-teal-100"
                  >
                    <MdOutlineEdit className="h-3.5 w-3.5" />
                    {record ? "Edit" : "Create"}
                  </button>
                </div>
              </div>
              <div className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-all hover:shadow-md">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">
                    Testimonials Page
                  </h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                      testimonialsRecord?.status === "published"
                        ? "border-teal-200 bg-teal-50 text-teal-700"
                        : testimonialsRecord?.status === "draft"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : testimonialsRecord?.status === "archived"
                            ? "border-slate-200 bg-slate-100 text-slate-600"
                            : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {!canEditTestimonials
                      ? "no-access"
                      : testimonialsLoading
                        ? "loading"
                        : testimonialsRecord?.status || "not-created"}
                  </span>
                </div>
                <p className="mb-1 font-mono text-xs text-slate-400">
                  {cities.find((city) => city.id === activeCityId)?.name}
                  {" · testimonials"}
                </p>
                {testimonialsRecord?.updated_at && (
                  <p className="text-[10px] text-slate-400">
                    Updated{" "}
                    {new Date(testimonialsRecord.updated_at).toLocaleDateString(
                      "en-IN",
                      {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      }
                    )}
                  </p>
                )}
                {testimonialsLoadError && (
                  <p className="mt-2 text-xs text-red-600">
                    Could not load Testimonials:{" "}
                    {testimonialsLoadError instanceof Error
                      ? testimonialsLoadError.message
                      : "Unknown error"}
                  </p>
                )}
                {!canEditTestimonials && (
                  <p className="mt-2 text-xs text-amber-700">
                    You do not have Testimonials permission for this city.
                  </p>
                )}
                {testimonialsSaveError && (
                  <p className="mt-2 text-xs text-red-600">
                    {testimonialsSaveError}
                  </p>
                )}

                <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewingTestimonials(true)}
                    disabled={!testimonialsRecord || !canEditTestimonials}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineVisibility className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTestimonialsSaveError("");
                      setEditingTestimonials(true);
                    }}
                    disabled={!canEditTestimonials}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1.5 text-xs font-medium text-teal-700 transition-colors hover:border-teal-300 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineEdit className="h-3.5 w-3.5" />
                    {testimonialsRecord ? "Edit" : "Create"}
                  </button>
                </div>
              </div>
              <div className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-all hover:shadow-md">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">
                    Partner Program Page
                  </h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                      partnerRecord?.status === "published"
                        ? "border-teal-200 bg-teal-50 text-teal-700"
                        : partnerRecord?.status === "draft"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : partnerRecord?.status === "archived"
                            ? "border-slate-200 bg-slate-100 text-slate-600"
                            : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {!canEditPartner
                      ? "no-access"
                      : partnerLoading
                        ? "loading"
                        : partnerRecord?.status || "not-created"}
                  </span>
                </div>
                <p className="mb-1 font-mono text-xs text-slate-400">
                  {cities.find((city) => city.id === activeCityId)?.name}
                  {" · partner"}
                </p>
                {partnerRecord?.updated_at && (
                  <p className="text-[10px] text-slate-400">
                    Updated{" "}
                    {new Date(partnerRecord.updated_at).toLocaleDateString(
                      "en-IN",
                      {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      }
                    )}
                  </p>
                )}
                {partnerLoadError && (
                  <p className="mt-2 text-xs text-red-600">
                    Could not load Partner content:{" "}
                    {partnerLoadError instanceof Error
                      ? partnerLoadError.message
                      : "Unknown error"}
                  </p>
                )}
                {!canEditPartner && (
                  <p className="mt-2 text-xs text-amber-700">
                    You do not have Partner Program permission for this city.
                  </p>
                )}
                {partnerSaveError && (
                  <p className="mt-2 text-xs text-red-600">
                    {partnerSaveError}
                  </p>
                )}

                <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewingPartner(true)}
                    disabled={!partnerRecord || !canEditPartner}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineVisibility className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPartnerSaveError("");
                      setEditingPartner(true);
                    }}
                    disabled={!canEditPartner}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1.5 text-xs font-medium text-teal-700 transition-colors hover:border-teal-300 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineEdit className="h-3.5 w-3.5" />
                    {partnerRecord ? "Edit" : "Create"}
                  </button>
                </div>
              </div>
              <div className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-all hover:shadow-md">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">
                    Contact Us Page
                  </h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                      contactRecord?.status === "published"
                        ? "border-teal-200 bg-teal-50 text-teal-700"
                        : contactRecord?.status === "draft"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : contactRecord?.status === "archived"
                            ? "border-slate-200 bg-slate-100 text-slate-600"
                            : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {!canEditContact
                      ? "no-access"
                      : contactLoading
                        ? "loading"
                        : contactRecord?.status || "not-created"}
                  </span>
                </div>
                <p className="mb-1 font-mono text-xs text-slate-400">
                  {cities.find((city) => city.id === activeCityId)?.name}
                  {" · contact-us"}
                </p>
                {contactRecord?.updated_at && (
                  <p className="text-[10px] text-slate-400">
                    Updated{" "}
                    {new Date(contactRecord.updated_at).toLocaleDateString(
                      "en-IN",
                      {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      }
                    )}
                  </p>
                )}
                {contactLoadError && (
                  <p className="mt-2 text-xs text-red-600">
                    Could not load Contact Us content:{" "}
                    {contactLoadError instanceof Error
                      ? contactLoadError.message
                      : "Unknown error"}
                  </p>
                )}
                {!canEditContact && (
                  <p className="mt-2 text-xs text-amber-700">
                    You do not have Contact Us permission for this city.
                  </p>
                )}
                {contactSaveError && (
                  <p className="mt-2 text-xs text-red-600">
                    {contactSaveError}
                  </p>
                )}

                <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewingContact(true)}
                    disabled={!contactRecord || !canEditContact}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineVisibility className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContactSaveError("");
                      setEditingContact(true);
                    }}
                    disabled={!canEditContact}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1.5 text-xs font-medium text-teal-700 transition-colors hover:border-teal-300 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineEdit className="h-3.5 w-3.5" />
                    {contactRecord ? "Edit" : "Create"}
                  </button>
                </div>
              </div>
              <div className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-all hover:shadow-md">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">Careers Page</h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                      careersRecord?.status === "published"
                        ? "border-teal-200 bg-teal-50 text-teal-700"
                        : careersRecord?.status === "draft"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : careersRecord?.status === "archived"
                            ? "border-slate-200 bg-slate-100 text-slate-600"
                            : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {!canEditCareers
                      ? "no-access"
                      : careersLoading
                        ? "loading"
                        : careersLoadError
                          ? "error"
                          : careersRecord?.status || "not-created"}
                  </span>
                </div>
                <p className="mb-1 font-mono text-xs text-slate-400">
                  {cities.find((city) => city.id === activeCityId)?.name}
                  {" · careers-at-urban-cruise"}
                </p>
                {careersRecord?.updated_at && (
                  <p className="text-[10px] text-slate-400">
                    Updated{" "}
                    {new Date(careersRecord.updated_at).toLocaleDateString(
                      "en-IN",
                      {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      }
                    )}
                  </p>
                )}
                {careersLoadError && (
                  <p className="mt-2 text-xs text-red-600">
                    Could not load Careers content:{" "}
                    {careersLoadError instanceof Error
                      ? careersLoadError.message
                      : "Unknown error"}
                  </p>
                )}
                {!canEditCareers && (
                  <p className="mt-2 text-xs text-amber-700">
                    You do not have Careers permission for this city.
                  </p>
                )}
                {careersSaveError && (
                  <p className="mt-2 text-xs text-red-600">
                    {careersSaveError}
                  </p>
                )}
                <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewingCareers(true)}
                    disabled={!careersRecord || !canEditCareers}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineVisibility className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCareersSaveError("");
                      setEditingCareers(true);
                    }}
                    disabled={!canEditCareers || careersLoading || !!careersLoadError}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1.5 text-xs font-medium text-teal-700 transition-colors hover:border-teal-300 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <MdOutlineEdit className="h-3.5 w-3.5" />
                    {careersRecord ? "Edit" : "Create"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {editing && activeCityId && canEdit && (
        <AboutUsEditorModal
          key={activeCityId}
          cityName={cities.find((city) => city.id === activeCityId)?.name || ""}
          initial={record}
          saving={saving}
          onSave={save}
          onClose={() => setEditing(false)}
        />
      )}

      {previewing && activeCityId && record && canEdit && (
        <AboutUsPreviewModal
          cityName={cities.find((city) => city.id === activeCityId)?.name || ""}
          record={record}
          onClose={() => setPreviewing(false)}
          onEdit={() => {
            setPreviewing(false);
            setEditing(true);
          }}
        />
      )}
      {editingTestimonials &&
        activeCityId &&
        canEditTestimonials && (
          <TestimonialsEditorModal
            key={`testimonials-${activeCityId}`}
            cityName={
              cities.find((city) => city.id === activeCityId)?.name || ""
            }
            initial={testimonialsRecord}
            saving={savingTestimonials}
            onSave={saveTestimonials}
            onClose={() => setEditingTestimonials(false)}
          />
        )}
      {previewingTestimonials &&
        activeCityId &&
        testimonialsRecord &&
        canEditTestimonials && (
          <TestimonialsPreviewModal
            cityName={
              cities.find((city) => city.id === activeCityId)?.name || ""
            }
            record={testimonialsRecord}
            onClose={() => setPreviewingTestimonials(false)}
            onEdit={() => {
              setPreviewingTestimonials(false);
              setEditingTestimonials(true);
            }}
          />
        )}
      {editingPartner && activeCityId && canEditPartner && (
        <PartnerEditorModal
          key={`partner-${activeCityId}`}
          cityName={cities.find((city) => city.id === activeCityId)?.name || ""}
          initial={partnerRecord}
          saving={savingPartner}
          onSave={savePartner}
          onClose={() => setEditingPartner(false)}
        />
      )}
      {previewingPartner &&
        activeCityId &&
        partnerRecord &&
        canEditPartner && (
          <PartnerPreviewModal
            cityName={
              cities.find((city) => city.id === activeCityId)?.name || ""
            }
            record={partnerRecord}
            onClose={() => setPreviewingPartner(false)}
            onEdit={() => {
              setPreviewingPartner(false);
              setEditingPartner(true);
            }}
          />
        )}
      {editingContact && activeCityId && canEditContact && (
        <ContactEditorModal
          key={`contact-${activeCityId}`}
          cityName={cities.find((city) => city.id === activeCityId)?.name || ""}
          initial={contactRecord}
          saving={savingContact}
          onSave={saveContact}
          onClose={() => setEditingContact(false)}
        />
      )}
      {previewingContact &&
        activeCityId &&
        contactRecord &&
        canEditContact && (
          <ContactPreviewModal
            cityName={
              cities.find((city) => city.id === activeCityId)?.name || ""
            }
            record={contactRecord}
            onClose={() => setPreviewingContact(false)}
            onEdit={() => {
              setPreviewingContact(false);
              setEditingContact(true);
            }}
          />
        )}
      {editingCareers && activeCityId && canEditCareers && (
        <CareersEditorModal
          key={`careers-${activeCityId}`}
          cityName={cities.find((city) => city.id === activeCityId)?.name || ""}
          initial={careersRecord}
          saving={savingCareers}
          onSave={saveCareers}
          onClose={() => setEditingCareers(false)}
        />
      )}
      {previewingCareers &&
        activeCityId &&
        careersRecord &&
        canEditCareers && (
          <CareersPreviewModal
            cityName={
              cities.find((city) => city.id === activeCityId)?.name || ""
            }
            record={careersRecord}
            onClose={() => setPreviewingCareers(false)}
            onEdit={() => {
              setPreviewingCareers(false);
              setEditingCareers(true);
            }}
          />
        )}
    </div>
  );
}
