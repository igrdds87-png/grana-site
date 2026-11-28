import React, { useState } from 'react';
import { Copy, Check, Keyboard, X, RotateCcw, Plus, Minus } from 'lucide-react';
import { formatCurrency, parseCurrencyInput, splitCurrencyParts } from '../utils/months';

export default function PixCalcHud({
  selectedItems,
  manualDelta,
  onAdjustManual,
  onClearAll,
  onClose,
}) {
  const [copied, setCopied] = useState(false);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const itemsSum =
    Math.round(
      selectedItems.reduce((acc, item) => acc + (Number(item.valor) || 0), 0) * 100
    ) / 100;
  const total = Math.max(0, Math.round((itemsSum + manualDelta) * 100) / 100);
  const parts = splitCurrencyParts(total);

  const handleCopy = () => {
    const pixValue = total.toFixed(2).replace('.', ',');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(pixValue).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const applyDraft = (sign) => {
    const val = parseCurrencyInput(draft);
    if (val <= 0) return;
    onAdjustManual(sign * val);
    setDraft('');
  };

  const appendKey = (k) => {
    if (k === ',' && draft.includes(',')) return;
    if (draft.includes(',') && draft.split(',')[1].length >= 2) return;
    setDraft((prev) => prev + k);
  };

  return (
    <div className="pointer-events-none fixed bottom-[76px] left-0 right-0 z-30 flex flex-col items-center gap-2 px-3 safe-bottom md:bottom-[86px]">
      {/* Compact Non-Intrusive Mini Numeric Keypad (optional toggle) */}
      {keypadOpen && (
        <div className="pointer-events-auto w-full max-w-[320px] rounded-2xl border border-black/[0.08] bg-white/90 p-3 backdrop-blur-xl shadow-[0_14px_38px_-10px_rgba(0,0,0,0.22)] dark:border-white/[0.10] dark:bg-zinc-900/90 dark:shadow-[0_18px_48px_-10px_rgba(0,0,0,0.9)]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              Ajuste avulso
            </span>
            <div className="flex items-center gap-2">
              {manualDelta !== 0 && (
                <span className="font-mono-num text-[10.5px] text-zinc-500 dark:text-zinc-400">
                  Avulso: {manualDelta > 0 ? '+' : ''}
                  {formatCurrency(manualDelta)}
                </span>
              )}
              <button
                type="button"
                onClick={() => setKeypadOpen(false)}
                aria-label="Ocultar teclado"
                className="text-zinc-400 hover:text-[#09090B] dark:hover:text-[#FAFAFA]"
              >
                <X size={13} />
              </button>
            </div>
          </div>

          {/* Mini display + Quick +/- buttons */}
          <div className="mb-2 flex items-center gap-1.5">
            <div className="font-mono-num flex h-9 flex-1 items-center justify-end rounded-xl border border-black/[0.07] bg-black/[0.025] px-3 text-sm font-semibold text-[#09090B] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#FAFAFA]">
              R$ {draft || '0,00'}
            </div>
            <button
              type="button"
              onClick={() => applyDraft(-1)}
              title="Subtrair valor"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/[0.08] text-rose-700 transition hover:bg-rose-500/[0.14] active:scale-95 dark:text-rose-300"
            >
              <Minus size={14} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => applyDraft(1)}
              title="Somar valor"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#09090B] text-[#FFFFFF] transition hover:bg-zinc-800 active:scale-95 dark:bg-[#FAFAFA] dark:text-[#050507]"
            >
              <Plus size={14} strokeWidth={2.2} />
            </button>
          </div>

          {/* Compact numeric grid */}
          <div className="grid grid-cols-4 gap-1.5">
            {['7', '8', '9', 'C', '4', '5', '6', ',', '1', '2', '3', '0'].map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'C') setDraft('');
                  else appendKey(key);
                }}
                className="font-mono-num flex h-8 items-center justify-center rounded-lg border border-black/[0.06] bg-black/[0.02] text-xs font-medium text-[#09090B] transition hover:bg-black/[0.06] active:scale-95 dark:border-white/[0.07] dark:bg-white/[0.04] dark:text-[#FAFAFA] dark:hover:bg-white/[0.09]"
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Translucent HUD Bar (leaves entire list visible & scrollable) */}
      <div className="pointer-events-auto flex w-full max-w-[460px] items-center justify-between gap-2.5 rounded-2xl border border-black/[0.09] bg-white/88 px-3.5 py-2.5 backdrop-blur-xl shadow-[0_12px_36px_-10px_rgba(0,0,0,0.18),inset_0_1px_0_0_rgba(255,255,255,0.9)] dark:border-white/[0.11] dark:bg-zinc-900/85 dark:shadow-[0_18px_48px_-10px_rgba(0,0,0,0.88),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        {/* Left: Total + Count */}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              Soma Pix
            </span>
            <span className="font-mono-num text-[10.5px] text-zinc-400 dark:text-zinc-500">
              {selectedItems.length}{' '}
              {selectedItems.length === 1 ? 'item' : 'itens'}
              {manualDelta !== 0 ? ' + avulso' : ''}
            </span>
            {(selectedItems.length > 0 || manualDelta !== 0) && (
              <button
                type="button"
                onClick={onClearAll}
                title="Zerar seleção"
                className="text-zinc-400 transition hover:text-[#09090B] dark:text-zinc-500 dark:hover:text-[#FAFAFA]"
              >
                <RotateCcw size={11} />
              </button>
            )}
          </div>

          <p className="font-num mt-0.5 text-lg font-semibold leading-tight tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            <span>{parts.main}</span>
            {parts.cents && (
              <span className="text-[0.65em] font-medium opacity-55">{parts.cents}</span>
            )}
          </p>
        </div>

        {/* Right: Copy, Keypad, Close */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition active:scale-95 ${
              copied
                ? 'border border-emerald-500/20 bg-emerald-500/[0.10] text-emerald-700 dark:text-emerald-300'
                : 'bg-[#09090B] text-[#FFFFFF] hover:bg-zinc-800 dark:bg-[#FAFAFA] dark:text-[#050507] dark:hover:bg-zinc-200'
            }`}
          >
            {copied ? <Check size={12} strokeWidth={2.5} /> : <Copy size={12} />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>

          <button
            type="button"
            onClick={() => setKeypadOpen((v) => !v)}
            aria-pressed={keypadOpen}
            aria-label="Abrir teclado numérico"
            title="Teclado para valor avulso"
            className={`flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
              keypadOpen
                ? 'border-[#09090B] bg-[#09090B] text-[#FFFFFF] dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#050507]'
                : 'border-black/[0.08] bg-black/[0.03] text-zinc-600 hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.09]'
            }`}
          >
            <Keyboard size={14} strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Encerrar Calculadora Pix"
            title="Fechar modo soma"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-black/[0.05] hover:text-[#09090B] active:scale-95 dark:text-zinc-500 dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
