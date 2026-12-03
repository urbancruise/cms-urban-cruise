"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import dynamic from "next/dynamic";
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

type Status = "draft" | "published" | "archived";
type TestimonialsPageContent = Record<string, unknown>;

interface City {
  id: number;
  name: string;
  state: string | null;
}

interface TestimonialsRecord {
  content: TestimonialsPageContent;
  status: Status;
  updated_at: string;
}

const EMPTY_CITIES: City[] = [];

export default function WebsiteTestimonialsPage() {
  const { user, hasCityPermission } = useAuth();
  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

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

  const activeCityId =
    selectedCityId && cities.some((city) => city.id === selectedCityId)
      ? selectedCityId
      : (cities[0]?.id ?? null);
  const canEdit = hasCityPermission(
    "urbancruise.testimonials.view",
    activeCityId
  );
  const {
    data,
    error: loadError,
    isLoading: contentLoading,
    mutate,
  } = useSWR<{ testimonials: TestimonialsRecord | null }>(
    activeCityId && canEdit
      ? `/api/admin/website/testimonials?city_id=${activeCityId}`
      : null,
    fetcher
  );
  const record = data?.testimonials ?? null;

  const save = async (
    content: TestimonialsPageContent,
    status: Status
  ) => {
    if (!activeCityId) throw new Error("No city selected.");
    setSaving(true);
    setSaveError("");
    try {
      await api("/api/admin/website/testimonials", {
        method: "PUT",
        body: { cityId: activeCityId, content, status },
      });
      await mutate();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save Testimonials.";
      setSaveError(message);
      throw error;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900">
            <MdOutlineArticle className="h-8 w-8 text-teal-600" />
            Website Testimonials
          </h1>
          <p className="mt-1 text-slate-500">
            Manage the Testimonials page content shown on the public website
          </p>
        </div>
        <button
          type="button"
          onClick={() => mutate()}
          disabled={!activeCityId || contentLoading}
          className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 disabled:opacity-50"
          title="Refresh"
        >
          <MdOutlineRefresh className="h-5 w-5 text-slate-500" />
        </button>
      </div>

      {citiesLoading && <CardGridSkeleton count={4} />}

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
                }}
                disabled={
                  !hasCityPermission(
                    "urbancruise.testimonials.view",
                    city.id
                  )
                }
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

          {!canEdit ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
              You do not have Testimonials permission for this city.
            </div>
          ) : contentLoading ? (
            <CardGridSkeleton count={1} />
          ) : loadError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              Could not load Testimonials content:{" "}
              {loadError instanceof Error ? loadError.message : "Unknown error"}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-all hover:shadow-md">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">
                    Testimonials Page
                  </h2>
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
                    {record?.status || "not-created"}
                  </span>
                </div>
                <p className="mb-1 font-mono text-xs text-slate-400">
                  {cities.find((city) => city.id === activeCityId)?.name}
                  {" · testimonials"}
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

                <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewing(true)}
                    disabled={!record}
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
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1.5 text-xs font-medium text-teal-700 transition-colors hover:border-teal-300 hover:bg-teal-100"
                  >
                    <MdOutlineEdit className="h-3.5 w-3.5" />
                    {record ? "Edit" : "Create"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {editing && activeCityId && canEdit && (
        <TestimonialsEditorModal
          key={activeCityId}
          cityName={cities.find((city) => city.id === activeCityId)?.name || ""}
          initial={record}
          saving={saving}
          onSave={save}
          onClose={() => setEditing(false)}
        />
      )}

      {previewing && activeCityId && record && canEdit && (
        <TestimonialsPreviewModal
          cityName={cities.find((city) => city.id === activeCityId)?.name || ""}
          record={record}
          onClose={() => setPreviewing(false)}
          onEdit={() => {
            setPreviewing(false);
            setEditing(true);
          }}
        />
      )}
    </div>
  );
}
