import { useState, type ChangeEvent } from "react";
import {
  Archive,
  CheckCircle2,
  Download,
  Eye,
  History,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import type { CmsDraftStatus, CmsRevision, Language, ServerBackupInfo } from "../types";
import { formatDate, pick } from "../lib/format";
import { formatBytes } from "../lib/theme";
import { ConfirmDialog } from "./ConfirmDialog";

interface AdminRevisionsBackupPanelProps {
  lang: Language;
  token: string;
  draftStatus: CmsDraftStatus;
  revisions: Array<Omit<CmsRevision, "snapshot">>;
  backups: ServerBackupInfo[];
  canRedo?: boolean;
  onRefresh: () => void;
  onPreviewDraft: () => void;
  onDownloadBackup: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

export function AdminRevisionsBackupPanel({
  lang,
  token,
  draftStatus,
  revisions,
  backups,
  canRedo = false,
  onRefresh,
  onPreviewDraft,
  onDownloadBackup,
  onMessage,
}: AdminRevisionsBackupPanelProps) {
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoreRevTarget, setRestoreRevTarget] = useState<Omit<CmsRevision, "snapshot"> | null>(null);
  const [restoreFileTarget, setRestoreFileTarget] = useState<string | null>(null);
  const [pendingUploadBackup, setPendingUploadBackup] = useState<{
    name: string;
    data: Record<string, unknown>;
  } | null>(null);

  async function publishDraft() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ label: "Published from Drafts & Backups" }),
      });
      const data = await res.json();
      if (res.ok) {
        const backupFilename = data.prePublishBackup?.filename || data.backup?.filename;
        onMessage(
          backupFilename
            ? `Draft published live! Automatic pre-publish backup saved: ${backupFilename}`
            : "Draft changes published live!"
        );
        onRefresh();
      } else {
        onMessage(data.error || "Could not publish draft.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function discardDraft() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/discard-draft", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        onMessage("Unpublished draft discarded.");
        onRefresh();
      } else {
        onMessage("Could not discard draft.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveNamedSnapshot() {
    const label = snapshotLabel.trim() || `Snapshot ${new Date().toLocaleDateString("en-IN")}`;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/revisions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ label, summary: "Manual restore point saved by Admin" }),
      });
      const data = await res.json();
      if (res.ok) {
        setSnapshotLabel("");
        onMessage(`Saved revision snapshot "${label}".`);
        onRefresh();
      } else {
        onMessage(data.error || "Could not save snapshot.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function undoLast() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/undo", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        onMessage(`Undid last change — restored "${data.restoredLabel}".`);
        onRefresh();
      } else {
        onMessage(data.error || "Nothing to undo.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function redoLast() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/redo", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        onMessage("Redid previous CMS change.");
        onRefresh();
      } else {
        onMessage(data.error || "Nothing to redo.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmRestoreRevision() {
    if (!restoreRevTarget) return;
    const target = restoreRevTarget;
    setRestoreRevTarget(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/cms/revisions/${target.id}/restore`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        onMessage(`Restored revision "${target.label}".`);
        onRefresh();
      } else {
        onMessage(data.error || "Failed to restore revision.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function createServerBackup() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/backup/create", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        onMessage(`Created server backup "${data.backup?.filename}".`);
        onRefresh();
      } else {
        onMessage(data.error || "Failed to create backup.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmRestoreServerFile() {
    if (!restoreFileTarget) return;
    const filename = restoreFileTarget;
    setRestoreFileTarget(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/backup/restore", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ filename }),
      });
      const data = await res.json();
      if (res.ok) {
        onMessage(
          `Restored database from "${filename}". Admin credentials preserved (safety copy: ${data.safetyBackup?.filename}).`
        );
        onRefresh();
      } else {
        onMessage(data.error || "Restore failed.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleJsonBackupUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        onMessage("Selected file is not a valid backup JSON object.", true);
        return;
      }
      setPendingUploadBackup({ name: file.name, data: parsed as Record<string, unknown> });
    } catch {
      onMessage("Could not parse JSON backup file.", true);
    }
  }

  async function confirmRestoreUpload() {
    if (!pendingUploadBackup) return;
    const target = pendingUploadBackup;
    setPendingUploadBackup(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/backup/restore", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ backup: target.data }),
      });
      const data = await res.json();
      if (res.ok) {
        onMessage(
          `Restored from "${target.name}". Admin credentials preserved (safety copy: ${data.safetyBackup?.filename}).`
        );
        onRefresh();
      } else {
        onMessage(data.error || "Failed to restore uploaded backup.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Draft / Preview / Publish Workflow Status */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F4F6FB]">
              <CheckCircle2
                className={`h-5 w-5 ${
                  draftStatus.hasUnpublishedChanges ? "text-amber-400" : "text-emerald-400"
                }`}
              />
              {pick(lang, "Draft, Preview & Publish Control", "ड्राफ्ट, प्रीव्यू और पब्लिश नियंत्रण")}
            </h2>
            <p className="mt-1 text-xs text-[#98A0B8]">
              {draftStatus.hasUnpublishedChanges
                ? `Unpublished draft changes saved by ${draftStatus.draftUpdatedBy || "Admin"} on ${formatDate(draftStatus.draftUpdatedAt || "")}.`
                : `All CMS changes are live. Last published: ${formatDate(draftStatus.publishedAt || "")}.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPreviewDraft}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview Draft
            </button>
            {draftStatus.hasUnpublishedChanges && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void discardDraft()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/30 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Discard
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void publishDraft()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Publish Live
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Revision History & Undo */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#F4F6FB]">
              <History className="h-4 w-4 text-[#00D4FF]" />
              Revision History &amp; Undo ({revisions.length})
            </h3>
            <p className="text-xs text-[#98A0B8]">
              Automatic snapshots are captured before every live CMS edit, page update, theme switch, or publish.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy || revisions.length === 0}
              onClick={() => void undoLast()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3.5 py-2 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/20 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              disabled={busy || !canRedo}
              onClick={() => void redoLast()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2 text-xs font-semibold text-[#F4F6FB] hover:border-[#00D4FF] disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
              Redo
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
            placeholder="Name a manual restore point (e.g. Before festival banner)..."
            className="min-w-0 w-full flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] sm:w-auto sm:min-w-[240px]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveNamedSnapshot()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
          >
            <Save className="h-3.5 w-3.5" />
            Save Snapshot
          </button>
        </div>

        <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#05050A]/60">
          {revisions.length === 0 ? (
            <p className="p-5 text-xs text-[#98A0B8]">
              No revisions yet. Click “Save Snapshot” or make a CMS edit to start tracking history.
            </p>
          ) : (
            revisions.slice(0, 20).map((rev) => (
              <div key={rev.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#F4F6FB] truncate">{rev.label}</p>
                  <p className="text-[11px] text-[#98A0B8] truncate">
                    {rev.summary} · {rev.actorName} · {formatDate(rev.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRestoreRevTarget(rev)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Full Database Backup & Restore */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#F4F6FB]">
              <Archive className="h-4 w-4 text-[#00D4FF]" />
              Database Backup &amp; Restore
            </h3>
            <p className="mt-1 text-xs text-[#98A0B8]">
              Exports omit password hashes. Restoring automatically creates a safety backup first and preserves your Admin login credentials.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void createServerBackup()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3.5 py-2 text-xs font-semibold text-[#00D4FF]"
            >
              <Save className="h-3.5 w-3.5" />
              Create Server Backup
            </button>
            <button
              type="button"
              onClick={onDownloadBackup}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-3.5 py-2 text-xs font-semibold text-[#05050A]"
            >
              <Download className="h-3.5 w-3.5" />
              Download JSON
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]">
              <Upload className="h-3.5 w-3.5" />
              Restore JSON File
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleJsonBackupUpload(e)}
              />
            </label>
          </div>
        </div>

        <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#05050A]/60">
          {backups.length === 0 ? (
            <p className="p-5 text-xs text-[#98A0B8]">No server backup snapshots found yet.</p>
          ) : (
            backups.map((b) => (
              <div key={b.filename} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-mono text-[#F4F6FB] truncate">{b.filename}</p>
                  <p className="text-[11px] text-[#98A0B8]">
                    {formatBytes(b.sizeBytes)} · {formatDate(b.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRestoreFileTarget(b.filename)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/35 px-3 py-1.5 text-[11px] font-medium text-amber-300 hover:bg-amber-500/10"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {restoreRevTarget && (
        <ConfirmDialog
          lang={lang}
          title="Restore CMS Revision?"
          message={`Restore CMS sections, pages, and theme to "${restoreRevTarget.label}"? A safety copy of your current live state will be saved automatically.`}
          onConfirm={() => void confirmRestoreRevision()}
          onCancel={() => setRestoreRevTarget(null)}
        />
      )}

      {restoreFileTarget && (
        <ConfirmDialog
          lang={lang}
          title="Restore Server Backup?"
          message={`Restore database records from "${restoreFileTarget}"? An automatic pre-restore backup will be created and your Admin password remains untouched.`}
          onConfirm={() => void confirmRestoreServerFile()}
          onCancel={() => setRestoreFileTarget(null)}
        />
      )}

      {pendingUploadBackup && (
        <ConfirmDialog
          lang={lang}
          title="Restore Uploaded JSON Backup?"
          message={`Apply backup data from "${pendingUploadBackup.name}"? An automatic pre-restore safety backup will be saved first and your Admin password remains untouched.`}
          onConfirm={() => void confirmRestoreUpload()}
          onCancel={() => setPendingUploadBackup(null)}
        />
      )}
    </div>
  );
}
