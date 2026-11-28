import React from 'react';
import ExpenseItem from './ExpenseItem';
import { formatCurrency, splitCurrencyParts } from '../utils/months';

export default function CardAndMomTab({
  summary,
  onTogglePaid,
  onMarkListPaid,
  onEditExpense,
  pixMode,
  pixSelectedIds,
  onTogglePixSelect,
}) {
  const allCardPaid =
    summary.cartaoItems.length > 0 && summary.cartaoItems.every((item) => item.pago);

  const combinedParts = splitCurrencyParts(summary.totalMaeFixos + summary.totalCartao);

  return (
    <div className="space-y-6">
      {/* Clean Combined Strip */}
      <section className="surface-panel flex flex-wrap items-end justify-between gap-3 px-5 py-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
            Cartão & Mãe
          </p>
          <p className="font-num mt-1.5 text-3xl font-semibold leading-none tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            <span>{combinedParts.main}</span>
            {combinedParts.cents && (
              <span className="text-[0.58em] font-medium opacity-55">
                {combinedParts.cents}
              </span>
            )}
          </p>
        </div>

        <p className="text-xs text-zinc-500 dark:text-zinc-500">
          Contas pagas pela mãe · fora do saldo do Igor
        </p>
      </section>

      {/* Balanced 2-Column Grid on Desktop */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        {/* Section 1: Contas da Mãe */}
        <section className="surface-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3.5 dark:border-white/[0.07]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
              Contas da mãe ({summary.maeFixos.length})
            </h2>
            <span className="font-num text-[13px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
              {formatCurrency(summary.totalMaeFixos)}
            </span>
          </div>

          {summary.maeFixos.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
              Nenhuma conta neste ciclo.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {summary.maeFixos.map((item) => (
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
          )}
        </section>

        {/* Section 2: Cartão */}
        <section className="surface-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3.5 dark:border-white/[0.07]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
              Cartão ({summary.cartaoItems.length})
            </h2>
            <div className="flex items-center gap-3">
              {summary.cartaoItems.length > 0 && !allCardPaid && (
                <button
                  type="button"
                  onClick={() => onMarkListPaid(summary.cartaoItems, true)}
                  className="text-[11px] font-medium text-zinc-500 underline underline-offset-2 hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-[#FAFAFA]"
                >
                  Marcar tudo pago
                </button>
              )}
              <span className="font-num text-[13px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                {formatCurrency(summary.totalCartao)}
              </span>
            </div>
          </div>

          {summary.cartaoItems.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
              Nenhum lançamento no cartão neste ciclo.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {summary.cartaoItems.map((item) => (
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
          )}
        </section>
      </div>
    </div>
  );
}
