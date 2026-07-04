import React from 'react';

export default function DeleteModal({
  showDeleteModal,
  setShowDeleteModal,
  itemsToPurge,
  setItemsToPurge,
  executeBulkDelete,
}) {
  if (!showDeleteModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[380px] border border-neutral-900 bg-black p-5 font-mono text-white space-y-4 rounded">
        <div className="text-xs text-red-400 font-bold border-b border-neutral-900 pb-2">
          Delete items permanently?
        </div>
        <p className="text-xs text-neutral-400">Are you sure you want to delete these items from storage?</p>
        <div className="max-h-24 overflow-y-auto border border-neutral-950 bg-neutral-950/50 p-2 rounded text-[11px] text-neutral-400 space-y-1 scrollbar-none">
          {itemsToPurge.map((item, idx) => (
            <div key={idx} className="truncate">• {item.name}</div>
          ))}
        </div>
        <div className="flex justify-end gap-2 text-xs pt-1">
          <button
            onClick={() => { setShowDeleteModal(false); setItemsToPurge([]); }}
            className="px-3 py-1.5 border border-neutral-900 text-neutral-400 rounded hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={executeBulkDelete}
            className="px-3 py-1.5 bg-red-950/30 border border-red-900 text-red-400 rounded hover:bg-red-900 hover:text-white"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
