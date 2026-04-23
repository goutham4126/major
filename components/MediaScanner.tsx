import { ChangeEvent, RefObject, useState, useRef, useEffect } from "react";
import { EmotionResult, FaceDetection } from "./types";

interface MediaScannerProps {
  file: File | null;
  preview: string | null;
  isProcessing: boolean;
  results: EmotionResult[] | null;
  faces: FaceDetection[];
  dragActive: boolean;
  suspiciousTrigger: string;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handleDrag: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => void;
  handleFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  processMedia: (customBlob?: Blob) => Promise<void>;
  onSessionComplete: () => void;
  reset: () => void;
}

export default function MediaScanner({
  file,
  preview,
  isProcessing,
  results,
  faces,
  dragActive,
  suspiciousTrigger,
  fileInputRef,
  handleDrag,
  handleDrop,
  handleFileChange,
  processMedia,
  onSessionComplete,
  reset
}: MediaScannerProps) {
  const [isLive, setIsLive] = useState(false);
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const webcamRef = useRef<HTMLVideoElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const toggleWebcam = async () => {
    if (isWebcamActive) {
      if (isLive) onSessionComplete(); 
      const stream = webcamRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach(track => track.stop());
      setIsWebcamActive(false);
      setIsLive(false);
      reset();
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (webcamRef.current) {
          webcamRef.current.srcObject = stream;
          setIsWebcamActive(true);
          reset(); // Clear previous file state
        }
      } catch (err) {
        alert("Could not access webcam: " + err);
      }
    }
  };

  const captureAndAnalyze = async () => {
    const targetVideo = isWebcamActive ? webcamRef.current : videoRef.current;
    if (!targetVideo || targetVideo.paused || targetVideo.ended) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Draw video frame to canvas
    canvas.width = targetVideo.videoWidth || 640;
    canvas.height = targetVideo.videoHeight || 480;
    ctx.drawImage(targetVideo, 0, 0, canvas.width, canvas.height);

    // Convert to Blob and send
    canvas.toBlob(async (blob) => {
      if (blob) {
        await processMedia(blob);
      }
    }, "image/jpeg", 0.7);
  };

  const startLiveMode = () => {
    if (isLive) {
      if (timerRef.current) clearInterval(timerRef.current);
      setIsLive(false);
      if (videoRef.current) videoRef.current.pause();
      onSessionComplete();
    } else {
      setIsLive(true);
      if (videoRef.current) videoRef.current.play();
      timerRef.current = setInterval(captureAndAnalyze, 350); // Analyze every 350ms for smoother tracking
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const isVideo = file?.type.startsWith('video/') || isWebcamActive;

  return (
    <div className="glass-panel w-full h-full p-6 md:p-8 animate-fade-in" style={{ animationDelay: "0.3s" }}>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold">Emotion Scanner</h2>
        <button 
          onClick={toggleWebcam}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-2 ${
            isWebcamActive 
            ? 'bg-red-500/20 text-red-400 border border-red-500/50 hover:bg-red-500/30' 
            : 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/50 hover:bg-indigo-500/30'
          }`}
        >
          <div className={`w-2 h-2 rounded-full ${isWebcamActive ? 'bg-red-500 animate-pulse' : 'bg-indigo-500'}`} />
          {isWebcamActive ? 'Stop Webcam' : 'Stream Webcam'}
        </button>
      </div>
      
      {!file && !results && !isWebcamActive && (
        <div 
          className={`upload-area rounded-2xl p-8 text-center ${dragActive ? 'drag-active' : ''}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input 
            ref={fileInputRef}
            type="file" 
            accept="image/*,video/*" 
            className="hidden" 
            onChange={handleFileChange}
          />
          <svg className="w-14 h-14 mx-auto mb-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
          </svg>
          <h3 className="text-xl font-bold mb-2">Drag & Drop Media</h3>
          <p className="text-gray-400 mb-6 text-sm">or click to browse from your device</p>
          <button className="btn-primary py-3" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
            Select File
          </button>
        </div>
      )}

      {(file || isWebcamActive || (results && !file)) && (
        <div className="flex flex-col md:flex-row gap-6 animate-fade-in">
          
          <div className="flex-1">
            <div className="relative w-full aspect-square rounded-2xl overflow-hidden border border-[var(--panel-border)] bg-[var(--history-item-bg)] flex items-center justify-center">
              <div className="relative w-full h-full">
                {isWebcamActive ? (
                  <video ref={webcamRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                ) : preview ? (
                  file?.type.startsWith('video/') ? (
                    <video ref={videoRef} src={preview} className="w-full h-full object-cover" />
                  ) : (
                    <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                  )
                ) : (
                  <div className="text-[var(--text-muted)] flex flex-col items-center justify-center h-full">
                    <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                    </svg>
                    <span>History View</span>
                  </div>
                )}

                {/* Face Bounding Boxes Overlay */}
                <div className="absolute inset-0 pointer-events-none">
                  {results && faces.map((face, i) => (
                    <div 
                      key={i}
                      className="absolute border-2 rounded-lg shadow-[0_0_10px_rgba(0,0,0,0.5)] transition-all duration-300"
                      style={{
                        left: `${face.box[0] * 100}%`,
                        top: `${face.box[1] * 100}%`,
                        width: `${(face.box[2] - face.box[0]) * 100}%`,
                        height: `${(face.box[3] - face.box[1]) * 100}%`,
                        borderColor: face.color,
                        boxShadow: `0 0 15px ${face.color}40`,
                      }}
                    >
                      <div 
                        className="absolute -top-7 left-0 px-2 py-0.5 rounded text-[10px] font-bold text-white whitespace-nowrap overflow-hidden flex items-center gap-1 shadow-md"
                        style={{ backgroundColor: face.color }}
                      >
                        <span>{face.emotion}</span>
                        <span className="opacity-80 font-mono">{face.confidence}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              {isProcessing && !isLive && (
                <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center z-10 animate-fade-in">
                  <div className="w-12 h-12 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-3"></div>
                  <p className="text-md font-semibold animate-pulse text-indigo-300">Extracting features...</p>
                </div>
              )}
            </div>
            {/* Hidden canvas for frame extraction */}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="flex-1 flex flex-col justify-center">
            {((file && !results) || (isWebcamActive && !results)) && !isProcessing && (
              <div className="text-center">
                <h3 className="text-xl font-bold mb-3">{isVideo ? 'Live Analytics Ready' : 'Ready to Process'}</h3>
                <p className="text-gray-400 mb-6 text-sm max-w-sm mx-auto">
                  {isVideo 
                    ? "Start the playback to begin real-time emotion tracking." 
                    : "Identify facial landmarks and classify emotional states automatically."}
                </p>
                <div className="flex flex-col gap-3">
                  <button 
                    className={`btn-primary w-full py-3 shadow-[0_0_15px_rgba(99,102,241,0.5)] flex items-center justify-center gap-2 ${isLive ? 'bg-red-600' : ''}`} 
                    onClick={isVideo ? startLiveMode : () => processMedia()}
                  >
                    {isVideo ? (isLive ? 'Stop Detection' : 'Start Realistic Detection') : 'Run Emotion Analysis'}
                  </button>
                  <button className="text-gray-400 hover:text-white transition-colors py-2 text-sm" onClick={() => { setIsWebcamActive(false); reset(); }}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {results && (
              <div className="animate-fade-in">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold flex items-center">
                    <svg className="w-5 h-5 mr-2 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    {isLive ? 'Live Monitoring' : 'Analysis Results'}
                  </h3>
                  {isLive && (
                    <span className="flex items-center gap-1.5 text-[10px] font-bold text-red-400 animate-pulse bg-red-400/10 px-2 py-0.5 rounded-full border border-red-400/20">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500" /> REC LIVE
                    </span>
                  )}
                </div>

                {/* Suspicious Activity Warning Banner */}
                {suspiciousTrigger !== "" && (
                  <div className="bg-[var(--warning-bg)] border border-red-500/50 rounded-lg p-3 mb-4 flex items-start animate-fade-in">
                    <svg className="w-5 h-5 text-red-500 mr-2 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    <div>
                      <span className="text-red-500 font-bold block text-sm">Suspicious Activity Detected</span>
                      <span className="text-xs text-[var(--danger)]/80">{suspiciousTrigger}</span>
                    </div>
                  </div>
                )}
                
                <div className="space-y-4">
                  {results.map((res, idx) => (
                    <div key={idx} className="block mt-1">
                      <div className="flex justify-between mb-1 text-sm">
                        <span className="font-medium">{res.emotion}</span>
                        <span className="font-mono text-gray-300">{res.value}%</span>
                      </div>
                      <div className="progress-track h-2 w-full">
                        <div 
                          className="progress-fill transition-all duration-300" 
                          style={{ width: `${res.value}%`, backgroundColor: res.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-3 mt-6">
                  {isVideo && (
                    <button 
                      className={`w-full py-2.5 rounded-full transition-all flex items-center justify-center font-medium text-sm border ${
                        isLive 
                        ? 'border-red-500 text-red-400 hover:bg-red-500/10' 
                        : 'border-indigo-500 text-indigo-400 hover:bg-indigo-500/10'
                      }`}
                      onClick={startLiveMode}
                    >
                      {isLive ? 'Stop Realistic Monitoring' : 'Resume Live Analysis'}
                    </button>
                  )}
                  <button className="w-full py-2.5 border border-white/10 hover:bg-white/5 rounded-full transition-all flex items-center justify-center font-medium text-sm" onClick={() => { setIsWebcamActive(false); reset(); }}>
                    New Analysis
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
