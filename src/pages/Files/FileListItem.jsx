import React, { useState } from 'react';
import { Folder, File, Orbit, Check, Square, CheckSquare, Download } from 'lucide-react';

export default function FileListItem({
  el,
  isChecked,
  isOwned,
  isEditingThis,
  renameValue,
  setRenameValue,
  setEditingItemId,
  navigateToFolder,
  handleFileClick,
  toggleSelectItem,
  handleRenameSubmit,
  onContextMenu,
  draggingItem,
  setDraggingItem,
  handleMoveItem,
}) {
  const isFolder = el.type === 'folder';
  const isFits = el.name.toLowerCase().endsWith('.fits');
  const isPublic = Boolean(el.public);

  const [isDragOver, setIsDragOver] = useState(false);

  const isDraggingThis = draggingItem?.id === el.id;
  // A folder is a valid drop target when something is being dragged onto it
  // that isn't itself and isn't already inside it (server enforces deeper check)
  const isDropTarget = isFolder && draggingItem !== null && !isDraggingThis;

  function handleDragStart(e) {
    if (!isOwned) { e.preventDefault(); return; }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/json', JSON.stringify({ id: el.id, name: el.name, type: el.type }));
    setDraggingItem(el);
  }

  function handleDragEnd() {
    setDraggingItem(null);
    setIsDragOver(false);
  }

  function handleDragOver(e) {
    if (!isDropTarget) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setIsDragOver(true);
  }

  function handleDragLeave(e) {
    e.stopPropagation();
    setIsDragOver(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (!isDropTarget || !draggingItem) return;
    handleMoveItem(draggingItem, el.id);
    setDraggingItem(null);
  }

  function handleClick() {
    if (draggingItem) return; // ignore clicks during drag
    if (isFolder) navigateToFolder(el.id, el.name);
    else handleFileClick(el);
  }

  return (
    <div
      draggable={isOwned && !isEditingThis}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`group flex items-center justify-between p-2.5 border rounded transition duration-150
        ${isDraggingThis ? 'opacity-40 border-neutral-800 bg-neutral-950' : ''}
        ${isDragOver ? 'border-neutral-500 bg-neutral-900' : ''}
        ${!isDraggingThis && !isDragOver && isChecked ? 'bg-neutral-950/70 border-neutral-900' : ''}
        ${!isDraggingThis && !isDragOver && !isChecked ? 'border-transparent' : ''}
        ${isFolder && !isDraggingThis ? 'hover:bg-neutral-950 hover:border-neutral-900 cursor-pointer' : ''}
        ${!isFolder && !isDraggingThis ? 'hover:bg-neutral-950 hover:border-neutral-900 cursor-pointer text-neutral-400 hover:text-white' : ''}
        ${isOwned && !isEditingThis ? 'cursor-grab active:cursor-grabbing' : ''}
      `}
      onClick={handleClick}
      onContextMenu={(e) => { e.preventDefault(); onContextMenu(e, el); }}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div onClick={(e) => toggleSelectItem(e, el)} className={`text-neutral-700 transition ${isOwned ? 'hover:text-neutral-400' : 'opacity-30 cursor-not-allowed'}`}>
          {isChecked ? <CheckSquare size={14} className="text-white" /> : <Square size={14} className="opacity-40 group-hover:opacity-100" />}
        </div>
        {isFolder ? <Folder size={15} className={`shrink-0 ${isDragOver ? 'text-neutral-300' : 'text-neutral-500'}`} /> : <File size={15} className="text-neutral-600 shrink-0" />}

        {isEditingThis ? (
          <div className="flex items-center border border-neutral-800 bg-black rounded overflow-hidden" onClick={e => e.stopPropagation()}>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRenameSubmit(e, el);
                if (e.key === 'Escape') setEditingItemId(null);
              }}
              className="bg-transparent text-xs px-2 py-0.5 outline-none text-white tracking-wide w-24"
            />
            <button onClick={(e) => handleRenameSubmit(e, el)} className="p-1 text-green-500 border-l border-neutral-800 hover:bg-neutral-900">
              <Check size={10} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0 pr-2">
            <span className="text-xs tracking-wide truncate">{el.name}</span>
            {isPublic && isOwned && (
              <span className="px-1.5 py-0.5 text-[9px] font-bold tracking-wider border border-emerald-900 text-emerald-400 bg-emerald-950/20 rounded">
                PUBLIC
              </span>
            )}
            {!isFolder && isOwned && (
              <span className="px-1.5 py-0.5 text-[9px] tracking-wide border border-neutral-800 text-neutral-400 bg-neutral-950/40 rounded inline-flex items-center gap-1">
                <Download size={9} />
                {Number(el.download_count || 0)}
              </span>
            )}
          </div>
        )}
      </div>

      {isFits && !isEditingThis && (
        <Orbit size={11} className="text-neutral-700 group-hover:text-white transition group-hover:animate-spin" style={{ animationDuration: '8s' }} />
      )}
    </div>
  );
}
