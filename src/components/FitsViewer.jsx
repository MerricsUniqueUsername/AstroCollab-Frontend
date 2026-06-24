import React, { useState, useEffect } from 'react';
import { Loader2, Download, ZoomIn, ZoomOut } from 'lucide-react';

export default function FitsViewer({ bucketUrl, filename, fileName }) {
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
    if (!bucketUrl) return;
    try {
      const response = await fetch(bucketUrl);
      const blob = await response.blob();
      const tempDownloadUrl = window.URL.createObjectURL(blob);
      
      const elementNode = document.createElement('a');
      elementNode.href = tempDownloadUrl;
      elementNode.download = activeName;
      document.body.appendChild(elementNode);
      elementNode.click();
      
      document.body.removeChild(elementNode);
      window.URL.revokeObjectURL(tempDownloadUrl);
    } catch (err) {
      console.error("Download pipeline error:", err);
      alert("Failed to capture master linear FITS dataset.");
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-black text-white font-mono select-none p-2 sm:p-4 gap-4">
      
      {/* Target and Metrics Header Card */}
      <div className="border-b border-neutral-900 pb-3 shrink-0">
        <div className="text-[9px] tracking-widest text-neutral-500 mb-1 font-bold">CURRENT_TARGET</div>
        <h1 className="text-xs sm:text-sm font-bold truncate text-white uppercase mb-4" title={activeName}>
          {activeName}
        </h1>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-3 gap-x-4 text-left">
          <div>
            <div className="text-[8px] text-neutral-600 font-bold tracking-wider">EXPOSURE</div>
            <div className="text-xs font-bold text-neutral-300">{metrics.exposure}</div>
          </div>
          <div>
            <div className="text-[8px] text-neutral-600 font-bold tracking-wider">RESOLUTION</div>
            <div className="text-xs font-bold text-neutral-300">{metrics.resolution}</div>
          </div>
          <div>
            <div className="text-[8px] text-neutral-600 font-bold tracking-wider">SIZE</div>
            <div className="text-xs font-bold text-neutral-300">{metrics.fileSize}</div>
          </div>
          <div>
            <div className="text-[8px] text-neutral-600 font-bold tracking-wider">RIGHT ASCENSION</div>
            <div className="text-xs font-bold text-neutral-300 truncate">{metrics.ra}</div>
          </div>
          <div>
            <div className="text-[8px] text-neutral-600 font-bold tracking-wider">DECLINATION</div>
            <div className="text-xs font-bold text-neutral-300 truncate">{metrics.dec}</div>
          </div>
          <div>
            <div className="text-[8px] text-neutral-600 font-bold tracking-wider">SENSOR GAIN</div>
            <div className="text-xs font-bold text-neutral-300">{metrics.gain}</div>
          </div>
        </div>
      </div>

      {/* Primary Viewport Panel Wrapper */}
      <div 
        onClick={() => localBlobUrl && setIsZoomed(true)}
        className={`relative w-full flex-1 min-h-0 bg-neutral-950 border border-neutral-900 rounded flex items-center justify-center p-1 overflow-hidden group/viewport ${
          localBlobUrl ? 'cursor-zoom-in' : ''
        }`}
      >
        
        {isLoading && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-2 z-10">
            <Loader2 size={18} className="animate-spin text-neutral-500" />
            <span className="text-[9px] tracking-widest text-neutral-500 font-bold">STREAMING_EMBEDDED_ASSET...</span>
          </div>
        )}

        {!localBlobUrl && !isLoading && (
          <span className="text-[9px] tracking-widest text-neutral-700 font-bold">PREVIEW_NOT_READY_YET</span>
        )}
        
        {localBlobUrl && (
          <>
            <div className="absolute top-3 right-3 opacity-0 group-hover/viewport:opacity-100 bg-black/50 p-1.5 rounded text-neutral-400 border border-neutral-900 transition backdrop-blur-sm pointer-events-none z-10">
              <ZoomIn size={14} />
            </div>

            <img 
              src={localBlobUrl} 
              alt={activeName}
              className="w-full h-full object-contain pointer-events-none transition-opacity duration-200"
            />
          </>
        )}
      </div>

      {/* Control Action Deck Layout */}
      <div className="shrink-0 flex items-center justify-between border border-neutral-900 p-3 rounded bg-black gap-4">
        <div className="text-[10px] text-neutral-500 font-bold tracking-wide uppercase">
          Autostretched
        </div>

        <button
          onClick={downloadOriginalFits}
          disabled={isLoading || !bucketUrl}
          className="flex items-center gap-2 px-3 py-2 border border-neutral-800 bg-black rounded text-[10px] tracking-wider font-bold text-neutral-400 hover:text-white hover:border-neutral-600 disabled:opacity-20 transition whitespace-nowrap"
        >
          <Download size={13} />
          Download Linear Full FITS
        </button>
      </div>

      {/* Immersive Fixed Zoom Modal Frame Overlay */}
      {isZoomed && localBlobUrl && (
        <div 
          onClick={() => setIsZoomed(false)}
          className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4 cursor-zoom-out animate-fade-in"
        >
          <div className="absolute top-4 right-4 flex items-center gap-2 text-neutral-500 text-[10px] font-mono tracking-widest bg-neutral-950/80 px-3 py-1.5 rounded border border-neutral-900 z-50">
            <ZoomOut size={12} />
            <span>Click anywhere to exit zoom</span>
          </div>
          
          <img 
            src={localBlobUrl} 
            alt={activeName}
            className="max-w-full max-h-full object-contain shadow-2xl" 
          />
        </div>
      )}

    </div>
  );
}