import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Monitor,
  Moon,
  Sun,
  Cloud,
  CloudOff,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import BrandMark from './BrandMark';
import { formatMonthLabel } from '../utils/months';
import { BASE_MONTH } from '../data/initialData';

const THEME_LABELS = {
  system: 'Tema: Sistema',
  light: 'Tema: Claro',
  dark: 'Tema: Escuro',
};

export default function Header({
  currentMonth,
  onPrevMonth,
  onNextMonth,
  onJumpToBase,
  themePref,
  onCycleTheme,
  onOpenBackup,
  syncState,
  isCloudConnected,
}) {
  const isBaseMonth = currentMonth === BASE_MONTH;

  const renderCloudIcon = () => {
    if (!isCloudConnected) return <CloudOff size={17} strokeWidth={1.55} />;
    if (syncState === 'syncing') {
      return <RefreshCw size={16} strokeWidth={1.55} className="animate-spin" />;
    }
    return <Cloud size={17} strokeWidth={1.55} />;
  };

  const renderThemeIcon = () => {
    if (themePref === 'dark') return <Moon size={17} strokeWidth={1.55} />;
    if (themePref === 'light') return <Sun size={17} strokeWidth={1.55} />;
    return <Monitor size={17} strokeWidth={1.55} />;
  };

  return (
    <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-[#F4F4F6]/80 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#060608]/80">
      <div className="mx-auto max-w-5xl px-4 pb-3 pt-4 md:px-8">
        {/* Top Row: Minimal Bare Utility Icons + Prominent Centered MERIDIAN */}
        <div className="grid grid-cols-3 items-center">
          {/* Left Utility: Clean Bare Icon */}
          <div className="flex items-center gap-2 justify-self-start">
            <button
              type="button"
              onClick={onOpenBackup}
              aria-label="Nuvem, PIN e backup"
              title="Nuvem, PIN e Backup"
              className="relative flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:text-[#09090B] active:scale-90 dark:text-zinc-500 dark:hover:text-[#FAFAFA]"
            >
              {renderCloudIcon()}
              {isCloudConnected && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-500/85 dark:bg-emerald-400/85" />
              )}
            </button>

            {!isBaseMonth && (
              <button
                type="button"
                onClick={onJumpToBase}
                title="Voltar para Dezembro 2026"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 transition hover:text-[#09090B] active:scale-95 dark:text-zinc-500 dark:hover:text-[#FAFAFA]"
              >
                <RotateCcw size={11} />
                <span className="hidden sm:inline">Dez/26</span>
              </button>
            )}
          </div>

          {/* Center Protagonist Brand: Elevated Geometric Emblem + MERIDIAN */}
          <div className="flex items-center justify-center gap-3 justify-self-center">
            <BrandMark size={32} />
            <h1 className="pl-[0.08em] text-[15px] font-semibold uppercase tracking-[0.3em] text-[#09090B] dark:text-[#FAFAFA] sm:text-[16px]">
              MERIDIAN
            </h1>
          </div>

          {/* Right Utility: Clean Bare Theme Icon */}
          <div className="flex items-center justify-self-end">
            <button
              type="button"
              onClick={onCycleTheme}
              aria-label={THEME_LABELS[themePref] || 'Alternar tema'}
              title={THEME_LABELS[themePref] || 'Alternar tema'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:text-[#09090B] active:scale-90 dark:text-zinc-500 dark:hover:text-[#FAFAFA]"
            >
              {renderThemeIcon()}
            </button>
          </div>
        </div>

        {/* Discreet Compact Cycle Selector (does not compete with MERIDIAN) */}
        <div className="mt-2.5 flex justify-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.025] px-1.5 py-0.5 text-zinc-500 opacity-75 transition-opacity hover:opacity-100 dark:bg-white/[0.03] dark:text-zinc-400">
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Mês anterior"
              className="flex h-6 w-6 items-center justify-center rounded-full transition hover:bg-black/[0.05] hover:text-[#09090B] active:scale-90 dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]"
            >
              <ChevronLeft size={13} strokeWidth={1.8} />
            </button>

            <span className="font-mono-num min-w-[126px] text-center text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-600 dark:text-zinc-300">
              {formatMonthLabel(currentMonth)}
            </span>

            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Próximo mês"
              className="flex h-6 w-6 items-center justify-center rounded-full transition hover:bg-black/[0.05] hover:text-[#09090B] active:scale-90 dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]"
            >
              <ChevronRight size={13} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
