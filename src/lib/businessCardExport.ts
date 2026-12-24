export interface DigitalBusinessCardPayload {
  brand: string;
  tagline: string;
  owner: string;
  designation: string;
  email: string;
  phone?: string;
  linkedinUrl?: string | null;
  address: string;
  founderPhotoUrl?: string | null;
  brandLogoUrl?: string | null;
  websiteHost?: string;
}

const CARD_WIDTH = 1400;
const CARD_HEIGHT = 840;

function loadImageSafely(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url || typeof window === "undefined") return Promise.resolve(null);
  const trimmed = url.trim();
  if (!trimmed) return Promise.resolve(null);

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };
    const timer = window.setTimeout(() => finish(null), 4000);
    if (/^https?:\/\//i.test(trimmed)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = trimmed;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawImageCoverTop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = Math.max(0, (iw - sw) / 2);
  const sy = 0; // top-aligned so portrait faces are never cropped at forehead
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.min(dw / iw, dh / ih);
  const rw = iw * scale;
  const rh = ih * scale;
  ctx.drawImage(img, dx + (dw - rw) / 2, dy + (dh - rh) / 2, rw, rh);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        // Hard wrap ultra-long unbroken strings (such as long URLs or emails)
        let chunk = "";
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawBuildingIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  ctx.strokeRect(x + 4, y + 3, 18, 22);
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 25);
  ctx.lineTo(x + 24, y + 25);
  ctx.moveTo(x + 9, y + 9);
  ctx.lineTo(x + 11, y + 9);
  ctx.moveTo(x + 15, y + 9);
  ctx.lineTo(x + 17, y + 9);
  ctx.moveTo(x + 9, y + 14);
  ctx.lineTo(x + 11, y + 14);
  ctx.moveTo(x + 15, y + 14);
  ctx.lineTo(x + 17, y + 14);
  ctx.stroke();
  ctx.strokeRect(x + 10, y + 19, 6, 6);
  ctx.restore();
}

function drawMailIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  drawRoundedRectPath(ctx, x + 2, y + 5, 22, 16, 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 3, y + 7);
  ctx.lineTo(x + 13, y + 15);
  ctx.lineTo(x + 23, y + 7);
  ctx.stroke();
  ctx.restore();
}

function drawPhoneIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawRoundedRectPath(ctx, x + 6, y + 2, 14, 22, 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 11, y + 20);
  ctx.lineTo(x + 15, y + 20);
  ctx.stroke();
  ctx.restore();
}

function drawLinkedInIcon(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.fillStyle = "#0A66C2";
  drawRoundedRectPath(ctx, x + 2, y + 2, 22, 22, 5);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'bold 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText("in", x + 7, y + 13.5);
  ctx.restore();
}

function drawLocationPinIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = "rgba(0, 212, 255, 0.16)";
  ctx.lineWidth = 2.3;
  ctx.lineJoin = "round";

  const cx = x + 13;
  const cy = y + 11;
  ctx.beginPath();
  ctx.arc(cx, cy, 8, Math.PI * 0.85, Math.PI * 0.15, false);
  ctx.quadraticCurveTo(cx + 8, cy + 7, cx, y + 25);
  ctx.quadraticCurveTo(cx - 8, cy + 7, cx - 7.1, cy + 3.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.fillStyle = color;
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function getInitialsText(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

async function renderBusinessCardCanvas(
  payload: DigitalBusinessCardPayload
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  const [founderImg, logoImg] = await Promise.all([
    loadImageSafely(payload.founderPhotoUrl),
    loadImageSafely(payload.brandLogoUrl),
  ]);

  // Solid base for crisp PNG & JPEG-backed PDF export
  ctx.fillStyle = "#05050A";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle architectural grid
  ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx < CARD_WIDTH; gx += 56) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, CARD_HEIGHT);
    ctx.stroke();
  }
  for (let gy = 0; gy < CARD_HEIGHT; gy += 56) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(CARD_WIDTH, gy);
    ctx.stroke();
  }

  // Main card container
  const pad = 28;
  const innerW = CARD_WIDTH - pad * 2;
  const innerH = CARD_HEIGHT - pad * 2;
  const cardBg = ctx.createLinearGradient(pad, pad, CARD_WIDTH - pad, CARD_HEIGHT - pad);
  cardBg.addColorStop(0, "#0B0E1A");
  cardBg.addColorStop(0.55, "#0E1326");
  cardBg.addColorStop(1, "#090B14");

  drawRoundedRectPath(ctx, pad, pad, innerW, innerH, 28);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top studio electric cyan -> violet accent bar
  ctx.save();
  drawRoundedRectPath(ctx, pad, pad, innerW, innerH, 28);
  ctx.clip();
  const topBarGrad = ctx.createLinearGradient(pad, 0, CARD_WIDTH - pad, 0);
  topBarGrad.addColorStop(0, "#00D4FF");
  topBarGrad.addColorStop(0.65, "#8B5CF6");
  topBarGrad.addColorStop(1, "#00D4FF");
  ctx.fillStyle = topBarGrad;
  ctx.fillRect(pad, pad, innerW, 8);
  ctx.restore();

  // Left Column: Portrait + Name + Brand Logo
  const leftX = 64;
  const leftY = 70;
  const leftW = 384;
  const portraitH = 445;

  ctx.save();
  drawRoundedRectPath(ctx, leftX, leftY, leftW, portraitH, 22);
  const portraitBg = ctx.createLinearGradient(leftX, leftY, leftX + leftW, leftY + portraitH);
  portraitBg.addColorStop(0, "#0B1024");
  portraitBg.addColorStop(1, "#070912");
  ctx.fillStyle = portraitBg;
  ctx.fill();
  ctx.clip();

  if (founderImg) {
    ctx.fillStyle = "#E9EEF5";
    ctx.fillRect(leftX, leftY, leftW, portraitH);
    drawImageCoverTop(ctx, founderImg, leftX, leftY, leftW, portraitH);
  } else {
    ctx.fillStyle = "#12172D";
    ctx.beginPath();
    ctx.arc(leftX + leftW / 2, leftY + portraitH / 2 - 26, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0, 212, 255, 0.45)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#00D4FF";
    ctx.font = 'bold 42px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(getInitialsText(payload.owner), leftX + leftW / 2, leftY + portraitH / 2 - 26);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // Bottom vignette inside portrait frame
  const overlayGrad = ctx.createLinearGradient(0, leftY + portraitH - 210, 0, leftY + portraitH);
  overlayGrad.addColorStop(0, "rgba(5, 5, 10, 0)");
  overlayGrad.addColorStop(0.5, "rgba(5, 5, 10, 0.78)");
  overlayGrad.addColorStop(1, "rgba(5, 5, 10, 0.96)");
  ctx.fillStyle = overlayGrad;
  ctx.fillRect(leftX, leftY + portraitH - 210, leftW, 210);

  // Designation Pill
  ctx.font = '600 15px "Manrope", system-ui, sans-serif';
  const desigText = payload.designation || "Founder & CEO";
  const desigW = Math.min(leftW - 44, ctx.measureText(desigText).width + 32);
  drawRoundedRectPath(ctx, leftX + 22, leftY + portraitH - 122, desigW, 30, 15);
  ctx.fillStyle = "rgba(5, 5, 10, 0.85)";
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 212, 255, 0.55)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#00D4FF";
  ctx.fillText(desigText, leftX + 38, leftY + portraitH - 102);

  // Owner Name & Brand
  ctx.fillStyle = "#F4F6FB";
  ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.owner || "MD SHAHBAZ", leftX + 22, leftY + portraitH - 54);

  ctx.fillStyle = "#C4B5FD";
  ctx.font = '600 16px "Manrope", system-ui, sans-serif';
  ctx.fillText(payload.brand || "SHAHBAZ TECH LABS", leftX + 22, leftY + portraitH - 24);
  ctx.restore();

  // Border around portrait
  drawRoundedRectPath(ctx, leftX, leftY, leftW, portraitH, 22);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Brand Logo + Tagline Card under Portrait
  const logoCardY = leftY + portraitH + 22;
  const logoCardH = 198;
  drawRoundedRectPath(ctx, leftX, logoCardY, leftW, logoCardH, 18);
  ctx.fillStyle = "rgba(5, 5, 10, 0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const logoBoxX = leftX + 22;
  const logoBoxY = logoCardY + 24;
  const logoBoxW = 76;
  const logoBoxH = 64;
  drawRoundedRectPath(ctx, logoBoxX, logoBoxY, logoBoxW, logoBoxH, 12);
  ctx.fillStyle = "#040720";
  ctx.fill();
  ctx.strokeStyle = "rgba(212, 175, 55, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (logoImg) {
    drawImageContain(ctx, logoImg, logoBoxX + 6, logoBoxY + 6, logoBoxW - 12, logoBoxH - 12);
  } else {
    ctx.fillStyle = "#D4AF37";
    ctx.font = 'bold 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText("MS", logoBoxX + 22, logoBoxY + 39);
  }

  ctx.fillStyle = "#00D4FF";
  ctx.font = '700 13px "Manrope", system-ui, sans-serif';
  ctx.fillText("VERIFIED STUDIO", logoBoxX + logoBoxW + 18, logoBoxY + 22);
  ctx.fillStyle = "#F4F6FB";
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  const brandShortLines = wrapCanvasText(ctx, payload.brand || "SHAHBAZ TECH LABS", leftW - 134);
  brandShortLines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, logoBoxX + logoBoxW + 18, logoBoxY + 48 + idx * 24);
  });

  // Tagline inside bottom box
  ctx.fillStyle = "#98A0B8";
  ctx.font = '500 16px "Manrope", system-ui, sans-serif';
  const tagLines = wrapCanvasText(
    ctx,
    payload.tagline || "Innovating Ideas. Building the Future.",
    leftW - 44
  );
  tagLines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, leftX + 22, logoCardY + 128 + idx * 24);
  });

  // Vertical Divider
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(482, 70);
  ctx.lineTo(482, 735);
  ctx.stroke();

  // Right Column: Verified Contact & Complete Business Address
  const rightX = 516;
  const rightW = CARD_WIDTH - rightX - 64; // 820px

  ctx.fillStyle = "#00D4FF";
  ctx.font = '700 14px "Manrope", system-ui, sans-serif';
  ctx.fillText("DIGITAL BUSINESS CARD", rightX, 94);

  ctx.fillStyle = "#F4F6FB";
  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.owner || "MD SHAHBAZ", rightX, 138);

  ctx.fillStyle = "#98A0B8";
  ctx.font = '500 19px "Manrope", system-ui, sans-serif';
  ctx.fillText(`${payload.designation || "Founder & CEO"} · ${payload.brand || "SHAHBAZ TECH LABS"}`, rightX, 170);

  // Subtle horizontal rule
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rightX, 194);
  ctx.lineTo(rightX + rightW, 194);
  ctx.stroke();

  let cursorY = 214;

  const drawDetailRow = (
    drawIcon: (x: number, y: number) => void,
    label: string,
    value: string,
    accentBox = false
  ) => {
    const cleanVal = value.trim();
    if (!cleanVal) return;

    ctx.font = accentBox
      ? '600 20px "Manrope", system-ui, sans-serif'
      : '500 19px "Manrope", system-ui, sans-serif';
    const textMaxW = rightW - 76;
    const lines = wrapCanvasText(ctx, cleanVal, textMaxW).slice(0, accentBox ? 3 : 2);
    const boxH = 38 + lines.length * 26 + (accentBox ? 14 : 4);

    if (accentBox) {
      drawRoundedRectPath(ctx, rightX, cursorY - 10, rightW, boxH, 14);
      ctx.fillStyle = "rgba(0, 212, 255, 0.06)";
      ctx.fill();
      ctx.strokeStyle = "rgba(0, 212, 255, 0.32)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const rowOffsetX = accentBox ? rightX + 16 : rightX;
    const rowOffsetY = accentBox ? cursorY + 4 : cursorY;

    drawIcon(rowOffsetX, rowOffsetY);

    ctx.fillStyle = "#98A0B8";
    ctx.font = '700 12px "Manrope", system-ui, sans-serif';
    ctx.fillText(label.toUpperCase(), rowOffsetX + 42, rowOffsetY + 11);

    ctx.fillStyle = "#F4F6FB";
    ctx.font = accentBox
      ? '600 20px "Manrope", system-ui, sans-serif'
      : '500 19px "Manrope", system-ui, sans-serif';
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, rowOffsetX + 42, rowOffsetY + 37 + idx * 26);
    });

    cursorY += boxH + 8;
  };

  drawDetailRow(
    (x, y) => drawBuildingIcon(ctx, x, y, "#00D4FF"),
    "Business Name",
    payload.brand || "SHAHBAZ TECH LABS"
  );

  drawDetailRow(
    (x, y) => drawMailIcon(ctx, x, y, "#00D4FF"),
    "Direct Email",
    payload.email
  );

  if (payload.phone && payload.phone.trim()) {
    drawDetailRow(
      (x, y) => drawPhoneIcon(ctx, x, y, "#00D4FF"),
      "WhatsApp / Phone",
      payload.phone
    );
  }

  if (payload.linkedinUrl && payload.linkedinUrl.trim()) {
    const cleanLinkedin = payload.linkedinUrl
      .replace(/^https?:\/\/(www\.)?/i, "")
      .replace(/\/$/, "");
    drawDetailRow(
      (x, y) => drawLinkedInIcon(ctx, x, y),
      "Official LinkedIn",
      cleanLinkedin
    );
  }

  drawDetailRow(
    (x, y) => drawLocationPinIcon(ctx, x, y, "#00D4FF"),
    "Business Address",
    payload.address,
    true
  );

  // Card bottom strip
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(64, 756);
  ctx.lineTo(CARD_WIDTH - 64, 756);
  ctx.stroke();

  ctx.fillStyle = "#98A0B8";
  ctx.font = '500 15px "Manrope", system-ui, sans-serif';
  ctx.fillText(`${payload.brand || "SHAHBAZ TECH LABS"} · Official Digital Business Card`, 64, 788);

  if (payload.websiteHost) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#00D4FF";
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(payload.websiteHost, CARD_WIDTH - 64, 788);
    ctx.textAlign = "left";
  }

  return canvas;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Could not encode canvas as ${mimeType}.`));
        }
      },
      mimeType,
      quality
    );
  });
}

function buildSingleImagePdf(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number
): Uint8Array {
  const encoder = new TextEncoder();
  const pageW = Math.round(imgWidth / 2); // 700pt landscape (2x retina scale)
  const pageH = Math.round(imgHeight / 2); // 420pt landscape

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // index 0 unused; objects are 1..5
  let cursor = 0;

  const pushText = (txt: string) => {
    const bytes = encoder.encode(txt);
    chunks.push(bytes);
    cursor += bytes.length;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    cursor += bytes.length;
  };

  pushText("%PDF-1.4\n");

  offsets.push(cursor);
  pushText("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  offsets.push(cursor);
  pushText("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  offsets.push(cursor);
  pushText(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(cursor);
  pushText(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushText("\nendstream\nendobj\n");

  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(cursor);
  pushText(
    `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
  );

  const xrefStart = cursor;
  pushText("xref\n0 6\n");
  pushText("0000000000 65535 f \n");
  for (let i = 1; i <= 5; i++) {
    pushText(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushText(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(cursor);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function isLocalAssetUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.startsWith("/") || url.startsWith("data:") || url.startsWith("blob:");
}

export async function downloadBusinessCardPng(
  payload: DigitalBusinessCardPayload
): Promise<void> {
  try {
    const canvas = await renderBusinessCardCanvas(payload);
    const pngBlob = await canvasToBlobAsync(canvas, "image/png");
    triggerBlobDownload(pngBlob, "MD-SHAHBAZ-Digital-Business-Card.png");
  } catch {
    const safeCanvas = await renderBusinessCardCanvas({
      ...payload,
      founderPhotoUrl: isLocalAssetUrl(payload.founderPhotoUrl) ? payload.founderPhotoUrl : null,
      brandLogoUrl: isLocalAssetUrl(payload.brandLogoUrl) ? payload.brandLogoUrl : null,
    });
    const pngBlob = await canvasToBlobAsync(safeCanvas, "image/png");
    triggerBlobDownload(pngBlob, "MD-SHAHBAZ-Digital-Business-Card.png");
  }
}

export async function downloadBusinessCardPdf(
  payload: DigitalBusinessCardPayload
): Promise<void> {
  let canvas = await renderBusinessCardCanvas(payload);
  let jpegBlob: Blob;
  try {
    jpegBlob = await canvasToBlobAsync(canvas, "image/jpeg", 0.95);
  } catch {
    canvas = await renderBusinessCardCanvas({
      ...payload,
      founderPhotoUrl: isLocalAssetUrl(payload.founderPhotoUrl) ? payload.founderPhotoUrl : null,
      brandLogoUrl: isLocalAssetUrl(payload.brandLogoUrl) ? payload.brandLogoUrl : null,
    });
    jpegBlob = await canvasToBlobAsync(canvas, "image/jpeg", 0.95);
  }
  const jpegBuffer = await jpegBlob.arrayBuffer();
  const pdfBytes = buildSingleImagePdf(
    new Uint8Array(jpegBuffer),
    canvas.width,
    canvas.height
  );
  const pdfBlob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
  triggerBlobDownload(pdfBlob, "MD-SHAHBAZ-Digital-Business-Card.pdf");
}
