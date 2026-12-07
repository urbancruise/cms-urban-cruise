"use client";

import ImageUpload from "./ImageUpload";
import {
  Field,
  inputCls,
  RichList,
  SectionHeader,
  StringList,
} from "./SectionEditors";
import CareerRoleSectionEditor from "./CareerRoleSectionEditor";

type SectionValue = Record<string, unknown>;
type Row = Record<string, string>;
interface CareerDepartmentRow {
  id: string;
  icon: string;
  title: string;
  description: string;
}
interface TestimonialRow {
  id: string;
  name: string;
  location: string;
  category: string;
  rating: number;
  date: string;
  avatar: string;
  content: string;
  service: string;
}

const DEFAULT_CAREER_DEPARTMENTS: CareerDepartmentRow[] = [
  {
    id: "sales",
    icon: "sales",
    title: "Sales",
    description:
      "Connect with customers, understand their travel needs and drive business growth.",
  },
  {
    id: "it",
    icon: "it",
    title: "IT",
    description:
      "Build technology, products and digital systems that power Urban Cruise.",
  },
  {
    id: "human-resources",
    icon: "human-resources",
    title: "Human Resources",
    description:
      "Build teams, support people and create a workplace where talent can thrive.",
  },
  {
    id: "digital-marketing",
    icon: "digital-marketing",
    title: "Digital Marketing",
    description:
      "Grow our online presence through content, campaigns, SEO and digital experiences.",
  },
  {
    id: "operations",
    icon: "operations",
    title: "Operations",
    description:
      "Make every journey smooth by coordinating vehicles, partners and travel operations.",
  },
  {
    id: "accounts-finance",
    icon: "accounts-finance",
    title: "Accounts & Finance",
    description:
      "Manage financial operations, reporting, accounting and business controls.",
  },
];

const DEPARTMENT_ICON_OPTIONS = [
  { id: "sales", label: "Sales chart" },
  { id: "it", label: "Laptop" },
  { id: "human-resources", label: "People" },
  { id: "digital-marketing", label: "Megaphone" },
  { id: "operations", label: "Truck" },
  { id: "accounts-finance", label: "Calculator" },
] as const;

const DEFAULT_WHY_JOIN_ITEMS: Row[] = [
  {
    icon: "growth",
    title: "Fast Growth",
    text: "Work with a rapidly growing travel and transportation company.",
  },
  {
    icon: "ideas",
    title: "Your Ideas Matter",
    text: "Bring your ideas to the table and help improve how India travels.",
  },
  {
    icon: "career",
    title: "Grow With Us",
    text: "Take ownership of your work and build skills that move your career forward.",
  },
  {
    icon: "team",
    title: "Great Team",
    text: "Collaborate with passionate people across technology, sales and operations.",
  },
];

const WHY_JOIN_ICON_OPTIONS = [
  { id: "growth", label: "Growth" },
  { id: "ideas", label: "Ideas" },
  { id: "career", label: "Career" },
  { id: "team", label: "Team" },
] as const;

const DEFAULT_HIRING_STEPS: Row[] = [
  {
    icon: "apply",
    title: "Apply",
    text: "Fill the form below or send your resume on WhatsApp.",
  },
  {
    icon: "screening",
    title: "Screening call",
    text: "A 10-minute call to understand your experience and expectations.",
  },
  {
    icon: "interview",
    title: "Interview",
    text: "Meet the team. Drivers also do a short road test.",
  },
  {
    icon: "offer",
    title: "Offer",
    text: "We share salary and joining details within 2 days.",
  },
  {
    icon: "onboarding",
    title: "Onboarding",
    text: "Documents, uniform and training in your first week.",
  },
];

const HIRING_STEP_ICON_OPTIONS = [
  { id: "apply", label: "Apply (paper plane)" },
  { id: "screening", label: "Screening call (phone)" },
  { id: "interview", label: "Interview (person)" },
  { id: "offer", label: "Offer (document)" },
  { id: "onboarding", label: "Onboarding (rocket)" },
] as const;

const HIRING_STEP_LABEL_OPTIONS = [
  { key: "stepLabel", label: "Step label", example: "Step" },
  { key: "stepOfLabel", label: "Step count separator", example: "of" },
  { key: "previousLabel", label: "Previous button", example: "Previous" },
  { key: "nextStepLabel", label: "Next button", example: "Next step" },
  { key: "startOverLabel", label: "Final button", example: "Start over" },
] as const;

const LIST_FIELDS: Record<string, string[]> = {
  milestones: ["year", "title", "description"],
  steps: ["title", "description"],
  hiringSteps: ["icon", "title", "text"],
  whyJoinItems: ["icon", "title", "text"],
  offices: ["city", "label", "address", "phone", "email", "hours", "mapUrl"],
  team: ["name", "role", "image"],
  logos: ["name", "logo", "logoAlt", "logoPublicId"],
  cities: ["name", "slug", "state", "image", "imageAlt"],
  phones: ["label", "value"],
  emails: ["label", "value"],
  contactOffices: ["location", "address"],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export default function AboutUsSectionEditor({
  sectionKey,
  value,
  onChange,
}: {
  sectionKey: string;
  value: SectionValue;
  onChange: (value: SectionValue) => void;
}) {
  const set = (key: string, next: unknown) =>
    onChange({ ...value, [key]: next });
  const setMany = (changes: SectionValue) =>
    onChange({ ...value, ...changes });
  const text = (key: string) =>
    typeof value[key] === "string" ? (value[key] as string) : "";

  const rows = (key: string, valueKey = key): Row[] => {
    const fields = LIST_FIELDS[key];
    if (!Array.isArray(value[valueKey]) || !fields) return [];

    return value[valueKey].filter(isRecord).map((item) =>
      Object.fromEntries(
        fields.map((field) => [
          field,
          typeof item[field] === "string" ? item[field] : "",
        ])
      )
    );
  };
  const savedWhyJoinRows = rows("whyJoinItems", "items");
  const whyJoinRows =
    savedWhyJoinRows.length > 0 ? savedWhyJoinRows : DEFAULT_WHY_JOIN_ITEMS;
  const savedHiringSteps = rows("hiringSteps", "steps");
  const hiringSteps =
    savedHiringSteps.length > 0 ? savedHiringSteps : DEFAULT_HIRING_STEPS;
  const savedDepartmentRows: CareerDepartmentRow[] = Array.isArray(value.departments)
    ? value.departments.filter(isRecord).map((item) => ({
        id: typeof item.id === "string" ? item.id : "",
        icon: typeof item.icon === "string" ? item.icon : "",
        title: typeof item.title === "string" ? item.title : "",
        description:
          typeof item.description === "string" ? item.description : "",
      }))
    : [];
  const departmentCardRows = DEFAULT_CAREER_DEPARTMENTS.map((department) => {
    const saved = savedDepartmentRows.find(
      (item) => item.id === department.id
    );
    const hasValidIcon = DEPARTMENT_ICON_OPTIONS.some(
      (option) => option.id === saved?.icon
    );
    return {
      ...department,
      icon: hasValidIcon ? saved?.icon || department.icon : department.icon,
      title: saved?.title.trim() || department.title,
      description: saved?.description.trim() || department.description,
    };
  });
  const updateDepartmentCard = (
    departmentId: string,
    field: "icon" | "title" | "description",
    next: string
  ) =>
    set(
      "departments",
      departmentCardRows.map((department) =>
        department.id === departmentId
          ? { ...department, [field]: next }
          : department
      )
    );
  const testimonialRows: TestimonialRow[] = Array.isArray(value.items)
    ? value.items.filter(isRecord).map((item) => ({
        id: typeof item.id === "string" ? item.id : "",
        name: typeof item.name === "string" ? item.name : "",
        location: typeof item.location === "string" ? item.location : "",
        category: typeof item.category === "string" ? item.category : "",
        rating:
          typeof item.rating === "number"
            ? item.rating
            : Number(item.rating) || 0,
        date: typeof item.date === "string" ? item.date : "",
        avatar: typeof item.avatar === "string" ? item.avatar : "",
        content: typeof item.content === "string" ? item.content : "",
        service: typeof item.service === "string" ? item.service : "",
      }))
    : [];

  const setRows = (key: string, next: Row[]) => set(key, next);
  const textField = (label: string, key: string, placeholder = "") => (
    <Field label={label}>
      <input
        type="text"
        value={text(key)}
        onChange={(event) => set(key, event.target.value)}
        className={inputCls}
        placeholder={placeholder}
      />
    </Field>
  );
  const textArea = (label: string, key: string, rows = 4) => (
    <Field label={label}>
      <textarea
        value={text(key)}
        onChange={(event) => set(key, event.target.value)}
        className={`${inputCls} min-h-[6rem] resize-y`}
        rows={rows}
      />
    </Field>
  );

  if (sectionKey === "hero") {
    return (
      <div className="space-y-5">
        <SectionHeader title="Hero content" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textArea("Description", "description")}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <ImageUpload
              label="Background image"
              scope="hero"
              value={text("backgroundImage") || null}
              publicId={text("backgroundImagePublicId") || null}
              onChange={(url, publicId) =>
                setMany({
                  backgroundImage: url || "",
                  backgroundImagePublicId: publicId || "",
                })
              }
            />
            {textField("Background image alt text", "backgroundImageAlt")}
          </div>
          <div className="space-y-3">
            <ImageUpload
              label="Vehicle image"
              scope="hero"
              value={text("vehiclesImage") || null}
              publicId={text("vehiclesImagePublicId") || null}
              onChange={(url, publicId) =>
                setMany({
                  vehiclesImage: url || "",
                  vehiclesImagePublicId: publicId || "",
                })
              }
            />
            {textField("Vehicle image alt text", "vehiclesImageAlt")}
          </div>
        </div>
      </div>
    );
  }

  if (sectionKey === "whyJoin") {
    return (
      <div className="space-y-5">
        <SectionHeader title="WhyJoin content" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textArea("Description", "description")}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <ImageUpload
              label="Center image"
              scope="about"
              value={text("image") || null}
              publicId={text("imagePublicId") || null}
              onChange={(url, publicId) =>
                setMany({
                  image: url || "",
                  imagePublicId: publicId || "",
                })
              }
              aspect="1 / 1"
            />
            {textField("Image alt text", "imageAlt")}
          </div>
          <div>
            <RichList<Row>
              label="Why Join cards"
              items={whyJoinRows}
              onChange={(items) => set("items", items)}
              emptyItem={{ icon: "growth", title: "", text: "" }}
              renderItem={(item, update) => (
                <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <Field label="Icon">
                    <select
                      value={item.icon || "growth"}
                      onChange={(event) =>
                        update({ ...item, icon: event.target.value })
                      }
                      className={inputCls}
                    >
                      {WHY_JOIN_ICON_OPTIONS.map((icon) => (
                        <option key={icon.id} value={icon.id}>
                          {icon.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Card title">
                    <input
                      value={item.title || ""}
                      onChange={(event) =>
                        update({ ...item, title: event.target.value })
                      }
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Card description">
                    <textarea
                      value={item.text || ""}
                      onChange={(event) =>
                        update({ ...item, text: event.target.value })
                      }
                      className={`${inputCls} min-h-[5rem] resize-y`}
                      rows={3}
                    />
                  </Field>
                </div>
              )}
            />
          </div>
        </div>
      </div>
    );
  }

  if (sectionKey === "perks") {
    return (
      <div className="space-y-5">
        <SectionHeader title="Careers page Perks" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textArea("Description", "description")}
        <div className="grid gap-4 sm:grid-cols-3">
          {textField("Desktop card hint", "hoverHint")}
          {textField("Card back eyebrow", "cardEyebrow")}
          {textField("Card action text", "cardLinkLabel")}
        </div>

        <SectionHeader
          title="Careers page department cards"
          hint="Edit the six cards shown on the Careers page. Their links stay connected to the matching role pages."
        />
        <div className="space-y-4">
          {departmentCardRows.map((department, index) => (
            <div
              key={department.id}
              className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-semibold text-slate-800">
                  {String(index + 1).padStart(2, "0")} · {department.title}
                </h4>
                <span className="font-mono text-[11px] text-slate-400">
                  {department.id}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Icon">
                  <select
                    value={department.icon}
                    onChange={(event) =>
                      updateDepartmentCard(
                        department.id,
                        "icon",
                        event.target.value
                      )
                    }
                    className={inputCls}
                  >
                    {DEPARTMENT_ICON_OPTIONS.map((icon) => (
                      <option key={icon.id} value={icon.id}>
                        {icon.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Card title">
                  <input
                    value={department.title}
                    onChange={(event) =>
                      updateDepartmentCard(
                        department.id,
                        "title",
                        event.target.value
                      )
                    }
                    className={inputCls}
                    placeholder={DEFAULT_CAREER_DEPARTMENTS[index].title}
                  />
                </Field>
              </div>
              <Field label="Card hover description">
                <textarea
                  value={department.description}
                  onChange={(event) =>
                    updateDepartmentCard(
                      department.id,
                      "description",
                      event.target.value
                    )
                  }
                  className={`${inputCls} min-h-[5rem] resize-y`}
                  rows={3}
                  placeholder={DEFAULT_CAREER_DEPARTMENTS[index].description}
                />
              </Field>
            </div>
          ))}
        </div>

      </div>
    );
  }

  if (sectionKey === "hiringProcess") {
    return (
      <div className="space-y-5">
        <SectionHeader title="HiringProcess content" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textArea("Description", "description")}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HIRING_STEP_LABEL_OPTIONS.map((field) =>
            textField(field.label, field.key, field.example)
          )}
        </div>
        <SectionHeader
          title="Hiring steps"
          hint="Edit each timeline label and the matching detail-card content."
        />
        <RichList<Row>
          label="Process steps"
          items={hiringSteps}
          onChange={(items) => set("steps", items)}
          emptyItem={{ icon: "apply", title: "", text: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <Field label="Step icon">
                <select
                  value={item.icon || "apply"}
                  onChange={(event) =>
                    update({ ...item, icon: event.target.value })
                  }
                  className={inputCls}
                >
                  {HIRING_STEP_ICON_OPTIONS.map((icon) => (
                    <option key={icon.id} value={icon.id}>
                      {icon.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Step title">
                <input
                  value={item.title || ""}
                  onChange={(event) =>
                    update({ ...item, title: event.target.value })
                  }
                  className={inputCls}
                  placeholder="e.g. Screening call"
                />
              </Field>
              <Field label="Step description">
                <textarea
                  value={item.text || ""}
                  onChange={(event) =>
                    update({ ...item, text: event.target.value })
                  }
                  className={`${inputCls} min-h-[5rem] resize-y`}
                  rows={3}
                  placeholder="Describe what happens during this step"
                />
              </Field>
            </div>
          )}
        />
      </div>
    );
  }

  if (sectionKey === "salesPage") {
    return (
      <CareerRoleSectionEditor
        value={value}
        onChange={onChange}
      />
    );
  }

  if (sectionKey === "itPage") {
    return (
      <CareerRoleSectionEditor
        value={value}
        onChange={onChange}
        rolePage="it"
      />
    );
  }

  if (sectionKey === "humanResourcesPage") {
    return (
      <CareerRoleSectionEditor
        value={value}
        onChange={onChange}
        rolePage="human-resources"
      />
    );
  }

  if (sectionKey === "digitalMarketingPage") {
    return (
      <CareerRoleSectionEditor
        value={value}
        onChange={onChange}
        rolePage="digital-marketing"
      />
    );
  }

  if (sectionKey === "operationsPage") {
    return (
      <CareerRoleSectionEditor
        value={value}
        onChange={onChange}
        rolePage="operations"
      />
    );
  }

  if (sectionKey === "accountsFinancePage") {
    return (
      <CareerRoleSectionEditor
        value={value}
        onChange={onChange}
        rolePage="accounts-finance"
      />
    );
  }

  if (sectionKey === "about") {
    return (
      <div className="space-y-5">
        <SectionHeader title="About content" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        <Field label="Paragraphs">
          <StringList
            items={Array.isArray(value.paragraphs) ? value.paragraphs.filter((item): item is string => typeof item === "string") : []}
            onChange={(items) => set("paragraphs", items)}
            placeholder="About Us paragraph"
          />
        </Field>
        <Field label="Highlights">
          <StringList
            items={Array.isArray(value.highlights) ? value.highlights.filter((item): item is string => typeof item === "string") : []}
            onChange={(items) => set("highlights", items)}
            placeholder="Highlight"
          />
        </Field>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <ImageUpload
              label="About image"
              scope="about"
              value={text("image") || null}
              publicId={text("imagePublicId") || null}
              onChange={(url, publicId) => {
                set("image", url || "");
                set("imagePublicId", publicId || "");
              }}
            />
            {textField("Image alt text", "imageAlt")}
          </div>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {textField("Badge value", "badgeValue")}
              {textField("Badge label", "badgeLabel")}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {textField("Button text", "ctaText")}
              {textField("Button link", "ctaHref")}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (sectionKey === "partnershipProgram") {
    return (
      <div className="space-y-5">
        <SectionHeader title="PartnershipProgram" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        <RichList<Row>
          label="Program steps"
          items={rows("steps")}
          onChange={(items) => setRows("steps", items)}
          emptyItem={{ title: "", description: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <Field label="Step title">
                <input
                  value={item.title || ""}
                  onChange={(event) =>
                    update({ ...item, title: event.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Step description">
                <textarea
                  value={item.description || ""}
                  onChange={(event) =>
                    update({ ...item, description: event.target.value })
                  }
                  className={`${inputCls} min-h-[5rem] resize-y`}
                  rows={2}
                />
              </Field>
            </div>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Stat value", "statValue")}
          {textField("Stat label", "statLabel")}
        </div>
        {textArea("Supporting paragraph", "paragraph")}
        {textField("Badge text", "badgeText")}
        <div className="grid gap-6 lg:grid-cols-2">
          <ImageUpload
            label="Program image"
            scope="about"
            value={text("image") || null}
            publicId={text("imagePublicId") || null}
            onChange={(url, publicId) =>
              setMany({
                image: url || "",
                imagePublicId: publicId || "",
              })
            }
          />
          {textField("Image alt text", "imageAlt")}
        </div>
      </div>
    );
  }

  if (sectionKey === "partnershipProgramContact") {
    return (
      <div className="space-y-5">
        <SectionHeader title="PartnershipProgramContact" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textArea("Description", "description")}
        <RichList<Row>
          label="Program steps"
          items={rows("steps")}
          onChange={(items) => setRows("steps", items)}
          emptyItem={{ title: "", description: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <Field label="Step title">
                <input
                  value={item.title || ""}
                  onChange={(event) =>
                    update({ ...item, title: event.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Step description">
                <textarea
                  value={item.description || ""}
                  onChange={(event) =>
                    update({ ...item, description: event.target.value })
                  }
                  className={`${inputCls} min-h-[5rem] resize-y`}
                  rows={2}
                />
              </Field>
            </div>
          )}
        />
      </div>
    );
  }

  if (sectionKey === "contactForm") {
    return (
      <div className="space-y-5">
        <SectionHeader title="ContactForm" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textField("Office heading", "officeHeading")}
        <RichList<Row>
          label="Phone numbers"
          items={rows("phones")}
          onChange={(items) => setRows("phones", items)}
          emptyItem={{ label: "", value: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <Field label="Label">
                <input
                  value={item.label || ""}
                  onChange={(event) =>
                    update({ ...item, label: event.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Phone number">
                <input
                  type="tel"
                  value={item.value || ""}
                  onChange={(event) =>
                    update({ ...item, value: event.target.value })
                  }
                  className={inputCls}
                />
              </Field>
            </div>
          )}
        />
        <RichList<Row>
          label="Email addresses"
          items={rows("emails")}
          onChange={(items) => setRows("emails", items)}
          emptyItem={{ label: "", value: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <Field label="Label">
                <input
                  value={item.label || ""}
                  onChange={(event) =>
                    update({ ...item, label: event.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Email address">
                <input
                  type="email"
                  value={item.value || ""}
                  onChange={(event) =>
                    update({ ...item, value: event.target.value })
                  }
                  className={inputCls}
                />
              </Field>
            </div>
          )}
        />
        <RichList<Row>
          label="Office addresses"
          items={rows("contactOffices", "offices")}
          onChange={(items) => setRows("offices", items)}
          emptyItem={{ location: "", address: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <Field label="Location">
                <input
                  value={item.location || ""}
                  onChange={(event) =>
                    update({ ...item, location: event.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Address">
                <textarea
                  value={item.address || ""}
                  onChange={(event) =>
                    update({ ...item, address: event.target.value })
                  }
                  className={`${inputCls} min-h-[5rem] resize-y`}
                  rows={2}
                />
              </Field>
            </div>
          )}
        />
      </div>
    );
  }

  if (sectionKey === "story") {
    return (
      <div className="space-y-5">
        <SectionHeader title="OurStory" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textArea("Introduction", "intro")}
        <RichList<Row>
          label="Story milestones"
          items={rows("milestones")}
          onChange={(items) => setRows("milestones", items)}
          emptyItem={{ year: "", title: "", description: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              {["year", "title", "description"].map((key) => (
                <Field key={key} label={key[0].toUpperCase() + key.slice(1)}>
                  <input
                    value={item[key] || ""}
                    onChange={(event) => update({ ...item, [key]: event.target.value })}
                    className={inputCls}
                  />
                </Field>
              ))}
            </div>
          )}
        />
      </div>
    );
  }

  if (sectionKey === "testimonials") {
    return (
      <div className="space-y-5">
        <SectionHeader title="TestimonialsSection" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textArea("Description", "description")}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Rating summary">
            <input
              type="number"
              min="0"
              max="5"
              step="0.1"
              value={
                typeof value.ratingValue === "number"
                  ? value.ratingValue
                  : typeof value.ratingValue === "string"
                    ? value.ratingValue
                    : 4.9
              }
              onChange={(event) =>
                set(
                  "ratingValue",
                  event.target.value === "" ? "" : Number(event.target.value)
                )
              }
              className={inputCls}
            />
          </Field>
          {textField("Rating label", "ratingLabel")}
        </div>
        <RichList<TestimonialRow>
          label="Customer reviews"
          items={testimonialRows}
          onChange={(items) => set("items", items)}
          emptyItem={{
            id: "",
            name: "",
            location: "",
            category: "",
            rating: 5,
            date: "",
            avatar: "",
            content: "",
            service: "",
          }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              {(["name", "location", "category", "date", "service"] as const).map(
                (key) => (
                  <Field key={key} label={key[0].toUpperCase() + key.slice(1)}>
                    <input
                      value={item[key]}
                      onChange={(event) =>
                        update({ ...item, [key]: event.target.value })
                      }
                      className={inputCls}
                    />
                  </Field>
                )
              )}
              <Field label="Rating (0–5)">
                <input
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  value={item.rating}
                  onChange={(event) =>
                    update({
                      ...item,
                      rating:
                        event.target.value === ""
                          ? 0
                          : Number(event.target.value),
                    })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Avatar image URL">
                <input
                  type="url"
                  value={item.avatar}
                  onChange={(event) =>
                    update({ ...item, avatar: event.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Review">
                  <textarea
                    value={item.content}
                    onChange={(event) =>
                      update({ ...item, content: event.target.value })
                    }
                    className={`${inputCls} min-h-[6rem] resize-y`}
                    rows={3}
                  />
                </Field>
              </div>
            </div>
          )}
        />
      </div>
    );
  }

  if (sectionKey === "officesTeam") {
    return (
      <div className="space-y-6">
        <SectionHeader title="OfficesTeam" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textArea("Introduction", "intro")}
        <RichList<Row>
          label="Offices"
          items={rows("offices")}
          onChange={(items) => setRows("offices", items)}
          emptyItem={{ city: "", label: "", address: "", phone: "", email: "", hours: "", mapUrl: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              {["city", "label", "address", "phone", "email", "hours", "mapUrl"].map((key) => (
                <Field key={key} label={key === "mapUrl" ? "Map URL" : key[0].toUpperCase() + key.slice(1)}>
                  <input
                    value={item[key] || ""}
                    onChange={(event) => update({ ...item, [key]: event.target.value })}
                    className={inputCls}
                  />
                </Field>
              ))}
            </div>
          )}
        />
        {textField("Team heading", "teamTitle")}
        <RichList<Row>
          label="Team members"
          items={rows("team")}
          onChange={(items) => setRows("team", items)}
          emptyItem={{ name: "", role: "", image: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              {["name", "role"].map((key) => (
                <Field key={key} label={key[0].toUpperCase() + key.slice(1)}>
                  <input
                    value={item[key] || ""}
                    onChange={(event) => update({ ...item, [key]: event.target.value })}
                    className={inputCls}
                  />
                </Field>
              ))}
              <ImageUpload
                label="Team member image"
                scope="about"
                value={item.image || null}
                onChange={(url) => update({ ...item, image: url || "" })}
              />
            </div>
          )}
        />
      </div>
    );
  }

  if (sectionKey === "partners") {
    return (
      <div className="space-y-5">
        <SectionHeader title="OurTrustedPartner" />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textField("Subtitle", "subtitle")}
        {textArea("Description", "description")}
        <RichList<Row>
          label="Partner logos"
          items={rows("logos")}
          onChange={(items) => setRows("logos", items)}
          emptyItem={{ name: "", logo: "", logoAlt: "", logoPublicId: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <Field label="Partner name">
                <input
                  value={item.name || ""}
                  onChange={(event) => update({ ...item, name: event.target.value })}
                  className={inputCls}
                />
              </Field>
              <ImageUpload
                label="Partner logo"
                scope="partner"
                value={item.logo || null}
                publicId={item.logoPublicId || null}
                onChange={(url, publicId) =>
                  update({ ...item, logo: url || "", logoPublicId: publicId || "" })
                }
              />
              <Field label="Logo alt text">
                <input
                  value={item.logoAlt || ""}
                  onChange={(event) => update({ ...item, logoAlt: event.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>
          )}
        />
      </div>
    );
  }

  if (sectionKey === "network" || sectionKey === "vehicleRental") {
    return (
      <div className="space-y-5">
        <SectionHeader
          title={
            sectionKey === "vehicleRental"
              ? "VehicleRentalServiceInIndia"
              : "DelhiVehicleRentalServiceInIndia"
          }
        />
        {textField("Eyebrow", "eyebrow")}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("Title", "title")}
          {textField("Title highlight", "titleHighlight")}
        </div>
        {textField("Subtitle", "subtitle")}
        {textArea("Description", "description")}
        <RichList<Row>
          label="Network cities"
          items={rows("cities")}
          onChange={(items) => setRows("cities", items)}
          emptyItem={{ name: "", slug: "", state: "", image: "", imageAlt: "" }}
          renderItem={(item, update) => (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              {["name", "slug", "state"].map((key) => (
                <Field key={key} label={key[0].toUpperCase() + key.slice(1)}>
                  <input
                    value={item[key] || ""}
                    onChange={(event) => update({ ...item, [key]: event.target.value })}
                    className={inputCls}
                  />
                </Field>
              ))}
              <ImageUpload
                label="City image"
                scope="about"
                value={item.image || null}
                onChange={(url) => update({ ...item, image: url || "" })}
              />
              <Field label="Image alt text">
                <input
                  value={item.imageAlt || ""}
                  onChange={(event) => update({ ...item, imageAlt: event.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>
          )}
        />
      </div>
    );
  }

  return <p className="text-sm text-slate-500">Choose a page section to edit.</p>;
}
