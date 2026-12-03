"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  MdOutlineContactSupport,
  MdOutlineSearch,
} from "react-icons/md";
import { fetcher } from "@/lib/swr-config";
import { useAuth } from "@/app/context/AuthContext";
import { WEBSITE_CONTACT_INQUIRIES_PERMISSION } from "@/lib/website-page-permissions";

interface City {
  id: number;
  name: string;
}

interface CitiesResponse {
  cities: City[];
}

interface ContactInquiry {
  id: number;
  city_id: number;
  city_name: string;
  name: string;
  phone_number: string;
  email: string;
  location: string;
  source: string;
  message: string;
  created_at: string;
}

interface ContactInquiriesResponse {
  inquiries: ContactInquiry[];
  total: number;
}

const INQUIRIES_PER_PAGE = 20;

export default function ContactInquiriesPage() {
  const { user, hasCityPermission } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [cityId, setCityId] = useState("");

  const {
    data: citiesData,
    error: citiesError,
    isLoading: citiesLoading,
  } = useSWR<CitiesResponse>("/api/admin/cities?active=true", fetcher);

  const isAdmin = user?.roles.includes("admin") ?? false;
  const assignedCityIds = new Set(
    user?.city_ids ?? user?.cities?.map((city) => city.id) ?? []
  );
  const availableCities = (citiesData?.cities ?? []).filter(
    (city) =>
      (isAdmin || assignedCityIds.has(city.id)) &&
      hasCityPermission(WEBSITE_CONTACT_INQUIRIES_PERMISSION, city.id)
  );
  const selectedCity =
    availableCities.find((city) => String(city.id) === cityId) ??
    availableCities[0];
  const selectedCityId = selectedCity ? String(selectedCity.id) : "";

  const query = new URLSearchParams({
    city_id: selectedCityId,
    limit: String(INQUIRIES_PER_PAGE),
    offset: String((page - 1) * INQUIRIES_PER_PAGE),
  });
  if (search.trim()) query.set("search", search.trim());

  const {
    data,
    error,
    isLoading,
  } = useSWR<ContactInquiriesResponse>(
    selectedCityId
      ? `/api/admin/website/contact-inquiries?${query.toString()}`
      : null,
    fetcher
  );

  const inquiries = data?.inquiries ?? [];
  const totalPages = Math.ceil((data?.total ?? 0) / INQUIRIES_PER_PAGE);

  return (
    <div className="p-6 md:p-8">
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50">
          <MdOutlineContactSupport className="h-6 w-6 text-teal-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Contact Inquiries
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review messages submitted through the Urban Cruise contact form.
          </p>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="contact-inquiries-city">
            Filter contact inquiries by city
          </label>
          <select
            id="contact-inquiries-city"
            value={selectedCityId}
            onChange={(event) => {
              setCityId(event.target.value);
              setPage(1);
            }}
            disabled={citiesLoading || availableCities.length === 0}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 sm:max-w-xs"
          >
            {availableCities.map((city) => (
              <option key={city.id} value={city.id}>
                {city.name}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:max-w-sm sm:flex-1">
            <MdOutlineSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              maxLength={120}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search inquiries"
              aria-label="Search contact inquiries"
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>
        </div>
        <p className="text-sm text-slate-500">
          {isLoading ? "Loading inquiries..." : `${data?.total ?? 0} inquiries`}
        </p>
      </div>

      {(citiesError || error) && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {citiesError instanceof Error
            ? citiesError.message
            : error instanceof Error
              ? error.message
              : "Could not load contact inquiries."}
        </p>
      )}

      {!citiesLoading && !citiesError && availableCities.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">
          No city is assigned to your Contact Inquiries permission.
        </p>
      )}

      {selectedCity && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Submitted</th>
                  <th scope="col" className="px-4 py-3">Name</th>
                  <th scope="col" className="px-4 py-3">Contact details</th>
                  <th scope="col" className="px-4 py-3">Location</th>
                  <th scope="col" className="px-4 py-3">Source</th>
                  <th scope="col" className="px-4 py-3">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inquiries.map((inquiry) => (
                  <tr key={inquiry.id} className="align-top text-slate-700">
                    <td className="whitespace-nowrap px-4 py-4 text-slate-500">
                      {new Date(inquiry.created_at).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-medium text-slate-900">
                      {inquiry.name}
                    </td>
                    <td className="min-w-52 px-4 py-4">
                      <a
                        href={`tel:${inquiry.phone_number}`}
                        className="block text-teal-700 hover:underline"
                      >
                        {inquiry.phone_number}
                      </a>
                      <a
                        href={`mailto:${inquiry.email}`}
                        className="mt-1 block text-slate-500 hover:text-teal-700 hover:underline"
                      >
                        {inquiry.email}
                      </a>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      {inquiry.location}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      {inquiry.source}
                    </td>
                    <td className="min-w-64 max-w-lg px-4 py-4">
                      <details>
                        <summary className="cursor-pointer text-teal-700 hover:underline">
                          Read message
                        </summary>
                        <p className="mt-2 whitespace-pre-wrap break-words text-slate-600">
                          {inquiry.message}
                        </p>
                      </details>
                    </td>
                  </tr>
                ))}
                {!isLoading && inquiries.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      {search.trim()
                        ? "No inquiries match your search."
                        : "No contact inquiries have been submitted for this city yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
            <p className="text-sm text-slate-500">
              Page {page} of {Math.max(1, totalPages)}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages || totalPages === 0}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
