import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Folder, File, ChevronLeft, Loader2, X, Orbit, Upload, FolderPlus, Check, Trash2, Square, CheckSquare, Pencil, Menu, Home, Globe } from 'lucide-react';
import FitsViewer from '../../components/FitsViewer';

export default function FileExplorerWithViewer() {
  const BACKEND_URL = "http://localhost:8000/api";
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // URL State Mechanics
  const activePathString = searchParams.get('path') || "";
  const activeFileParam = searchParams.get('file') || ""; 
  
  // Component Core States
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [depthStack, setDepthStack] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0); 
  const [selectedFitsUrl, setSelectedFitsUrl] = useState(null);
  const [imageOnlyMode, setImageOnlyMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  const [showFolderInput, setShowFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [editingItemId, setEditingItemId] = useState(null);
  const [renameValue, setRenameValue] = useState("");

  const [selectedItems, setSelectedItems] = useState([]);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [itemsToPurge, setItemsToPurge] = useState([]);
  const [currentUsername, setCurrentUsername] = useState("");
  const [canModifyCurrentPath, setCanModifyCurrentPath] = useState(false);

  // Helper function to dynamically generate standard headers with the Auth Token
  const getAuthHeaders = () => {
    const token = localStorage.getItem('authToken');
    return {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Token ${token}` })
    };
  };

  const getOwnershipFlag = (entity) => {
    if (!entity || typeof entity !== 'object') return null;
    const ownershipKeys = ['is_owned_by_user', 'is_owner', 'owned_by_user', 'ownedByUser', 'can_manage', 'canManage'];
    for (const key of ownershipKeys) {
      if (typeof entity[key] === 'boolean') return entity[key];
    }
    return null;
  };

  const getOwnerName = (entity) => {
    if (!entity || typeof entity !== 'object') return "";
    const ownerKeys = ['owner', 'owner_username', 'ownerUsername', 'created_by', 'createdBy'];
    for (const key of ownerKeys) {
      if (typeof entity[key] === 'string' && entity[key].trim()) return entity[key].trim();
    }
    return "";
  };

  const isOwnedByCurrentUser = (item, fallback = false) => {
    const ownershipFlag = getOwnershipFlag(item);
    if (typeof ownershipFlag === 'boolean') return ownershipFlag;

    const ownerName = getOwnerName(item);
    if (ownerName && currentUsername) return ownerName === currentUsername;

    if (item?.type === 'file' && typeof item?.path === 'string' && currentUsername) {
      return item.path.startsWith(`Users/${currentUsername}/`);
    }

    return fallback;
  };

  async function fetchCurrentUser() {
    const token = localStorage.getItem('authToken');
    if (!token) {
      setCurrentUsername("");
      return;
    }

    const userEndpoints = [
      `${BACKEND_URL}/auth/user/`,
      `${BACKEND_URL}/api/auth/user/`
    ];

    for (const endpoint of userEndpoints) {
      try {
        const response = await axios.get(endpoint, { headers: getAuthHeaders() });
        const username = response.data?.username || "";
        if (username) {
          setCurrentUsername(username);
          return;
        }
      } catch (error) {
        const statusCode = error.response?.status;
        if (statusCode === 401 || statusCode === 404) {
          continue;
        }
        console.error("Failed to resolve current user identity:", error);
        return;
      }
    }
  }

  // Boot back to dashboard if URL params are wiped manually
  useEffect(() => {
    if (!activePathString || activePathString.trim() === "") {
      navigate('/', { replace: true });
    }
  }, [activePathString, navigate]);

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  async function getFilesFromPath() {
    if (!activePathString) return;
    setLoading(true);
    try {
      let result = await axios.post(
        `${BACKEND_URL}/getfolder/`, 
        { "path_string": activePathString, file_name: activeFileParam || null },
        { headers: getAuthHeaders() }
      );
      const activeFiles = result.data.items || [];
      setFiles(activeFiles);
      setCurrentFolderId(result.data.current_folder_id);

      const folderNode = result.data.current_folder || result.data.folder || result.data.currentFolder;
      const folderOwnershipFlag = getOwnershipFlag(folderNode) ?? getOwnershipFlag(result.data);
      const folderOwnerName = getOwnerName(folderNode) || getOwnerName(result.data);
      if (typeof folderOwnershipFlag === 'boolean') {
        setCanModifyCurrentPath(folderOwnershipFlag);
      } else if (folderOwnerName && currentUsername) {
        setCanModifyCurrentPath(folderOwnerName === currentUsername);
      } else {
        setCanModifyCurrentPath(false);
      }

      // Deep linking alignment logic
      if (activeFileParam) {
        const matchingFile = activeFiles.find(f => f.name === activeFileParam) || result.data.selected_file;
        if (matchingFile?.link) {
          setSelectedFitsUrl(matchingFile.link);
          const folderIsPublic = Boolean(folderNode?.public);
          const fileIsPublic = Boolean(matchingFile.public);
          const viewingAsNonOwner = !isOwnedByCurrentUser(matchingFile, false);
          const forceImageOnly = fileIsPublic && !folderIsPublic && viewingAsNonOwner;
          setImageOnlyMode(forceImageOnly);

          if (window.innerWidth < 1024 || forceImageOnly) setSidebarOpen(false);
        } else {
          setSelectedFitsUrl(null);
          setImageOnlyMode(false);
        }
      } else {
        setSelectedFitsUrl(null);
        setImageOnlyMode(false);
      }
    } catch (error) {
      console.error("Failed to load folder contents:", error);
    } finally {
      setLoading(false);
    }
  }

  function executePathNavigation(updatedStack, clearFile = true) {
    const pathString = updatedStack.map(f => encodeURIComponent(f.name)).join('/');
    
    if (!pathString || pathString.trim() === "") {
      const fallbackProjectName = depthStack[0]?.name || activePathString.split('/')[0];
      setSearchParams(clearFile ? { path: fallbackProjectName } : { path: fallbackProjectName, file: activeFileParam });
      return;
    }

    setSearchParams(clearFile ? { path: pathString } : { path: pathString, file: activeFileParam });
    setDepthStack(updatedStack);
    resetInlineStates();
  }

  function navigateToFolder(folderId, folderName) {
    if (loading || uploading) return;
    executePathNavigation([...depthStack, { id: folderId, name: folderName }]);
  }

  function navigateToBreadcrumb(idx) {
    if (loading || uploading || idx < 0) return;
    executePathNavigation(depthStack.slice(0, idx + 1));
  }

  function navigateBack() {
    if (loading || uploading || depthStack.length <= 1) return; 
    executePathNavigation(depthStack.slice(0, -1));
  }

  function resetInlineStates() {
    setShowFolderInput(false);
    setNewFolderName("");
    setEditingItemId(null);
    setRenameValue("");
    setSelectedItems([]);
  }

  useEffect(() => {
    getFilesFromPath();
  }, [activePathString, activeFileParam]);

  useEffect(() => {
    if (activePathString) {
      const parts = activePathString.split('/');
      setDepthStack(parts.map((p, i) => ({ id: `sync_${i}`, name: decodeURIComponent(p) })));
    }
  }, [activePathString]);

  function toggleSelectItem(e, item) {
    e.stopPropagation(); 
    if (!isOwnedByCurrentUser(item)) return;
    const isSelected = selectedItems.some(i => i.id === item.id);
    setSelectedItems(isSelected ? selectedItems.filter(i => i.id !== item.id) : [...selectedItems, item]);
  }

  function toggleSelectAll() {
    const ownedItems = files.filter(item => isOwnedByCurrentUser(item));
    setSelectedItems(selectedItems.length === ownedItems.length ? [] : ownedItems);
  }

  function startRenameMode(e, item) {
    e.stopPropagation();
    if (!isOwnedByCurrentUser(item)) return;
    setEditingItemId(item.id);
    setRenameValue(item.name);
  }

  async function handleRenameSubmit(e, item) {
    e.stopPropagation();
    if (!isOwnedByCurrentUser(item)) {
      alert("You can only rename items you own.");
      setEditingItemId(null);
      return;
    }
    if (!renameValue.trim() || renameValue.trim() === item.name) {
      setEditingItemId(null);
      return;
    }

    setLoading(true);
    try {
      await axios.post(
        `${BACKEND_URL}/renameitem/`, 
        { id: item.id, new_name: renameValue.trim() },
        { headers: getAuthHeaders() }
      );
      setEditingItemId(null);
      await getFilesFromPath();
    } catch (error) {
      alert(error.response?.data?.error || "Failed to rename.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateFolder() {
    if (!newFolderName.trim()) return;
    setLoading(true);
    try {
      await axios.post(
        `${BACKEND_URL}/createfolder/`, 
        { name: newFolderName.trim(), parent_id: currentFolderId },
        { headers: getAuthHeaders() }
      );
      setNewFolderName("");
      setShowFolderInput(false);
      await getFilesFromPath();
    } catch (error) {
      alert(error.response?.data?.error || "Could not create folder.");
    } finally {
      setLoading(false);
    }
  }

  // =====================================================================
  // AXIOS CLOUD UPLOAD PIPELINE + AUTO PREVIEW PIPELINE
  // =====================================================================
  async function handleUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!canModifyCurrentPath) {
      alert("You can only upload into folders you own.");
      e.target.value = null;
      return;
    }

    setUploading(true);
    setUploadProgress(0); 

    try {
      // Step 1: Secure direct cloud storage tracking key allocation
      const signatureResponse = await axios.post(
        `${BACKEND_URL}/request-upload-signature/`, 
        { filename: file.name, parent_id: currentFolderId },
        { headers: getAuthHeaders() }
      );

      const { upload_url, b2_storage_key, forced_mime_type } = signatureResponse.data;
      const cleanAxios = axios.create(); 

      // Step 2: Push binary stream directly to Backblaze (Do NOT add authorization token here)
      await cleanAxios.put(upload_url, file, {
        headers: { 'Content-Type': forced_mime_type }, 
        onUploadProgress: (progressEvent) => {
          let percentCompleted = 0;
          if (progressEvent.progress) {
            percentCompleted = Math.round(progressEvent.progress * 100);
          } else if (progressEvent.total) {
            percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          }
          setUploadProgress(percentCompleted > 99 ? 99 : percentCompleted);
        }
      });

      // Step 3: Register transaction into standard system database maps
      const finalizationResponse = await axios.post(
        `${BACKEND_URL}/finalize-database-upload/`, 
        { filename: file.name, parent_id: currentFolderId, b2_storage_key: b2_storage_key },
        { headers: getAuthHeaders() }
      );

      setUploadProgress(100);
      const newlyCreatedFileId = finalizationResponse.data.id;
      const isFits = file.name.toLowerCase().endsWith('.fits') || file.name.toLowerCase().endsWith('.fit');

      // Refresh directory view contents so the new file row renders immediately
      await getFilesFromPath();

      // Step 4: Background unblocked generation request for MTF auto-stretch visual previews
      if (isFits) {
        axios.post(
          `${BACKEND_URL}/fits/generate-preview/`, 
          { id: newlyCreatedFileId },
          { headers: getAuthHeaders() }
        )
        .then((res) => {
          console.log("FITS pipeline preview generation asset processed successfully:", res.data);
          getFilesFromPath();
        })
        .catch((err) => {
          console.error("Detached preview generator sequence failed to resolve:", err.response?.data || err.message);
        });
      }

    } catch (error) {
      console.error(error);
      alert("Upload pipeline broken or rejected.");
    } finally {
      setUploading(false);
      setUploadProgress(0);
      e.target.value = null; 
    }
  }

  async function executeBulkDelete() {
    const hasNonOwnedItems = itemsToPurge.some(item => !isOwnedByCurrentUser(item));
    if (hasNonOwnedItems) {
      alert("You can only remove items you own.");
      setShowDeleteModal(false);
      setItemsToPurge([]);
      return;
    }

    setShowDeleteModal(false);
    setLoading(true);
    try {
      await axios.post(
        `${BACKEND_URL}/deleteitem/`, 
        { items: itemsToPurge.map(item => ({ id: item.id, type: item.type })) },
        { headers: getAuthHeaders() }
      );
      if (itemsToPurge.some(item => item.name === activeFileParam)) {
        setSearchParams({ path: activePathString });
      }
      setSelectedItems([]);
      setItemsToPurge([]);
      await getFilesFromPath();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  const publishableSelectedItems = selectedItems.filter(
    (item) => isOwnedByCurrentUser(item) && !item.public
  );
  const privatizableSelectedItems = selectedItems.filter(
    (item) => isOwnedByCurrentUser(item) && item.public
  );

  async function setItemsVisibility(items, makePublic) {
    if (!items.length) return;
    setLoading(true);
    try {
      for (const item of items) {
        await axios.post(
          `${BACKEND_URL}/publishitem/`,
          { id: item.id, public: makePublic },
          { headers: getAuthHeaders() }
        );
      }
      await getFilesFromPath();
    } catch (error) {
      alert(error.response?.data?.error || "Failed to update visibility.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSetItemVisibility(e, item, makePublic) {
    e.stopPropagation();
    if (!isOwnedByCurrentUser(item)) {
      alert("You can only change visibility for items you own.");
      return;
    }
    if (Boolean(item.public) === makePublic) return;
    await setItemsVisibility([item], makePublic);
  }

  async function handleBulkPublish() {
    if (!publishableSelectedItems.length) {
      alert("Select at least one owned private item to make public.");
      return;
    }
    await setItemsVisibility(publishableSelectedItems, true);
  }

  async function handleBulkMakePrivate() {
    if (!privatizableSelectedItems.length) {
      alert("Select at least one owned public item to make private.");
      return;
    }
    await setItemsVisibility(privatizableSelectedItems, false);
  }

  function handleFileClick(file) {
    if (loading || uploading || editingItemId) return;
    if (file.name.toLowerCase().endsWith('.fits')) {
      setSearchParams({ path: activePathString, file: file.name });
      if (window.innerWidth < 1024) setSidebarOpen(false);
    }
  }

  function handleCloseFile() {
    setSearchParams({ path: activePathString });
    setImageOnlyMode(false);
    setSidebarOpen(true);
  }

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
            <div className="flex items-center text-xs text-neutral-500 gap-1 overflow-x-auto whitespace-nowrap scrollbar-none py-1">
              <button onClick={() => navigate('/')} className="hover:text-white flex items-center gap-1 mr-1 text-neutral-400"><Home size={12} /> Dashboard</button>
              
              {depthStack.map((folder, idx) => (
                <span key={idx} className="flex items-center gap-1">
                  <span className="text-neutral-700">/</span>
                  <span className={`hover:text-white cursor-pointer transition max-w-[90px] truncate ${idx === 0 ? 'text-neutral-200 font-bold' : ''}`} onClick={() => navigateToBreadcrumb(idx)}>
                    {folder.name}
                  </span>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 min-h-8">
              {depthStack.length > 1 ? (
                <button disabled={loading || uploading} onClick={navigateBack} className="flex items-center gap-1 px-2.5 py-1.5 border border-neutral-900 bg-black rounded text-xs transition hover:bg-white hover:text-black disabled:opacity-20">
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
                  <button onClick={(e) => { e.stopPropagation(); setItemsToPurge(selectedItems); setShowDeleteModal(true); }} className="flex items-center gap-1.5 px-2.5 py-1.5 border border-red-900 bg-red-950/20 text-red-400 rounded text-xs transition hover:bg-red-900 hover:text-white">
                    <Trash2 size={14} /> Delete ({selectedItems.length})
                  </button>
                )}

                {showFolderInput ? (
                  <div className="flex items-center border border-neutral-800 bg-black rounded overflow-hidden">
                    <input 
                      type="text" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="Folder name" autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
                      className="bg-transparent text-xs px-2 py-1 outline-none text-white w-24 sm:w-32 placeholder-neutral-700"
                    />
                    <button onClick={handleCreateFolder} className="p-1.5 border-l border-neutral-800 hover:bg-neutral-900 text-neutral-400 hover:text-white"><Check size={12} /></button>
                    <button onClick={() => { setShowFolderInput(false); setNewFolderName(""); }} className="p-1.5 border-l border-neutral-800 hover:bg-neutral-900 text-neutral-400 hover:text-red-500"><X size={12} /></button>
                  </div>
                ) : (
                  <button onClick={() => setShowFolderInput(true)} disabled={uploading || loading} className="flex items-center gap-1 px-2.5 py-1.5 border border-neutral-900 bg-black rounded text-xs transition hover:bg-white hover:text-black disabled:opacity-40">
                    <FolderPlus size={14} /> Folder
                  </button>
                )}

                <label className={`flex items-center gap-1.5 px-2.5 py-1.5 border border-neutral-900 bg-black rounded text-xs transition ${uploading ? 'border-neutral-700 text-neutral-400 pointer-events-none' : 'hover:bg-white hover:text-black cursor-pointer'} ${loading && !uploading ? 'opacity-40 pointer-events-none' : ''} ${!canModifyCurrentPath ? 'opacity-40 pointer-events-none' : ''}`}>
                  <Upload size={14} className={uploading ? 'animate-pulse text-neutral-400' : ''} />
                  <span>{uploading ? `Uploading ${uploadProgress}%` : 'Upload'}</span>
                  <input type="file" className="hidden" onChange={handleUpload} disabled={uploading || loading || !canModifyCurrentPath} />
                </label>
              </div>
            </div>
          </div>

          {uploading && (
            <div className="mx-4 sm:mx-6 mt-2 border border-neutral-900 bg-neutral-950/40 rounded p-2">
              <div className="w-full bg-neutral-950 h-1 rounded overflow-hidden relative">
                <div className={`h-full transition-all duration-300 ${uploadProgress < 100 ? 'bg-white' : 'bg-neutral-500 animate-pulse'}`} style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          )}

          {files.length > 0 && (
            <div className="px-7 sm:px-9 pt-4 flex items-center justify-between text-[11px] text-neutral-600">
              <button onClick={toggleSelectAll} className="hover:text-white transition flex items-center gap-1.5">
                {selectedItems.length === files.filter(item => isOwnedByCurrentUser(item)).length ? <CheckSquare size={12} /> : <Square size={12} />} Select all owned
              </button>
              {loading && <Loader2 size={12} className="animate-spin text-neutral-400" />}
            </div>
          )}

          <div className={`flex-1 overflow-y-auto p-4 sm:p-6 pt-2 space-y-0.5 scrollbar-none transition-opacity ${loading || uploading ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
            {files.map((el, idx) => {
              const isFolder = el.type === 'folder';
              const isFits = el.name.toLowerCase().endsWith('.fits');
              const isOwned = isOwnedByCurrentUser(el);
              const isChecked = selectedItems.some(i => i.id === el.id);
              const isEditingThis = editingItemId === el.id;
              const isPublic = Boolean(el.public);
              
              return (
                <div 
                  key={idx} className={`group flex items-center justify-between p-2.5 border border-transparent rounded transition duration-150 ${isChecked ? 'bg-neutral-950/70 border-neutral-900' : ''} ${isFolder ? 'hover:bg-neutral-950 hover:border-neutral-900 cursor-pointer' : 'hover:bg-neutral-950 hover:border-neutral-900 cursor-pointer text-neutral-400 hover:text-white'}`}
                  onClick={() => isFolder ? navigateToFolder(el.id, el.name) : handleFileClick(el)}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div onClick={(e) => toggleSelectItem(e, el)} className={`text-neutral-700 transition ${isOwned ? 'hover:text-neutral-400' : 'opacity-30 cursor-not-allowed'}`}>
                      {isChecked ? <CheckSquare size={14} className="text-white" /> : <Square size={14} className="opacity-40 group-hover:opacity-100" />}
                    </div>
                    {isFolder ? <Folder size={15} className="text-neutral-500 shrink-0" /> : <File size={15} className="text-neutral-600 shrink-0" />}
                    
                    {isEditingThis ? (
                      <div className="flex items-center border border-neutral-800 bg-black rounded overflow-hidden" onClick={e => e.stopPropagation()}>
                        <input 
                          type="text" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus
                          onKeyDown={(e) => { if (e.key === 'Enter') handleRenameSubmit(e, el); if (e.key === 'Escape') setEditingItemId(null); }}
                          className="bg-transparent text-xs px-2 py-0.5 outline-none text-white tracking-wide w-24"
                        />
                        <button onClick={(e) => handleRenameSubmit(e, el)} className="p-1 text-green-500 border-l border-neutral-800 hover:bg-neutral-900"><Check size={10} /></button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <span className="text-xs tracking-wide truncate">{el.name}</span>
                        {isPublic && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold tracking-wider border border-emerald-900 text-emerald-400 bg-emerald-950/20 rounded">
                            PUBLIC
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                   
                  <div className="flex items-center gap-2">
                    {isFits && !isEditingThis && <Orbit size={11} className="text-neutral-700 group-hover:text-white transition group-hover:animate-spin" style={{ animationDuration: '8s' }} />}
                    {!isEditingThis && (
                      <div className="flex items-center transition duration-150">
                        <button
                          onClick={(e) => handleSetItemVisibility(e, el, !isPublic)}
                          disabled={!isOwned}
                          title={isPublic ? "Make private" : "Make public"}
                          className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border ${
                            isOwned
                              ? isPublic
                                ? 'text-amber-400 border-amber-900 bg-amber-950/20 hover:bg-amber-900 hover:text-white'
                                : 'text-emerald-400 border-emerald-900 bg-emerald-950/20 hover:bg-emerald-900 hover:text-white'
                              : 'text-neutral-700 border-neutral-900 cursor-not-allowed'
                          }`}
                        >
                          <Globe size={11} />
                          <span>{isPublic ? 'Make Private' : 'Make Public'}</span>
                        </button>
                        <button
                          onClick={(e) => startRenameMode(e, el)}
                          disabled={!isOwned}
                          className={`p-1 rounded ${isOwned ? 'text-neutral-700 hover:text-white' : 'text-neutral-800 cursor-not-allowed'}`}
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); if (!isOwned) return; setItemsToPurge([el]); setShowDeleteModal(true); }}
                          disabled={!isOwned}
                          className={`p-1 rounded ${isOwned ? 'text-neutral-700 hover:text-red-500' : 'text-neutral-800 cursor-not-allowed'}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {files.length === 0 && !loading && (
              <div className="h-32 flex items-center justify-center text-xs text-neutral-700 border border-dashed border-neutral-900 rounded">
                This folder is empty.
              </div>
            )}
          </div>
        </div>

        {/* Right Side Viewport: 100% Flush, Zero-clipping canvas layout */}
        {selectedFitsUrl && (
          <div 
            id="fits-canvas-viewport-panel" 
            className="h-full relative bg-neutral-950 flex flex-col min-w-0 overflow-hidden w-full"
          >
            {/* Control Toggle Overlay Buttons */}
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
            
            {/* Safety Padding Wrapper */}
            <div className={`w-full h-full overflow-hidden flex items-center justify-center bg-black ${imageOnlyMode ? 'p-0' : 'pl-14 pt-14 pr-14 pb-4'}`}>
              <FitsViewer bucketUrl={selectedFitsUrl} filename={activeFileParam} />
            </div>
          </div>
        )}
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-[380px] border border-neutral-900 bg-black p-5 font-mono text-white space-y-4 rounded">
            <div className="text-xs text-red-400 font-bold border-b border-neutral-900 pb-2">
              Delete items permanently?
            </div>
            <p className="text-xs text-neutral-400">Are you sure you want to delete these items from storage?</p>
            <div className="max-h-24 overflow-y-auto border border-neutral-950 bg-neutral-950/50 p-2 rounded text-[11px] text-neutral-400 space-y-1 scrollbar-none">
              {itemsToPurge.map((item, idx) => <div key={idx} className="truncate">• {item.name}</div>)}
            </div>
            <div className="flex justify-end gap-2 text-xs pt-1">
              <button onClick={() => { setShowDeleteModal(false); setItemsToPurge([]); }} className="px-3 py-1.5 border border-neutral-900 text-neutral-400 rounded hover:text-white">Cancel</button>
              <button onClick={executeBulkDelete} className="px-3 py-1.5 bg-red-950/30 border border-red-900 text-red-400 rounded hover:bg-red-900 hover:text-white">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}