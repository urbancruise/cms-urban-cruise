"use client";

import { useState } from "react";
import {
  MdOutlineArticle,
  MdOutlineClose,
  MdOutlineEdit,
  MdOutlineSave,
  MdOutlineVisibility,
} from "react-icons/md";
import AboutUsSectionEditor from "./AboutUsSectionEditor";

type Status = "draft" | "published" | "archived";
type CareersPageContent = Record<string, unknown>;

interface CareersRecord {
  content: CareersPageContent;
  status: Status;
  updated_at: string;
}

const SECTIONS = [
  { key: "hero", label: "Hero" },
  { key: "about", label: "About" },
  { key: "whyJoin", label: "WhyJoin" },
  { key: "perks", label: "Perks" },
  { key: "hiringProcess", label: "HiringProcess" },
  { key: "salesPage", label: "Sales Role Page" },
  { key: "itPage", label: "IT Role Page" },
  { key: "humanResourcesPage", label: "Human Resources Role Page" },
  { key: "digitalMarketingPage", label: "Digital Marketing Role Page" },
  { key: "operationsPage", label: "Operations Role Page" },
  { key: "accountsFinancePage", label: "Accounts & Finance Role Page" },
  { key: "partners", label: "OurTrustedPartner" },
  { key: "network", label: "VehicleRentalServiceInIndia" },
] as const;

const EMPTY_CONTENT: CareersPageContent = {
  hero: {},
  about: {},
  whyJoin: {},
  perks: {},
  hiringProcess: {},
  salesPage: {},
  itPage: {},
  humanResourcesPage: {},
  digitalMarketingPage: {},
  operationsPage: {},
  accountsFinancePage: {},
  partners: {},
  network: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function CareersEditorModal({
  cityName,
  initial,
  saving,
  onSave,
  onClose,
}: {
  cityName: string;
  initial: CareersRecord | null;
  saving: boolean;
  onSave: (content: CareersPageContent, status: Status) => Promise<void>;
  onClose: () => void;
}) {
  const [content, setContent] = useState<CareersPageContent>(
    () => initial?.content ?? EMPTY_CONTENT
  );
  const [status, setStatus] = useState<Status>(initial?.status ?? "draft");
  const [activeSection, setActiveSection] = useState<string>("hero");
  const [error, setError] = useState("");

  const currentSection = SECTIONS.find((section) => section.key === activeSection);
  const sectionValue = isRecord(content[activeSection])
    ? content[activeSection]
    : {};

  const save = async () => {
    setError("");
    try {
      await onSave(content, status);
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save Careers."
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-6">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold text-slate-900">
              Careers Page
            </h2>
            <p className="truncate font-mono text-xs text-slate-400">
              {cityName} · careers-at-urban-cruise
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Careers page status"
              value={status}
              onChange={(event) => setStatus(event.target.value as Status)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close"
            >
              <MdOutlineClose className="h-6 w-6" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 sm:flex-row sm:items-center">
          <label
            htmlFor="careers-section-select"
            className="flex-shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-500 sm:w-32"
          >
            Section
          </label>
          <select
            id="careers-section-select"
            value={activeSection}
            onChange={(event) => setActiveSection(event.target.value)}
            className="flex-1 cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {SECTIONS.map((section) => (
              <option key={section.key} value={section.key}>
                {section.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400 sm:w-64">
            Edit each section separately, then save the complete page.
          </p>
        </div>

        <div className="flex-1 space-y-6 overflow-auto p-6">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-medium text-slate-500">Editing:</span>
            <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-medium text-teal-700">
              {currentSection?.label || activeSection}
            </span>
          </div>
          <AboutUsSectionEditor
            sectionKey={activeSection}
            value={sectionValue}
            onChange={(next) =>
              setContent((previous) => ({
                ...previous,
                [activeSection]: next,
              }))
            }
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-6">
          <span className="text-xs text-slate-400">
            Changes across all sections are saved together.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-6 py-2 font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-teal-600 px-6 py-2 font-medium text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MdOutlineSave className="h-4 w-4" />
              {saving ? "Saving..." : "Save All"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CareersPreviewModal({
  cityName,
  record,
  onClose,
  onEdit,
}: {
  cityName: string;
  record: CareersRecord;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-6">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <MdOutlineVisibility className="h-5 w-5 text-teal-600" />
              <h2 className="text-xl font-bold text-slate-900">Careers Page</h2>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {record.status}
              </span>
            </div>
            <p className="font-mono text-xs text-slate-400">
              {cityName} · careers-at-urban-cruise · Updated{" "}
              {new Date(record.updated_at).toLocaleString("en-IN")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <MdOutlineClose className="h-6 w-6" />
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-slate-50/40 p-6">
          <div className="grid gap-4 md:grid-cols-2">
            {SECTIONS.map((section) => (
              <section
                key={section.key}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="mb-3 flex items-center gap-2">
                  <MdOutlineArticle className="h-4 w-4 text-teal-600" />
                  <h3 className="font-semibold text-slate-900">
                    {section.label}
                  </h3>
                </div>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700">
                  {JSON.stringify(record.content[section.key] ?? {}, null, 2)}
                </pre>
              </section>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 p-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-6 py-2 font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-6 py-2 font-medium text-white transition-colors hover:bg-teal-700"
          >
            <MdOutlineEdit className="h-4 w-4" />
            Edit Careers
          </button>
        </div>
      </div>
    </div>
  );
}
