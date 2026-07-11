import React, { useState, useCallback } from 'react';
import { Loader2, Square, CheckSquare, FolderUp } from 'lucide-react';
import FileListItem from './FileListItem';
import ContextMenu from './ContextMenu';

export default function FileList({
  files,
  loading,
  uploading,
  selectedItems,
  isOwnedByCurrentUser,
  editingItemId,
  renameValue,
  setRenameValue,
  setEditingItemId,
  navigateToFolder,
  handleFileClick,
  toggleSelectItem,
  toggleSelectAll,
  startRenameMode,
  handleRenameSubmit,
  handleSetItemVisibility,
  setItemsToPurge,
  setShowDeleteModal,
  parentFolderId,
  draggingItem,
  setDraggingItem,
  handleMoveItem,
  handleCopyShareLink,
}) {
  const [contextMenu, setContextMenu] = useState(null);
  const [parentDropOver, setParentDropOver] = useState(false);

  const openContextMenu = useCallback((e, el) => {
    setContextMenu({
      item: el,
      x: e.clientX,
      y: e.clientY,
      isOwned: isOwnedByCurrentUser(el),
    });
  }, [isOwnedByCurrentUser]);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  function handleContextRename(item) {
    startRenameMode({ stopPropagation: () => {} }, item);
  }

  function handleContextVisibility(item, makePublic) {
    handleSetItemVisibility({ stopPropagation: () => {} }, item, makePublic);
  }

  function handleContextDelete(item) {
    setItemsToPurge([item]);
    setShowDeleteModal(true);
  }

  // Whether the "move to parent" drop zone should be visible
  const showParentZone = draggingItem !== null && parentFolderId !== undefined;

  function handleParentDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setParentDropOver(true);
  }

  function handleParentDragLeave() {
    setParentDropOver(false);
  }

  function handleParentDrop(e) {
    e.preventDefault();
    setParentDropOver(false);
    if (!draggingItem) return;
    // parentFolderId === null means moving to root; undefined means we're already at root
    if (parentFolderId === undefined) return;
    handleMoveItem(draggingItem, parentFolderId);
    setDraggingItem(null);
  }

  return (
    <>
      {files.length > 0 && (
        <div className="px-7 sm:px-9 pt-4 flex items-center justify-between text-[11px] text-neutral-600">
          <button onClick={toggleSelectAll} className="hover:text-white transition flex items-center gap-1.5">
            {selectedItems.length === files.filter(item => isOwnedByCurrentUser(item)).length
              ? <CheckSquare size={12} />
              : <Square size={12} />
            } Select all owned
          </button>
          {loading && <Loader2 size={12} className="animate-spin text-neutral-400" />}
        </div>
      )}

      <div className={`flex-1 overflow-y-auto p-4 sm:p-6 pt-2 space-y-0.5 scrollbar-none transition-opacity ${loading || uploading ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>

        {/* Parent folder drop zone — appears only while dragging */}
        {showParentZone && (
          <div
            onDragOver={handleParentDragOver}
            onDragLeave={handleParentDragLeave}
            onDrop={handleParentDrop}
            className={`flex items-center gap-2 px-2.5 py-2 mb-1 border rounded text-[11px] transition-colors cursor-default select-none ${
              parentDropOver
                ? 'border-neutral-500 bg-neutral-900 text-neutral-200'
                : 'border-dashed border-neutral-800 text-neutral-600'
            }`}
          >
            <FolderUp size={13} className={parentDropOver ? 'text-neutral-300' : 'text-neutral-700'} />
            {parentFolderId === null ? 'Drop here to move to root' : 'Drop here to move to parent folder'}
          </div>
        )}

        {files.map((el, idx) => (
          <FileListItem
            key={idx}
            el={el}
            isChecked={selectedItems.some(i => i.id === el.id)}
            isOwned={isOwnedByCurrentUser(el)}
            isEditingThis={editingItemId === el.id}
            renameValue={renameValue}
            setRenameValue={setRenameValue}
            setEditingItemId={setEditingItemId}
            navigateToFolder={navigateToFolder}
            handleFileClick={handleFileClick}
            toggleSelectItem={toggleSelectItem}
            handleRenameSubmit={handleRenameSubmit}
            onContextMenu={openContextMenu}
            draggingItem={draggingItem}
            setDraggingItem={setDraggingItem}
            handleMoveItem={handleMoveItem}
          />
        ))}

        {files.length === 0 && !loading && (
          <div className="h-32 flex items-center justify-center text-xs text-neutral-700 border border-dashed border-neutral-900 rounded">
            This folder is empty.
          </div>
        )}
      </div>

      {contextMenu && (
        <ContextMenu
          item={contextMenu.item}
          x={contextMenu.x}
          y={contextMenu.y}
          isOwned={contextMenu.isOwned}
          onClose={closeContextMenu}
          onRename={handleContextRename}
          onToggleVisibility={handleContextVisibility}
          onDelete={handleContextDelete}
          onCopyShareLink={handleCopyShareLink}
        />
      )}
    </>
  );
}
