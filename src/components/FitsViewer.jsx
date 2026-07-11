import React, { useState, useEffect } from 'react';
import { Loader2, Download, ZoomIn, ZoomOut } from 'lucide-react';

export default function FitsViewer({ bucketUrl, downloadUrl, filename, fileName }) {
  const activeName = filename || fileName || "UNKNOWN_TARGET.FITS";

  // Component States
  const [metrics, setMetrics] = useState({
    exposure: '—',
    fileSize: '—',
    ra: '—',
    dec: '—',
    resolution: '—',
    gain: '—'
  });
  const [localBlobUrl, setLocalBlobUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(null); // null = idle, 0–100 = downloading

  // Derive preview target URL path string mappings
  const getPreviewUrl = (url) => {
    if (!url) return "";
    let cleanUrl = url.split(/[?#]/)[0];
    if (cleanUrl.includes('/Users/')) {
      cleanUrl = cleanUrl.replace('/Users/', '/Previews/');
    }
    return cleanUrl.replace(/\.fits?$/i, '_stretched.jpg');
  };

  const previewUrl = getPreviewUrl(bucketUrl);

  const getDownloadRequestInit = (targetUrl) => {
    const authToken = localStorage.getItem('authToken');
    if (!authToken) return {};
    const isApiDownload = targetUrl.includes('stellardrive-api.up.railway.app') || targetUrl.startsWith('/api/');
    if (!isApiDownload) return {};
    return { headers: { Authorization: `Token ${authToken}` } };
  };

  /**
   * Fast structural scan matching over binary array buffers to decode embedded comment structures
   */
  const parseEmbeddedJpegComment = (arrayBuffer) => {
    const view = new DataView(arrayBuffer);
    let offset = 0;

    // Verify valid standard JPEG tracking byte headers (SOI: 0xFFD8)
    if (view.byteLength < 2 || view.getUint16(offset) !== 0xFFD8) return null;
    offset += 2;

    while (offset < view.byteLength - 4) {
      const marker = view.getUint16(offset);

      // Match designated Image Comment Marker Block Segment (COM: 0xFFFE)
      if (marker === 0xFFFE) {
        const segmentLength = view.getUint16(offset + 2);
        const textPayloadBytes = new Uint8Array(arrayBuffer, offset + 4, segmentLength - 2);
        
        const stringDecoder = new TextDecoder('utf-8');
        return JSON.parse(stringDecoder.decode(textPayloadBytes));
      }

      // Early escape fallback clause if standard image stream layout tracks initiate (SOS: 0xFFDA)
      if (marker === 0xFFDA) break;

      if ((marker & 0xFF00) !== 0xFF) {
        offset++;
        continue;
      }

      const blockLength = view.getUint16(offset + 2);
      offset += 2 + blockLength;
    }
    return null;
  };

  useEffect(() => {
    if (!previewUrl) return;

    let isCurrent = true;
    const controller = new AbortController();

    const fetchAndExtractAssetData = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(previewUrl, { signal: controller.signal });
        if (!response.ok) throw new Error("Preview image missing or still processing on backend.");

        const buffer = await response.arrayBuffer();
        
        if (isCurrent) {
          const embeddedData = parseEmbeddedJpegComment(buffer);
          
          if (embeddedData) {
            setMetrics({
              exposure: embeddedData.exposure !== '—' ? `${embeddedData.exposure}s` : '—',
              fileSize: embeddedData.fileSize || '—',
              ra: embeddedData.ra || '—',
              dec: embeddedData.dec || '—',
              resolution: embeddedData.width && embeddedData.height ? `${embeddedData.width} × ${embeddedData.height}` : '—',
              gain: embeddedData.gain || '—'
            });
          }

          const imageBlob = new Blob([buffer], { type: 'image/jpeg' });
          const visualObjectUrl = URL.createObjectURL(imageBlob);
          setLocalBlobUrl(visualObjectUrl);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error("Pipeline binary telemetry breakdown exception:", err.message);
        }
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    };

    fetchAndExtractAssetData();

    return () => {
      isCurrent = false;
      controller.abort();
      if (localBlobUrl) URL.revokeObjectURL(localBlobUrl);
    };
  }, [previewUrl]);

  const downloadOriginalFits = async () => {
    const targetUrl = downloadUrl || bucketUrl;
    if (!targetUrl) return;

    // File System Access API: show save dialog immediately, then stream into the chosen file
    if (window.showSaveFilePicker) {
      let fileHandle;
      try {
        fileHandle = await window.showSaveFilePicker({
          suggestedName: activeName,
          types: [{ description: 'FITS Image', accept: { 'application/octet-stream': ['.fits', '.fit'] } }],
        });
      } catch (err) {
        if (err.name === 'AbortError') return; // user cancelled — do nothing
        throw err;
      }

      try {
        setDownloadProgress(0);
        const response = await fetch(targetUrl, getDownloadRequestInit(targetUrl));
        if (!response.ok) throw new Error('Fetch failed');

        const contentLength = parseInt(response.headers.get('Content-Length') || '0', 10);
        let loaded = 0;

        const writableStream = await fileHandle.createWritable();

        const progressStream = new TransformStream({
          transform(chunk, controller) {
            loaded += chunk.byteLength;
            if (contentLength > 0) {
              setDownloadProgress(Math.min(99, Math.round((loaded / contentLength) * 100)));
            }
            controller.enqueue(chunk);
          },
        });

        await response.body.pipeThrough(progressStream).pipeTo(writableStream);
        setDownloadProgress(100);
        setTimeout(() => setDownloadProgress(null), 1200);
      } catch (err) {
        console.error('Download error:', err);
        setDownloadProgress(null);
        alert('Download failed.');
      }
      return;
    }

    // Fallback for browsers without File System Access API (Firefox, Safari)
    try {
      setDownloadProgress(0);
      const response = await fetch(targetUrl, getDownloadRequestInit(targetUrl));
      if (!response.ok) throw new Error('Fetch failed');

      const contentLength = parseInt(response.headers.get('Content-Length') || '0', 10);
      let loaded = 0;
      const chunks = [];

      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.byteLength;
        if (contentLength > 0) {
          setDownloadProgress(Math.min(99, Math.round((loaded / contentLength) * 100)));
        }
      }

      const blob = new Blob(chunks, { type: 'application/octet-stream' });
      const tempUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = tempUrl;
      a.download = activeName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(tempUrl);

      setDownloadProgress(100);
      setTimeout(() => setDownloadProgress(null), 1200);
    } catch (err) {
      console.error('Download error:', err);
      setDownloadProgress(null);
      alert('Download failed.');
    }
  };

  const MetricItem = ({ label, value, wide }) => (
    <div className={wide ? 'col-span-2 sm:col-span-1' : ''}>
      <div className="text-[9px] text-neutral-600 tracking-widest uppercase mb-0.5">{label}</div>
      <div className="text-[11px] font-semibold text-neutral-300 truncate">{value}</div>
    </div>
  );

  return (
    <div className="flex flex-col h-full w-full bg-black text-white font-mono select-none overflow-hidden">

      {/* Header: Target name + metrics */}
      <div className="shrink-0 px-5 pt-5 pb-4 border-b border-neutral-900/70">
        <p className="text-[9px] tracking-[0.2em] text-neutral-600 uppercase mb-1.5">Target</p>
        <h1 className="text-sm font-bold truncate text-white uppercase tracking-wide mb-5" title={activeName}>
          {activeName}
        </h1>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
          <MetricItem label="Exposure" value={metrics.exposure} />
          <MetricItem label="Resolution" value={metrics.resolution} />
          <MetricItem label="File Size" value={metrics.fileSize} />
          <MetricItem label="RA" value={metrics.ra} wide />
          <MetricItem label="Dec" value={metrics.dec} wide />
          <MetricItem label="Gain" value={metrics.gain} />
        </div>
      </div>

      {/* Viewport */}
      <div
        onClick={() => localBlobUrl && setIsZoomed(true)}
        className={`relative flex-1 min-h-0 mx-4 my-4 rounded-lg overflow-hidden bg-neutral-950 border border-neutral-900/60 flex items-center justify-center group/viewport ${
          localBlobUrl ? 'cursor-zoom-in' : ''
        }`}
      >
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10">
            <Loader2 size={20} className="animate-spin text-neutral-600" />
            <span className="text-[10px] tracking-widest text-neutral-600 uppercase">Loading preview…</span>
          </div>
        )}

        {!localBlobUrl && !isLoading && (
          <div className="flex flex-col items-center gap-2 text-center px-6">
            <span className="text-[10px] tracking-widest text-neutral-700 uppercase">Preview not available</span>
          </div>
        )}

        {localBlobUrl && (
          <>
            <div className="absolute top-3 right-3 opacity-0 group-hover/viewport:opacity-100 transition-opacity duration-150 bg-black/60 backdrop-blur-sm border border-neutral-800 p-1.5 rounded-md text-neutral-400 pointer-events-none z-10">
              <ZoomIn size={13} />
            </div>
            <img
              src={localBlobUrl}
              alt={activeName}
              className="w-full h-full object-contain transition-opacity duration-300"
            />
          </>
        )}
      </div>

      {/* Controls */}
      <div className="shrink-0 px-4 pb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-neutral-700" />
          <span className="text-[10px] text-neutral-600 tracking-widest uppercase">Auto-stretched</span>
        </div>

        <button
          onClick={downloadOriginalFits}
          disabled={downloadProgress !== null || !bucketUrl}
          className="relative flex items-center gap-2 px-3 py-2 rounded-md border border-neutral-800 text-[10px] tracking-wider font-semibold text-neutral-400 hover:text-white hover:border-neutral-600 hover:bg-neutral-900/50 disabled:opacity-60 disabled:cursor-not-allowed transition-all whitespace-nowrap overflow-hidden"
        >
          {/* Progress fill */}
          {downloadProgress !== null && (
            <span
              className="absolute inset-0 bg-neutral-800/60 origin-left transition-all duration-200"
              style={{ transform: `scaleX(${downloadProgress / 100})` }}
            />
          )}
          <span className="relative flex items-center gap-2">
            {downloadProgress !== null && downloadProgress < 100
              ? <Loader2 size={12} className="animate-spin" />
              : <Download size={12} />
            }
            {downloadProgress === null && 'Download FITS'}
            {downloadProgress !== null && downloadProgress < 100 && `${downloadProgress}%`}
            {downloadProgress === 100 && 'Saved'}
          </span>
        </button>
      </div>

      {/* Zoom Modal */}
      {isZoomed && localBlobUrl && (
        <div
          onClick={() => setIsZoomed(false)}
          className="fixed inset-0 z-[100] bg-black/96 flex items-center justify-center p-6 cursor-zoom-out"
        >
          <div className="absolute top-5 right-5 flex items-center gap-2 text-neutral-500 text-[10px] tracking-widest bg-neutral-950 border border-neutral-900 px-3 py-1.5 rounded-md z-50">
            <ZoomOut size={11} />
            <span>Click to close</span>
          </div>
          <img
            src={localBlobUrl}
            alt={activeName}
            className="max-w-full max-h-full object-contain"
          />
        </div>
      )}

    </div>
  );
}