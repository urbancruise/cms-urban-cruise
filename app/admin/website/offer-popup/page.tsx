"use client";

import Image from "next/image";
import { useMemo, useState, type FormEvent } from "react";
import useSWR from "swr";
import {
  MdOutlineLocalOffer,
  MdOutlineLocationOn,
  MdOutlineRefresh,
  MdOutlineSave,
} from "react-icons/md";
import ImageUpload from "@/app/components/UI/ImageUpload";
import { api } from "@/lib/api";
import { fetcher } from "@/lib/swr-config";
import { useAuth } from "@/app/context/AuthContext";
import { CardGridSkeleton } from "@/app/components/UI/PageSkeletons";
import { WEBSITE_PAGE_PERMISSIONS } from "@/lib/website-page-permissions";

type OfferStatus = "draft" | "published";

interface City {
  id: number;
  name: string;
  state: string | null;
}

interface OfferContent {
  headline: string;
  offerAmount: string;
  description: string;
  leftPanel?: Partial<OfferLeftPanelContent>;
  leftImageUrl?: string | null;
  leftImagePublicId?: string | null;
}

interface OfferLeftPanelContent {
  logoUrl: string | null;
  logoPublicId: string | null;
  backgroundImageUrl: string | null;
  backgroundImagePublicId: string | null;
  vehicleImageUrl: string | null;
  vehicleImagePublicId: string | null;
  vehicleTitle: string;
  offerLabel: string;
  tagline: string;
  benefits: string[];
}

type OfferContentDraft = Omit<OfferContent, "leftPanel"> & {
  leftPanel: OfferLeftPanelContent;
};

interface OfferRecord {
  content: OfferContent;
  status: OfferStatus;
  updated_at: string;
}

interface OfferResponse {
  offerPopup: OfferRecord | null;
}

const EMPTY_CITIES: City[] = [];

function getDefaultLeftPanel(): OfferLeftPanelContent {
  return {
    logoUrl: null,
    logoPublicId: null,
    backgroundImageUrl: null,
    backgroundImagePublicId: null,
    vehicleImageUrl: null,
    vehicleImagePublicId: null,
    vehicleTitle: "Tempo Traveller",
    offerLabel: "Special Offer",
    tagline: "Travel More • Pay Less",
    benefits: [
      "Safe & Reliable",
      "Professional Drivers",
      "24/7 Support",
      "Transparent Pricing",
    ],
  };
}

function getDefaultContent(cityName: string): OfferContentDraft {
  const cityPrefix = cityName.toLowerCase() === "global" ? "" : `${cityName} `;
  return {
    headline: `${cityPrefix}Tempo Traveller Offer!`,
    offerAmount: "₹500 OFF",
    description: "Enter your contact details and we’ll get back to you shortly.",
    leftPanel: getDefaultLeftPanel(),
  };
}

function normalizeOfferContent(
  content: OfferContent | null | undefined,
  cityName: string
): OfferContentDraft {
  const defaults = getDefaultContent(cityName);
  if (!content) return defaults;

  const savedLeftPanel = content.leftPanel ?? {};
  return {
    ...defaults,
    ...content,
    leftPanel: {
      ...defaults.leftPanel,
      ...savedLeftPanel,
      benefits: defaults.leftPanel.benefits.map(
        (benefit, index) => savedLeftPanel.benefits?.[index] ?? benefit
      ),
    },
  };
}

export default function WebsiteOfferPopupPage() {
  const { user, hasCityPermission } = useAuth();
  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);
  const [contentDraft, setContentDraft] = useState<{
    cityId: number;
    content: OfferContentDraft;
  } | null>(null);
  const [statusDraft, setStatusDraft] = useState<{
    cityId: number;
    status: OfferStatus;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const {
    data: citiesData,
    error: citiesError,
    isLoading: citiesLoading,
  } = useSWR<{ cities: City[] }>("/api/admin/cities?active=true", fetcher);

  const allCities = citiesData?.cities ?? EMPTY_CITIES;
  const assignedCities = useMemo(() => {
    if (!user) return [];
    if (user.roles?.includes("admin")) return allCities;
    const assigned = new Set((user.cities || []).map((city) => city.id));
    return allCities.filter((city) => assigned.has(city.id));
  }, [allCities, user]);
  const cities = assignedCities.filter((city) =>
    hasCityPermission(WEBSITE_PAGE_PERMISSIONS.offerPopup, city.id)
  );

  const activeCityId =
    selectedCityId && cities.some((city) => city.id === selectedCityId)
      ? selectedCityId
      : (cities[0]?.id ?? null);
  const activeCity = cities.find((city) => city.id === activeCityId);
  const activeCityName = activeCity?.name ?? "";

  const {
    data,
    error: loadError,
    isLoading: contentLoading,
    mutate,
  } = useSWR<OfferResponse>(
    activeCityId
      ? `/api/admin/website/offer-popup?city_id=${activeCityId}`
      : null,
    fetcher
  );
  const record = data?.offerPopup ?? null;

  const content =
    contentDraft?.cityId === activeCityId
      ? contentDraft.content
      : normalizeOfferContent(record?.content, activeCityName || "Global");
  const status =
    statusDraft?.cityId === activeCityId
      ? statusDraft.status
      : (record?.status ?? "published");

  const selectCity = (cityId: number) => {
    setSelectedCityId(cityId);
    setSaveError("");
    setSaveSuccess("");
  };

  const updateLeftPanel = (patch: Partial<OfferLeftPanelContent>) => {
    if (activeCityId === null) return;
    setContentDraft({
      cityId: activeCityId,
      content: {
        ...content,
        leftPanel: {
          ...content.leftPanel,
          ...patch,
        },
      },
    });
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeCityId) {
      setSaveError("Choose a city before saving.");
      return;
    }

    setSaving(true);
    setSaveError("");
    setSaveSuccess("");
    try {
      await api("/api/admin/website/offer-popup", {
        method: "PUT",
        body: {
          cityId: activeCityId,
          content: {
            headline: content.headline.trim(),
            offerAmount: content.offerAmount.trim(),
            description: content.description.trim(),
            leftPanel: {
              ...content.leftPanel,
              vehicleTitle: content.leftPanel.vehicleTitle.trim(),
              offerLabel: content.leftPanel.offerLabel.trim(),
              tagline: content.leftPanel.tagline.trim(),
              benefits: content.leftPanel.benefits.map((benefit) =>
                benefit.trim()
              ),
            },
          },
          status,
        },
      });
      await mutate();
      setContentDraft(null);
      setStatusDraft(null);
      setSaveSuccess(
        status === "published"
          ? `${activeCityName} offer published successfully.`
          : `${activeCityName} offer saved as a draft.`
      );
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Could not save this offer."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 md:p-8">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-2xl font-bold text-slate-900 md:text-3xl">
            <MdOutlineLocalOffer className="h-8 w-8 text-teal-600" />
            Offer Popup
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create and publish a separate popup offer for each city.
          </p>
        </div>
        <button
          type="button"
          onClick={() => mutate()}
          disabled={!activeCityId || contentLoading}
          className="rounded-lg border border-slate-200 p-2 hover:bg-white disabled:opacity-50"
          title="Refresh offer"
          aria-label="Refresh offer"
        >
          <MdOutlineRefresh className="h-5 w-5 text-slate-500" />
        </button>
      </div>

      {citiesLoading && <CardGridSkeleton count={4} />}

      {citiesError && (
        <div role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Could not load cities: {citiesError.message}
        </div>
      )}

      {!citiesLoading && cities.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center">
          <MdOutlineLocationOn className="mx-auto h-12 w-12 text-slate-300" />
          <p className="mt-3 font-medium text-slate-500">
            You do not have Offer Popup access for any city.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Ask your administrator to assign a city and the{" "}
            {WEBSITE_PAGE_PERMISSIONS.offerPopup} permission.
          </p>
        </div>
      )}

      {!citiesLoading && cities.length > 0 && (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              City:
            </span>
            {cities.map((city) => (
              <button
                type="button"
                key={city.id}
                onClick={() => selectCity(city.id)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  activeCityId === city.id
                    ? "bg-teal-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-teal-400"
                }`}
              >
                {city.name}
              </button>
            ))}
          </div>

          {contentLoading ? (
            <CardGridSkeleton count={1} />
          ) : loadError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              Could not load this city’s offer: {loadError.message}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
              <form
                onSubmit={save}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-slate-900">
                      {activeCityName} offer details
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Only published offers appear on the website. Cities without
                      a published offer use the Global offer.
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      status === "published"
                        ? "bg-green-50 text-green-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {status === "published" ? "Published" : "Draft"}
                  </span>
                </div>

                <div className="space-y-4">
                  <div>
                    <h3 className="mb-1 text-sm font-semibold text-slate-800">
                      Left panel design
                    </h3>
                    <p className="mb-4 text-xs text-slate-500">
                      Customize its logo, background, vehicle image, text, and
                      benefit labels for this city.
                    </p>
                    <div className="grid gap-4 md:grid-cols-2">
                      <ImageUpload
                        label="Logo image"
                        value={content.leftPanel.logoUrl}
                        publicId={content.leftPanel.logoPublicId}
                        onChange={(url, publicId) =>
                          updateLeftPanel({
                            logoUrl: url,
                            logoPublicId: publicId ?? null,
                          })
                        }
                        scope="general"
                        aspect="4 / 1"
                      />
                      <ImageUpload
                        label="Background image"
                        value={content.leftPanel.backgroundImageUrl}
                        publicId={content.leftPanel.backgroundImagePublicId}
                        onChange={(url, publicId) =>
                          updateLeftPanel({
                            backgroundImageUrl: url,
                            backgroundImagePublicId: publicId ?? null,
                          })
                        }
                        scope="general"
                        aspect="4 / 5"
                      />
                      <ImageUpload
                        label="Vehicle image"
                        value={content.leftPanel.vehicleImageUrl}
                        publicId={content.leftPanel.vehicleImagePublicId}
                        onChange={(url, publicId) =>
                          updateLeftPanel({
                            vehicleImageUrl: url,
                            vehicleImagePublicId: publicId ?? null,
                          })
                        }
                        scope="general"
                        aspect="4 / 3"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block text-sm font-medium text-slate-700">
                        Left panel vehicle title
                      </span>
                      <input
                        required
                        maxLength={100}
                        value={content.leftPanel.vehicleTitle}
                        onChange={(event) =>
                          updateLeftPanel({
                            vehicleTitle: event.currentTarget.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        placeholder="Tempo Traveller"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-sm font-medium text-slate-700">
                        Left panel offer label
                      </span>
                      <input
                        required
                        maxLength={100}
                        value={content.leftPanel.offerLabel}
                        onChange={(event) =>
                          updateLeftPanel({
                            offerLabel: event.currentTarget.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        placeholder="Special Offer"
                      />
                    </label>
                    <label className="block md:col-span-2">
                      <span className="mb-1.5 block text-sm font-medium text-slate-700">
                        Left panel tagline
                      </span>
                      <input
                        required
                        maxLength={150}
                        value={content.leftPanel.tagline}
                        onChange={(event) =>
                          updateLeftPanel({ tagline: event.currentTarget.value })
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        placeholder="Travel More • Pay Less"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {content.leftPanel.benefits.map((benefit, index) => (
                      <label className="block" key={index}>
                        <span className="mb-1.5 block text-sm font-medium text-slate-700">
                          Benefit {index + 1}
                        </span>
                        <input
                          required
                          maxLength={80}
                          value={benefit}
                          onChange={(event) => {
                            const benefits = [...content.leftPanel.benefits];
                            benefits[index] = event.currentTarget.value;
                            updateLeftPanel({ benefits });
                          }}
                          className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        />
                      </label>
                    ))}
                  </div>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Offer headline
                    </span>
                    <input
                      required
                      maxLength={255}
                      value={content.headline}
                      onChange={(event) =>
                        activeCityId &&
                        setContentDraft({
                          cityId: activeCityId,
                          content: {
                            ...content,
                            headline: event.currentTarget.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                      placeholder="Delhi Tempo Traveller Offer!"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Offer amount / discount
                    </span>
                    <input
                      required
                      maxLength={100}
                      value={content.offerAmount}
                      onChange={(event) =>
                        activeCityId &&
                        setContentDraft({
                          cityId: activeCityId,
                          content: {
                            ...content,
                            offerAmount: event.currentTarget.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                      placeholder="₹500 OFF or 10% OFF"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Popup description
                    </span>
                    <textarea
                      required
                      maxLength={500}
                      rows={3}
                      value={content.description}
                      onChange={(event) =>
                        activeCityId &&
                        setContentDraft({
                          cityId: activeCityId,
                          content: {
                            ...content,
                            description: event.currentTarget.value,
                          },
                        })
                      }
                      className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                      placeholder="Enter your contact details and we’ll get back to you shortly."
                    />
                  </label>

                  <label className="block max-w-xs">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Publication status
                    </span>
                    <select
                      value={status}
                      onChange={(event) =>
                        activeCityId &&
                        setStatusDraft({
                          cityId: activeCityId,
                          status:
                            event.currentTarget.value === "published"
                              ? "published"
                              : "draft",
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                    </select>
                    <p className="mt-1 text-xs text-slate-400">
                      Published offers appear on the website immediately.
                    </p>
                  </label>
                </div>

                {saveError && (
                  <p role="alert" className="mt-4 text-sm text-red-600">
                    {saveError}
                  </p>
                )}
                {saveSuccess && (
                  <p role="status" className="mt-4 text-sm text-green-700">
                    {saveSuccess}
                  </p>
                )}

                <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    disabled={saving || contentLoading}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <MdOutlineSave className="h-5 w-5" />
                    {saving ? "Saving..." : "Save Offer"}
                  </button>
                </div>
              </form>

              <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {activeCityName} popup preview
                </p>
                <div className="mt-4 grid min-h-[330px] grid-cols-[0.95fr_1.05fr] overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                  <section className="relative min-h-[330px] overflow-hidden bg-gradient-to-b from-sky-100 via-sky-50 to-green-50">
                    {content.leftPanel.backgroundImageUrl && (
                      <Image
                        src={content.leftPanel.backgroundImageUrl}
                        alt=""
                        fill
                        sizes="(max-width: 1280px) 45vw, 18vw"
                        className="object-cover opacity-75"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-white/35 via-transparent to-green-100/60" />

                    <div className="relative z-10 p-2.5">
                      {content.leftPanel.logoUrl ? (
                        <Image
                          src={content.leftPanel.logoUrl}
                          alt="Urban Cruise"
                          width={140}
                          height={42}
                          className="h-7 w-20 object-contain object-left"
                        />
                      ) : (
                        <p className="text-[9px] font-bold text-teal-700">
                          UC <span className="text-amber-500">Urban Cruise</span>
                        </p>
                      )}
                      <p className="mt-2 text-[9px] font-extrabold italic text-slate-800">
                        {content.leftPanel.vehicleTitle}
                      </p>
                      <p className="mt-1 inline-block -rotate-2 rounded-md bg-gradient-to-r from-green-700 to-green-500 px-2 py-1 text-[11px] font-black italic text-white shadow">
                        {content.leftPanel.offerLabel}
                      </p>
                      <p className="mt-1 text-[7px] font-bold italic text-slate-800">
                        {content.leftPanel.tagline}
                      </p>
                      <span className="mt-1 inline-flex rounded-full bg-white/90 px-2 py-1 text-[8px] font-black text-green-700 shadow">
                        {content.offerAmount}
                      </span>
                    </div>

                    <div className="absolute bottom-8 right-1 z-10 h-[38%] w-[94%]">
                      {content.leftPanel.vehicleImageUrl ? (
                        <Image
                          src={content.leftPanel.vehicleImageUrl}
                          alt={content.leftPanel.vehicleTitle}
                          fill
                          sizes="(max-width: 1280px) 40vw, 17vw"
                          className="object-contain object-bottom"
                        />
                      ) : (
                        <div className="flex h-full items-end justify-center pb-2 text-[7px] text-slate-500">
                          Vehicle image preview
                        </div>
                      )}
                    </div>

                    <div className="absolute inset-x-1 bottom-1 z-20 grid grid-cols-4 gap-0.5 text-center text-[5px] font-semibold leading-tight text-slate-800">
                      {content.leftPanel.benefits.map((benefit, index) => (
                        <span
                          className="rounded bg-white/60 px-0.5 py-1"
                          key={`${index}-${benefit}`}
                        >
                          {benefit}
                        </span>
                      ))}
                    </div>
                  </section>

                  <section className="relative flex min-w-0 flex-col items-center justify-center bg-white px-2 py-8 text-center">
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 text-[10px] font-bold text-slate-700 shadow-sm">
                      ×
                    </span>
                    <p className="text-[11px] font-extrabold text-slate-900">
                      Get Exclusive
                    </p>
                    <p className="mt-1 break-words text-[11px] font-extrabold leading-tight text-green-700">
                      {content.headline || "Your offer headline"}
                    </p>
                    <div className="mx-auto mt-2 h-0.5 w-10 rounded-full bg-orange-400" />
                    <p className="mt-2 break-words text-[7px] leading-relaxed text-slate-600">
                      {content.description || "Your popup description"}
                    </p>
                    <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[8px] font-extrabold text-green-700">
                      {content.offerAmount || "Offer amount"}
                    </span>
                    <div className="mt-3 w-full space-y-1.5">
                      <div className="rounded-full border border-slate-200 px-2 py-1.5 text-left text-[7px] text-slate-400">
                        Your Name
                      </div>
                      <div className="rounded-full border border-slate-200 px-2 py-1.5 text-left text-[7px] text-slate-400">
                        Phone Number
                      </div>
                      <div className="rounded-full bg-gradient-to-r from-green-500 to-green-700 px-2 py-2 text-[9px] font-bold text-white shadow">
                        Get Offer
                      </div>
                    </div>
                    <p className="mt-2 text-[6px] text-slate-500">
                      Your information is safe with us.
                    </p>
                  </section>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                  Preview updates as you edit. Images not uploaded yet use the
                  website’s built-in artwork.
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  Offer content is selected using the visitor’s current city.
                  If this city has no published offer, the published Global
                  offer is displayed.
                </p>
              </aside>
            </div>
          )}
        </>
      )}
    </div>
  );
}
