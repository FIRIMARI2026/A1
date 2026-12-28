import { useMemo, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Check, Copy, ExternalLink, Play } from "lucide-react";
import { safeExternalUrl, wrapSvgAsHtml } from "../lib/files";
import { MathPlotBlock } from "./MathPlotBlock";
import { ChartBlock } from "./ChartBlock";
import { MermaidBlock } from "./MermaidBlock";
import { InlineSvgBlock } from "./InlineSvgBlock";

interface MarkdownRendererProps {
  content: string;
  copyLabel?: string;
  copiedLabel?: string;
  previewLabel?: string;
  onPreviewHtml?: (html: string) => void;
}

/**
 * Normalizes alternate LaTeX delimiters (\[...\], \(...\)) into remark-math
 * compatible $$...$$ / $...$ syntax while leaving code blocks untouched.
 */
function normalizeMathContent(raw: string): string {
  if (!raw) return "";
  // Split around fenced code blocks and inline code so code is never altered
  const segments = raw.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment;
      let out = segment;
      // Display math: \[ ... \] -> $$ ... $$
      out = out.replace(/\\\[([\s\S]*?)\\\]/g, (_m, expr: string) => {
        const trimmed = expr.trim();
        return trimmed ? `\n\n$$\n${trimmed}\n$$\n\n` : "";
      });
      // Inline math: \( ... \) -> $...$
      out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_m, expr: string) => {
        const trimmed = expr.trim();
        return trimmed ? `$${trimmed}$` : "";
      });
      return out;
    })
    .join("");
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
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 max-w-full">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900/90 text-xs text-slate-400">
        <span className="font-mono truncate">{language || "code"}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {canPreview && (
            <button
              type="button"
              onClick={handlePreview}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span className="hidden sm:inline">{previewLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-800 text-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? copiedLabel : copyLabel}</span>
          </button>
        </div>
      </div>
      <pre className="p-3 sm:p-3.5 overflow-x-auto text-[12.5px] sm:text-[13px] leading-relaxed font-mono max-w-full">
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
  const normalized = useMemo(() => normalizeMathContent(content), [content]);

  return (
    <div className="aerox-prose min-w-0 max-w-full">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]]}
        rehypePlugins={[
          [rehypeKatex, { strict: false, throwOnError: false, errorColor: "inherit" }],
        ]}
        components={{
          a({ href, children }) {
            const safe = href ? safeExternalUrl(href) : null;
            if (!safe) return <span>{children}</span>;
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA] hover:underline break-all sm:break-normal"
              >
                <span>{children}</span>
                <ExternalLink className="w-3 h-3 inline shrink-0 opacity-70" />
              </a>
            );
          },
          table({ children }) {
            return (
              <div className="my-3 w-full max-w-full overflow-x-auto rounded-lg border border-slate-200/70 dark:border-slate-800/80">
                <table>{children}</table>
              </div>
            );
          },
          pre({ children }: { children?: ReactNode }) {
            return <>{children}</>;
          },
          code({ className, children }) {
            const match = /language-([\w-]+)/.exec(className || "");
            const rawText = String(children ?? "").replace(/\n$/, "");
            const lang = match ? match[1].toLowerCase() : "";
            const isBlock = Boolean(match) || rawText.includes("\n");
            if (isBlock) {
              if (lang === "plot") return <MathPlotBlock raw={rawText} />;
              if (lang === "chart") return <ChartBlock raw={rawText} />;
              if (lang === "mermaid") return <MermaidBlock code={rawText} />;
              if (
                lang === "svg" ||
                lang === "diagram" ||
                (lang === "xml" && rawText.trim().startsWith("<svg"))
              ) {
                return <InlineSvgBlock code={rawText} onPreviewHtml={onPreviewHtml} />;
              }
              return (
                <CodeBlock
                  language={lang}
                  code={rawText}
                  copyLabel={copyLabel}
                  copiedLabel={copiedLabel}
                  previewLabel={previewLabel}
                  onPreviewHtml={onPreviewHtml}
                />
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md bg-slate-200/75 dark:bg-slate-800/90 font-mono text-[0.875em] text-slate-900 dark:text-slate-100 break-words">
                {children}
              </code>
            );
          },
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
