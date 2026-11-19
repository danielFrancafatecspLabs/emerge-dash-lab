import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { ThemeMode } from '../utils/theme';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
}

/**
 * Light / dark mode switch. Uses the same control language as the header
 * navigation pills so it stays visually consistent in both themes.
 */
export const ThemeToggle: React.FC<ThemeToggleProps> = ({ theme, onToggle }) => {
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 transition-colors whitespace-nowrap"
    >
      {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
      <span className="hidden lg:inline font-mono text-[11px] tracking-wider">
        {isDark ? 'DARK' : 'LIGHT'}
      </span>
    </button>
  );
};
