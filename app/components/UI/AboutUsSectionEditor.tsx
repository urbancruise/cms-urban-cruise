"use client";

import ImageUpload from "./ImageUpload";
import {
  Field,
  inputCls,
  RichList,
  SectionHeader,
  StringList,
} from "./SectionEditors";

type SectionValue = Record<string, unknown>;
type Row = Record<string, string>;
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

const LIST_FIELDS: Record<string, string[]> = {
  milestones: ["year", "title", "description"],
  steps: ["title", "description"],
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
