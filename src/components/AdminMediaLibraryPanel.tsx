import { useMemo, useState, type ChangeEvent } from "react";
import {
  Check,
  Copy,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Language, MediaAssetRecord } from "../types";
import { pick } from "../lib/format";
import { formatBytes } from "../lib/theme";
import { ConfirmDialog } from "./ConfirmDialog";

interface AdminMediaLibraryPanelProps {
  lang: Language;
  token: string;
  mediaAssets: MediaAssetRecord[];
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

const TAG_OPTIONS: Array<MediaAssetRecord["tag"]> = [
  "general",
  "banner",
  "section",
  "portfolio",
  "seo",
  "offers",
  "blog",
  "testimonials",
  "video",
  "brand",
];

const PRESET_FOLDERS = [
  "General",
  "Banners",
  "Sections",
  "Videos",
  "Portfolio",
  "SEO",
  "Offers",
  "Blog",
  "Testimonials",
  "Brand Assets",
];

export function AdminMediaLibraryPanel({
  lang,
  token,
  mediaAssets,
  onRefresh,
  onMessage,
}: AdminMediaLibraryPanelProps) {
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState<"ALL" | MediaAssetRecord["tag"]>("ALL");
  const [folderFilter, setFolderFilter] = useState("ALL");
  const [uploading, setUploading] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [uploadTag, setUploadTag] = useState<MediaAssetRecord["tag"]>("banner");
  const [uploadFolder, setUploadFolder] = useState("General");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<MediaAssetRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaAssetRecord | null>(null);

  const folders = useMemo(() => {
    const s = new Set<string>(PRESET_FOLDERS);
    mediaAssets.forEach((m) => s.add(m.folder || "General"));
    return Array.from(s);
  }, [mediaAssets]);

  function readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Read error"));
      reader.readAsDataURL(file);
    });
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setUploading(true);
    let okCount = 0;
    try {
      for (const file of files) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
          onMessage(`Skipped ${file.name}: only PNG, JPG, WEBP allowed.`, true);
          continue;
        }
        if (file.size > 5 * 1024 * 1024) {
          onMessage(`Skipped ${file.name}: exceeds 5 MB limit.`, true);
          continue;
        }
        const dataUrl = await readFileAsDataUrl(file);
        const res = await fetch("/api/admin/upload-image", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            dataUrl,
            label: file.name.replace(/\.[^.]+$/, "").slice(0, 60),
            altText: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
            tag: uploadTag,
            folder: uploadFolder,
          }),
        });
        if (res.ok) okCount += 1;
      }
      if (okCount > 0) {
        onMessage(`Uploaded ${okCount} image(s) to "${uploadFolder}".`);
        onRefresh();
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleVideoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["video/mp4", "video/webm", "video/ogg"].includes(file.type)) {
      onMessage("Only MP4, WebM, or OGG video files are supported.", true);
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      onMessage("Video exceeds 12 MB limit. Use a compressed MP4 or a YouTube/Vimeo link.", true);
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await fetch("/api/admin/upload-video", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dataUrl,
          label: file.name.replace(/\.[^.]+$/, "").slice(0, 60),
          altText: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
          tag: "video",
          folder: uploadFolder === "General" ? "Videos" : uploadFolder,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Video upload failed.", true);
        return;
      }
      onMessage(`Uploaded video "${file.name}".`);
      onRefresh();
    } finally {
      setUploading(false);
    }
  }

  async function handleReplaceFile(item: MediaAssetRecord, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isVideo = item.mediaKind === "video" || item.mimeType.startsWith("video/");
    if (isVideo && !["video/mp4", "video/webm", "video/ogg"].includes(file.type)) {
      onMessage("Replace a video with MP4, WebM, or OGG.", true);
      return;
    }
    if (!isVideo && !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      onMessage("Replace an image with PNG, JPG, or WEBP.", true);
      return;
    }
    const maxBytes = isVideo ? 12 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      onMessage(`File exceeds ${isVideo ? "12 MB" : "5 MB"} limit.`, true);
      return;
    }
    setReplacingId(item.id);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await fetch(`/api/admin/media/${item.id}/replace`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not replace media file.", true);
        return;
      }
      onMessage(`Replaced "${item.label}" in place. All pages using this URL now show the new file.`);
      onRefresh();
    } finally {
      setReplacingId(null);
    }
  }

  async function saveMetadata() {
    if (!editing) return;
    const res = await fetch(`/api/admin/media/${editing.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        label: editing.label,
        altText: editing.altText,
        tag: editing.tag,
        folder: editing.folder || "General",
      }),
    });
    if (res.ok) {
      onMessage(`Updated metadata for "${editing.label}".`);
      setEditing(null);
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      onMessage(data.error || "Failed to update media metadata.", true);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/admin/media/${target.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage(`Deleted "${target.label}" from Media Library.`);
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      onMessage(data.error || "Could not delete file.", true);
    }
  }

  function copyUrl(item: MediaAssetRecord) {
    try {
      void navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 1800);
      onMessage("Media URL copied to clipboard.");
    } catch {
      onMessage(item.url);
    }
  }

  const filtered = mediaAssets.filter((m) => {
    if (tagFilter !== "ALL" && m.tag !== tagFilter) return false;
    if (folderFilter !== "ALL" && (m.folder || "General") !== folderFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.label.toLowerCase().includes(q) ||
      m.filename.toLowerCase().includes(q) ||
      m.altText.toLowerCase().includes(q) ||
      (m.folder || "").toLowerCase().includes(q)
    );
  });

  const totalBytes = mediaAssets.reduce((sum, m) => sum + (m.sizeBytes || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-white/10 bg-[#0C0E18] p-6">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F4F6FB]">
            {pick(lang, "Media Manager (Images & Videos)", "मीडिया मैनेजर (इमेज और वीडियो)")}
          </h2>
          <p className="mt-1 text-xs text-[#98A0B8]">
            {mediaAssets.length} assets · {formatBytes(totalBytes)} total · Official MS logo, Founder photo, and SBI UPI QR code are locked and protected from replace/delete.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          >
            {folders.map((f) => (
              <option key={f} value={f}>
                Folder: {f}
              </option>
            ))}
          </select>
          <select
            value={uploadTag}
            onChange={(e) => setUploadTag(e.target.value as MediaAssetRecord["tag"])}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          >
            {TAG_OPTIONS.map((t) => (
              <option key={t} value={t}>
                Tag: {t}
              </option>
            ))}
          </select>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-3.5 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Upload Images"}
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={uploading}
              onChange={(e) => void handleImageUpload(e)}
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#00D4FF]/45 bg-[#00D4FF]/10 px-3.5 py-2 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/20">
            <Film className="h-3.5 w-3.5" />
            Upload Video
            <input
              type="file"
              accept="video/mp4,video/webm,video/ogg"
              className="hidden"
              disabled={uploading}
              onChange={(e) => void handleVideoUpload(e)}
            />
          </label>
        </div>
      </div>

      <div className="grid gap-3 rounded-xl border border-white/10 bg-[#0C0E18] p-4 sm:grid-cols-3">
        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#98A0B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search label, filename, alt text..."
            className="w-full rounded-lg border border-white/15 bg-[#05050A] py-2 pl-9 pr-3 text-xs text-[#F4F6FB]"
          />
        </label>
        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
        >
          <option value="ALL">All Folders ({mediaAssets.length})</option>
          {folders.map((f) => {
            const count = mediaAssets.filter((m) => (m.folder || "General") === f).length;
            if (count === 0 && !PRESET_FOLDERS.includes(f)) return null;
            return (
              <option key={f} value={f}>
                {f} ({count})
              </option>
            );
          })}
        </select>
        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value as "ALL" | MediaAssetRecord["tag"])}
          className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
        >
          <option value="ALL">All Tags ({mediaAssets.length})</option>
          {TAG_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {t.toUpperCase()} ({mediaAssets.filter((m) => m.tag === t).length})
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#0C0E18] p-12 text-center">
          <ImageIcon className="mx-auto h-8 w-8 text-[#98A0B8]/50" />
          <p className="mt-3 text-xs text-[#98A0B8]">No images or videos match your filter.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const isVideo = item.mediaKind === "video" || item.mimeType.startsWith("video/");
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0C0E18]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#05050A]">
                  {isVideo ? (
                    <video
                      src={item.url}
                      controls
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src={item.url}
                      alt={item.altText || item.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  )}
                  {item.isProtected && (
                    <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/40 bg-black/80 px-2 py-0.5 text-[10px] font-semibold text-[#D4AF37]">
                      <Lock className="h-2.5 w-2.5" />
                      Protected Brand Asset
                    </span>
                  )}
                  {isVideo && (
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-semibold text-[#00D4FF]">
                      <Film className="h-2.5 w-2.5" />
                      Video
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div>
                    <p className="truncate text-sm font-semibold text-[#F4F6FB]">{item.label}</p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-[#00D4FF]">
                      {item.url}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#98A0B8]">
                      <FolderOpen className="h-3 w-3" />
                      <span>{item.folder || "General"}</span> · {item.tag.toUpperCase()} ·{" "}
                      {formatBytes(item.sizeBytes)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 border-t border-white/10 pt-3">
                    <button
                      type="button"
                      onClick={() => copyUrl(item)}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy URL
                        </>
                      )}
                    </button>
                    {!item.isProtected && (
                      <label
                        className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-white/15 p-1.5 text-[#98A0B8] hover:border-[#00D4FF] hover:text-[#00D4FF]"
                        title="Replace file in place"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${replacingId === item.id ? "animate-spin" : ""}`}
                        />
                        <input
                          type="file"
                          accept={
                            isVideo
                              ? "video/mp4,video/webm,video/ogg"
                              : "image/png,image/jpeg,image/webp"
                          }
                          className="hidden"
                          disabled={replacingId === item.id}
                          onChange={(e) => void handleReplaceFile(item, e)}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing({ ...item, folder: item.folder || "General" })}
                      className="cursor-pointer rounded-lg border border-white/15 p-1.5 text-[#98A0B8] hover:border-[#00D4FF] hover:text-[#F4F6FB]"
                      title="Edit metadata & folder"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {!item.isProtected && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="cursor-pointer rounded-lg border border-rose-500/25 p-1.5 text-rose-400 hover:bg-rose-500/10"
                        title="Delete file"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0C0E18] p-4 space-y-4 sm:p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                Edit Media Details
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Label</span>
              <input
                value={editing.label}
                onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Alt Text (SEO / Accessibility)</span>
              <input
                value={editing.altText}
                onChange={(e) => setEditing({ ...editing, altText: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Folder</span>
                <input
                  list="stl-folder-options"
                  value={editing.folder || "General"}
                  onChange={(e) => setEditing({ ...editing, folder: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
                <datalist id="stl-folder-options">
                  {folders.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Category Tag</span>
                <select
                  value={editing.tag}
                  onChange={(e) =>
                    setEditing({ ...editing, tag: e.target.value as MediaAssetRecord["tag"] })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  {TAG_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#98A0B8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void saveMetadata()}
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
              >
                Save Details
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Media File?"
          message={`Permanently delete "${deleteTarget.label}" (${deleteTarget.filename})? Make sure no active page or section references this URL.`}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
