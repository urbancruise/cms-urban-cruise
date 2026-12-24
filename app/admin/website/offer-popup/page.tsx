"use client";

import Image from "next/image";
import {
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent,
} from "react";
import useSWR from "swr";
import {
  MdOutlineLocalOffer,
  MdOutlineLocationOn,
  MdOutlineRefresh,
  MdOutlineSave,
} from "react-icons/md";
import ImageUpload from "@/app/components/UI/ImageUpload";
import { api } from "@/lib/api";
import TipTapRichTextEditor from "@/app/components/UI/TipTapRichTextEditor";
import { fetcher } from "@/lib/swr-config";
import { useAuth } from "@/app/context/AuthContext";
import { CardGridSkeleton } from "@/app/components/UI/PageSkeletons";
import { WEBSITE_PAGE_PERMISSIONS } from "@/lib/website-page-permissions";
import {
  DEFAULT_OFFER_POPUP_COLORS,
  type OfferPopupColorKey,
  type OfferPopupColors,
} from "@/lib/offer-popup-colors";
import {
  type OfferPopupLayout,
  type OfferPopupLayoutDevice,
  type OfferPopupLayoutItem,
  type OfferPopupLayoutPosition,
} from "@/lib/offer-popup-layout";
import {
  OFFER_POPUP_FONT_FAMILIES,
  OFFER_POPUP_FONT_WEIGHTS,
  OFFER_POPUP_TYPOGRAPHY_GROUPS,
  type OfferPopupTextStyle,
  type OfferPopupTypography,
  type OfferPopupTypographyItem,
} from "@/lib/offer-popup-typography";
import previewStyles from "./OfferPopupPreview.module.css";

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
  colors?: Partial<OfferPopupColors>;
  layout?: OfferPopupLayout;
  typography?: OfferPopupTypography;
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
  colors: OfferPopupColors;
  layout: OfferPopupLayout;
  typography: OfferPopupTypography;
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
const OFFER_POPUP_COLOR_FIELDS: {
  key: OfferPopupColorKey;
  label: string;
}[] = [
  { key: "leftPanelBackground", label: "Left panel background" },
  { key: "formBackground", label: "Form background" },
  { key: "headingText", label: "Offer headline" },
  { key: "bodyText", label: "Body text" },
  { key: "offerAccent", label: "Offer highlight" },
  { key: "buttonBackground", label: "Submit button" },
  { key: "fieldBackground", label: "Input background" },
  { key: "fieldBorder", label: "Input border" },
];

interface ActivePreviewDrag {
  itemId: OfferPopupLayoutItem;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  startItemX: number;
  startItemY: number;
  panelWidth: number;
  panelHeight: number;
  itemWidth: number;
  itemHeight: number;
}

interface PreviewDragItemStyle extends CSSProperties {
  "--preview-drag-x": string;
  "--preview-drag-y": string;
}

function getLayoutPosition(
  layout: OfferPopupLayout,
  itemId: OfferPopupLayoutItem
): OfferPopupLayoutPosition {
  return layout.desktop?.[itemId] ?? { x: 0, y: 0 };
}

function getPreviewTypographyStyle(
  typography: OfferPopupTypography,
  itemId: OfferPopupTypographyItem
): CSSProperties {
  const style = typography[itemId];
  return {
    fontSize: style?.fontSize === undefined ? undefined : `${style.fontSize}px`,
    fontWeight: style?.fontWeight,
    fontStyle: style?.fontStyle,
    fontFamily: style?.fontFamily,
  };
}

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
    colors: { ...DEFAULT_OFFER_POPUP_COLORS },
    layout: { desktop: {}, mobile: {} },
    typography: {},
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
    colors: {
      ...DEFAULT_OFFER_POPUP_COLORS,
      ...content.colors,
    },
    layout: {
      desktop: content.layout?.desktop ?? {},
      mobile: content.layout?.mobile ?? {},
    },
    typography: content.typography ?? {},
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
  const [previewDevice, setPreviewDevice] =
    useState<OfferPopupLayoutDevice>("desktop");
  const [previewMobileStep, setPreviewMobileStep] =
    useState<"offer" | "form">("offer");
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [draggingItem, setDraggingItem] =
    useState<OfferPopupLayoutItem | null>(null);
  const [activePreviewDrag, setActivePreviewDrag] =
    useState<ActivePreviewDrag | null>(null);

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

  const updatePopupColor = (key: OfferPopupColorKey, value: string) => {
    if (activeCityId === null) return;
    setContentDraft({
      cityId: activeCityId,
      content: {
        ...content,
        colors: {
          ...content.colors,
          [key]: value,
        },
      },
    });
  };

  const updatePopupTypography = (
    itemId: OfferPopupTypographyItem,
    patch: Partial<OfferPopupTextStyle>
  ) => {
    if (activeCityId === null) return;
    setContentDraft({
      cityId: activeCityId,
      content: {
        ...content,
        typography: {
          ...content.typography,
          [itemId]: {
            ...content.typography[itemId],
            ...patch,
          },
        },
      },
    });
  };

  const updateLayoutPosition = (
    itemId: OfferPopupLayoutItem,
    position: OfferPopupLayoutPosition
  ) => {
    if (activeCityId === null) return;
    setContentDraft((draft) => {
      const currentContent =
        draft?.cityId === activeCityId ? draft.content : content;
      return {
        cityId: activeCityId,
        content: {
          ...currentContent,
          layout: {
            ...currentContent.layout,
            desktop: {
              ...currentContent.layout.desktop,
              [itemId]: position,
            },
          },
        },
      };
    });
  };

  const startPreviewDrag = (
    event: PointerEvent<HTMLDivElement>,
    itemId: OfferPopupLayoutItem
  ) => {
    if (activePreviewDrag) return;
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const panel = event.currentTarget.closest<HTMLElement>(
      "[data-offer-layout-panel]"
    );
    if (!panel) return;

    const panelRect = panel.getBoundingClientRect();
    const itemRect = event.currentTarget.getBoundingClientRect();
    if (!panelRect.width || !panelRect.height) return;

    const position = getLayoutPosition(content.layout, itemId);
    setActivePreviewDrag({
      itemId,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: position.x,
      startY: position.y,
      startItemX: itemRect.left - panelRect.left,
      startItemY: itemRect.top - panelRect.top,
      panelWidth: panelRect.width,
      panelHeight: panelRect.height,
      itemWidth: itemRect.width,
      itemHeight: itemRect.height,
    });
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    setDraggingItem(itemId);
  };

  const movePreviewDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = activePreviewDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const desiredLeft =
      drag.startItemX + event.clientX - drag.startClientX;
    const desiredTop = drag.startItemY + event.clientY - drag.startClientY;
    const maxLeft = Math.max(0, drag.panelWidth - drag.itemWidth);
    const maxTop = Math.max(0, drag.panelHeight - drag.itemHeight);
    const clampedLeft = Math.min(maxLeft, Math.max(0, desiredLeft));
    const clampedTop = Math.min(maxTop, Math.max(0, desiredTop));
    const x =
      drag.startX + ((clampedLeft - drag.startItemX) / drag.panelWidth) * 100;
    const y =
      drag.startY + ((clampedTop - drag.startItemY) / drag.panelHeight) * 100;

    updateLayoutPosition(drag.itemId, {
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
    });
  };

  const finishPreviewDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (activePreviewDrag?.pointerId !== event.pointerId) return;
    setActivePreviewDrag(null);
    setDraggingItem(null);
  };

  const getPreviewDragProps = (
    itemId: OfferPopupLayoutItem,
    itemClassName = ""
  ) => {
    const position = getLayoutPosition(content.layout, itemId);
    const style: PreviewDragItemStyle = {
      "--preview-drag-x": `${position.x}cqw`,
      "--preview-drag-y": `${position.y}cqh`,
    };
    return {
      className: `${previewStyles.draggableItem} inline-block max-w-full ${
        draggingItem === itemId
          ? "z-30 cursor-grabbing ring-2 ring-teal-500"
          : "cursor-grab hover:ring-1 hover:ring-teal-400"
      } ${itemClassName} touch-none rounded-sm`,
      style,
      role: "group" as const,
      "aria-label": `Drag ${itemId} to reposition`,
      title: `Drag ${itemId} to reposition`,
      onPointerDown: (event: PointerEvent<HTMLDivElement>) =>
        startPreviewDrag(event, itemId),
      onPointerMove: movePreviewDrag,
      onPointerUp: finishPreviewDrag,
      onPointerCancel: finishPreviewDrag,
      onLostPointerCapture: finishPreviewDrag,
      "data-popup-layout-item": itemId,
    };
  };

  const selectPreviewDevice = (device: OfferPopupLayoutDevice) => {
    setActivePreviewDrag(null);
    setDraggingItem(null);
    if (device === "mobile") setPreviewMobileStep("offer");
    setPreviewDevice(device);
  };

  const resetPreviewLayout = () => {
    if (activeCityId === null) return;
    setContentDraft((draft) => {
      const currentContent =
        draft?.cityId === activeCityId ? draft.content : content;
      return {
        cityId: activeCityId,
        content: {
          ...currentContent,
          layout: {
            desktop: {},
            mobile: {},
          },
        },
      };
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
            colors: content.colors,
            layout: content.layout,
            typography: content.typography,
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
                      Popup artwork
                    </h3>
                    <p className="mb-4 text-xs text-slate-500">
                      Customize the form logo, background, vehicle image,
                      and promotional text for this city.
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

                  <section className="rounded-lg border border-slate-200 p-4">
                    <h3 className="text-sm font-semibold text-slate-800">
                      Popup colors
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      These theme colors are shared by desktop and mobile.
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {OFFER_POPUP_COLOR_FIELDS.map(({ key, label }) => (
                        <label
                          key={key}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2"
                        >
                          <span className="text-sm font-medium text-slate-700">
                            {label}
                          </span>
                          <span className="flex items-center gap-2">
                            <input
                              type="color"
                              aria-label={label}
                              value={content.colors[key]}
                              onChange={(event) =>
                                updatePopupColor(key, event.currentTarget.value)
                              }
                              className="h-9 w-11 cursor-pointer rounded border border-slate-200 bg-white p-1"
                            />
                            <span className="w-[4.5rem] font-mono text-xs uppercase text-slate-500">
                              {content.colors[key]}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-800">
                          Text size and style
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Customize each text item. Settings apply to desktop
                          and mobile.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          activeCityId &&
                          setContentDraft({
                            cityId: activeCityId,
                            content: { ...content, typography: {} },
                          })
                        }
                        className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Reset text styles
                      </button>
                    </div>
                    <div className="mt-3 space-y-2">
                      {OFFER_POPUP_TYPOGRAPHY_GROUPS.map((group) => (
                        <details
                          key={group.label}
                          className="rounded-md border border-slate-100 p-3"
                        >
                          <summary className="cursor-pointer text-sm font-medium text-slate-700">
                            {group.label}
                          </summary>
                          <div className="mt-3 space-y-3">
                            {group.items.map(({ key, label }) => {
                              const style = content.typography[key] ?? {};
                              return (
                                <div
                                  key={key}
                                  className="rounded-md bg-slate-50 p-3"
                                >
                                  <p className="mb-2 text-xs font-semibold text-slate-700">
                                    {label}
                                  </p>
                                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                    <label className="text-xs text-slate-600">
                                      Size (px)
                                      <input
                                        type="number"
                                        min={8}
                                        max={72}
                                        step={1}
                                        value={style.fontSize ?? ""}
                                        placeholder="Auto"
                                        onChange={(event) => {
                                          const value = event.currentTarget.value;
                                          updatePopupTypography(key, {
                                            fontSize:
                                              value === ""
                                                ? undefined
                                                : Number(value),
                                          });
                                        }}
                                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                                      />
                                    </label>
                                    <label className="text-xs text-slate-600">
                                      Weight
                                      <select
                                        value={style.fontWeight ?? ""}
                                        onChange={(event) => {
                                          const value = event.currentTarget.value;
                                          updatePopupTypography(key, {
                                            fontWeight:
                                              value === ""
                                                ? undefined
                                                : Number(value),
                                          });
                                        }}
                                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                                      >
                                        <option value="">Default</option>
                                        {OFFER_POPUP_FONT_WEIGHTS.map(
                                          (weight) => (
                                            <option key={weight} value={weight}>
                                              {weight}
                                            </option>
                                          )
                                        )}
                                      </select>
                                    </label>
                                    <label className="text-xs text-slate-600">
                                      Style
                                      <select
                                        value={style.fontStyle ?? ""}
                                        onChange={(event) => {
                                          const value = event.currentTarget.value;
                                          updatePopupTypography(key, {
                                            fontStyle:
                                              value === "normal" ||
                                              value === "italic"
                                                ? value
                                                : undefined,
                                          });
                                        }}
                                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                                      >
                                        <option value="">Default</option>
                                        <option value="normal">Normal</option>
                                        <option value="italic">Italic</option>
                                      </select>
                                    </label>
                                    <label className="text-xs text-slate-600">
                                      Font
                                      <select
                                        value={style.fontFamily ?? ""}
                                        onChange={(event) => {
                                          const value = event.currentTarget.value;
                                          updatePopupTypography(key, {
                                            fontFamily:
                                              OFFER_POPUP_FONT_FAMILIES.find(
                                                (font) => font.value === value
                                              )?.value,
                                          });
                                        }}
                                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
                                      >
                                        <option value="">Default</option>
                                        {OFFER_POPUP_FONT_FAMILIES.filter(
                                          (font) => font.value !== "inherit"
                                        ).map((font) => (
                                          <option
                                            key={font.value}
                                            value={font.value}
                                          >
                                            {font.label}
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </details>
                      ))}
                    </div>
                  </section>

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
                    <TipTapRichTextEditor
                      value={content.description}
                      onChange={(description) =>
                        activeCityId &&
                        setContentDraft({
                          cityId: activeCityId,
                          content: {
                            ...content,
                            description,
                          },
                        })
                      }
                      minHeight={100}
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

              <aside
                className={
                  previewExpanded
                    ? "fixed inset-3 z-[1200] overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl md:inset-6 md:p-8"
                    : "rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
                }
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {activeCityName} popup preview
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Desktop and mobile share one layout. Drag items in either
                      preview to position them.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["desktop", "mobile"] as const).map((device) => (
                      <button
                        key={device}
                        type="button"
                        onClick={() => selectPreviewDevice(device)}
                        aria-pressed={previewDevice === device}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                          previewDevice === device
                            ? "bg-teal-600 text-white"
                            : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {device}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={resetPreviewLayout}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Reset shared layout
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewExpanded((expanded) => !expanded)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      {previewExpanded ? "Close editor" : "Expand editor"}
                    </button>
                  </div>
                </div>
                <div
                  className={`mt-4 grid overflow-hidden rounded-2xl border border-slate-200 shadow-sm ${
                    previewDevice === "desktop"
                      ? `grid-cols-[0.95fr_1.05fr] ${
                          previewExpanded
                            ? "mx-auto h-[min(82dvh,760px)] min-h-[560px] w-full max-w-[1080px]"
                          : "h-[330px]"
                        }`
                      : `mx-auto w-full max-w-[390px] grid-cols-1 grid-rows-1 ${
                          previewExpanded
                            ? "h-[min(82dvh,760px)] min-h-[560px]"
                          : "h-[520px]"
                        }`
                  }`}
                >
                  <section
                    data-offer-layout-panel="left"
                    className={`${previewStyles.positioningCanvas} relative min-h-0 overflow-hidden ${
                      previewDevice === "mobile" && previewMobileStep === "form"
                        ? "hidden"
                        : "block"
                    }`}
                    style={{ backgroundColor: content.colors.leftPanelBackground }}
                  >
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

                    <div className="relative z-10 flex flex-col items-start p-2.5">
                      <div {...getPreviewDragProps("leftVehicleTitle")}>
                        <p
                          className="mt-2 text-[9px] font-extrabold italic"
                          style={{
                            color: content.colors.bodyText,
                            ...getPreviewTypographyStyle(
                              content.typography,
                              "leftVehicleTitle"
                            ),
                          }}
                        >
                          {content.leftPanel.vehicleTitle}
                        </p>
                      </div>
                      <div
                        {...getPreviewDragProps("leftOfferLabel", "inline-block")}
                      >
                        <p
                          className="mt-1 inline-block -rotate-2 rounded-md px-2 py-1 text-[11px] font-black italic text-white shadow"
                          style={{
                            backgroundColor: content.colors.offerAccent,
                            ...getPreviewTypographyStyle(
                              content.typography,
                              "leftOfferLabel"
                            ),
                          }}
                        >
                          {content.leftPanel.offerLabel}
                        </p>
                      </div>
                      <div {...getPreviewDragProps("leftTagline")}>
                        <p
                          className="mt-1 text-[7px] font-bold italic"
                          style={{
                            color: content.colors.bodyText,
                            ...getPreviewTypographyStyle(
                              content.typography,
                              "leftTagline"
                            ),
                          }}
                        >
                          {content.leftPanel.tagline}
                        </p>
                      </div>
                      <div
                        {...getPreviewDragProps(
                          "leftOfferAmount",
                          "inline-block"
                        )}
                      >
                        <span
                          className="mt-1 inline-flex rounded-full bg-white/90 px-2 py-1 text-[8px] font-black shadow"
                          style={{
                            color: content.colors.offerAccent,
                            ...getPreviewTypographyStyle(
                              content.typography,
                              "leftOfferAmount"
                            ),
                          }}
                        >
                          {content.offerAmount}
                        </span>
                      </div>
                    </div>

                    <div
                      {...getPreviewDragProps(
                        "leftVehicleImage",
                        previewDevice === "mobile"
                          ? "absolute bottom-16 left-0 right-0 z-10 mx-auto h-[40%] w-[96%]"
                          : "absolute bottom-8 right-1 z-10 h-[38%] w-[94%]"
                      )}
                    >
                      {content.leftPanel.vehicleImageUrl ? (
                        <div className="relative h-full w-full">
                          <Image
                            src={content.leftPanel.vehicleImageUrl}
                            alt={content.leftPanel.vehicleTitle}
                            fill
                            sizes="(max-width: 1280px) 40vw, 17vw"
                            className="object-contain object-bottom"
                          />
                        </div>
                      ) : (
                        <div
                          className="flex h-full items-end justify-center pb-2 text-[7px]"
                          style={{ color: content.colors.bodyText }}
                        >
                          Vehicle image preview
                        </div>
                      )}
                    </div>
                    {previewDevice === "mobile" &&
                      previewMobileStep === "offer" && (
                        <button
                          type="button"
                          onClick={() => setPreviewMobileStep("form")}
                          className="absolute bottom-3 left-3 right-3 z-30 rounded-full px-3 py-2 text-xs font-bold text-white shadow"
                          style={{
                            backgroundColor: content.colors.buttonBackground,
                            ...getPreviewTypographyStyle(
                              content.typography,
                              "formSubmit"
                            ),
                          }}
                        >
                          Get Offer
                        </button>
                      )}
                  </section>

                  <section
                    data-offer-layout-panel="right"
                    className={`${previewStyles.positioningCanvas} relative min-w-0 flex-col items-center justify-start overflow-hidden px-2 pb-3 pt-4 text-center ${
                      previewDevice === "mobile" && previewMobileStep === "offer"
                        ? "hidden"
                        : "flex"
                    }`}
                    style={{ backgroundColor: content.colors.formBackground }}
                  >
                    {previewDevice === "mobile" &&
                      previewMobileStep === "form" && (
                        <button
                          type="button"
                          onClick={() => setPreviewMobileStep("offer")}
                          className="mb-2 inline-flex items-center gap-1 self-start rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[9px] font-semibold text-slate-700 shadow-sm"
                        >
                          ← Back to offer
                        </button>
                      )}
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 text-[10px] font-bold text-slate-700 shadow-sm">
                      ×
                    </span>
                    <div
                      {...getPreviewDragProps("formLogo", "mb-3")}
                    >
                      {content.leftPanel.logoUrl ? (
                        <Image
                          src={content.leftPanel.logoUrl}
                          alt="Urban Cruise"
                          width={190}
                          height={45}
                          className="h-12 w-20 object-contain"
                        />
                      ) : (
                        <div className="flex h-12 w-20 flex-col items-center justify-center leading-none">
                          <span className="text-[11px] font-black text-emerald-600">
                            UC
                          </span>
                          <span className="mt-1 text-[8px] font-bold text-amber-500">
                            Urban Cruise
                          </span>
                        </div>
                      )}
                    </div>
                    <div {...getPreviewDragProps("formIntro")}>
                      <p
                        className="text-[11px] font-extrabold"
                        style={{
                          color: content.colors.bodyText,
                          ...getPreviewTypographyStyle(
                            content.typography,
                            "formIntro"
                          ),
                        }}
                      >
                        Get Exclusive
                      </p>
                    </div>
                    <div
                      {...getPreviewDragProps("formHeadline", "w-full")}
                    >
                      <p
                        className="mt-1 break-words text-[11px] font-extrabold leading-tight"
                        style={{
                          color: content.colors.headingText,
                          ...getPreviewTypographyStyle(
                            content.typography,
                            "formHeadline"
                          ),
                        }}
                      >
                        {content.headline || "Your offer headline"}
                      </p>
                    </div>
                    <div
                      {...getPreviewDragProps(
                        "formDivider",
                        "mx-auto"
                      )}
                    >
                      <div
                        className="mx-auto mt-2 h-0.5 w-10 rounded-full"
                        style={{ backgroundColor: content.colors.offerAccent }}
                      />
                    </div>
                    <div
                      {...getPreviewDragProps("formDescription", "w-full")}
                    >
                      <p
                        className="mt-2 break-words text-[7px] leading-relaxed"
                        style={{
                          color: content.colors.bodyText,
                          ...getPreviewTypographyStyle(
                            content.typography,
                            "formDescription"
                          ),
                        }}
                      >
                        {content.description || "Your popup description"}
                      </p>
                    </div>
                    <div className="mt-3 w-full space-y-1.5">
                      <div
                        {...getPreviewDragProps(
                          "formNameField",
                          "w-full"
                        )}
                      >
                        <div
                          className="rounded-full border px-2 py-1.5 text-left text-[7px] text-slate-400"
                          style={{
                            backgroundColor: content.colors.fieldBackground,
                            borderColor: content.colors.fieldBorder,
                            ...getPreviewTypographyStyle(
                              content.typography,
                              "formNameField"
                            ),
                          }}
                        >
                          Your Name
                        </div>
                      </div>
                      <div
                        {...getPreviewDragProps(
                          "formPhoneField",
                          "w-full"
                        )}
                      >
                        <div
                          className="rounded-full border px-2 py-1.5 text-left text-[7px] text-slate-400"
                          style={{
                            backgroundColor: content.colors.fieldBackground,
                            borderColor: content.colors.fieldBorder,
                            ...getPreviewTypographyStyle(
                              content.typography,
                              "formPhoneField"
                            ),
                          }}
                        >
                          Phone Number
                        </div>
                      </div>
                      <div
                        {...getPreviewDragProps(
                          "formSubmit",
                          "w-full"
                        )}
                      >
                        <div
                          className="rounded-full px-2 py-2 text-[9px] font-bold text-white shadow"
                          style={{
                            backgroundColor: content.colors.buttonBackground,
                            ...getPreviewTypographyStyle(
                              content.typography,
                              "formSubmit"
                            ),
                          }}
                        >
                          Get Offer
                        </div>
                      </div>
                    </div>
                    <div {...getPreviewDragProps("formSecurity")}>
                      <p
                        className="mt-2 text-[6px]"
                        style={{
                          color: content.colors.bodyText,
                          ...getPreviewTypographyStyle(
                            content.typography,
                            "formSecurity"
                          ),
                        }}
                      >
                        Your information is safe with us.
                      </p>
                    </div>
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
