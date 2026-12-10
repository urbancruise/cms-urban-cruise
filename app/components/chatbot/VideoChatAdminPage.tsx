"use client";

import { useState } from "react";
import useSWR from "swr";
import { MdOutlineClose, MdOutlineRefresh } from "react-icons/md";
import { api } from "@/lib/api";
import { fetcher } from "@/lib/swr-config";
import VideoCallStage from "@/app/components/chatbot/VideoCallStage";
import { useAuth } from "@/app/context/AuthContext";

interface VideoCall {
  roomId: string;
  sessionId: number;
  locationSlug: string;
  status: "waiting" | "active" | "ended";
  createdAt: string;
  lastMessage: string | null;
}

interface ScheduledVideoCall {
  sessionId: number;
  locationSlug: string;
  name: string;
  email: string;
  phone: string;
  scheduledAt: string;
  timeZone: string;
}

interface ActiveVideoCall extends VideoCall {
  ticket: string;
  participantId: string;
}

interface VideoCallMessage {
  id: string;
  author: "user" | "agent";
  text: string;
  createdAt: string;
}

const buttonClass = "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

export default function VideoChatAdminPage() {
  const { hasPermission } = useAuth();
  const [activeVideoCall, setActiveVideoCall] = useState<ActiveVideoCall | null>(null);
  const [videoTranscriptRoomId, setVideoTranscriptRoomId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [showAllScheduled, setShowAllScheduled] = useState(false);

  const {
    data: videoCallData,
    error: videoCallsError,
    mutate: refreshVideoCalls,
  } = useSWR<{ calls: VideoCall[]; scheduledCalls: ScheduledVideoCall[] }>(
    hasPermission("chatbot.video.view")
      ? "/api/admin/chatbot/video-calls"
      : null,
    fetcher,
    { refreshInterval: 5000 },
  );
  const { data: videoTranscriptData, error: videoTranscriptError } = useSWR<{
    messages: VideoCallMessage[];
  }>(
    videoTranscriptRoomId
      ? `/api/admin/chatbot/video-calls/${encodeURIComponent(videoTranscriptRoomId)}/messages`
      : null,
    fetcher,
  );
  const calls = videoCallData?.calls ?? [];
  const liveCalls = calls
    .filter((call) => call.status !== "ended")
    .sort((a, b) => Number(b.status === "waiting") - Number(a.status === "waiting"));
  const endedCalls = calls.filter((call) => call.status === "ended");
  const waitingCount = liveCalls.filter((call) => call.status === "waiting").length;
  const activeCount = liveCalls.filter((call) => call.status === "active").length;
  const scheduledCount = videoCallData?.scheduledCalls.length ?? 0;
  const visibleScheduledCalls = showAllScheduled
    ? videoCallData?.scheduledCalls ?? []
    : (videoCallData?.scheduledCalls ?? []).slice(0, 4);

  if (!hasPermission("chatbot.video.view")) {
    return (
      <div className="p-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          You do not have permission to view Video Chat.
        </div>
      </div>
    );
  }

  async function acceptVideoCall(call: VideoCall) {
    try {
      const { ticket, participantId } = await api<{ ticket: string; participantId: string }>(
        `/api/admin/chatbot/video-calls/${encodeURIComponent(call.roomId)}/ticket`,
        { method: "POST", body: {} },
      );
      setActiveVideoCall({ ...call, ticket, participantId });
      await refreshVideoCalls();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not join this video call.");
      await refreshVideoCalls();
    }
  }

  return (
    <div className="min-h-full bg-slate-50 p-4 sm:p-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-slate-900 via-teal-900 to-teal-700 p-5 text-white shadow-sm sm:p-7">
        <div className="max-w-2xl">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">Customer support</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Video Chat</h1>
          <p className="mt-2 text-sm leading-6 text-teal-50/90">
            Manage live and scheduled video calls, separately from 24×7 Chat.
          </p>
        </div>
        <button
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => void refreshVideoCalls()}
        >
          <MdOutlineRefresh className="h-4 w-4" /> Refresh calls
        </button>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Waiting to join" value={videoCallData ? waitingCount : "—"} accent="text-amber-700" />
        <MetricCard label="In progress" value={videoCallData ? activeCount : "—"} accent="text-emerald-700" />
        <MetricCard label="Scheduled" value={videoCallData ? scheduledCount : "—"} accent="text-sky-700" />
        <MetricCard label="Recent history" value={videoCallData ? endedCalls.length : "—"} accent="text-slate-700" />
      </section>

      {notice && (
        <div role="status" className="mb-4 flex items-center justify-between rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
          <span>{notice}</span>
          <button aria-label="Dismiss message" onClick={() => setNotice("")}><MdOutlineClose /></button>
        </div>
      )}
      {videoCallsError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Video-call data could not be loaded: {videoCallsError.message}
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <SectionHeading
            title="Live calls"
            description="Waiting and in-progress customer calls."
            count={videoCallData ? liveCalls.length : null}
          />
          {!videoCallData && !videoCallsError ? (
            <PanelMessage>Loading live calls...</PanelMessage>
          ) : liveCalls.length ? (
            <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {liveCalls.map((call) => (
                <VideoCallCard key={call.roomId} call={call} onJoin={() => void acceptVideoCall(call)} />
              ))}
            </div>
          ) : (
            <PanelMessage>No live calls are waiting right now.</PanelMessage>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <SectionHeading
            title="Scheduled calls"
            description="Upcoming customer appointments."
            count={videoCallData ? scheduledCount : null}
          />
          {!videoCallData && !videoCallsError ? (
            <PanelMessage>Loading scheduled calls...</PanelMessage>
          ) : videoCallData?.scheduledCalls.length ? (
            <>
              <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                {visibleScheduledCalls.map((call) => (
                  <article key={call.sessionId} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-colors hover:border-sky-200 hover:bg-sky-50/40">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-slate-900">{call.name}</h3>
                        <p className="mt-1 text-sm font-medium text-sky-800">{formatScheduledDate(call.scheduledAt, call.timeZone)}</p>
                        <p className="mt-1 text-xs text-slate-500">{formatLocation(call.locationSlug)}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-semibold text-sky-800">Scheduled</span>
                    </div>
                    <div className="mt-4 space-y-1 border-t border-slate-200 pt-3 text-xs text-slate-600">
                      <p className="break-all">{call.email}</p>
                      <p>{call.phone}</p>
                    </div>
                  </article>
                ))}
              </div>
              {scheduledCount > 4 && (
                <div className="border-t border-slate-100 px-4 py-3 text-center">
                  <button
                    type="button"
                    className="rounded-lg px-4 py-2 text-sm font-semibold text-teal-700 transition-colors hover:bg-teal-50"
                    aria-expanded={showAllScheduled}
                    onClick={() => setShowAllScheduled((showAll) => !showAll)}
                  >
                    {showAllScheduled ? "Show fewer calls" : `Show ${scheduledCount - 4} more calls`}
                  </button>
                </div>
              )}
            </>
          ) : (
            <PanelMessage>No upcoming calls are scheduled.</PanelMessage>
          )}
        </section>
      </div>

      {videoCallData && endedCalls.length > 0 && (
        <details className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <div>
              <h2 className="font-semibold text-slate-900">Recent call history</h2>
              <p className="mt-1 text-sm text-slate-500">Ended calls and saved transcripts.</p>
            </div>
            <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{endedCalls.length}</span>
          </summary>
          <div className="grid max-h-[560px] gap-3 overflow-y-auto border-t border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-2 2xl:grid-cols-3">
            {endedCalls.map((call) => (
              <VideoCallCard
                key={call.roomId}
                call={call}
                onViewTranscript={() => setVideoTranscriptRoomId(call.roomId)}
              />
            ))}
          </div>
        </details>
      )}

      {videoTranscriptRoomId && (
        <div role="dialog" aria-modal="true" aria-labelledby="video-transcript-title" className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4">
          <section className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="video-transcript-title" className="font-semibold text-slate-900">Video-call transcript</h2>
                <p className="mt-1 text-xs text-slate-500">Saved for up to 90 days.</p>
              </div>
              <button type="button" aria-label="Close transcript" className={secondaryButtonClass} onClick={() => setVideoTranscriptRoomId(null)}>
                <MdOutlineClose />
              </button>
            </header>
            <div className="space-y-3 overflow-y-auto p-5">
              {videoTranscriptError && <p role="alert" className="text-sm text-red-700">{videoTranscriptError.message}</p>}
              {!videoTranscriptError && !videoTranscriptData && <p className="text-sm text-slate-500">Loading transcript...</p>}
              {videoTranscriptData?.messages.map((message) => (
                <article key={message.id} className="rounded-lg bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-teal-800">{message.author === "agent" ? "Agent" : "Customer / guest"}</span>
                    <time className="text-slate-400">{formatDate(message.createdAt)}</time>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{message.text}</p>
                </article>
              ))}
              {videoTranscriptData?.messages.length === 0 && <p className="text-sm text-slate-500">No chat messages were sent during this call.</p>}
            </div>
          </section>
        </div>
      )}

      {activeVideoCall && (
        <div className="fixed inset-0 z-[100] bg-slate-950 p-2 sm:p-5">
          <VideoCallStage
            ticket={activeVideoCall.ticket}
            participantId={activeVideoCall.participantId}
            roomId={activeVideoCall.roomId}
            role="agent"
            apiBase="/api/admin/chatbot/video-calls"
            allowInvites
            onEnd={() => {
              setActiveVideoCall(null);
              void refreshVideoCalls();
            }}
          />
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value, accent }: { label: string; value: number | string; accent: string }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold tracking-tight ${accent}`}>{value}</p>
    </article>
  );
}

function SectionHeading({ title, description, count }: { title: string; description: string; count: number | null }) {
  return (
    <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      {count !== null && <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{count}</span>}
    </header>
  );
}

function PanelMessage({ children }: { children: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center px-5 py-8 text-center">
      <p className="max-w-xs text-sm leading-6 text-slate-500">{children}</p>
    </div>
  );
}

function VideoCallCard({
  call,
  onJoin,
  onViewTranscript,
}: {
  call: VideoCall;
  onJoin?: () => void;
  onViewTranscript?: () => void;
}) {
  const isEnded = call.status === "ended";
  return (
    <article className="group rounded-xl border border-slate-200 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">Video call · {formatLocation(call.locationSlug)}</h3>
          <p className="mt-1 text-xs text-slate-500">
            Chat #{call.sessionId} <span aria-hidden="true">·</span> {formatDate(call.createdAt)}
          </p>
        </div>
        <CallStatusBadge status={call.status} />
      </div>
      {call.lastMessage && (
        <p className="mt-3 line-clamp-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          {call.lastMessage}
        </p>
      )}
      <button
        type="button"
        className={`${isEnded ? secondaryButtonClass : buttonClass} mt-4 w-full sm:w-auto`}
        onClick={isEnded ? onViewTranscript : onJoin}
      >
        {isEnded ? "View transcript" : call.status === "waiting" ? "Accept call" : "Join call"}
      </button>
    </article>
  );
}

function CallStatusBadge({ status }: { status: VideoCall["status"] }) {
  const style = status === "waiting"
    ? "bg-amber-50 text-amber-700"
    : status === "active"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-slate-100 text-slate-500";
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${style}`}>{status}</span>;
}

function formatLocation(slug: string) {
  return slug === "global" ? "Global" : slug.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function formatScheduledDate(value: string, timeZone: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
