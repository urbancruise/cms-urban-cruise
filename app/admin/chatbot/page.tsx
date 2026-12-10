"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { io } from "socket.io-client";
import { api } from "@/lib/api";
import { fetcher } from "@/lib/swr-config";
import { useAuth } from "@/app/context/AuthContext";
import {
  MdOutlineAdd,
  MdOutlineChat,
  MdOutlineClose,
  MdOutlineDelete,
  MdOutlineEdit,
  MdOutlinePeople,
  MdOutlineQuestionAnswer,
  MdOutlineRefresh,
  MdOutlineSchedule,
  MdOutlineSend,
  MdOutlineSettings,
} from "react-icons/md";

type Tab = "inbox" | "faqs" | "agents" | "settings";
type Status = "draft" | "published" | "archived";

interface Overview {
  publishedFaqs: number;
  draftFaqs: number;
  waitingConversations: number;
  activeConversations: number;
  activeAgents: number;
  serviceModeOverride: string | null;
}

interface Category {
  id: number;
  slug: string;
  displayNameEn: string;
  displayNameHi: string;
  sortOrder: number;
  status: Status;
  faqCount: number;
}

interface Faq {
  id: number;
  categoryId: number;
  locationSlugs: string[];
  canEdit: boolean;
  categorySlug: string;
  categoryNameEn: string;
  categoryNameHi: string;
  categoryStatus: Status;
  languageCode: "en" | "hi";
  question: string;
  answer: string;
  status: Status;
  needsApproval: boolean;
  updatedAt: string;
  keywords: string[];
}

interface Conversation {
  id: number;
  locationSlug: string;
  type: "faq" | "agent_chat";
  status: "automated" | "waiting" | "active" | "closed";
  assignedAgentName: string | null;
  lastMessage: string | null;
  lastMessageType: "user" | "assistant" | "agent" | null;
  lastActivityAt: string;
}

interface ChatMessage {
  id: string;
  author: "user" | "assistant" | "agent";
  text: string;
  createdAt: string;
}

interface Agent {
  id: number;
  username: string;
  email: string;
  displayName: string;
  isActive: boolean;
  openConversations: number;
}

interface ChatbotAgent {
  id: number;
  username: string;
  displayName: string;
  locationSlug: string | null;
  isActive: boolean;
}

interface ChatbotLocation {
  slug: string;
  name: string;
}

interface BusinessDay {
  weekday: number;
  dayStart: string | null;
  dayEnd: string | null;
  isOpen: boolean;
}

interface Holiday {
  holidayDate: string;
  label: string;
  modeOverride: "day" | "night" | "closed";
  dayStart: string | null;
  dayEnd: string | null;
  isActive: boolean;
}

const tabs: { id: Tab; label: string; icon: typeof MdOutlineChat }[] = [
  { id: "inbox", label: "Live inbox", icon: MdOutlineChat },
  { id: "faqs", label: "FAQs", icon: MdOutlineQuestionAnswer },
  { id: "agents", label: "Agents", icon: MdOutlinePeople },
  { id: "settings", label: "Schedule & holidays", icon: MdOutlineSchedule },
];

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const FAQS_PER_PAGE = 10;
const inputClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

export default function ChatbotAdminPage() {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState<Tab>("inbox");
  const [notice, setNotice] = useState("");
  const [selectedConversation, setSelectedConversation] = useState<number | null>(null);
  const [location, setLocation] = useState("all");
  const [conversationStatus, setConversationStatus] = useState("all");
  const [reply, setReply] = useState("");
  const [savingReply, setSavingReply] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const { data: overview, error: overviewError, mutate: refreshOverview } = useSWR<Overview>("/api/admin/chatbot/overview", fetcher, {
    refreshInterval: 15000,
  });
  const { data: categoryData, error: categoriesError, mutate: refreshCategories } = useSWR<{ categories: Category[] }>(
    "/api/admin/chatbot/faq-categories",
    fetcher,
  );
  const { data: faqData, error: faqsError, mutate: refreshFaqs } = useSWR<{ faqs: Faq[] }>(
    "/api/admin/chatbot/faqs",
    fetcher,
  );
  const conversationsKey = useMemo(() => {
    const query = new URLSearchParams({ status: conversationStatus, location });
    return `/api/admin/chatbot/conversations?${query}`;
  }, [conversationStatus, location]);
  const { data: conversationsData, error: conversationsError, mutate: refreshConversations } = useSWR<{
    conversations: Conversation[];
    locationCounts: { locationSlug: string; count: number }[];
    statusCounts: Record<string, number>;
  }>(conversationsKey, fetcher, { refreshInterval: realtimeConnected ? 30000 : 8000 });
  const { data: threadData, error: threadError, mutate: refreshThread } = useSWR<{
    messages: ChatMessage[];
    status: string;
  }>(
    selectedConversation === null ? null : `/api/admin/chatbot/conversations/${selectedConversation}`,
    fetcher,
    { refreshInterval: realtimeConnected ? 30000 : 5000 },
  );
  const { data: agentData, error: agentsError, mutate: refreshAgents } = useSWR<{
    agents: Agent[];
    chatbotAgents: ChatbotAgent[];
    locations: ChatbotLocation[];
    canAssignAgentCities: boolean;
  }>(
    "/api/admin/chatbot/agents",
    fetcher,
  );
  const { data: settingsData, error: settingsError, mutate: refreshSettings } = useSWR<{
    weeklyHours: BusinessDay[];
    serviceModeOverride: "auto" | "day" | "night";
    timezone: string;
  }>("/api/admin/chatbot/settings", fetcher);
  const { data: holidayData, error: holidaysError, mutate: refreshHolidays } = useSWR<{ holidays: Holiday[] }>(
    "/api/admin/chatbot/holidays",
    fetcher,
  );
  const categories = categoryData?.categories ?? [];
  const faqs = faqData?.faqs ?? [];
  const conversations = conversationsData?.conversations ?? [];
  const activeConversation = conversations.find((conversation) => conversation.id === selectedConversation);
  const visibleTabs = hasPermission("chatbot.chat.view")
    ? tabs
    : [];
  const loadErrors = [
    ["Overview", overviewError],
    ["FAQ categories", categoriesError],
    ["FAQs", faqsError],
    ["Conversations", conversationsError],
    ["Selected conversation", threadError],
    ["Agent roster", agentsError],
    ["Business hours", settingsError],
    ["Holiday settings", holidaysError],
  ].filter((entry): entry is [string, Error] => entry[1] instanceof Error);

  const selectedConversationRef = useRef(selectedConversation);
  const refreshActionsRef = useRef({ refreshConversations, refreshOverview, refreshThread });

  useEffect(() => {
    selectedConversationRef.current = selectedConversation;
  }, [selectedConversation]);

  useEffect(() => {
    refreshActionsRef.current = { refreshConversations, refreshOverview, refreshThread };
  }, [refreshConversations, refreshOverview, refreshThread]);

  useEffect(() => {
    const realtimeUrl = process.env.NEXT_PUBLIC_CHAT_REALTIME_URL;
    if (!realtimeUrl) return;

    const socket = io(realtimeUrl, {
      auth: (callback) => {
        void api<{ ticket: string }>("/api/admin/chatbot/realtime-token")
          .then(({ ticket }) => callback({ cmsTicket: ticket }))
          .catch((error: unknown) => {
            console.error("Could not obtain chatbot realtime ticket.", error);
            callback({});
          });
      },
      reconnection: true,
      timeout: 5000,
    });
    socketRef.current = socket;
    socket.on("connect", () => {
      setRealtimeConnected(true);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    });
    socket.on("disconnect", () => setRealtimeConnected(false));
    socket.on("connect_error", () => setRealtimeConnected(false));
    socket.on("realtime:reauthenticate", () => {
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = window.setTimeout(() => {
        socket.connect();
        reconnectTimerRef.current = null;
      }, 5000);
    });
    socket.on("conversation:updated", (event: unknown) => {
      const sessionId = getEventSessionId(event);
      void refreshActionsRef.current.refreshConversations();
      void refreshActionsRef.current.refreshOverview();
      if (sessionId !== null && sessionId === selectedConversationRef.current) {
        void refreshActionsRef.current.refreshThread();
      }
    });
    socket.on("agent:message", (event: unknown) => {
      const sessionId = getEventSessionId(event);
      if (sessionId === null || sessionId !== selectedConversationRef.current) return;
      void refreshActionsRef.current.refreshThread();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };
  }, []);

  async function refreshAll() {
    await Promise.all([
      refreshOverview(),
      refreshCategories(),
      refreshFaqs(),
      refreshConversations(),
      refreshAgents(),
      refreshSettings(),
      refreshHolidays(),
      selectedConversation === null ? Promise.resolve() : refreshThread(),
    ]);
  }

  async function sendReply(event: React.FormEvent) {
    event.preventDefault();
    if (selectedConversation === null || !reply.trim()) return;
    setSavingReply(true);
    setNotice("");
    try {
      await api(`/api/admin/chatbot/conversations/${selectedConversation}`, {
        method: "POST",
        body: { text: reply },
      });
      setReply("");
      socketRef.current?.emit("agent:typing", { sessionId: selectedConversation, typing: false });
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      await Promise.all([refreshThread(), refreshConversations(), refreshOverview()]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not send reply.");
    } finally {
      setSavingReply(false);
    }
  }

  async function closeConversation() {
    if (selectedConversation === null) return;
    try {
      await api(`/api/admin/chatbot/conversations/${selectedConversation}`, { method: "PATCH" });
      setConversationStatus("closed");
      await Promise.all([refreshThread(), refreshOverview()]);
      setNotice("Conversation closed and moved to Closed.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not close conversation.");
    }
  }

  function updateReply(value: string) {
    setReply(value);
    if (selectedConversation === null) return;
    const typing = Boolean(value.trim());
    socketRef.current?.emit("agent:typing", { sessionId: selectedConversation, typing });
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    if (typing) {
      const sessionId = selectedConversation;
      typingTimerRef.current = window.setTimeout(() => {
        socketRef.current?.emit("agent:typing", { sessionId, typing: false });
        typingTimerRef.current = null;
      }, 1800);
    } else {
      typingTimerRef.current = null;
    }
  }

  return (
    <div className="min-h-full bg-slate-50 p-4 sm:p-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Customer support</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">24×7 Chat</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Manage live customer conversations, FAQ answers, agent access, and service hours.
          </p>
          <p
            className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
              realtimeConnected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
            }`}
            role="status"
            aria-live="polite"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${realtimeConnected ? "bg-emerald-500" : "bg-amber-500"}`} />
            {realtimeConnected ? "Live updates connected." : "Live updates disconnected; automatic refresh is active."}
          </p>
        </div>
        <button className={`${secondaryButtonClass} min-h-10`} onClick={() => void refreshAll()}>
          <MdOutlineRefresh className="h-4 w-4" /> Refresh
        </button>
      </header>

      {notice && (
        <div role="status" className="mb-4 flex items-center justify-between rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
          <span>{notice}</span>
          <button aria-label="Dismiss message" onClick={() => setNotice("")}><MdOutlineClose /></button>
        </div>
      )}
      {loadErrors.length > 0 && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p className="font-semibold">Some chatbot data could not be loaded.</p>
          <ul className="mt-1 list-inside list-disc">
            {loadErrors.map(([label, error]) => <li key={label}>{label}: {error.message}</li>)}
          </ul>
        </div>
      )}

      <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
        <SummaryCard label="Waiting" value={conversationsData?.statusCounts.waiting ?? overview?.waitingConversations ?? 0} emphasis="text-amber-700" />
        <SummaryCard label="Active chats" value={conversationsData?.statusCounts.active ?? overview?.activeConversations ?? 0} />
        <SummaryCard label="Published FAQs" value={overview?.publishedFaqs ?? 0} />
        <SummaryCard label="Draft FAQs" value={overview?.draftFaqs ?? 0} />
        <SummaryCard label="Active agents" value={overview?.activeAgents ?? 0} className="col-span-2 md:col-span-1" />
      </section>

      <nav className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-2 sm:flex sm:gap-1 sm:overflow-x-auto sm:p-1" aria-label="Chatbot sections">
        {visibleTabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`inline-flex min-h-11 min-w-0 items-center justify-start gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors sm:shrink-0 sm:px-4 ${
              tab === id ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-50"
            }`}
            onClick={() => setTab(id)}
          >
            <Icon className="h-4 w-4 shrink-0" /> <span>{label}</span>
          </button>
        ))}
      </nav>

      {tab === "inbox" && (
        <>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Conversation inbox</h2>
            <p className="mt-1 text-sm text-slate-500">Recent chats are shown by default. Use filters to narrow the list.</p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {conversations.length} {conversations.length === 1 ? "conversation" : "conversations"} shown
          </span>
        </div>
        <section className="grid min-h-[620px] gap-4 xl:grid-cols-[minmax(300px,0.8fr)_minmax(0,1.5fr)]">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="grid gap-2 border-b border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-2 sm:p-4">
              <select className={inputClass} value={conversationStatus} onChange={(event) => {
                setConversationStatus(event.target.value);
                setSelectedConversation(null);
              }}>
                <option value="waiting">Waiting ({conversationsData?.statusCounts.waiting ?? 0})</option>
                <option value="active">Active ({conversationsData?.statusCounts.active ?? 0})</option>
                <option value="automated">Automated FAQ ({conversationsData?.statusCounts.automated ?? 0})</option>
                <option value="closed">Closed ({conversationsData?.statusCounts.closed ?? 0})</option>
                <option value="all">All recent chats</option>
              </select>
              <select className={inputClass} value={location} onChange={(event) => {
                setLocation(event.target.value);
                setSelectedConversation(null);
              }}>
                <option value="all">All locations</option>
                {(conversationsData?.locationCounts ?? [])
                  .sort((a, b) => a.locationSlug.localeCompare(b.locationSlug))
                  .map((item) => (
                    <option key={item.locationSlug} value={item.locationSlug}>
                      {formatLocation(item.locationSlug)} ({item.count})
                    </option>
                  ))}
              </select>
            </div>
            <div className="max-h-[560px] overflow-y-auto">
              {conversations.length === 0 ? (
                <EmptyState text="No conversations in this queue." />
              ) : conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  onClick={() => setSelectedConversation(conversation.id)}
                  className={`w-full border-b border-slate-100 p-4 text-left hover:bg-slate-50 ${
                    selectedConversation === conversation.id ? "bg-teal-50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">Chat #{conversation.id}</span>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        conversation.type === "agent_chat"
                          ? "bg-teal-50 text-teal-700"
                          : "bg-sky-50 text-sky-700"
                      }`}>
                        {conversation.type === "agent_chat" ? "Agent Chat" : "FAQ"}
                      </span>
                    </span>
                    <StatusBadge status={conversation.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatLocation(conversation.locationSlug)} · {formatDate(conversation.lastActivityAt)}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                    {conversation.lastMessage || "No messages yet"}
                  </p>
                  {conversation.assignedAgentName && (
                    <p className="mt-1 text-xs text-teal-700">Assigned to {conversation.assignedAgentName}</p>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-[560px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
            {selectedConversation === null ? (
              <EmptyState text="Select a conversation to view and reply." />
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <div>
                    <h2 className="font-semibold text-slate-900">Conversation #{selectedConversation}</h2>
                    <p className="text-xs text-slate-500">
                      {activeConversation?.type === "agent_chat" ? "Agent Chat" : "FAQ"} · Messages are retained for 90 days.
                    </p>
                  </div>
                  {threadData?.status !== "closed" && threadData?.status !== "automated" && (
                    <button className={secondaryButtonClass} onClick={() => void closeConversation()}>
                      <MdOutlineClose className="h-4 w-4" /> Close chat
                    </button>
                  )}
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-5">
                  {(threadData?.messages ?? []).map((message) => (
                    <div key={message.id} className={`flex ${message.author === "user" ? "justify-start" : "justify-end"}`}>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                        message.author === "user" ? "bg-white text-slate-800 shadow-sm" :
                        message.author === "agent" ? "bg-teal-600 text-white" : "bg-sky-100 text-slate-800"
                      }`}>
                        <p className="mb-1 text-[11px] font-semibold uppercase opacity-70">
                          {message.author === "agent" ? "Agent" : message.author}
                        </p>
                        <p className="whitespace-pre-wrap text-sm">{message.text}</p>
                        <p className="mt-1 text-right text-[10px] opacity-70">{formatDate(message.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                  {threadData?.messages.length === 0 && <p className="text-center text-sm text-slate-400">No messages found.</p>}
                </div>
                {threadData?.status !== "closed" && threadData?.status !== "automated" ? (
                  <form onSubmit={sendReply} className="flex gap-2 border-t border-slate-100 p-4">
                    <textarea
                      className={`${inputClass} min-h-11 resize-y`}
                      value={reply}
                      maxLength={2000}
                      onChange={(event) => updateReply(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key !== "Enter" ||
                          event.shiftKey ||
                          event.nativeEvent.isComposing
                        ) {
                          return;
                        }
                        event.preventDefault();
                        if (!savingReply && reply.trim()) event.currentTarget.form?.requestSubmit();
                      }}
                      placeholder="Write a reply..."
                      aria-label="Reply to customer"
                    />
                    <button className={buttonClass} disabled={savingReply || !reply.trim()} type="submit">
                      <MdOutlineSend className="h-4 w-4" /> Send
                    </button>
                  </form>
                ) : (
                  <p className="border-t border-slate-100 p-4 text-center text-sm text-slate-500">
                    {threadData?.status === "automated"
                      ? "This is an automated FAQ conversation and is read-only."
                      : "This conversation is closed."}
                  </p>
                )}
              </>
            )}
          </div>
        </section>
        </>
      )}

      {tab === "faqs" && (
        <FaqManagement
          categories={categories}
          faqs={faqs}
          locations={agentData?.locations ?? []}
          onSaved={async (message) => {
            setNotice(message);
            await Promise.all([refreshCategories(), refreshFaqs(), refreshOverview()]);
          }}
          onError={setNotice}
        />
      )}

      {tab === "agents" && (
        <div className="space-y-5">
        {agentData?.canAssignAgentCities && (
          <ChatbotAgentAssignments
            agents={agentData.chatbotAgents}
            locations={agentData.locations}
            onSaved={async (message) => {
              setNotice(message);
              await refreshAgents();
            }}
            onError={setNotice}
          />
        )}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">CMS agent roster</h2>
              <p className="mt-1 text-sm text-slate-500">Agent accounts and roles are managed in CMS Users.</p>
            </div>
            <Link href="/admin/users" className={secondaryButtonClass}>Manage CMS users</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr><th className="px-5 py-3">Agent</th><th className="px-5 py-3">Email</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Open chats</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(agentData?.agents ?? []).map((agent) => (
                  <tr key={agent.id}>
                    <td className="px-5 py-4 font-medium text-slate-800">{agent.displayName}<span className="ml-2 text-xs font-normal text-slate-400">@{agent.username}</span></td>
                    <td className="px-5 py-4 text-slate-600">{agent.email}</td>
                    <td className="px-5 py-4"><StatusBadge status={agent.isActive ? "active" : "closed"} /></td>
                    <td className="px-5 py-4 text-slate-700">{agent.openConversations}</td>
                  </tr>
                ))}
                {!agentData?.agents.length && (
                  <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-500">No CMS users currently have the Agent role.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        </div>
      )}

      {tab === "settings" && (
        <SettingsPanel
          weeklyHours={settingsData?.weeklyHours ?? []}
          serviceModeOverride={settingsData?.serviceModeOverride ?? "auto"}
          holidays={holidayData?.holidays ?? []}
          onSaved={async (message) => {
            setNotice(message);
            await Promise.all([refreshSettings(), refreshHolidays(), refreshOverview()]);
          }}
          onError={setNotice}
        />
      )}

    </div>
  );
}

function SummaryCard({
  label,
  value,
  emphasis = "text-slate-900",
  className = "",
}: {
  label: string;
  value: number;
  emphasis?: string;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold tracking-tight ${emphasis}`}>{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const style = status === "waiting"
    ? "bg-amber-50 text-amber-700"
    : status === "active" || status === "published"
      ? "bg-emerald-50 text-emerald-700"
      : status === "draft"
        ? "bg-slate-100 text-slate-600"
        : "bg-slate-100 text-slate-500";
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${style}`}>{status}</span>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="flex min-h-[200px] items-center justify-center p-8 text-center text-sm text-slate-400">{text}</div>;
}

function ChatbotAgentAssignments({
  agents,
  locations,
  onSaved,
  onError,
}: {
  agents: ChatbotAgent[];
  locations: ChatbotLocation[];
  onSaved: (message: string) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [savingAgentId, setSavingAgentId] = useState<number | null>(null);

  async function assignCity(agentId: number, locationSlug: string) {
    setSavingAgentId(agentId);
    try {
      await api(`/api/admin/chatbot/agents/${agentId}`, {
        method: "PATCH",
        body: { locationSlug: locationSlug || null },
      });
      await onSaved("Chatbot agent city assignment saved.");
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not update agent city.");
    } finally {
      setSavingAgentId(null);
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-5">
        <h2 className="text-lg font-semibold text-slate-900">24×7 and video-call agent cities</h2>
        <p className="mt-1 text-sm text-slate-500">
          Each chatbot agent can access only chats and calls for the assigned city.
        </p>
      </div>
      <div className="divide-y divide-slate-100">
        {agents.map((agent) => (
          <div key={agent.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="font-medium text-slate-800">{agent.displayName}</p>
              <p className="mt-1 text-xs text-slate-500">
                @{agent.username} · {agent.isActive ? "Active" : "Disabled"}
              </p>
            </div>
            <label className="w-full max-w-xs text-xs font-medium text-slate-600">
              Assigned city
              <select
                className={`${inputClass} mt-1`}
                value={agent.locationSlug ?? ""}
                disabled={!agent.isActive || savingAgentId === agent.id}
                onChange={(event) => void assignCity(agent.id, event.target.value)}
              >
                <option value="">Unassigned</option>
                {locations.map((location) => (
                  <option key={location.slug} value={location.slug}>{location.name}</option>
                ))}
              </select>
            </label>
          </div>
        ))}
        {!agents.length && (
          <EmptyState text="No chatbot agent accounts yet. Create accounts with the chatbot agent setup command." />
        )}
      </div>
    </section>
  );
}

function FaqManagement({
  categories,
  faqs,
  locations,
  onSaved,
  onError,
}: {
  categories: Category[];
  faqs: Faq[];
  locations: ChatbotLocation[];
  onSaved: (message: string) => Promise<void>;
  onError: (message: string) => void;
}) {
  const blankCategory = { slug: "", displayNameEn: "", displayNameHi: "", sortOrder: 0, status: "draft" as Status };
  const blankFaq = {
    categoryId: 0,
    locationSlugs: ["global"],
    languageCode: "en" as "en" | "hi",
    question: "",
    answer: "",
    status: "draft" as Status,
    keywords: "",
  };
  const [categoryForm, setCategoryForm] = useState(blankCategory);
  const [editingCategory, setEditingCategory] = useState<number | null>(null);
  const [faqForm, setFaqForm] = useState(blankFaq);
  const [editingFaq, setEditingFaq] = useState<number | null>(null);
  const [showFaqForm, setShowFaqForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingFaq, setDeletingFaq] = useState<number | null>(null);
  const [expandedFaqIds, setExpandedFaqIds] = useState<Set<number>>(() => new Set());
  const [faqPage, setFaqPage] = useState(1);
  const [faqStatusFilter, setFaqStatusFilter] = useState<"all" | Status>("all");
  const [faqError, setFaqError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const faqFormRef = useRef<HTMLFormElement>(null);
  const categoryFormRef = useRef<HTMLFormElement>(null);
  const filteredFaqs = faqStatusFilter === "all"
    ? faqs
    : faqs.filter((faq) => faq.status === faqStatusFilter);
  const totalFaqPages = Math.ceil(filteredFaqs.length / FAQS_PER_PAGE);
  const currentFaqPage = Math.min(faqPage, Math.max(1, totalFaqPages));
  const visibleFaqs = filteredFaqs.slice(
    (currentFaqPage - 1) * FAQS_PER_PAGE,
    currentFaqPage * FAQS_PER_PAGE,
  );

  function toggleFaqAnswer(faqId: number) {
    setExpandedFaqIds((current) => {
      const next = new Set(current);
      if (next.has(faqId)) next.delete(faqId);
      else next.add(faqId);
      return next;
    });
  }

  function scrollToForm(formRef: React.RefObject<HTMLFormElement | null>) {
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  function editCategory(category: Category) {
    setEditingCategory(category.id);
    setCategoryError("");
    setCategoryForm({
      slug: category.slug,
      displayNameEn: category.displayNameEn,
      displayNameHi: category.displayNameHi,
      sortOrder: category.sortOrder,
      status: category.status,
    });
    scrollToForm(categoryFormRef);
  }

  function editFaq(faq: Faq) {
    setEditingFaq(faq.id);
    setFaqError("");
    setFaqForm({
      categoryId: faq.categoryId,
      locationSlugs: faq.locationSlugs,
      languageCode: faq.languageCode,
      question: faq.question,
      answer: faq.answer,
      status: faq.status,
      keywords: faq.keywords.join(", "),
    });
    setShowFaqForm(true);
    scrollToForm(faqFormRef);
  }

  async function saveCategory(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setCategoryError("");
    try {
      await api(editingCategory ? `/api/admin/chatbot/faq-categories/${editingCategory}` : "/api/admin/chatbot/faq-categories", {
        method: editingCategory ? "PUT" : "POST",
        body: categoryForm,
      });
      setCategoryForm(blankCategory);
      setEditingCategory(null);
      await onSaved("Category saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save category.";
      setCategoryError(message);
      onError(message);
    } finally {
      setSaving(false);
    }
  }

  async function saveFaq(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFaqError("");
    try {
      const body = {
        ...faqForm,
        categoryId: Number(faqForm.categoryId),
        keywords: faqForm.keywords.split(",").map((keyword) => keyword.trim()).filter(Boolean),
      };
      await api(editingFaq ? `/api/admin/chatbot/faqs/${editingFaq}` : "/api/admin/chatbot/faqs", {
        method: editingFaq ? "PUT" : "POST",
        body,
      });
      setFaqForm({ ...blankFaq, categoryId: categories[0]?.id ?? 0 });
      setEditingFaq(null);
      setShowFaqForm(false);
      await onSaved("FAQ saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save FAQ.";
      setFaqError(message);
      onError(message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteFaq(faq: Faq) {
    if (!window.confirm(`Delete "${faq.question}"? This cannot be undone.`)) return;
    setDeletingFaq(faq.id);
    try {
      await api(`/api/admin/chatbot/faqs/${faq.id}`, { method: "DELETE" });
      if (editingFaq === faq.id) {
        setEditingFaq(null);
        setShowFaqForm(false);
        setFaqForm({ ...blankFaq, categoryId: categories[0]?.id ?? 0 });
      }
      await onSaved("FAQ deleted.");
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not delete FAQ.");
    } finally {
      setDeletingFaq(null);
    }
  }

  function startFaq() {
    setEditingFaq(null);
    setFaqError("");
    setFaqForm({ ...blankFaq, categoryId: categories[0]?.id ?? 0 });
    setShowFaqForm(true);
    scrollToForm(faqFormRef);
  }

  function toggleFaqLocation(locationSlug: string, checked: boolean) {
    setFaqForm((current) => {
      return {
        ...current,
        locationSlugs: checked
          ? [...new Set([...current.locationSlugs, locationSlug])]
          : current.locationSlugs.filter((slug) => slug !== locationSlug),
      };
    });
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">FAQ knowledge base</h2>
            <p className="mt-1 text-sm text-slate-500">Create English and Hindi answers for the chatbot.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="faq-status-filter">Filter FAQs by status</label>
            <select
              id="faq-status-filter"
              value={faqStatusFilter}
              onChange={(event) => {
                setFaqStatusFilter(event.target.value as "all" | Status);
                setFaqPage(1);
              }}
              className="min-w-[150px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            >
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
            <button type="button" className={buttonClass} onClick={startFaq} disabled={!categories.length}>
              <MdOutlineAdd className="h-4 w-4" /> Add FAQ
            </button>
          </div>
        </div>

        {showFaqForm && (
          <form ref={faqFormRef} onSubmit={saveFaq} className="grid gap-3 border-b border-teal-100 bg-teal-50/50 p-5 md:grid-cols-2">
            <h3 className="md:col-span-2 font-semibold text-slate-800">{editingFaq ? "Edit FAQ" : "New FAQ"}</h3>
            {faqError && <p role="alert" className="md:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{faqError}</p>}
            <label className="text-xs font-medium text-slate-600">Category
              <select className={`${inputClass} mt-1`} value={faqForm.categoryId} onChange={(event) => setFaqForm({ ...faqForm, categoryId: Number(event.target.value) })} required>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.displayNameEn} ({category.status})</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">Language
              <select className={`${inputClass} mt-1`} value={faqForm.languageCode} onChange={(event) => setFaqForm({ ...faqForm, languageCode: event.target.value as "en" | "hi" })}>
                <option value="en">English</option><option value="hi">Hindi</option>
              </select>
            </label>
            <fieldset className="md:col-span-2">
              <legend className="text-xs font-medium text-slate-600">Available in</legend>
              <div className="mt-1 grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-3">
                {locations.map((location) => (
                  <label key={location.slug} className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={faqForm.locationSlugs.includes(location.slug)}
                      onChange={(event) => toggleFaqLocation(location.slug, event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    {location.name}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">Choose Global, one or more cities, or both.</p>
              {!faqForm.locationSlugs.length && (
                <p className="mt-1 text-xs text-red-700">Select Global or at least one city.</p>
              )}
            </fieldset>
            <label className="text-xs font-medium text-slate-600 md:col-span-2">Question
              <input className={`${inputClass} mt-1`} maxLength={500} value={faqForm.question} onChange={(event) => setFaqForm({ ...faqForm, question: event.target.value })} required />
            </label>
            <label className="text-xs font-medium text-slate-600 md:col-span-2">Answer
              <textarea className={`${inputClass} mt-1 min-h-28`} maxLength={8000} value={faqForm.answer} onChange={(event) => setFaqForm({ ...faqForm, answer: event.target.value })} />
            </label>
            <label className="text-xs font-medium text-slate-600">Keywords (comma separated)
              <input className={`${inputClass} mt-1`} value={faqForm.keywords} onChange={(event) => setFaqForm({ ...faqForm, keywords: event.target.value })} placeholder="booking, refund, cab" />
            </label>
            <label className="text-xs font-medium text-slate-600">Status
              <select className={`${inputClass} mt-1`} value={faqForm.status} onChange={(event) => setFaqForm({ ...faqForm, status: event.target.value as Status })}>
                <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 md:col-span-2">
              <button type="button" className={secondaryButtonClass} onClick={() => setShowFaqForm(false)}>Cancel</button>
              <button className={buttonClass} disabled={saving || !categories.length || !faqForm.locationSlugs.length}>Save FAQ</button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100">
          {visibleFaqs.map((faq) => (
            <article key={faq.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status={faq.status} />
                    <span className="text-xs text-slate-500">{faq.languageCode.toUpperCase()} · {faq.categoryNameEn}</span>
                    {faq.locationSlugs.map((locationSlug) => (
                      <span key={locationSlug} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {locations.find((location) => location.slug === locationSlug)?.name ?? locationSlug}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 flex-1 font-semibold text-slate-900">{faq.question}</h3>
                    <button
                      type="button"
                      onClick={() => toggleFaqAnswer(faq.id)}
                      aria-expanded={expandedFaqIds.has(faq.id)}
                      aria-controls={`faq-answer-${faq.id}`}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {expandedFaqIds.has(faq.id) ? "Hide answer" : "Show answer"}
                    </button>
                  </div>
                  <div id={`faq-answer-${faq.id}`} hidden={!expandedFaqIds.has(faq.id)}>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{faq.answer || "No answer yet."}</p>
                  </div>
                  {!!faq.keywords.length && <p className="mt-2 text-xs text-slate-400">Keywords: {faq.keywords.join(", ")}</p>}
                </div>
                {faq.canEdit && (
                  <div className="flex shrink-0 gap-2">
                    <button type="button" className={secondaryButtonClass} onClick={() => editFaq(faq)} disabled={deletingFaq !== null}><MdOutlineEdit className="h-4 w-4" /> Edit</button>
                    <button
                      type="button"
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => void deleteFaq(faq)}
                      disabled={deletingFaq !== null}
                      aria-label={`Delete FAQ: ${faq.question}`}
                    >
                      <MdOutlineDelete className="h-4 w-4" />
                      {deletingFaq === faq.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
          {!faqs.length ? (
            <EmptyState text="No FAQs yet. Add a category, then create the first FAQ." />
          ) : !filteredFaqs.length ? (
            <EmptyState text={`No ${faqStatusFilter} FAQs found.`} />
          ) : null}
        </div>
        {totalFaqPages > 1 && (
          <nav
            aria-label="FAQ pagination"
            className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row"
          >
            <p className="text-sm text-slate-500">
              Showing {(currentFaqPage - 1) * FAQS_PER_PAGE + 1}-
              {Math.min(currentFaqPage * FAQS_PER_PAGE, filteredFaqs.length)} of {filteredFaqs.length} FAQs
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFaqPage(Math.max(1, currentFaqPage - 1))}
                disabled={currentFaqPage === 1}
                className={secondaryButtonClass}
              >
                Previous
              </button>
              <span className="px-2 text-sm text-slate-600" aria-live="polite">
                Page {currentFaqPage} of {totalFaqPages}
              </span>
              <button
                type="button"
                onClick={() => setFaqPage(Math.min(totalFaqPages, currentFaqPage + 1))}
                disabled={currentFaqPage === totalFaqPages}
                className={secondaryButtonClass}
              >
                Next
              </button>
            </div>
          </nav>
        )}
      </section>

      <aside className="space-y-5">
        <form ref={categoryFormRef} onSubmit={saveCategory} className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">{editingCategory ? "Edit category" : "FAQ categories"}</h2>
          {categoryError && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{categoryError}</p>}
          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-600">URL slug
              <input className={`${inputClass} mt-1`} value={categoryForm.slug} onChange={(event) => setCategoryForm({
                ...categoryForm,
                slug: event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
              })} placeholder="booking-help" required />
            </label>
            <label className="block text-xs font-medium text-slate-600">English name
              <input className={`${inputClass} mt-1`} value={categoryForm.displayNameEn} onChange={(event) => setCategoryForm({ ...categoryForm, displayNameEn: event.target.value })} required />
            </label>
            <label className="block text-xs font-medium text-slate-600">Hindi name
              <input className={`${inputClass} mt-1`} value={categoryForm.displayNameHi} onChange={(event) => setCategoryForm({ ...categoryForm, displayNameHi: event.target.value })} required />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-slate-600">Sort order
                <input className={`${inputClass} mt-1`} type="number" min={0} max={10000} value={categoryForm.sortOrder} onChange={(event) => setCategoryForm({ ...categoryForm, sortOrder: Number(event.target.value) })} />
              </label>
              <label className="text-xs font-medium text-slate-600">Status
                <select className={`${inputClass} mt-1`} value={categoryForm.status} onChange={(event) => setCategoryForm({ ...categoryForm, status: event.target.value as Status })}>
                  <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <div className="flex gap-2">
              {editingCategory && <button type="button" className={secondaryButtonClass} onClick={() => { setEditingCategory(null); setCategoryForm(blankCategory); setCategoryError(""); }}>Cancel</button>}
              <button className={buttonClass} disabled={saving}><MdOutlineAdd className="h-4 w-4" /> {editingCategory ? "Update" : "Add category"}</button>
            </div>
          </div>
          <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {categories.map((category) => (
              <div key={category.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{category.displayNameEn}</p>
                  <p className="text-xs text-slate-500">{category.displayNameHi} · {category.faqCount} FAQs · {category.status}</p>
                </div>
                <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={`Edit ${category.displayNameEn}`} onClick={() => editCategory(category)}><MdOutlineEdit /></button>
              </div>
            ))}
          </div>
        </form>
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Only published FAQs in published categories are available to the customer chatbot.
        </p>
      </aside>
    </div>
  );
}

function SettingsPanel({
  weeklyHours,
  serviceModeOverride,
  holidays,
  onSaved,
  onError,
}: {
  weeklyHours: BusinessDay[];
  serviceModeOverride: "auto" | "day" | "night";
  holidays: Holiday[];
  onSaved: (message: string) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [hours, setHours] = useState<BusinessDay[] | null>(null);
  const [mode, setMode] = useState<"auto" | "day" | "night" | null>(null);
  const [holidayForm, setHolidayForm] = useState({
    holidayDate: "",
    label: "",
    modeOverride: "closed" as Holiday["modeOverride"],
    dayStart: "",
    dayEnd: "",
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const currentHours = hours ?? weeklyHours;
  const currentMode = mode ?? serviceModeOverride;

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await api("/api/admin/chatbot/settings", {
        method: "PUT",
        body: { weeklyHours: currentHours, serviceModeOverride: currentMode },
      });
      setHours(null);
      setMode(null);
      await onSaved("Chatbot schedule saved.");
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not save schedule.");
    } finally {
      setSaving(false);
    }
  }

  async function saveHoliday(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await api("/api/admin/chatbot/holidays", {
        method: "POST",
        body: {
          ...holidayForm,
          dayStart: holidayForm.dayStart || null,
          dayEnd: holidayForm.dayEnd || null,
        },
      });
      setHolidayForm({ holidayDate: "", label: "", modeOverride: "closed", dayStart: "", dayEnd: "", isActive: true });
      await onSaved("Holiday saved.");
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not save holiday.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteHoliday(holiday: Holiday) {
    if (!window.confirm(`Remove holiday override for ${holiday.label}?`)) return;
    try {
      await api(`/api/admin/chatbot/holidays?date=${holiday.holidayDate}`, { method: "DELETE" });
      await onSaved("Holiday removed.");
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not remove holiday.");
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <form onSubmit={saveSettings} className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-5 flex items-center gap-3">
          <MdOutlineSettings className="h-6 w-6 text-teal-600" />
          <div><h2 className="text-lg font-semibold text-slate-900">Business hours</h2><p className="text-sm text-slate-500">Times are in India Standard Time (Asia/Kolkata).</p></div>
        </div>
        <div className="space-y-3">
          {currentHours.map((day) => (
            <div key={day.weekday} className="grid items-center gap-3 rounded-lg border border-slate-100 p-3 sm:grid-cols-[1fr_auto_1fr_1fr]">
              <span className="text-sm font-medium text-slate-700">{weekdays[day.weekday]}</span>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={day.isOpen} onChange={(event) => setHours(updateHours(currentHours, day.weekday, {
                  isOpen: event.target.checked,
                  dayStart: event.target.checked ? day.dayStart || "09:00" : null,
                  dayEnd: event.target.checked ? day.dayEnd || "21:00" : null,
                }))} />
                Open
              </label>
              <input aria-label={`${weekdays[day.weekday]} start time`} className={inputClass} type="time" disabled={!day.isOpen} value={day.dayStart ?? ""} onChange={(event) => setHours(updateHours(currentHours, day.weekday, { dayStart: event.target.value || null }))} />
              <input aria-label={`${weekdays[day.weekday]} end time`} className={inputClass} type="time" disabled={!day.isOpen} value={day.dayEnd ?? ""} onChange={(event) => setHours(updateHours(currentHours, day.weekday, { dayEnd: event.target.value || null }))} />
            </div>
          ))}
        </div>
        <label className="mt-5 block text-sm font-medium text-slate-700">Service mode override
          <select className={`${inputClass} mt-1`} value={currentMode} onChange={(event) => setMode(event.target.value as "auto" | "day" | "night")}>
            <option value="auto">Automatic (use weekly hours and holidays)</option>
            <option value="day">Force agent mode</option>
            <option value="night">Force FAQ mode</option>
          </select>
        </label>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">Day mode routes questions to agents; night mode uses published FAQs.</p>
          <button className={buttonClass} disabled={saving}><MdOutlineSchedule className="h-4 w-4" /> Save schedule</button>
        </div>
      </form>

      <div className="space-y-5">
        <form onSubmit={saveHoliday} className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">Holiday override</h2>
          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-600">Date
              <input className={`${inputClass} mt-1`} type="date" value={holidayForm.holidayDate} onChange={(event) => setHolidayForm({ ...holidayForm, holidayDate: event.target.value })} required />
            </label>
            <label className="block text-xs font-medium text-slate-600">Name
              <input className={`${inputClass} mt-1`} value={holidayForm.label} onChange={(event) => setHolidayForm({ ...holidayForm, label: event.target.value })} required />
            </label>
            <label className="block text-xs font-medium text-slate-600">Service mode
              <select className={`${inputClass} mt-1`} value={holidayForm.modeOverride} onChange={(event) => setHolidayForm({ ...holidayForm, modeOverride: event.target.value as Holiday["modeOverride"] })}>
                <option value="closed">Closed / FAQ mode</option><option value="night">FAQ mode</option><option value="day">Agent mode</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-slate-600">Agent start (optional)
                <input className={`${inputClass} mt-1`} type="time" value={holidayForm.dayStart} onChange={(event) => setHolidayForm({ ...holidayForm, dayStart: event.target.value })} />
              </label>
              <label className="text-xs font-medium text-slate-600">Agent end (optional)
                <input className={`${inputClass} mt-1`} type="time" value={holidayForm.dayEnd} onChange={(event) => setHolidayForm({ ...holidayForm, dayEnd: event.target.value })} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={holidayForm.isActive} onChange={(event) => setHolidayForm({ ...holidayForm, isActive: event.target.checked })} /> Active</label>
            <button className={buttonClass} disabled={saving}><MdOutlineAdd className="h-4 w-4" /> Save holiday</button>
          </div>
        </form>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Configured holidays</h2>
          <div className="divide-y divide-slate-100">
            {holidays.map((holiday) => (
              <div key={holiday.holidayDate} className="flex items-center justify-between gap-3 py-3">
                <div><p className="text-sm font-medium text-slate-800">{holiday.label}</p><p className="text-xs text-slate-500">{holiday.holidayDate} · {holiday.modeOverride}{!holiday.isActive ? " · inactive" : ""}</p></div>
                <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label={`Remove ${holiday.label}`} onClick={() => void deleteHoliday(holiday)}><MdOutlineDelete /></button>
              </div>
            ))}
            {!holidays.length && <p className="py-5 text-center text-sm text-slate-400">No holiday overrides configured.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

function updateHours(days: BusinessDay[], weekday: number, patch: Partial<BusinessDay>) {
  return days.map((day) => day.weekday === weekday ? { ...day, ...patch } : day);
}

function getEventSessionId(event: unknown) {
  if (!event || typeof event !== "object") return null;
  const sessionId = (event as { sessionId?: unknown }).sessionId;
  return typeof sessionId === "number" && Number.isSafeInteger(sessionId) && sessionId > 0
    ? sessionId
    : null;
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
