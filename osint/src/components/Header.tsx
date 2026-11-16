import React from 'react';
import { ViewTab } from '../types/signal';

interface HeaderProps {
  currentTab: ViewTab;
  onTabChange: (tab: ViewTab) => void;
  isAiEnabled?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onTabChange,
  isAiEnabled = false,
}) => {
  return (
    <header className="h-14 bg-slate-950 border-b border-slate-800/80 px-6 flex items-center justify-between z-30 select-none">
      {/* Zone 1: Single text element wordmark (Display face) */}
      <div className="flex items-center gap-3">
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onTabChange('map');
          }}
          className="text-base font-bold tracking-wider text-slate-100 uppercase hover:text-cyan-400 transition-colors whitespace-nowrap"
        >
          Signal Strategic Dashboard
        </a>
      </div>

      {/* Zone 2: dashboard navigation / view switcher */}
      <nav className="flex items-center gap-1 sm:gap-2">
        <button
          onClick={() => onTabChange('map')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            currentTab === 'map'
              ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/60'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
          }`}
        >
          Tactical View
        </button>
        {/* Knowledge Graph disabled for now
        <button
          onClick={() => onTabChange('graph')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            currentTab === 'graph'
              ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/60'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
          }`}
        >
          Knowledge Graph
        </button>
        */}
        <button
          onClick={() => onTabChange('registry')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            currentTab === 'registry'
              ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/60'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
          }`}
        >
          Signals Registry
        </button>
        <button
          onClick={() => onTabChange('watchlist')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            currentTab === 'watchlist'
              ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/60'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
          }`}
        >
          Watchlist
        </button>
        <button
          onClick={() => onTabChange('matrix')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            currentTab === 'matrix'
              ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/60'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
          }`}
        >
          Impact Matrix
        </button>
        {isAiEnabled && (
          <button
            onClick={() => onTabChange('briefing')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              currentTab === 'briefing'
                ? 'bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/60'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
            }`}
          >
            OSINT Briefing
          </button>
        )}
      </nav>

      <div className="w-0" aria-hidden="true" />
    </header>
  );
};
