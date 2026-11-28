import React from 'react';
import { Check } from 'lucide-react';
import { CategoryIcon } from '../utils/categories';
import { formatCurrency } from '../utils/months';

export default function ExpenseItem({
  item,
  onTogglePaid,
  onEdit,
  pixMode = false,
  pixSelected = false,
  onTogglePixSelect,
}) {
  const dayLabel =
    item.diaVencimento != null
      ? `Dia ${String(item.diaVencimento).padStart(2, '0')}`
      : null;

  let cycleLabel;
  if (item.recorrente) {
    cycleLabel = 'Fixo mensal';
  } else if (Number(item.totalParcelas) === 1) {
    cycleLabel = 'À vista';
  } else {
    const cur = String(item.parcelaAtual || 1).padStart(2, '0');
    const tot = String(item.totalParcelas || 1).padStart(2, '0');
    cycleLabel = `Parcela ${cur}/${tot}`;
  }

  const metaParts = [dayLabel, cycleLabel].filter(Boolean);

  if (pixMode) {
    return (
      <button
        type="button"
        onClick={() => onTogglePixSelect?.(item)}
        aria-pressed={pixSelected}
        className={`group flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors sm:px-5 ${
          pixSelected
            ? 'bg-black/[0.045] dark:bg-white/[0.06]'
            : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
        }`}
      >
        {/* Minimal Circular Selection Check */}
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
            pixSelected
              ? 'border-[#09090B] bg-[#09090B] text-[#FFFFFF] scale-105 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#050507]'
              : 'border-zinc-300 bg-transparent text-transparent dark:border-white/25'
          }`}
        >
          <Check size={12} strokeWidth={2.7} />
        </span>

        <CategoryIcon
          categoria={item.categoria}
          size={18}
          className={item.pago ? 'opacity-50' : ''}
        />

        <div className="min-w-0 flex-1">
          <p
            className={`truncate text-[14px] font-medium leading-snug ${
              item.pago
                ? 'text-[#09090B] opacity-65 dark:text-[#FAFAFA]'
                : 'text-[#09090B] dark:text-[#FAFAFA]'
            }`}
          >
            {item.nome}
          </p>
          <p className="font-mono-num mt-0.5 truncate text-[11.5px] tracking-[-0.01em] text-zinc-500 dark:text-zinc-500">
            {metaParts.join(' • ')}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="font-num text-[14px] font-semibold tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            {formatCurrency(item.valor)}
          </span>
          <span
            className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[10px] font-medium ${
              item.pago
                ? 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-700/90 dark:text-emerald-300/90'
                : 'border-rose-500/15 bg-rose-500/[0.07] text-rose-700/90 dark:text-rose-300/90'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                item.pago
                  ? 'bg-emerald-500/80 dark:bg-emerald-400/80'
                  : 'bg-rose-500/80 dark:bg-rose-400/80'
              }`}
            />
            {item.pago ? 'Pago' : 'Pendente'}
          </span>
        </div>
      </button>
    );
  }

  return (
    <div className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:px-5">
      <CategoryIcon
        categoria={item.categoria}
        size={18}
        className={item.pago ? 'opacity-50' : ''}
      />

      <button
        type="button"
        onClick={() => onEdit(item)}
        className="min-w-0 flex-1 text-left focus:outline-none"
      >
        <p
          className={`truncate text-[14px] font-medium leading-snug transition-opacity ${
            item.pago
              ? 'text-[#09090B] opacity-65 line-through decoration-zinc-400/60 dark:text-[#FAFAFA] dark:decoration-zinc-500/60'
              : 'text-[#09090B] dark:text-[#FAFAFA]'
          }`}
        >
          {item.nome}
        </p>

        <p className="font-mono-num mt-0.5 truncate text-[11.5px] tracking-[-0.01em] text-zinc-500 dark:text-zinc-500">
          {metaParts.join(' • ')}
        </p>
      </button>

      <div className="flex shrink-0 items-center gap-3.5">
        <span
          className={`font-num text-[14px] font-semibold tracking-tight transition-opacity ${
            item.pago
              ? 'text-zinc-400 opacity-75 dark:text-zinc-500'
              : 'text-[#09090B] dark:text-[#FAFAFA]'
          }`}
        >
          {formatCurrency(item.valor)}
        </span>

        <button
          type="button"
          onClick={() => onTogglePaid(item.id, !item.pago)}
          aria-pressed={item.pago}
          aria-label={
            item.pago ? `Marcar ${item.nome} como pendente` : `Marcar ${item.nome} como pago`
          }
          className={`inline-flex h-7 min-w-[84px] items-center justify-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition active:scale-95 ${
            item.pago
              ? 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-700/90 hover:bg-emerald-500/[0.12] dark:text-emerald-300/90'
              : 'border-rose-500/15 bg-rose-500/[0.07] text-rose-700/90 hover:border-rose-500/25 hover:bg-rose-500/[0.11] dark:text-rose-300/90'
          }`}
        >
          {item.pago ? (
            <Check size={12} strokeWidth={2.4} className="text-emerald-600/90 dark:text-emerald-400/90" />
          ) : (
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500/80 dark:bg-rose-400/80" />
          )}
          <span>{item.pago ? 'Pago' : 'Pendente'}</span>
        </button>
      </div>
    </div>
  );
}
