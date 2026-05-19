import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

/* ─── Inline markdown: **bold** and `code` ───────────────────── */
export const renderInline = (text: string): React.ReactNode => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**'))
      return <strong key={i} className="font-semibold text-zinc-900 dark:text-white">{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`'))
      return (
        <code key={i} className="px-1.5 py-0.5 rounded-md bg-violet-50 dark:bg-violet-500/10 text-[13px] font-mono text-violet-700 dark:text-violet-300 border border-violet-200/50 dark:border-violet-500/20">
          {part.slice(1, -1)}
        </code>
      );
    return <span key={i}>{part}</span>;
  });
};

/* ─── Fenced code block with copy button ─────────────────────── */
export const CodeBlock = ({ lang, code }: { lang: string; code: string }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="my-3 rounded-xl overflow-hidden border border-zinc-200/80 dark:border-zinc-700/60 bg-zinc-50 dark:bg-zinc-900/80 shadow-sm">
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-100 dark:bg-zinc-800/80 border-b border-zinc-200/80 dark:border-zinc-700/60">
        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{lang || 'code'}</span>
        <button onClick={handleCopy} className="flex items-center gap-1.5 text-[11px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors">
          {copied ? <><Check className="h-3 w-3 text-emerald-500" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed" style={{ scrollbarWidth: 'thin' }}>
        <code className="font-mono text-zinc-800 dark:text-zinc-200 whitespace-pre">{code}</code>
      </pre>
    </div>
  );
};

/* ─── Full markdown block renderer ───────────────────────────── */
export const renderContent = (text: string) => {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trimStart().startsWith('```')) {
      const lang = line.trimStart().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      elements.push(<CodeBlock key={`code-${i}`} lang={lang} code={codeLines.join('\n')} />);
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      elements.push(<hr key={`hr-${i}`} className="my-4 border-zinc-200/60 dark:border-zinc-700/40" />);
      i++; continue;
    }

    // Headings
    if (line.startsWith('### ')) { elements.push(<h4 key={i} className="text-[14px] font-semibold text-zinc-800 dark:text-zinc-200 mt-4 mb-1.5">{renderInline(line.slice(4))}</h4>); i++; continue; }
    if (line.startsWith('## '))  { elements.push(<h3 key={i} className="text-[15px] font-bold text-zinc-900 dark:text-white mt-5 mb-2">{renderInline(line.slice(3))}</h3>); i++; continue; }
    if (line.startsWith('# '))   { elements.push(<h2 key={i} className="text-lg font-bold text-zinc-900 dark:text-white mt-5 mb-2">{renderInline(line.slice(2))}</h2>); i++; continue; }

    // List items
    if (line.startsWith('- ') || line.startsWith('* ')) {
      elements.push(
        <li key={i} className="ml-5 text-[14.5px] text-zinc-700 dark:text-zinc-300 leading-relaxed list-disc marker:text-violet-400 dark:marker:text-violet-500">
          {renderInline(line.slice(2))}
        </li>
      );
      i++; continue;
    }
    if (/^\d+\.\s/.test(line)) {
      elements.push(
        <li key={i} className="ml-5 text-[14.5px] text-zinc-700 dark:text-zinc-300 leading-relaxed list-decimal marker:text-violet-400 dark:marker:text-violet-500 marker:font-semibold">
          {renderInline(line.replace(/^\d+\.\s/, ''))}
        </li>
      );
      i++; continue;
    }

    // Empty line
    if (!line.trim()) { elements.push(<div key={i} className="h-2.5" />); i++; continue; }

    // Normal paragraph
    elements.push(<p key={i} className="text-[14.5px] text-zinc-700 dark:text-zinc-300 leading-[1.75] break-words">{renderInline(line)}</p>);
    i++;
  }
  return elements;
};

/* ─── Strip markdown for previews ────────────────────────────── */
export const stripMarkdown = (text: string): string =>
  text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^[-*]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\n{2,}/g, ' ')
    .trim();
