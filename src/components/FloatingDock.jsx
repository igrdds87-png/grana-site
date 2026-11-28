import React, { useState, useEffect, useRef } from 'react';
import { LayoutGrid, ReceiptText, CreditCard, Plus, Calculator, Receipt } from 'lucide-react';

const TABS = [
  { id: 'resumo', label: 'Visão Geral', shortLabel: 'Geral', icon: LayoutGrid },
  { id: 'contas', label: 'Minhas Contas', shortLabel: 'Contas', icon: ReceiptText },
  { id: 'cartao-mae', label: 'Cartão & Mãe', shortLabel: 'Cartão', icon: CreditCard },
];

export default function FloatingDock({
  activeTab,
  onChangeTab,
  onNewExpense,
  onTogglePixMode,
  pixMode,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const actionRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (actionRef.current && !actionRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const handleSelectNewExpense = () => {
    setMenuOpen(false);
    onNewExpense();
  };

  const handleSelectPixCalc = () => {
    setMenuOpen(false);
    onTogglePixMode();
  };

  return (
    <div className="pointer-events-none fixed bottom-4 left-0 right-0 z-30 flex items-center justify-center gap-2.5 px-3 safe-bottom md:bottom-6">
      {/* Main Floating Glass Dock — Exclusively the 3 Navigation Tabs */}
      <nav
        aria-label="Navegação principal"
        className="pointer-events-auto flex h-[52px] items-center gap-1 rounded-full border border-black/[0.08] bg-white/80 p-1.5 backdrop-blur-xl shadow-[0_12px_36px_-10px_rgba(0,0,0,0.16),inset_0_1px_0_0_rgba(255,255,255,0.9)] dark:border-white/[0.10] dark:bg-zinc-900/75 dark:shadow-[0_18px_48px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.08)]"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`flex h-10 items-center gap-2 rounded-full px-3.5 text-xs font-medium transition active:scale-95 sm:px-4 ${
                isActive
                  ? 'bg-black/[0.07] font-semibold text-[#09090B] dark:bg-white/[0.12] dark:text-[#FAFAFA]'
                  : 'text-zinc-500 hover:bg-black/[0.03] hover:text-[#09090B] dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-[#FAFAFA]'
              }`}
            >
              <Icon size={16} strokeWidth={isActive ? 2 : 1.65} />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Independent Circular Action Sphere (+) with Smooth Micro-Pill Expansion */}
      <div ref={actionRef} className="pointer-events-auto relative">
        {/* Expanding Micro-Pill Menu */}
        <div
          aria-hidden={!menuOpen}
          className={`absolute bottom-[62px] right-0 flex origin-bottom-right flex-col gap-1.5 rounded-2xl border border-black/[0.08] bg-white/90 p-1.5 backdrop-blur-xl shadow-[0_16px_44px_-12px_rgba(0,0,0,0.22),inset_0_1px_0_0_rgba(255,255,255,0.9)] transition-all duration-200 ease-out dark:border-white/[0.10] dark:bg-zinc-900/85 dark:shadow-[0_20px_54px_-12px_rgba(0,0,0,0.9),inset_0_1px_0_0_rgba(255,255,255,0.08)] ${
            menuOpen
              ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none translate-y-2 scale-95 opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={handleSelectNewExpense}
            className="flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#09090B] transition hover:bg-black/[0.05] active:scale-95 dark:text-[#FAFAFA] dark:hover:bg-white/[0.08]"
          >
            <Receipt size={15} strokeWidth={1.7} className="text-zinc-500 dark:text-zinc-400" />
            <span>Nova despesa</span>
          </button>

          <button
            type="button"
            onClick={handleSelectPixCalc}
            className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-xs font-medium transition active:scale-95 ${
              pixMode
                ? 'bg-black/[0.06] font-semibold text-[#09090B] dark:bg-white/[0.12] dark:text-[#FAFAFA]'
                : 'text-[#09090B] hover:bg-black/[0.05] dark:text-[#FAFAFA] dark:hover:bg-white/[0.08]'
            }`}
          >
            <Calculator size={15} strokeWidth={1.7} className="text-zinc-500 dark:text-zinc-400" />
            <span>{pixMode ? 'Fechar Calculadora Pix' : 'Calculadora Pix'}</span>
          </button>
        </div>

        {/* Circular Sphere Button */}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Fechar ações rápidas' : 'Ações rápidas'}
          title="Ações rápidas"
          className="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-black/[0.08] bg-[#09090B] text-[#FFFFFF] shadow-[0_12px_32px_-8px_rgba(0,0,0,0.28)] transition hover:bg-zinc-800 active:scale-95 dark:border-white/[0.12] dark:bg-[#FAFAFA] dark:text-[#050507] dark:shadow-[0_14px_38px_-8px_rgba(0,0,0,0.85)] dark:hover:bg-zinc-200"
        >
          <Plus
            size={20}
            strokeWidth={2.2}
            className={`transition-transform duration-200 ease-out ${
              menuOpen ? 'rotate-45' : 'rotate-0'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
