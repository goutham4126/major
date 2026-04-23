"use client";

import { useState, useRef, ChangeEvent, useEffect } from "react";
import MediaScanner from "../components/MediaScanner";
import HistoryPanel from "../components/HistoryPanel";
import AnalyticsDashboard from "../components/AnalyticsDashboard";
import { EmotionResult, HistoryRecord, FaceDetection, AnalysisResponse } from "../components/types";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<EmotionResult[] | null>(null);
  const [faces, setFaces] = useState<FaceDetection[]>([]);
  const [isLiveSession, setIsLiveSession] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [theme, setTheme] = useState('dark');
  const [isMuted, setIsMuted] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Theme setup
    const storedTheme = localStorage.getItem('aura_theme') || 'dark';
    setTheme(storedTheme);
    if (storedTheme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    
    // History setup
    const saved = localStorage.getItem('aura_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed parsing history", e);
      }
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    localStorage.setItem('aura_theme', newTheme);
    if (newTheme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  };

  // Security Alarm System (Web Audio API)
  const lastAlarmRef = useRef(0);
  const playAlarm = () => {
    if (isMuted) return;
    const now = Date.now();
    if (now - lastAlarmRef.current < 5000) return; // 5s throttle
    
    lastAlarmRef.current = now;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
      oscillator.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.5);
      
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
      console.error("Audio failed", e);
    }
  };

  const saveToHistory = (newResults: EmotionResult[], detectedFaces: FaceDetection[]) => {
    const newRecord: HistoryRecord = {
      id: Math.random().toString(36).substring(7),
      date: new Date().toLocaleString(),
      timestamp: Date.now(),
      results: newResults,
      faces: detectedFaces
    };
    
    setHistory((prev) => {
      const updated = [newRecord, ...prev];
      localStorage.setItem('aura_history', JSON.stringify(updated));
      return updated;
    });
  };

  const deleteHistoryItem = (id: string) => {
    setHistory((prev) => {
      const updated = prev.filter(item => item.id !== id);
      localStorage.setItem('aura_history', JSON.stringify(updated));
      return updated;
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setupFile(e.target.files[0]);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setupFile(e.dataTransfer.files[0]);
    }
  };

  const setupFile = (selectedFile: File) => {
    setFile(selectedFile);
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreview(objectUrl);
    setResults(null);
    setFaces([]);
    setIsLiveSession(false);
  };

  const processMedia = async (customBlob?: Blob) => {
    if (!file && !customBlob) return;
    
    // Only show global processing spinner for full-file analysis
    if (!customBlob) {
      setIsProcessing(true);
      setIsLiveSession(false);
    } else {
      setIsLiveSession(true);
    }
    
    try {
      const formData = new FormData();
      if (customBlob) {
        formData.append("file", customBlob, "frame.jpg");
      } else if (file) {
        formData.append("file", file);
      }

      const res = await fetch("http://localhost:8000/analyze", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      const data: AnalysisResponse = await res.json();
      
      if (customBlob) {
        // Implement Exponential Moving Average (EMA) Smoothing
        // SessionValue = (Alpha * InstantValue) + (1 - Alpha) * PreviousSessionValue
        const ALPHA = 0.35; // Responsiveness factor
        
        setResults(prevResults => {
          if (!prevResults || prevResults.length === 0) return data.summary;
          
          const smoothed = data.summary.map(instant => {
            const prev = prevResults.find(p => p.emotion === instant.emotion);
            if (!prev) return instant;
            
            const newValue = Math.round((ALPHA * instant.value) + (1 - ALPHA) * prev.value);
            return { ...instant, value: newValue };
          });
          
          // Final normalizer to ensure we stay at exactly 100%
          const sum = smoothed.reduce((a, b) => a + b.value, 0);
          if (sum > 0 && sum !== 100) {
            const maxIdx = smoothed.reduce((max, r, i, arr) => r.value > arr[max].value ? i : max, 0);
            smoothed[maxIdx].value += (100 - sum);
          }
          return smoothed;
        });
      } else {
        // Static analysis replacement
        setResults(data.summary);
        saveToHistory(data.summary, data.faces);
      }
      
      setFaces(data.faces);

    } catch (err: any) {
      console.error("AI Analysis failed:", err);
      if (!customBlob) alert("Error interacting with AI Server: " + err.message);
    } finally {
      if (!customBlob) setIsProcessing(false);
    }
  };

  const handleSessionComplete = () => {
    if (results && results.length > 0) {
      saveToHistory(results, faces);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResults(null);
    setFaces([]);
    setIsLiveSession(false);
    setIsProcessing(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const viewHistoryItem = (record: HistoryRecord) => {
    reset(); 
    setResults(record.results);
    if (record.faces) setFaces(record.faces);
  };

  // Compute Suspicious Triggers for current Results
  let suspiciousTrigger = "";
  if (results) {
    const angry = results.find(r => r.emotion === "Angry")?.value || 0;
    const fear = results.find(r => r.emotion === "Fear")?.value || 0;
    
    if (angry >= 60 || fear >= 60) {
      suspiciousTrigger = `High Risk Detected: ${angry >= 60 ? "Anger" : "Fear"} levels have exceeded 60%.`;
    }
  }

  // Analytics Computation For Charts
  const totalScans = history.length;
  const chartDataMap: Record<string, { total: number, color: string }> = {};
  history.forEach(h => {
    h.results.forEach(r => {
      if (!chartDataMap[r.emotion]) {
        chartDataMap[r.emotion] = { total: 0, color: r.color };
      }
      chartDataMap[r.emotion].total += r.value;
    });
  });

  const chartData = Object.keys(chartDataMap).map(emotion => ({
    name: emotion,
    value: totalScans > 0 ? Math.round(chartDataMap[emotion].total / totalScans) : 0,
    color: chartDataMap[emotion].color
  }));

  const avgHappy = totalScans ? Math.round(history.reduce((acc, curr) => acc + (curr.results.find(r => r.emotion === 'Happy')?.value || 0), 0) / totalScans) : 0;
  
  let mostFreqEmotion = "N/A";
  if (totalScans > 0) {
    const counts: Record<string, number> = {};
    history.forEach(h => {
      const topEmotion = [...h.results].sort((a,b) => b.value - a.value)[0].emotion;
      counts[topEmotion] = (counts[topEmotion] || 0) + 1;
    });
    mostFreqEmotion = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
  }

  // Trigger alarm when suspicious activity is detected
  useEffect(() => {
    if (suspiciousTrigger !== "") {
      playAlarm();
    }
  }, [suspiciousTrigger]);

  return (
    <main className="flex flex-col items-center flex-1 p-4 sm:p-8 min-h-[100vh]">
      <header className="w-full max-w-6xl flex items-center justify-between py-4 mb-8 border-b border-[var(--panel-border)] animate-fade-in" style={{ animationDelay: "0.1s" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/30">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden sm:block text-sm font-medium px-4 py-2 rounded-full border border-[var(--panel-border)] bg-[var(--badge-bg)] text-[var(--text-secondary)]">
            Real-time Emotion Analytics Engine
          </div>
          <button 
            onClick={() => setIsMuted(!isMuted)}
            className="p-2 rounded-full bg-[var(--icon-bg)] border border-[var(--panel-border)] text-[var(--text-primary)] hover:bg-[var(--glass-border)] transition-colors mr-2"
            title={isMuted ? "Unmute Alarm" : "Mute Alarm"}
          >
            {isMuted ? (
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" /></svg>
            ) : (
              <svg className="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M12 5l-4.707 4.707H4a1 1 0 00-1 1v4a1 1 0 001 1h3.293L12 19V5z" /></svg>
            )}
          </button>
          <button 
            onClick={toggleTheme}
            className="p-2 rounded-full bg-[var(--icon-bg)] border border-[var(--panel-border)] text-[var(--text-primary)] hover:bg-[var(--glass-border)] transition-colors"
          >
            {theme === 'dark' ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path></svg>
            )}
          </button>
        </div>
      </header>

      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <MediaScanner 
            file={file}
            preview={preview}
            isProcessing={isProcessing}
            results={results}
            faces={faces}
            dragActive={dragActive}
            suspiciousTrigger={suspiciousTrigger}
            fileInputRef={fileInputRef}
            handleDrag={handleDrag}
            handleDrop={handleDrop}
            handleFileChange={handleFileChange}
            processMedia={processMedia}
            onSessionComplete={handleSessionComplete}
            reset={reset}
          />
        </div>

        <HistoryPanel 
          history={history} 
          onViewItem={viewHistoryItem} 
          onDeleteItem={deleteHistoryItem}
        />
      </div>

      <AnalyticsDashboard 
        theme={theme}
        totalScans={totalScans}
        avgHappy={avgHappy}
        mostFreqEmotion={mostFreqEmotion}
        chartData={chartData}
      />
    </main>
  );
}
