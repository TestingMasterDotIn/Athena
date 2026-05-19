import React, { useState } from 'react';
import { Video, Archive, FileText, Image as ImageIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface Attachment {
  name: string;
  contentType: string;
  path: string;
}

interface AttachmentGalleryProps {
  attachments?: Attachment[];
  project?: string;
  folderName?: string;
  title?: React.ReactNode;
}

/** Sub-component for the Dialog media preview — tracks load errors via state */
const MediaPreview: React.FC<{ url: string; name: string; type: 'image' | 'video' }> = ({ url, name, type }) => {
  const [hasError, setHasError] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center w-full h-full">
      {type === 'image' && (
        <img
          src={url}
          alt={name}
          className="max-w-full max-h-full object-contain"
          onError={() => setHasError(true)}
        />
      )}
      {type === 'video' && (
        <video
          src={url}
          controls
          autoPlay
          className="max-w-full max-h-full"
          onError={() => setHasError(true)}
        >
          Your browser does not support the video tag.
        </video>
      )}
      {hasError && (
        <p className="mt-4 text-xs text-red-500 font-mono text-center px-4 select-all">
          File missing on server: {url}
        </p>
      )}
    </div>
  );
};

/**
 * Reusable component for rendering test attachments (screenshots, videos, traces, markdown).
 * Encapsulates URL construction, lazy loading, Dialog modals, and trace.playwright.dev linking.
 */
export const AttachmentGallery: React.FC<AttachmentGalleryProps> = ({
  attachments,
  project,
  folderName,
  title,
}) => {
  if (!attachments || attachments.length === 0) return null;

  const filteredAttachments = attachments.filter(
    att => !att.name.toLowerCase().includes('error-context') && !att.path?.endsWith('error-context.md')
  );

  const loadScreenshots = import.meta.env.VITE_LOAD_SCREENSHOTS !== 'false';
  const loadVideos = import.meta.env.VITE_LOAD_VIDEOS !== 'false';
  const loadTraces = import.meta.env.VITE_LOAD_TRACES !== 'false';

  const visibleAttachments = filteredAttachments.filter(att => {
    if (!att.path) return false;
    const isImage = att.contentType?.includes('image');
    const isVideo = att.contentType?.includes('video');
    const isTrace = att.name.toLowerCase().includes('trace') || att.contentType?.includes('zip') || att.path.endsWith('.zip');
    if (isImage && !loadScreenshots) return false;
    if (isVideo && !loadVideos) return false;
    if (isTrace && !loadTraces) return false;
    return isImage || isVideo || isTrace;
  });

  if (visibleAttachments.length === 0) return null;

  const baseUrl = process.env.NODE_ENV === 'production' ? window.location.origin : 'http://localhost:3000';

  const buildFinalUrl = (att: Attachment): string => {
    const parts = att.path.split('test-results');
    const _relativePath = parts.length > 1
      ? parts.pop()?.replace(/^[/\\]+/, '')
      : att.path.split(/[/\\]/).pop();

    if (att.path.includes('AutomationReports')) {
      const arParts = att.path.split('AutomationReports');
      return `${baseUrl}/AutomationReports${arParts.pop()?.replace(/\\/g, '/')}`;
    }

    const folderMatch = att.path.match(/test-results[/\\](.+)$/);
    const tail = folderMatch ? folderMatch[1].replace(/\\/g, '/') : att.path.split(/[/\\]/).pop();

    if (project && folderName && tail) {
      return `${baseUrl}/AutomationReports/${project}/${folderName}/test-results/${tail}`;
    }
    return `${baseUrl}/AutomationReports/test-results/${tail}`;
  };

  return (
    <div className="mt-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
        <ImageIcon className="h-3.5 w-3.5" />
        {title || "Attachments"}
      </h4>
      <div className="flex flex-wrap gap-3">
        {visibleAttachments.map((att, idx) => {
          if (!att.path) return null;

          const finalUrl = buildFinalUrl(att);

          const isImage = att.contentType?.includes('image');
          const isVideo = att.contentType?.includes('video');
          const isTrace = att.name.toLowerCase().includes('trace') || att.contentType?.includes('zip') || att.path.endsWith('.zip');
          const isMarkdown = att.name.toLowerCase().includes('context') || att.path.endsWith('.md');
          const isOther = !isImage && !isVideo && !isTrace && !isMarkdown;

          // console.log(`[AttachmentGallery] ${att.path} -> ${finalUrl}`);

          const handleMediaClick = (e: React.MouseEvent) => {
            if (isTrace) {
              e.stopPropagation();
              setTimeout(() => window.open(`https://trace.playwright.dev/?trace=${encodeURIComponent(finalUrl)}`, '_blank'), 100);
            } else if (isMarkdown || isOther) {
              e.stopPropagation();
              setTimeout(() => window.open(finalUrl, '_blank'), 100);
            }
          };

          const triggerCard = (
            <div
              onClick={(!isImage && !isVideo) ? handleMediaClick : undefined}
              className={`cursor-pointer group relative rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 overflow-hidden transition-all duration-300 inline-block w-24 h-24 flex-shrink-0 ${isImage || isVideo ? 'transform hover:scale-105 hover:border-blue-500' : 'hover:bg-slate-100 hover:border-indigo-500 dark:hover:bg-slate-800'}`}
              title={`Requesting: ${finalUrl}`}
            >
              {isImage && (
                <img
                  src={finalUrl}
                  alt={att.name}
                  loading="lazy"
                  className="w-full h-full object-cover opacity-80 group-hover:opacity-100"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjOTRhM2I4IiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHJlY3Qgd2lkdGg9IjE4IiBoZWlnaHQ9IjE4IiB4PSIzIiB5PSIzIiByeD0iMiIgcnk9IjIiLz48Y2lyY2xlIGN4PSI5IiBjeT0iOSIgcj0iMiIvPjxwYXRoIGQ9Im0yMSAxNS0zLjA4Ni0zLjA4NmEyIDIgMCAwIDAtMi44MjggMGwtNjEgNiIvPjwvc3ZnPg==';
                  }}
                />
              )}
              {isVideo && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500">
                  <Video className="h-8 w-8 mb-1" />
                  <span className="text-[10px]">Video</span>
                </div>
              )}
              {isTrace && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400">
                  <Archive className="h-8 w-8 mb-1" />
                  <span className="text-[10px]">Trace Viewer</span>
                </div>
              )}
              {isMarkdown && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400">
                  <FileText className="h-8 w-8 mb-1" />
                  <span className="text-[10px]">Text Log</span>
                </div>
              )}
              {isOther && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500">
                  <FileText className="h-8 w-8 mb-1" />
                  <span className="text-[10px]">File</span>
                </div>
              )}
              <div className="absolute bottom-0 w-full bg-black/60 backdrop-blur-sm text-[10px] text-white p-1 truncate text-center pointer-events-none">
                {att.name}
              </div>
            </div>
          );

          if (isImage || isVideo) {
            return (
              <Dialog key={idx}>
                <DialogTrigger asChild>
                  {triggerCard}
                </DialogTrigger>
                <DialogContent className="max-w-4xl w-[90vw] p-0 overflow-hidden bg-black/95 border-none">
                  <DialogHeader className="absolute top-0 z-50 w-full bg-gradient-to-b from-black/80 to-transparent p-4 pb-12 pointer-events-none">
                    <DialogTitle className="text-white text-sm opacity-90">{att.name}</DialogTitle>
                  </DialogHeader>
                  <div className="flex items-center justify-center w-full h-[80vh]">
                    <MediaPreview url={finalUrl} name={att.name} type={isImage ? 'image' : 'video'} />
                  </div>
                </DialogContent>
              </Dialog>
            );
          }

          return <React.Fragment key={idx}>{triggerCard}</React.Fragment>;
        })}
      </div>
    </div>
  );
};

export default AttachmentGallery;

