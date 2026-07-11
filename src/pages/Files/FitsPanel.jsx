import React from 'react';
import { X, Menu } from 'lucide-react';
import FitsViewer from '../../components/FitsViewer';

export default function FitsPanel({
  selectedFitsUrl,
  selectedFitsDownloadUrl,
  imageOnlyMode,
  sidebarOpen,
  setSidebarOpen,
  handleCloseFile,
  activeFileParam,
}) {
  if (!selectedFitsUrl) return null;

  return (
    <div
      id="fits-canvas-viewport-panel"
      className="h-full relative bg-neutral-950 flex flex-col min-w-0 overflow-hidden w-full"
    >
      {!imageOnlyMode && (
        <div className="absolute top-4 left-4 z-50 flex items-center gap-2">
          <button
            className="flex items-center justify-center border border-neutral-900 bg-black/60 text-neutral-400 p-2 rounded backdrop-blur-md transition hover:text-white hover:bg-black"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title="Toggle Sidebar"
          >
            <Menu size={14} />
          </button>
        </div>
      )}

      {!imageOnlyMode && (
        <button
          className="absolute top-4 right-4 z-50 flex items-center justify-center border border-neutral-900 bg-black/60 text-neutral-400 p-2 rounded backdrop-blur-md transition hover:text-white hover:bg-black"
          onClick={handleCloseFile}
        >
          <X size={14} />
        </button>
      )}

      <div className={`w-full h-full overflow-hidden flex items-center justify-center bg-black ${imageOnlyMode ? 'p-0' : 'pl-14 pt-14 pr-14 pb-4'}`}>
        <FitsViewer bucketUrl={selectedFitsUrl} downloadUrl={selectedFitsDownloadUrl} filename={activeFileParam} />
      </div>
    </div>
  );
}
