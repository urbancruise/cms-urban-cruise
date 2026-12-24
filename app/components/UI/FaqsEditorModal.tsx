"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  MdOutlineAdd,
  MdOutlineClose,
  MdOutlineDelete,
  MdOutlineSave,
  MdOutlineVisibility,
} from "react-icons/md";
import {
  Field,
  inputCls,
  SectionHeader,
} from "@/app/components/UI/SectionEditors";
import TipTapRichTextEditor from "@/app/components/UI/TipTapRichTextEditor";

const AboutUsSectionEditor = dynamic(() => import("./AboutUsSectionEditor"));

export type FaqsStatus = "draft" | "published" | "archived";
export type FaqsContent = Record<string, unknown>;

export interface FaqsRecord {
  content: FaqsContent;
  status: FaqsStatus;
  updated_at: string;
}

interface FaqCategory {
  id: string;
  label: string;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

const SECTIONS = [
  { key: "hero", editorKey: "hero", label: "Hero" },
  { key: "faqs", label: "FAQs" },
  { key: "partners", editorKey: "partners", label: "OurTrustedPartner" },
  {
    key: "network",
    editorKey: "vehicleRental",
    label: "VehicleRentalServiceInIndia",
  },
] as const;

const EMPTY_CONTENT: FaqsContent = {
  hero: {},
  faqs: {
    categories: [
      { id: "all", label: "All questions" },
      { id: "general", label: "General" },
    ],
    items: [],
  },
  partners: {},
  network: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toCategories(value: unknown): FaqCategory[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    isRecord(item) &&
    typeof item.id === "string" &&
    typeof item.label === "string"
      ? [{ id: item.id, label: item.label }]
      : []
  );
}

function toItems(value: unknown): FaqItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    isRecord(item) &&
    typeof item.id === "string" &&
    typeof item.question === "string" &&
    typeof item.answer === "string" &&
    typeof item.category === "string"
      ? [
          {
            id: item.id,
            question: item.question,
            answer: item.answer,
            category: item.category,
          },
        ]
      : []
  );
}

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function FaqsEditorModal({
  cityName,
  initial,
  saving,
  onSave,
  onClose,
}: {
  cityName: string;
  initial: FaqsRecord | null;
  saving: boolean;
  onSave: (content: FaqsContent, status: FaqsStatus) => Promise<void>;
  onClose: () => void;
}) {
  const [content, setContent] = useState<FaqsContent>(
    () => initial?.content ?? EMPTY_CONTENT
  );
  const [status, setStatus] = useState<FaqsStatus>(
    () => initial?.status ?? "published"
  );
  const [activeSection, setActiveSection] = useState<string>("hero");
  const [error, setError] = useState("");

  const currentSection = SECTIONS.find((section) => section.key === activeSection);
  const currentValue = currentSection ? content[currentSection.key] : undefined;
  const sectionValue = isRecord(currentValue) ? currentValue : {};
  const editorKey =
    currentSection && "editorKey" in currentSection
      ? currentSection.editorKey
      : activeSection;

  const save = async () => {
    setError("");
    try {
      await onSave(content, status);
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save FAQs."
      );
    }
  };

  const updateFaqSection = (next: {
    categories: FaqCategory[];
    items: FaqItem[];
  }) => {
    setContent((previous) => ({ ...previous, faqs: next }));
  };

  const rawFaqs = isRecord(content.faqs) ? content.faqs : {};
  const categories = toCategories(rawFaqs.categories);
  const items = toItems(rawFaqs.items);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-6">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold text-slate-900">
              Website FAQs
            </h2>
            <p className="truncate font-mono text-xs text-slate-400">
              {cityName} · faqs
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="FAQs page status"
              value={status}
              onChange={(event) => setStatus(event.target.value as FaqsStatus)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
            <span className="text-xs text-slate-400">
              Published changes appear on the website.
            </span>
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
            htmlFor="faqs-section-select"
            className="flex-shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-500 sm:w-32"
          >
            Section
          </label>
          <select
            id="faqs-section-select"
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

          {activeSection === "faqs" ? (
            <div className="space-y-8">
              <section className="space-y-4">
                <SectionHeader title="FAQ categories" />
                {categories.map((category, index) => (
                  <div
                    key={category.id}
                    className="flex items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
                  >
                    <Field label={`Category ${index + 1}`}>
                      <input
                        value={category.label}
                        onChange={(event) =>
                          updateFaqSection({
                            categories: categories.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, label: event.target.value }
                                : item
                            ),
                            items,
                          })
                        }
                        className={inputCls}
                      />
                    </Field>
                    <button
                      type="button"
                      disabled={category.id === "all"}
                      onClick={() => {
                        const nextCategories = categories.filter(
                          (_, itemIndex) => itemIndex !== index
                        );
                        const fallbackCategory =
                          nextCategories.find((item) => item.id !== "all")?.id ??
                          "all";
                        updateFaqSection({
                          categories: nextCategories,
                          items: items.map((faq) =>
                            faq.category === category.id
                              ? { ...faq, category: fallbackCategory }
                              : faq
                          ),
                        });
                      }}
                      className="mb-1 rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`Remove ${category.label} category`}
                    >
                      <MdOutlineDelete className="h-5 w-5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateFaqSection({
                      categories: [
                        ...categories,
                        { id: createId("category"), label: "" },
                      ],
                      items,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-medium text-teal-700 hover:bg-teal-100"
                >
                  <MdOutlineAdd className="h-4 w-4" />
                  Add category
                </button>
              </section>

              <section className="space-y-4">
                <SectionHeader title="Questions and answers" />
                {items.map((faq, index) => (
                  <div
                    key={faq.id}
                    className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-700">
                        Question {index + 1}
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          updateFaqSection({
                            categories,
                            items: items.filter((_, itemIndex) => itemIndex !== index),
                          })
                        }
                        className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-red-600"
                        aria-label={`Remove question ${index + 1}`}
                      >
                        <MdOutlineDelete className="h-5 w-5" />
                      </button>
                    </div>
                    <Field label="Question">
                      <input
                        value={faq.question}
                        onChange={(event) =>
                          updateFaqSection({
                            categories,
                            items: items.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, question: event.target.value }
                                : item
                            ),
                          })
                        }
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Answer">
                      <TipTapRichTextEditor
                        value={faq.answer}
                        onChange={(answer) =>
                          updateFaqSection({
                            categories,
                            items: items.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, answer }
                                : item
                            ),
                          })
                        }
                        minHeight={96}
                      />
                    </Field>
                    <Field label="Category">
                      <select
                        value={faq.category}
                        onChange={(event) =>
                          updateFaqSection({
                            categories,
                            items: items.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, category: event.target.value }
                                : item
                            ),
                          })
                        }
                        className={inputCls}
                      >
                        {categories
                          .filter((category) => category.id !== "all")
                          .map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.label}
                            </option>
                          ))}
                        {categories.every((category) => category.id === "all") && (
                          <option value="all">All questions</option>
                        )}
                      </select>
                    </Field>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateFaqSection({
                      categories,
                      items: [
                        ...items,
                        {
                          id: createId("faq"),
                          question: "",
                          answer: "",
                          category:
                            categories.find((category) => category.id !== "all")
                              ?.id ?? "all",
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-medium text-teal-700 hover:bg-teal-100"
                >
                  <MdOutlineAdd className="h-4 w-4" />
                  Add question
                </button>
              </section>
            </div>
          ) : (
            <AboutUsSectionEditor
              sectionKey={editorKey}
              value={sectionValue}
              onChange={(next) =>
                currentSection &&
                setContent((previous) => ({
                  ...previous,
                  [currentSection.key]: next,
                }))
              }
            />
          )}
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

export function FaqsPreviewModal({
  cityName,
  record,
  onClose,
  onEdit,
}: {
  cityName: string;
  record: FaqsRecord;
  onClose: () => void;
  onEdit: () => void;
}) {
  const content = record.content;
  const hero = isRecord(content.hero) ? content.hero : {};
  const faqSection = isRecord(content.faqs) ? content.faqs : {};
  const items = toItems(faqSection.items);
  const partners = isRecord(content.partners) ? content.partners : {};
  const network = isRecord(content.network) ? content.network : {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-6">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <MdOutlineVisibility className="h-5 w-5 text-teal-600" />
              <h2 className="text-xl font-bold text-slate-900">Website FAQs</h2>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {record.status}
              </span>
            </div>
            <p className="font-mono text-xs text-slate-400">
              {cityName} · faqs · Updated{" "}
              {new Date(record.updated_at).toLocaleString("en-IN")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Close preview"
          >
            <MdOutlineClose className="h-6 w-6" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-auto p-6">
          <PreviewSection
            title="Hero"
            values={[
              ["Eyebrow", hero.eyebrow],
              ["Title", hero.title],
              ["Title highlight", hero.titleHighlight],
              ["Description", hero.description],
            ]}
          />
          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-3 font-semibold text-slate-800">FAQs</h3>
            {items.length ? (
              <ol className="list-decimal space-y-3 pl-5 text-sm text-slate-600">
                {items.map((item) => (
                  <li key={item.id}>
                    <p className="font-medium text-slate-800">{item.question}</p>
                    <p className="mt-1">{item.answer}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-500">No FAQ questions added.</p>
            )}
          </section>
          <PreviewSection
            title="OurTrustedPartner"
            values={[
              ["Title", partners.title],
              ["Title highlight", partners.titleHighlight],
              ["Subtitle", partners.subtitle],
            ]}
          />
          <PreviewSection
            title="VehicleRentalServiceInIndia"
            values={[
              ["Title", network.title],
              ["Title highlight", network.titleHighlight],
              ["Subtitle", network.subtitle],
            ]}
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 p-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-5 py-2 font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="rounded-lg bg-teal-600 px-5 py-2 font-medium text-white hover:bg-teal-700"
          >
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}

function PreviewSection({
  title,
  values,
}: {
  title: string;
  values: Array<[string, unknown]>;
}) {
  return (
    <section className="rounded-xl border border-slate-200 p-4">
      <h3 className="mb-3 font-semibold text-slate-800">{title}</h3>
      <dl className="grid gap-3 sm:grid-cols-2">
        {values.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-medium uppercase text-slate-400">
              {label}
            </dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
              {typeof value === "string" && value.trim() ? value : "—"}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
