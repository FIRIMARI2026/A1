import type { Attachment } from "../types";

const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12 MB

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "csv",
  "json",
  "xml",
  "yaml",
  "yml",
  "js",
  "ts",
  "tsx",
  "jsx",
  "py",
  "html",
  "css",
  "sql",
  "go",
  "rs",
  "java",
  "c",
  "cpp",
  "sh",
]);

function genId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function readFileAsAttachment(file: File): Promise<Attachment> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`Fayl hajmi 12 MB dan oshmasligi kerak: ${file.name}`);
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isTextLike =
    file.type.startsWith("text/") ||
    file.type === "application/json" ||
    file.type === "application/xml" ||
    TEXT_EXTENSIONS.has(ext);

  if (isTextLike) {
    const textContent = await file.text();
    return {
      id: genId(),
      name: file.name,
      mimeType: file.type || "text/plain",
      size: file.size,
      data: "",
      kind: "text",
      textContent,
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Faylni o'qishda xatolik yuz berdi."));
    reader.readAsDataURL(file);
  });

  const commaIdx = dataUrl.indexOf(",");
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  let kind: Attachment["kind"] = "document";
  if (file.type.startsWith("image/")) kind = "image";
  else if (file.type.startsWith("audio/")) kind = "audio";
  else if (file.type.startsWith("video/")) kind = "video";

  return {
    id: genId(),
    name: file.name,
    mimeType: file.type || (kind === "document" ? "application/pdf" : "application/octet-stream"),
    size: file.size,
    data: base64,
    kind,
    previewUrl: kind === "image" ? dataUrl : undefined,
  };
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIdx = dataUrl.indexOf(",");
      resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    };
    reader.onerror = () => reject(new Error("Audio faylni qayta ishlashda xatolik."));
    reader.readAsDataURL(blob);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function safeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadBase64File(filename: string, base64: string, mime: string) {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([new Uint8Array(byteNumbers)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function extractHtmlCodeBlock(markdown: string): string | null {
  const match = markdown.match(/```(?:html|htm)\s*\n([\s\S]*?)```/i);
  if (match && match[1]) {
    return match[1].trim();
  }
  const openMatch = markdown.match(/```(?:html|htm)\s*\n([\s\S]*)$/i);
  if (openMatch && openMatch[1]) {
    return openMatch[1].trim();
  }
  if (/<!doctype html>/i.test(markdown)) {
    return markdown.slice(markdown.search(/<!doctype html>/i)).trim();
  }
  return null;
}

export function wrapSvgAsHtml(svgCode: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  html, body { margin: 0; padding: 24px; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0f172a; box-sizing: border-box; }
  svg { max-width: 100%; height: auto; }
</style>
</head>
<body>${svgCode}</body>
</html>`;
}
