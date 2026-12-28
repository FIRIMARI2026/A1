import type { Conversation } from "../types";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildConversationHtml(conv: Conversation): string {
  const body = conv.messages
    .map((m) => {
      const label = m.role === "user" ? "Siz" : "AeroX";
      const bg = m.role === "user" ? "#EFF6FF" : "#F8FAFC";
      const border = m.role === "user" ? "#BFDBFE" : "#E2E8F0";
      const safe = escapeHtml(m.text || "").replace(/\n/g, "<br/>");
      return `
        <div style="margin:14px 0;padding:12px 16px;border-radius:10px;background:${bg};border:1px solid ${border};page-break-inside:avoid;">
          <div style="font-size:11px;font-weight:700;color:#1D4ED8;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.04em;">${label}</div>
          <div style="font-size:13.5px;line-height:1.65;color:#0F172A;word-wrap:break-word;">${safe}</div>
        </div>
      `;
    })
    .join("");

  return `<!doctype html>
<html lang="uz">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(conv.title || "AeroX suhbat")}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0F172A; max-width: 780px; margin: 28px auto; padding: 0 20px; }
    h1 { font-size: 20px; margin: 0 0 6px; color: #0F172A; }
    .meta { font-size: 12px; color: #64748B; margin-bottom: 18px; border-bottom: 1px solid #E2E8F0; padding-bottom: 10px; }
    @media print { body { margin: 0; max-width: none; } }
  </style>
</head>
<body>
  <h1>${escapeHtml(conv.title || "AeroX suhbat")}</h1>
  <div class="meta">AeroX AI · ${new Date().toLocaleDateString("uz-UZ")} · ${conv.messages.length} xabar</div>
  ${body}
</body>
</html>`;
}

export function exportChatAsMarkdown(conv: Conversation): void {
  if (!conv.messages.length) return;
  const md = [
    `# ${conv.title || "AeroX suhbat"}`,
    "",
    ...conv.messages.map((m) => `### ${m.role === "user" ? "Siz" : "AeroX"}\n\n${m.text}`),
  ].join("\n\n---\n\n");
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `aerox-${(conv.title || "suhbat").toLowerCase().replace(/[^a-z0-9]+/gi, "-").slice(0, 32)}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportChatAsTxt(conv: Conversation): void {
  if (!conv.messages.length) return;
  const txt = [
    `${conv.title || "AeroX suhbat"}`,
    `AeroX AI · ${new Date().toLocaleDateString("uz-UZ")}`,
    "========================================",
    ...conv.messages.map((m) => {
      const who = m.role === "user" ? "SIZ" : "AEROX";
      const plain = (m.text || "")
        .replace(/```[\w-]*\n([\s\S]*?)```/g, "$1")
        .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
        .trim();
      return `[${who}]\n${plain}`;
    }),
  ].join("\n\n----------------------------------------\n\n");
  const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `aerox-${(conv.title || "suhbat").toLowerCase().replace(/[^a-z0-9]+/gi, "-").slice(0, 32)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportChatAsWord(conv: Conversation): void {
  if (!conv.messages.length) return;
  const html = buildConversationHtml(conv);
  const blob = new Blob(["\ufeff", html], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `aerox-${(conv.title || "suhbat").toLowerCase().replace(/[^a-z0-9]+/gi, "-").slice(0, 32)}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportChatAsPdf(conv: Conversation): void {
  if (!conv.messages.length) return;
  const html = buildConversationHtml(conv);
  // Use a hidden iframe print dialog so it works cleanly inside embedded views without window.open popups
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1000);
    }
  }, 250);
}

export async function shareChatText(conv: Conversation): Promise<"shared" | "copied" | "failed"> {
  if (!conv.messages.length) return "failed";
  const text = [
    conv.title || "AeroX suhbat",
    "",
    ...conv.messages.map((m) => `${m.role === "user" ? "Siz" : "AeroX"}:\n${m.text}`),
  ].join("\n\n---\n\n");

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: conv.title || "AeroX suhbat",
        text: text.slice(0, 8000),
      });
      return "shared";
    } catch {
      // fall through to copy
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
