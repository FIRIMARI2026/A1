import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy, ExternalLink, Play } from "lucide-react";
import { safeExternalUrl, wrapSvgAsHtml } from "../lib/files";

interface MarkdownRendererProps {
  content: string;
  copyLabel?: string;
  copiedLabel?: string;
  previewLabel?: string;
  onPreviewHtml?: (html: string) => void;
}

function CodeBlock({
  language,
  code,
  copyLabel = "Nusxalash",
  copiedLabel = "Nusxalandi",
  previewLabel = "Natijani ko'rish",
  onPreviewHtml,
}: {
  language: string;
  code: string;
  copyLabel?: string;
  copiedLabel?: string;
  previewLabel?: string;
  onPreviewHtml?: (html: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const canPreview =
    Boolean(onPreviewHtml) &&
    (language === "html" ||
      language === "htm" ||
      language === "svg" ||
      (language === "xml" && code.trim().startsWith("<svg")));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handlePreview = () => {
    if (!onPreviewHtml) return;
    if (language === "svg" || code.trim().startsWith("<svg")) {
      onPreviewHtml(wrapSvgAsHtml(code));
    } else {
      onPreviewHtml(code);
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800 bg-slate-900/90 text-xs text-slate-400">
        <span className="font-mono">{language || "code"}</span>
        <div className="flex items-center gap-2">
          {canPreview && (
            <button
              type="button"
              onClick={handlePreview}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              {previewLabel}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-800 text-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? copiedLabel : copyLabel}</span>
          </button>
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({
  content,
  copyLabel,
  copiedLabel,
  previewLabel,
  onPreviewHtml,
}: MarkdownRendererProps) {
  return (
    <div className="aerox-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children }) {
            const safe = href ? safeExternalUrl(href) : null;
            if (!safe) return <span>{children}</span>;
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA] hover:underline"
              >
                <span>{children}</span>
                <ExternalLink className="w-3 h-3 inline shrink-0 opacity-70" />
              </a>
            );
          },
          pre({ children }: { children?: ReactNode }) {
            return <>{children}</>;
          },
          code({ className, children }) {
            const match = /language-([\w-]+)/.exec(className || "");
            const rawText = String(children ?? "").replace(/\n$/, "");
            const isBlock = Boolean(match) || rawText.includes("\n");
            if (isBlock) {
              return (
                <CodeBlock
                  language={match ? match[1].toLowerCase() : ""}
                  code={rawText}
                  copyLabel={copyLabel}
                  copiedLabel={copiedLabel}
                  previewLabel={previewLabel}
                  onPreviewHtml={onPreviewHtml}
                />
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md bg-slate-200/75 dark:bg-slate-800/90 font-mono text-[0.875em] text-slate-900 dark:text-slate-100">
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
