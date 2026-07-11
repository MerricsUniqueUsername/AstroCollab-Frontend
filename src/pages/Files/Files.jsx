import React from 'react';
import { useFileExplorer } from './useFileExplorer';
import Breadcrumb from './Breadcrumb';
import Toolbar from './Toolbar';
import FileList from './FileList';
import FitsPanel from './FitsPanel';
import DeleteModal from './DeleteModal';

export default function FileExplorerWithViewer() {
  const {
    activePathString,
    activeFileParam,
    navigate,
    depthStack,
    files,
    loading,
    uploading,
    uploadProgress,
    selectedFitsUrl,
    selectedFitsDownloadUrl,
    imageOnlyMode,
    sidebarOpen,
    setSidebarOpen,
    showFolderInput,
    setShowFolderInput,
    newFolderName,
    setNewFolderName,
    editingItemId,
    setEditingItemId,
    renameValue,
    setRenameValue,
    selectedItems,
    showDeleteModal,
    setShowDeleteModal,
    itemsToPurge,
    setItemsToPurge,
    canModifyCurrentPath,
    publishableSelectedItems,
    privatizableSelectedItems,
    isOwnedByCurrentUser,
    parentFolderId,
    draggingItem,
    setDraggingItem,
    navigateToFolder,
    navigateToBreadcrumb,
    navigateBack,
    toggleSelectItem,
    toggleSelectAll,
    startRenameMode,
    handleRenameSubmit,
    handleCreateFolder,
    handleUpload,
    executeBulkDelete,
    handleSetItemVisibility,
    handleBulkPublish,
    handleBulkMakePrivate,
    handleFileClick,
    handleCloseFile,
    handleMoveItem,
    handleCopyShareLink,
  } = useFileExplorer();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-black text-white font-mono select-none relative">
      <div className={`w-full h-full grid transition-all duration-300 ${
        selectedFitsUrl
          ? (imageOnlyMode
            ? 'grid-cols-1'
            : (sidebarOpen ? 'grid-cols-1 lg:grid-cols-[22rem_1fr] xl:grid-cols-[26rem_1fr]' : 'grid-cols-1 lg:grid-cols-[0px_1fr]'))
          : 'grid-cols-1'
      }`}>

        {/* Left Side: Explorer List */}
        <div className={`flex flex-col h-full bg-black border-neutral-900 overflow-hidden transition-all duration-300 ${
          imageOnlyMode ? 'hidden' :
          selectedFitsUrl && !sidebarOpen ? 'pointer-events-none opacity-0 invisible lg:visible lg:opacity-100' : 'opacity-100 visible'
        } ${selectedFitsUrl ? 'border-r' : ''}`}>

          <div className="p-4 sm:p-6 border-b border-neutral-950 flex flex-col gap-4">
            <Breadcrumb
              depthStack={depthStack}
              navigateToBreadcrumb={navigateToBreadcrumb}
              navigate={navigate}
            />
            <Toolbar
              depthStack={depthStack}
              loading={loading}
              uploading={uploading}
              uploadProgress={uploadProgress}
              navigateBack={navigateBack}
              publishableSelectedItems={publishableSelectedItems}
              privatizableSelectedItems={privatizableSelectedItems}
              selectedItems={selectedItems}
              setItemsToPurge={setItemsToPurge}
              setShowDeleteModal={setShowDeleteModal}
              handleBulkPublish={handleBulkPublish}
              handleBulkMakePrivate={handleBulkMakePrivate}
              showFolderInput={showFolderInput}
              setShowFolderInput={setShowFolderInput}
              newFolderName={newFolderName}
              setNewFolderName={setNewFolderName}
              handleCreateFolder={handleCreateFolder}
              canModifyCurrentPath={canModifyCurrentPath}
              handleUpload={handleUpload}
            />
          </div>

          {uploading && (
            <div className="mx-4 sm:mx-6 mt-2 border border-neutral-900 bg-neutral-950/40 rounded p-2">
              <div className="w-full bg-neutral-950 h-1 rounded overflow-hidden relative">
                <div
                  className={`h-full transition-all duration-300 ${uploadProgress < 100 ? 'bg-white' : 'bg-neutral-500 animate-pulse'}`}
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <FileList
            files={files}
            loading={loading}
            uploading={uploading}
            selectedItems={selectedItems}
            isOwnedByCurrentUser={isOwnedByCurrentUser}
            editingItemId={editingItemId}
            renameValue={renameValue}
            setRenameValue={setRenameValue}
            setEditingItemId={setEditingItemId}
            navigateToFolder={navigateToFolder}
            handleFileClick={handleFileClick}
            toggleSelectItem={toggleSelectItem}
            toggleSelectAll={toggleSelectAll}
            startRenameMode={startRenameMode}
            handleRenameSubmit={handleRenameSubmit}
            handleSetItemVisibility={handleSetItemVisibility}
            setItemsToPurge={setItemsToPurge}
            setShowDeleteModal={setShowDeleteModal}
            parentFolderId={parentFolderId}
            draggingItem={draggingItem}
            setDraggingItem={setDraggingItem}
            handleMoveItem={handleMoveItem}
            handleCopyShareLink={handleCopyShareLink}
          />
        </div>

        <FitsPanel
          selectedFitsUrl={selectedFitsUrl}
          selectedFitsDownloadUrl={selectedFitsDownloadUrl}
          imageOnlyMode={imageOnlyMode}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          handleCloseFile={handleCloseFile}
          activeFileParam={activeFileParam}
        />
      </div>

      <DeleteModal
        showDeleteModal={showDeleteModal}
        setShowDeleteModal={setShowDeleteModal}
        itemsToPurge={itemsToPurge}
        setItemsToPurge={setItemsToPurge}
        executeBulkDelete={executeBulkDelete}
      />
    </div>
  );
}
