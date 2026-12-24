import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Check, Film, Image as ImageIcon, Lock, Search, Upload, X } from "lucide-react";
import type { MediaAssetRecord } from "../types";
import { formatBytes } from "../lib/theme";

interface MediaPickerModalProps {
  token: string;
  title?: string;
  defaultTag?: MediaAssetRecord["tag"];
  acceptMedia?: "image" | "video" | "all";
  onSelect: (url: string) => void;
  onClose: () => void;
}

export function MediaPickerModal({
  token,
  title = "Select or Upload Media",
  defaultTag = "section",
  acceptMedia = "image",
  onSelect,
  onClose,
}: MediaPickerModalProps) {
  const [items, setItems] = useState<MediaAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState("ALL");
  const [error, setError] = useState("");

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/media", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setItems(data.media || []);
      } else {
        setError(data.error || "Could not load Media Library.");
      }
    } catch {
      setError("Failed to connect to Media Library.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const folders = useMemo(() => {
    const set = new Set<string>();
    items.forEach((m) => set.add(m.folder || "General"));
    return Array.from(set).sort();
  }, [items]);

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const isVideoFile = ["video/mp4", "video/webm", "video/ogg"].includes(file.type);
    const isImageFile = ["image/png", "image/jpeg", "image/webp"].includes(file.type);

    if (acceptMedia === "video" && !isVideoFile) {
      setError("Only MP4, WebM, or OGG videos are supported here.");
      return;
    }
    if (acceptMedia === "image" && !isImageFile) {
      setError("Only PNG, JPG, or WEBP images are supported.");
      return;
    }
    if (acceptMedia === "all" && !isImageFile && !isVideoFile) {
      setError("Upload a PNG/JPG/WEBP image or MP4/WebM/OGG video.");
      return;
    }

    const maxBytes = isVideoFile ? 12 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(
        isVideoFile
          ? "Video must be smaller than 12 MB."
          : "Image must be smaller than 5 MB."
      );
      return;
    }

    setUploading(true);
    setError("");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Read error"));
        reader.readAsDataURL(file);
      });
      const endpoint = isVideoFile ? "/api/admin/upload-video" : "/api/admin/upload-image";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dataUrl,
          label: file.name.replace(/\.[^.]+$/, "").slice(0, 48),
          tag: isVideoFile ? "video" : defaultTag,
          folder: isVideoFile ? "Videos" : "General",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "Upload failed.");
        return;
      }
      await loadMedia();
      onSelect(data.url);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  const filtered = items.filter((m) => {
    const kind = m.mediaKind === "video" || m.mimeType.startsWith("video/") ? "video" : "image";
    if (acceptMedia !== "all" && kind !== acceptMedia) return false;
    if (folderFilter !== "ALL" && (m.folder || "General") !== folderFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      m.label.toLowerCase().includes(q) ||
      m.filename.toLowerCase().includes(q) ||
      m.tag.toLowerCase().includes(q) ||
      (m.folder || "").toLowerCase().includes(q)
    );
  });

  const acceptAttr =
    acceptMedia === "video"
      ? "video/mp4,video/webm,video/ogg"
      : acceptMedia === "all"
        ? "image/png,image/jpeg,image/webp,video/mp4,video/webm,video/ogg"
        : "image/png,image/jpeg,image/webp";

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E18] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            {acceptMedia === "video" ? (
              <Film className="h-4 w-4 text-[#00D4FF]" />
            ) : (
              <ImageIcon className="h-4 w-4 text-[#00D4FF]" />
            )}
            <h3 className="font-display text-base font-bold text-[#F4F6FB]">{title}</h3>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-3.5 py-1.5 text-xs font-semibold text-[#05050A] hover:opacity-90">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Uploading..." : acceptMedia === "video" ? "Upload Video" : "Upload New"}
              <input
                type="file"
                accept={acceptAttr}
                className="hidden"
                disabled={uploading}
                onChange={(e) => void handleUpload(e)}
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-white/15 p-1.5 text-[#98A0B8] hover:text-[#F4F6FB]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-2 border-b border-white/10 px-5 py-3 sm:grid-cols-3">
          <label className="relative flex items-center sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#98A0B8]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                acceptMedia === "video"
                  ? "Search uploaded videos..."
                  : "Search uploaded media or brand assets..."
              }
              className="w-full rounded-lg border border-white/15 bg-[#05050A] py-2 pl-9 pr-3 text-xs text-[#F4F6FB]"
            />
          </label>
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          >
            <option value="ALL">All Folders</option>
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          {error && <p className="sm:col-span-3 text-xs text-rose-300">{error}</p>}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <p className="py-12 text-center text-xs text-[#98A0B8]">Loading media assets...</p>
          ) : filtered.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#98A0B8]">
              {acceptMedia === "video"
                ? "No uploaded videos found yet. Upload an MP4, WebM, or OGG video (up to 12 MB) above."
                : "No matching assets found. Upload a file above."}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filtered.map((item) => {
                const isVideo = item.mediaKind === "video" || item.mimeType.startsWith("video/");
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item.url)}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-white/10 bg-[#05050A] text-left transition-all hover:border-[#00D4FF]"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#121524]">
                      {isVideo ? (
                        <video
                          src={item.url}
                          muted
                          preload="metadata"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={item.url}
                          alt={item.altText || item.label}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      )}
                      {isVideo && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-medium text-[#00D4FF]">
                          <Film className="h-2.5 w-2.5" />
                          Video
                        </span>
                      )}
                      {item.isProtected && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-[#D4AF37]">
                          <Lock className="h-2.5 w-2.5" />
                          Brand
                        </span>
                      )}
                      <span className="absolute bottom-2 right-2 hidden items-center gap-1 rounded bg-[#00D4FF] px-2 py-0.5 text-[10px] font-semibold text-[#05050A] group-hover:inline-flex">
                        <Check className="h-2.5 w-2.5" />
                        Use
                      </span>
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-xs font-medium text-[#F4F6FB]">{item.label}</p>
                      <p className="mt-0.5 truncate text-[10px] text-[#98A0B8]">
                        {item.folder || "General"} · {formatBytes(item.sizeBytes)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
