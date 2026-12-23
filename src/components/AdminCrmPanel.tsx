import { useMemo, useState, type FormEvent } from "react";
import { ArrowRightCircle, Download, Search, Trash2, X } from "lucide-react";
import type {
  EnquiryRecord,
  EnquirySource,
  EnquiryStatus,
  Language,
  PublicUser,
} from "../types";
import { formatDate, formatINR, getStatusMeta, pick } from "../lib/format";
import { downloadCsv } from "../lib/csv";
import { ConfirmDialog } from "./ConfirmDialog";

interface AdminCrmPanelProps {
  lang: Language;
  token: string;
  enquiries: EnquiryRecord[];
  clients: PublicUser[];
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

const STATUSES: EnquiryStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL_SENT",
  "WON",
  "LOST",
];

const SOURCES: EnquirySource[] = ["CONTACT_FORM", "CHATBOT", "DASHBOARD"];

export function AdminCrmPanel({
  lang,
  token,
  enquiries,
  clients,
  onRefresh,
  onMessage,
}: AdminCrmPanelProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<EnquiryRecord | null>(null);
  const [convertTarget, setConvertTarget] = useState<EnquiryRecord | null>(null);
  const [convClientId, setConvClientId] = useState("");
  const [convTitle, setConvTitle] = useState("");
  const [convDesc, setConvDesc] = useState("");
  const [convStart, setConvStart] = useState("");
  const [convTarget, setConvTarget] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter !== "ALL" && e.status !== statusFilter) return false;
      if (sourceFilter !== "ALL" && e.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.serviceInterest.toLowerCase().includes(q) ||
        e.message.toLowerCase().includes(q)
      );
    });
  }, [enquiries, search, statusFilter, sourceFilter]);

  function openConvertModal(enq: EnquiryRecord) {
    const matched = clients.find(
      (c) => c.id === enq.userId || c.email.toLowerCase() === enq.email.toLowerCase()
    );
    setConvertTarget(enq);
    setConvClientId(matched?.id || clients[0]?.id || "");
    setConvTitle(enq.serviceInterest);
    setConvDesc(enq.message);
    setConvStart(new Date().toISOString().slice(0, 10));
    setConvTarget("");
  }

  async function updateEnquiry(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/enquiries/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) {
      setNoteById((prev) => ({ ...prev, [id]: "" }));
      onMessage(pick(lang, "CRM enquiry updated.", "CRM पूछताछ अपडेट हुई।"));
      onRefresh();
    } else {
      onMessage(data.error || "Could not update enquiry.", true);
    }
  }

  async function confirmDeleteEnquiry() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    const res = await fetch(`/api/admin/enquiries/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      onMessage(pick(lang, "Enquiry deleted and logged.", "पूछताछ हटाई गई और ऑडिट लॉग में दर्ज हुई।"));
      onRefresh();
    } else {
      onMessage(data.error || "Could not delete enquiry.", true);
    }
  }

  async function submitConvert(e: FormEvent) {
    e.preventDefault();
    if (!convertTarget) return;
    const res = await fetch(`/api/admin/enquiries/${convertTarget.id}/convert-project`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        clientId: convClientId,
        title: convTitle,
        description: convDesc,
        startDate: convStart,
        targetDate: convTarget,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setConvertTarget(null);
      onMessage(
        pick(
          lang,
          `Converted to project "${data.project.title}" and marked WON.`,
          `प्रोजेक्ट "${data.project.title}" बन गया और स्थिति WON की गई।`
        )
      );
      onRefresh();
    } else {
      onMessage(data.error || "Could not convert enquiry.", true);
    }
  }

  function exportCsv() {
    downloadCsv(
      `stl-enquiries-${new Date().toISOString().slice(0, 10)}.csv`,
      ["ID", "Name", "Email", "Phone", "Company", "Service", "Budget (INR)", "Source", "Status", "Message", "Created"],
      filtered.map((e) => [
        e.id,
        e.name,
        e.email,
        e.phone,
        e.company,
        e.serviceInterest,
        e.budgetInr ?? "",
        e.source,
        e.status,
        e.message,
        e.createdAt,
      ])
    );
    onMessage(pick(lang, `Exported ${filtered.length} enquiry row(s) to CSV.`, `${filtered.length} पूछताछ CSV में निर्यात हुईं।`));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-[#F4F6FB]">
          {pick(lang, "CRM Enquiries Pipeline", "CRM पूछताछ पाइपलाइन")}
        </h2>
        <button
          type="button"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF] disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          {pick(lang, "Export CSV", "CSV निर्यात")}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-white/10 bg-[#0C0E18] p-4">
        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#98A0B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={pick(lang, "Search name, email, service...", "नाम, ईमेल, सेवा खोजें...")}
            className="w-full rounded-lg border border-white/15 bg-[#05050A] py-2 pl-9 pr-3 text-xs text-[#F4F6FB]"
          />
        </label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
        >
          <option value="ALL">{pick(lang, "All Statuses", "सभी स्थितियाँ")}</option>
          {STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
        >
          <option value="ALL">{pick(lang, "All Sources", "सभी स्रोत")}</option>
          {SOURCES.map((src) => (
            <option key={src} value={src}>
              {src}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-8 text-sm text-[#98A0B8]">
          {enquiries.length === 0
            ? pick(
                lang,
                "No enquiries submitted yet. Submissions from Contact or Client Dashboard appear here.",
                "अभी कोई पूछताछ प्राप्त नहीं हुई है।"
              )
            : pick(lang, "No enquiries match your current filters.", "आपके फ़िल्टर से कोई पूछताछ मेल नहीं खाती।")}
        </div>
      ) : (
        filtered.map((e) => (
          <div key={e.id} className="rounded-xl border border-white/10 bg-[#0C0E18] p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-base font-semibold text-[#F4F6FB]">
                  {e.name}{" "}
                  <span className="text-xs font-normal text-[#98A0B8]">· {e.email}</span>
                </p>
                <p className="mt-0.5 text-xs text-[#98A0B8]">
                  {e.serviceInterest}
                  {e.budgetInr ? ` · ${formatINR(e.budgetInr)}` : ""}
                  {" · "}
                  {e.source}
                  {" · "}
                  {formatDate(e.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={e.status}
                  onChange={(ev) => void updateEnquiry(e.id, { status: ev.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-1.5 text-xs text-[#F4F6FB]"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {!e.convertedProjectId ? (
                  <button
                    type="button"
                    disabled={clients.length === 0}
                    onClick={() => openConvertModal(e)}
                    title={
                      clients.length === 0
                        ? "Register a client account first to link a project."
                        : "Convert enquiry into a client project"
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#00D4FF]/40 px-2.5 py-1.5 text-[11px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/10 disabled:opacity-40"
                  >
                    <ArrowRightCircle className="h-3.5 w-3.5" />
                    {pick(lang, "Convert", "प्रोजेक्ट बनाएं")}
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-emerald-400">
                    {getStatusMeta("WON", lang).label} · {pick(lang, "Converted", "रूपांतरित")}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTarget(e)}
                  aria-label={`Delete enquiry from ${e.name}`}
                  className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <p className="text-sm text-[#F4F6FB]/85">{e.message}</p>

            <div className="flex gap-2 border-t border-white/10 pt-3">
              <input
                value={noteById[e.id] || ""}
                onChange={(ev) => setNoteById((prev) => ({ ...prev, [e.id]: ev.target.value }))}
                placeholder={pick(lang, "Add follow-up note...", "फ़ॉलो-अप टिप्पणी जोड़ें...")}
                className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-1.5 text-xs text-[#F4F6FB]"
              />
              <button
                type="button"
                onClick={() => {
                  const note = (noteById[e.id] || "").trim();
                  if (!note) return;
                  void updateEnquiry(e.id, { activityNote: note, activityType: "NOTE" });
                }}
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-3.5 py-1.5 text-xs font-semibold text-[#05050A]"
              >
                {pick(lang, "Log Note", "नोट सहेजें")}
              </button>
            </div>

            {e.activities.length > 0 && (
              <div className="space-y-1 pt-1 text-[11px] text-[#98A0B8]">
                {e.activities.slice(0, 4).map((act) => (
                  <p key={act.id}>
                    <span className="text-[#F4F6FB]/80">{act.authorName}:</span> {act.details}
                  </p>
                ))}
              </div>
            )}
          </div>
        ))
      )}

      {deleteTarget && (
        <ConfirmDialog
          lang={lang}
          title={pick(lang, "Delete Enquiry?", "पूछताछ हटाएं?")}
          message={pick(
            lang,
            `Permanently remove the enquiry from ${deleteTarget.name} (${deleteTarget.email})? This action is recorded in the Audit Log.`,
            `${deleteTarget.name} (${deleteTarget.email}) की पूछताछ को स्थायी रूप से हटाएं? यह कार्रवाई ऑडिट लॉग में दर्ज होगी।`
          )}
          onConfirm={() => void confirmDeleteEnquiry()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {convertTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={submitConvert}
            className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0C0E18] p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
                {pick(lang, "Convert Enquiry to Project", "पूछताछ को प्रोजेक्ट में बदलें")}
              </h3>
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="cursor-pointer rounded-lg p-1 text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#98A0B8]">
              {pick(
                lang,
                `Links enquiry from ${convertTarget.name} to a registered client account and marks the lead WON.`,
                `${convertTarget.name} की पूछताछ को पंजीकृत क्लाइंट से जोड़ता है और स्थिति WON करता है।`
              )}
            </p>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">{pick(lang, "Client Account *", "क्लाइंट खाता *")}</span>
              <select
                required
                value={convClientId}
                onChange={(e) => setConvClientId(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              >
                <option value="">{pick(lang, "Select client", "क्लाइंट चुनें")}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">{pick(lang, "Project Title *", "प्रोजेक्ट शीर्षक *")}</span>
              <input
                required
                value={convTitle}
                onChange={(e) => setConvTitle(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">{pick(lang, "Scope / Description *", "विवरण *")}</span>
              <textarea
                required
                rows={3}
                value={convDesc}
                onChange={(e) => setConvDesc(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">{pick(lang, "Start Date", "प्रारंभ तिथि")}</span>
                <input
                  type="date"
                  value={convStart}
                  onChange={(e) => setConvStart(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">{pick(lang, "Target Date", "लक्ष्य तिथि")}</span>
                <input
                  type="date"
                  value={convTarget}
                  onChange={(e) => setConvTarget(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F6FB]"
              >
                {pick(lang, "Cancel", "रद्द करें")}
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
              >
                {pick(lang, "Create Project & Mark WON", "प्रोजेक्ट बनाएं")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
