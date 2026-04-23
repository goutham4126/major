import { useState } from "react";
import { HistoryRecord } from "./types";

interface HistoryPanelProps {
  history: HistoryRecord[];
  onViewItem: (record: HistoryRecord) => void;
  onDeleteItem: (id: string) => void;
}

export default function HistoryPanel({ history, onViewItem, onDeleteItem }: HistoryPanelProps) {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredHistory = history.filter(record => {
    const topRes = [...record.results].sort((a,b) => b.value - a.value)[0];
    const query = searchTerm.toLowerCase();
    return (
      topRes.emotion.toLowerCase().includes(query) ||
      record.date.toLowerCase().includes(query)
    );
  });

  return (
    <div className="glass-panel w-full p-6 flex flex-col h-full min-h-[500px] animate-fade-in" style={{ animationDelay: "0.5s" }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold flex items-center">
          <svg className="w-5 h-5 mr-2 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          History
        </h2>
        {history.length > 0 && (
          <span className="text-[10px] font-bold text-[var(--text-muted)] bg-[var(--badge-bg)] px-2 py-0.5 rounded-full border border-[var(--panel-border)]">
            {history.length} SCANS
          </span>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative mb-4">
        <input 
          type="text"
          placeholder="Search by emotion or date..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-[var(--bg-secondary)] border border-[var(--panel-border)] rounded-full py-2 px-9 text-xs focus:outline-none focus:border-indigo-500/50 transition-all"
        />
        <svg className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
        </svg>
      </div>
      
      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-3">
        {filteredHistory.length === 0 ? (
          <div className="text-center py-10 opacity-50">
            <svg className="w-10 h-10 mx-auto mb-2 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0a2 2 0 01-2 2H6a2 2 0 01-2-2m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"></path>
            </svg>
            <p className="text-xs italic">No matching records found.</p>
          </div>
        ) : (
          filteredHistory.map((record) => {
            const topRes = [...record.results].sort((a,b) => b.value - a.value)[0];
            return (
              <div 
                key={record.id} 
                className="group relative p-3 bg-[var(--history-item-bg)] border border-[var(--panel-border)] hover:border-indigo-500/50 hover:bg-[var(--history-item-hover)] rounded-xl cursor-pointer transition-all flex items-center justify-between"
                onClick={() => onViewItem(record)}
              >
                <div>
                  <p className="text-sm font-semibold">{topRes.emotion} Detected</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">{record.date}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold bg-[var(--badge-bg)] px-2 py-0.5 rounded border border-[var(--panel-border)]">
                    {topRes.value}%
                  </span>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteItem(record.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-red-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                    </svg>
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  );
}
