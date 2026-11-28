import React, { useState, useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import ExpenseItem from './ExpenseItem';
import { formatCurrency, splitCurrencyParts } from '../utils/months';

export default function MyBillsTab({
  summary,
  onTogglePaid,
  onEditExpense,
  pixMode,
  pixSelectedIds,
  onTogglePixSelect,
}) {
  const [filter, setFilter] = useState('todas');

  const filteredItems = useMemo(() => {
    return summary.igorFixos.filter((item) => {
      if (filter === 'pendentes') return !item.pago;
      if (filter === 'pagas') return item.pago;
      return true;
    });
  }, [summary.igorFixos, filter]);

  const filteredSubtotal = useMemo(() => {
    return (
      Math.round(
        filteredItems.reduce((acc, item) => acc + (Number(item.valor) || 0), 0) * 100
      ) / 100
    );
  }, [filteredItems]);

  const pendingCount = summary.igorTotalCount - summary.igorPaidCount;
  const totalParts = splitCurrencyParts(summary.totalIgorFixos);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Summary & Filters */}
      <section className="surface-panel p-5 lg:col-span-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
          Minhas contas · Igor
        </p>

        <p className="font-num mt-2 text-3xl font-semibold leading-none tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
          <span>{totalParts.main}</span>
          {totalParts.cents && (
            <span className="text-[0.58em] font-medium opacity-55">{totalParts.cents}</span>
          )}
        </p>

        <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-zinc-200/75 dark:bg-zinc-800/80">
          <div
            className="h-full bg-[#09090B] transition-all duration-500 dark:bg-[#FAFAFA]"
            style={{ width: `${summary.igorProgress}%` }}
          />
          {summary.igorProgress < 100 && (
            <div
              className="flow-pending-stripe h-full transition-all duration-500"
              style={{ width: `${100 - summary.igorProgress}%` }}
            />
          )}
        </div>

        <div className="mt-4 divide-y divide-black/[0.06] border-t border-black/[0.06] text-xs dark:divide-white/[0.07] dark:border-white/[0.07]">
          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600/85 dark:bg-emerald-400/85" />
              Já pago
            </span>
            <span className="font-num font-semibold text-[#09090B] dark:text-[#FAFAFA]">
              {formatCurrency(summary.totalIgorPago)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500/80 dark:bg-rose-400/80" />
              Falta pagar
            </span>
            <span className="font-num font-semibold text-[#09090B] dark:text-[#FAFAFA]">
              {formatCurrency(summary.totalIgorPendente)}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-1 rounded-full border border-black/[0.07] bg-black/[0.03] p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
          {[
            { id: 'todas', label: `Todas (${summary.igorTotalCount})` },
            { id: 'pendentes', label: `Pendentes (${pendingCount})` },
            { id: 'pagas', label: `Pagas (${summary.igorPaidCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full py-1.5 text-[11px] font-medium transition ${
                filter === tab.id
                  ? 'bg-[#FFFFFF] text-[#09090B] shadow-sm dark:bg-white/[0.12] dark:text-[#FAFAFA]'
                  : 'text-zinc-500 hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-[#FAFAFA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Right Continuous Hairline List */}
      <section className="surface-panel overflow-hidden lg:col-span-8">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            {filter === 'pendentes' && summary.igorTotalCount > 0 ? (
              <>
                <CheckCircle2
                  size={24}
                  strokeWidth={1.6}
                  className="mb-2 text-[#059669] dark:text-[#34D399]"
                />
                <p className="text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                  Tudo pago neste mês
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-400 dark:text-zinc-500">
                Nenhuma conta neste filtro.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {filteredItems.map((item) => (
                <ExpenseItem
                  key={item.id}
                  item={item}
                  onTogglePaid={onTogglePaid}
                  onEdit={onEditExpense}
                  pixMode={pixMode}
                  pixSelected={pixSelectedIds.has(item.id)}
                  onTogglePixSelect={onTogglePixSelect}
                />
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-black/[0.06] bg-black/[0.015] px-5 py-3 text-xs dark:border-white/[0.07] dark:bg-white/[0.02]">
              <span className="font-mono-num text-[11px] text-zinc-500">
                {filteredItems.length}{' '}
                {filteredItems.length === 1 ? 'lançamento' : 'lançamentos'}
              </span>
              <span className="font-num font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                {formatCurrency(filteredSubtotal)}
              </span>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
