import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const BACKEND_URL = "https://stellardrive-api.up.railway.app/api";

export function useFileExplorer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const activePathString = searchParams.get('path') || "";
  const activeFileParam = searchParams.get('file') || "";

  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [parentFolderId, setParentFolderId] = useState(null);
  const [depthStack, setDepthStack] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFitsUrl, setSelectedFitsUrl] = useState(null);
  const [selectedFitsDownloadUrl, setSelectedFitsDownloadUrl] = useState(null);
  const [imageOnlyMode, setImageOnlyMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [draggingItem, setDraggingItem] = useState(null);

  const [showFolderInput, setShowFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [editingItemId, setEditingItemId] = useState(null);
  const [renameValue, setRenameValue] = useState("");

  const [selectedItems, setSelectedItems] = useState([]);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [itemsToPurge, setItemsToPurge] = useState([]);
  const [currentUsername, setCurrentUsername] = useState("");
  const [canModifyCurrentPath, setCanModifyCurrentPath] = useState(false);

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
      setParentFolderId(result.data.parent_folder_id ?? null);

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
          setSelectedFitsDownloadUrl(matchingFile.download_link || matchingFile.link);
          const folderIsPublic = Boolean(folderNode?.public);
          const fileIsPublic = Boolean(matchingFile.public);
          const viewingAsNonOwner = !isOwnedByCurrentUser(matchingFile, false);
          const forceImageOnly = fileIsPublic && !folderIsPublic && viewingAsNonOwner;
          setImageOnlyMode(forceImageOnly);

          if (window.innerWidth < 1024 || forceImageOnly) setSidebarOpen(false);
        } else {
          setSelectedFitsUrl(null);
          setSelectedFitsDownloadUrl(null);
          setImageOnlyMode(false);
        }
      } else {
        setSelectedFitsUrl(null);
        setSelectedFitsDownloadUrl(null);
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

  function triggerBrowserDownload(blob, fileName) {
    const tempUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = tempUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(tempUrl);
  }

  async function downloadFileThroughApi(file) {
    const targetUrl = file.download_link || file.link;
    if (!targetUrl) return;
    try {
      const response = await axios.get(targetUrl, {
        headers: getAuthHeaders(),
        responseType: 'blob',
      });
      triggerBrowserDownload(response.data, file.name);
    } catch (error) {
      console.error("Download failed:", error);
      alert(error.response?.data?.error || "Failed to download file.");
    }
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

  async function handleMoveItem(draggedItem, targetFolderId) {
    if (!isOwnedByCurrentUser(draggedItem)) return;
    setLoading(true);
    try {
      await axios.post(
        `${BACKEND_URL}/moveitem/`,
        { id: draggedItem.id, target_folder_id: targetFolderId ?? null },
        { headers: getAuthHeaders() }
      );
      await getFilesFromPath();
    } catch (error) {
      alert(error.response?.data?.error || "Failed to move item.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyShareLink(item) {
    if (!item?.share_link) {
      alert("Share link is unavailable for this item.");
      return;
    }
    if (!item.public) {
      alert("Make this file public before sharing it on Discord.");
      return;
    }
    try {
      await navigator.clipboard.writeText(item.share_link);
      alert("Discord-ready share link copied.");
    } catch (error) {
      console.error("Clipboard write failed:", error);
      alert("Could not copy link. Please copy it manually from your browser address bar.");
    }
  }

  function handleFileClick(file) {
    if (loading || uploading || editingItemId) return;
    if (file.name.toLowerCase().endsWith('.fits')) {
      setSearchParams({ path: activePathString, file: file.name });
      if (window.innerWidth < 1024) setSidebarOpen(false);
      return;
    }
    downloadFileThroughApi(file);
  }

  function handleCloseFile() {
    setSearchParams({ path: activePathString });
    setImageOnlyMode(false);
    setSelectedFitsDownloadUrl(null);
    setSidebarOpen(true);
  }

  return {
    // URL state
    activePathString,
    activeFileParam,
    navigate,
    // Core state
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
    parentFolderId,
    draggingItem,
    setDraggingItem,
    // Computed
    publishableSelectedItems,
    privatizableSelectedItems,
    // Helpers
    isOwnedByCurrentUser,
    // Navigation
    navigateToFolder,
    navigateToBreadcrumb,
    navigateBack,
    // Actions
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
  };
}
