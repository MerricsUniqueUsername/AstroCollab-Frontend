import React from 'react';
import { ChevronLeft, Upload, FolderPlus, Check, X, Trash2, Globe } from 'lucide-react';

export default function Toolbar({
  depthStack,
  loading,
  uploading,
  uploadProgress,
  navigateBack,
  publishableSelectedItems,
  privatizableSelectedItems,
  selectedItems,
  setItemsToPurge,
  setShowDeleteModal,
  handleBulkPublish,
  handleBulkMakePrivate,
  showFolderInput,
  setShowFolderInput,
  newFolderName,
  setNewFolderName,
  handleCreateFolder,
  canModifyCurrentPath,
  handleUpload,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 min-h-8">
      {depthStack.length > 1 ? (
        <button
          disabled={loading || uploading}
          onClick={navigateBack}
          className="flex items-center gap-1 px-2.5 py-1.5 border border-neutral-900 bg-black rounded text-xs transition hover:bg-white hover:text-black disabled:opacity-20"
        >
          <ChevronLeft size={14} /> Back
        </button>
      ) : <div />}

      <div className="flex items-center gap-2 ml-auto sm:ml-0">
        {publishableSelectedItems.length > 0 && (
          <button
            onClick={(e) => { e.stopPropagation(); handleBulkPublish(); }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 border border-emerald-900 bg-emerald-950/20 text-emerald-400 rounded text-xs transition hover:bg-emerald-900 hover:text-white"
          >
            <Globe size={14} /> Make Public ({publishableSelectedItems.length})
          </button>
        )}
        {privatizableSelectedItems.length > 0 && (
          <button
            onClick={(e) => { e.stopPropagation(); handleBulkMakePrivate(); }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 border border-amber-900 bg-amber-950/20 text-amber-400 rounded text-xs transition hover:bg-amber-900 hover:text-white"
          >
            <Globe size={14} /> Make Private ({privatizableSelectedItems.length})
          </button>
        )}
        {selectedItems.length > 0 && (
          <button
            onClick={(e) => { e.stopPropagation(); setItemsToPurge(selectedItems); setShowDeleteModal(true); }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 border border-red-900 bg-red-950/20 text-red-400 rounded text-xs transition hover:bg-red-900 hover:text-white"
          >
            <Trash2 size={14} /> Delete ({selectedItems.length})
          </button>
        )}

        {showFolderInput ? (
          <div className="flex items-center border border-neutral-800 bg-black rounded overflow-hidden">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
              className="bg-transparent text-xs px-2 py-1 outline-none text-white w-24 sm:w-32 placeholder-neutral-700"
            />
            <button onClick={handleCreateFolder} className="p-1.5 border-l border-neutral-800 hover:bg-neutral-900 text-neutral-400 hover:text-white">
              <Check size={12} />
            </button>
            <button onClick={() => { setShowFolderInput(false); setNewFolderName(""); }} className="p-1.5 border-l border-neutral-800 hover:bg-neutral-900 text-neutral-400 hover:text-red-500">
              <X size={12} />
            </button>
          </div>
        ) : canModifyCurrentPath && (
          <button
            onClick={() => setShowFolderInput(true)}
            disabled={uploading || loading}
            className="flex items-center gap-1 px-2.5 py-1.5 border border-neutral-900 bg-black rounded text-xs transition hover:bg-white hover:text-black disabled:opacity-40"
          >
            <FolderPlus size={14} /> Folder
          </button>
        )}

        {canModifyCurrentPath && (
          <label className={`flex items-center gap-1.5 px-2.5 py-1.5 border border-neutral-900 bg-black rounded text-xs transition ${uploading ? 'border-neutral-700 text-neutral-400 pointer-events-none' : 'hover:bg-white hover:text-black cursor-pointer'} ${loading && !uploading ? 'opacity-40 pointer-events-none' : ''}`}>
            <Upload size={14} className={uploading ? 'animate-pulse text-neutral-400' : ''} />
            <span>{uploading ? `Uploading ${uploadProgress}%` : 'Upload'}</span>
            <input type="file" className="hidden" onChange={handleUpload} disabled={uploading || loading} />
          </label>
        )}
      </div>
    </div>
  );
}
