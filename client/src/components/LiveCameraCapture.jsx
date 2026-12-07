import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, SwitchCamera, CheckCircle2, AlertCircle, VideoOff } from 'lucide-react';

export default function LiveCameraCapture({ capturedImage, imageMeta, onCapture, onClear }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState('environment');
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async (mode = facingMode) => {
    setError('');
    setStarting(true);
    stopStream();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Live camera API is unavailable in this browser or requires HTTPS / localhost.');
      setStarting(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      setError(`Camera permission denied or no camera device detected (${err.message}). Live photo capture is compulsory.`);
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, []);

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    onCapture(dataUrl, {
      mimeType: 'image/jpeg',
      width,
      height,
      capturedAt: new Date().toISOString(),
      captureSource: 'LIVE_CAMERA',
    });
    stopStream();
  };

  const handleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      startCamera(next);
    }
  };

  return (
    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-rose-400" />
            Live Camera Evidence <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">COMPULSORY</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            AI authenticity flags are computed solely from this live captured photo (not your written text).
          </p>
        </div>

        {!capturedImage && !cameraActive && (
          <button
            type="button"
            disabled={starting}
            onClick={() => startCamera(facingMode)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
          >
            <Camera className="w-3.5 h-3.5" />
            {starting ? 'Opening Camera...' : 'Open Live Camera'}
          </button>
        )}
      </div>

      {error && (
        <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {cameraActive && !capturedImage && (
        <div className="space-y-2.5">
          <div className="relative rounded-xl overflow-hidden bg-black border border-slate-700 aspect-video flex items-center justify-center">
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-red-600/90 text-white text-[10px] font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE FEED
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCapturePhoto}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
            >
              <Camera className="w-4 h-4" /> Capture Live Photo
            </button>
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
              title="Switch Front/Back Camera"
            >
              <SwitchCamera className="w-4 h-4" /> Flip
            </button>
            <button
              type="button"
              onClick={stopStream}
              className="flex items-center gap-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs"
            >
              <VideoOff className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {capturedImage && (
        <div className="space-y-2">
          <div className="relative rounded-xl overflow-hidden border border-emerald-500/40 bg-black">
            <img src={capturedImage} alt="Captured live emergency evidence" className="w-full max-h-52 object-cover" />
            <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Live Photo Locked ({imageMeta?.width}x{imageMeta?.height})
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onClear();
              startCamera(facingMode);
            }}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retake Live Photo
          </button>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
