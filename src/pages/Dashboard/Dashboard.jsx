import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Folder, Plus, Loader2, Library, ChevronRight, X, Check } from 'lucide-react';

export default function ProjectDashboard() {
  const BACKEND_URL = "https://stellardrive-api.up.railway.app/api";
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  
  // New state to manage the visual handshake message
  const [authStatusMessage, setAuthStatusMessage] = useState("");

  // Helper to append standard Token Authentication headers
  const getAuthHeaders = () => {
    const token = localStorage.getItem('authToken');
    return {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Token ${token}` })
    };
  };

  async function fetchAllProjects() {
    setLoading(true);
    try {
      const response = await axios.get(
        `${BACKEND_URL}/getprojects/`, 
        { headers: getAuthHeaders() }
      );
      setProjects(response.data.projects || []);
    } catch (error) {
      console.error("Failed to load projects:", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateProject(e) {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    setDeploying(true);
    setErrorMessage("");
    try {
      await axios.post(
        `${BACKEND_URL}/createproject/`, 
        { name: newProjectName.trim() },
        { headers: getAuthHeaders() }
      );
      setNewProjectName("");
      setShowModal(false);
      await fetchAllProjects();
    } catch (error) {
      setErrorMessage(error.response?.data?.error || "Could not create project.");
    } finally {
      setDeploying(false);
    }
  }

  // Dual-purpose Lifecycle Hook: Catches Google OAuth codes OR loads data if already logged in
  useEffect(() => {
    const code = searchParams.get('code');

    if (code) {
      setAuthStatusMessage("Exchanging Google credentials for session token...");
      
      // Instantly clean the browser bar so the ugly code parameter is removed
      window.history.replaceState({}, document.title, window.location.pathname);

      axios.post(`${BACKEND_URL}/auth/google/`, { code: code })
        .then((response) => {
          const token = response.data.key; // dj-rest-auth token format
          if (token) {
            localStorage.setItem('authToken', token);
            setAuthStatusMessage("");
            // Token is now safe in storage; safely pull down rows
            fetchAllProjects();
          }
        })
        .catch((error) => {
          console.error("OAuth Exchange Error:", error.response?.data || error.message);
          setAuthStatusMessage("Authentication handshake rejected. Check console.");
        });
    } else {
      // No code in URL means a user is just arriving directly. Fetch normally.
      fetchAllProjects();
    }
  }, [searchParams]);

  return (
    <div className="min-h-screen w-screen bg-black text-white font-mono p-6 sm:p-10">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between border-b border-neutral-900 pb-6 mb-8 gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 tracking-wider uppercase mb-1">
            <Library size={12} />
            Astrophotography
          </div>
          <h1 className="text-xl font-bold tracking-wide flex items-center gap-2">
            Your Projects
          </h1>
        </div>

        <button
          onClick={() => { setShowModal(true); setErrorMessage(""); }}
          className="flex items-center justify-center gap-2 px-4 py-2 border border-neutral-800 bg-black rounded text-xs tracking-wider transition hover:bg-white hover:text-black hover:border-white"
        >
          <Plus size={14} />
          New Project
        </button>
      </div>

      <div className="max-w-7xl mx-auto">
        {authStatusMessage ? (
          <div className="h-40 flex flex-col items-center justify-center gap-3 border border-neutral-900 rounded bg-neutral-950/20">
            <Loader2 className="animate-spin text-neutral-400" size={20} />
            <span className="text-xs text-neutral-400 tracking-wider animate-pulse">{authStatusMessage}</span>
          </div>
        ) : loading ? (
          <div className="h-40 flex flex-col items-center justify-center gap-3 border border-neutral-900 rounded bg-neutral-950/20">
            <Loader2 className="animate-spin text-neutral-600" size={20} />
            <span className="text-xs text-neutral-600 tracking-wider">Loading workspaces...</span>
          </div>
        ) : projects.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {projects.map((project, idx) => (
              <div
                key={idx}
                onClick={() => navigate(`/files?path=${encodeURIComponent(project)}`)}
                className="group border border-neutral-900 bg-neutral-950/20 p-5 rounded flex flex-col justify-between min-h-[130px] hover:bg-neutral-950 hover:border-neutral-700 cursor-pointer transition-all duration-150"
              >
                <div className="flex items-start justify-between">
                  <div className="p-2 border border-neutral-900 bg-black rounded text-neutral-500 group-hover:text-neutral-200 group-hover:border-neutral-800 transition">
                    <Folder size={16} />
                  </div>
                  <span className="text-[10px] text-neutral-700 font-bold tracking-wider group-hover:text-neutral-500 transition">
                    WORKSPACE
                  </span>
                </div>

                <div className="mt-4 space-y-1 min-w-0">
                  <h3 className="text-sm font-bold tracking-wide truncate">
                    {project}
                  </h3>
                  <div className="flex items-center text-[11px] text-neutral-600 tracking-wide gap-1 group-hover:text-neutral-400 transition">
                    Open files
                    <ChevronRight size={10} className="transform group-hover:translate-x-1 transition duration-150" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="h-40 border border-dashed border-neutral-900 rounded flex items-center justify-center text-neutral-600 text-xs tracking-wider">
            No projects found. Create one to get started!
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form onSubmit={handleCreateProject} className="w-full max-w-[380px] border border-neutral-900 bg-black p-6 font-mono text-white space-y-5 rounded">
            <div className="text-xs text-neutral-400 font-bold border-b border-neutral-900 pb-3 flex items-center justify-between">
              <span>Create New Project</span>
              <button type="button" onClick={() => setShowModal(false)} className="text-neutral-600 hover:text-white"><X size={14} /></button>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] text-neutral-500 block">Project Name</label>
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => { setNewProjectName(e.target.value); setErrorMessage(""); }}
                placeholder="e.g., Orion Nebula M42"
                autoFocus
                disabled={deploying}
                className="w-full bg-neutral-950 border border-neutral-800 text-xs px-3 py-2 rounded outline-none text-white tracking-wide placeholder-neutral-800 focus:border-neutral-600"
              />
              {errorMessage && <p className="text-[11px] text-red-400">⚠️ {errorMessage}</p>}
            </div>

            <div className="flex justify-end gap-2 text-xs pt-2 border-t border-neutral-900">
              <button type="button" disabled={deploying} onClick={() => setShowModal(false)} className="px-3 py-1.5 border border-neutral-900 text-neutral-500 rounded hover:text-white">Cancel</button>
              <button type="submit" disabled={deploying || !newProjectName.trim()} className="flex items-center gap-1 px-3 py-1.5 bg-neutral-900 border border-neutral-800 text-neutral-300 rounded hover:bg-white hover:text-black hover:border-white">
                {deploying ? <Loader2 className="animate-spin" size={12} /> : <Check size={12} />}
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}