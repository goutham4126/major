"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from "recharts";

interface AnalyticsDashboardProps {
  theme: string;
  totalScans: number;
  avgHappy: number;
  mostFreqEmotion: string;
  chartData: { name: string; value: number; color: string }[];
}

export default function AnalyticsDashboard({ 
  theme, 
  totalScans, 
  avgHappy, 
  mostFreqEmotion, 
  chartData 
}: AnalyticsDashboardProps) {
  return (
    <div className="w-full max-w-6xl glass-panel p-6 mb-8 animate-fade-in flex flex-col gap-6 mt-6 border-indigo-500/30 border-t" style={{ animationDelay: "0.6s" }}>
      <div className="w-full">
        <h2 className="text-lg font-bold mb-4 flex items-center">
          <svg className="w-5 h-5 mr-2 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
          </svg>
          Real-Time Dashboard Analytics
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[var(--icon-bg)] border border-[var(--panel-border)] rounded-xl p-4 text-center">
            <p className="text-[var(--text-secondary)] text-xs uppercase font-bold mb-1">Total Scans</p>
            <h4 className="text-2xl font-black text-indigo-500">{totalScans}</h4>
          </div>
          <div className="bg-[var(--icon-bg)] border border-[var(--panel-border)] rounded-xl p-4 text-center">
            <p className="text-[var(--text-secondary)] text-xs uppercase font-bold mb-1">Avg Happiness</p>
            <h4 className="text-2xl font-black text-green-500">{avgHappy}%</h4>
          </div>
          <div className="bg-[var(--icon-bg)] border border-[var(--panel-border)] rounded-xl p-4 text-center">
            <p className="text-[var(--text-secondary)] text-xs uppercase font-bold mb-1">Top Emotion Overall</p>
            <h4 className="text-xl font-black text-[var(--text-primary)] mt-1">{mostFreqEmotion}</h4>
          </div>
        </div>
      </div>

      <div className="w-full h-[260px] bg-[var(--icon-bg)] border border-[var(--panel-border)] rounded-xl p-4">
          {totalScans > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--panel-border)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--chart-axis)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--chart-axis)" fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip 
                  cursor={{fill: 'var(--history-item-bg)'}}
                  contentStyle={{backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff', borderColor: 'var(--panel-border)', borderRadius: '8px', color: theme === 'dark' ? '#ffffff' : '#0f172a'}}
                  itemStyle={{color: theme === 'dark' ? '#ffffff' : '#0f172a'}}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500 italic text-sm">
              Need data to render metrics chart
            </div>
          )}
      </div>
      <div className="mt-2 pt-4 border-t border-[var(--panel-border)] flex flex-wrap gap-4 items-center justify-between opacity-70">
        <div className="flex items-center gap-2 text-xs">
          <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          <span className="font-bold uppercase tracking-wider">Security Protocol:</span>
          <span>Suspicious Activity triggers at &ge;60% <strong>Anger</strong> or <strong>Fear</strong>.</span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
          <span>Audible alarm enabled with 5s cooldown.</span>
        </div>
      </div>
    </div>
  );
}
