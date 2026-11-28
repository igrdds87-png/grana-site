import React, { useState, useMemo } from 'react';
import { Pencil, Check, X, ChevronRight, ArrowDownRight, CheckCircle2 } from 'lucide-react';
import ExpenseItem from './ExpenseItem';
import {
  addMonths,
  formatCurrency,
  splitCurrencyParts,
  formatInputNumber,
  parseCurrencyInput,
  formatShortMonthLabel,
} from '../utils/months';

function EditableIncomeLine({
  label,
  value,
  isCustom,
  monthKey,
  onSaveMonth,
  onSaveDefault,
  onResetMonth,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(formatInputNumber(value));

  const startEdit = () => {
    setDraft(formatInputNumber(value));
    setEditing(true);
  };

  const handleSave = (scope) => {
    const parsed = parseCurrencyInput(draft);
    if (scope === 'month') {
      onSaveMonth(parsed);
    } else {
      onSaveDefault(parsed);
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="py-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
            {label}
          </span>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-md p-1 text-zinc-400 hover:text-[#09090B] dark:hover:text-[#FAFAFA]"
          >
            <X size={14} />
          </button>
        </div>

        <div className="relative mb-2.5">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-zinc-400">
            R$
          </span>
          <input
            type="text"
            inputMode="decimal"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave('month');
              if (e.key === 'Escape') setEditing(false);
            }}
            className="font-num w-full rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] py-2 pl-8 pr-3 text-sm font-semibold text-[#09090B] outline-none focus:border-[#09090B] focus:bg-[#FFFFFF] dark:border-[#222226] dark:bg-[#0A0A0C] dark:text-[#FAFAFA] dark:focus:border-[#FAFAFA]"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleSave('month')}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#09090B] px-3 py-2 text-xs font-medium text-[#FFFFFF] transition hover:bg-zinc-800 dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-zinc-200"
          >
            <Check size={13} />
            Só em {formatShortMonthLabel(monthKey)}
          </button>
          <button
            type="button"
            onClick={() => handleSave('default')}
            className="inline-flex flex-1 items-center justify-center rounded-lg border border-[#E5E7EB] bg-transparent px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-[#F9FAFB] hover:text-[#09090B] dark:border-[#222226] dark:text-zinc-300 dark:hover:bg-[#18181C]"
          >
            Definir padrão
          </button>
        </div>

        {isCustom && (
          <button
            type="button"
            onClick={() => {
              onResetMonth();
              setEditing(false);
            }}
            className="mt-2 w-full py-1 text-[11px] font-medium text-zinc-400 hover:text-[#09090B] dark:hover:text-[#FAFAFA]"
          >
            Restaurar padrão neste mês
          </button>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={startEdit}
      className="group flex w-full items-center justify-between py-3 text-left transition-colors hover:opacity-85"
    >
      <div>
        <span className="text-[13px] font-medium text-zinc-600 dark:text-zinc-400">
          {label}
        </span>
        {isCustom && (
          <span className="ml-2 text-[10px] font-medium uppercase tracking-[0.06em] text-zinc-400 dark:text-zinc-500">
            Ajustado
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className="font-num text-[13.5px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
          {formatCurrency(value)}
        </span>
        <Pencil
          size={12}
          className="text-zinc-300 transition group-hover:text-[#09090B] dark:text-zinc-600 dark:group-hover:text-[#FAFAFA]"
        />
      </div>
    </button>
  );
}

export default function SummaryTab({
  currentMonth,
  summary,
  incomeInfo,
  onUpdateIncome,
  onNavigateTab,
  onTogglePaid,
  onEditExpense,
  pixMode,
  pixSelectedIds,
  onTogglePixSelect,
}) {
  const [desktopFilter, setDesktopFilter] = useState('todas');

  const isPositive = summary.saldoPrevisto >= 0;
  const saldoParts = splitCurrencyParts(summary.saldoPrevisto);
  const saldoLivre = Math.max(0, summary.saldoPrevisto);

  // 3-Segment Flow Bar proportions (Paid / Pending / Free Balance)
  const flowBase = Math.max(summary.totalEntradas, summary.totalIgorFixos, 1);
  const paidPct = Math.min(100, (summary.totalIgorPago / flowBase) * 100);
  const pendingPct = Math.min(100 - paidPct, (summary.totalIgorPendente / flowBase) * 100);
  const freePct = Math.max(0, 100 - paidPct - pendingPct);

  // Next-cycle installment drop projection
  const projection = useMemo(() => {
    if (summary.alivioProximoMes > 0) {
      return {
        isNextMonth: true,
        amount: summary.alivioProximoMes,
        names: summary.igorEncerrando.map((i) => i.nome),
      };
    }

    // Find the closest future month where an Igor installment finishes
    const withRemaining = summary.igorFixos
      .filter((i) => !i.recorrente && i.totalParcelas > 0 && i.parcelaAtual <= i.totalParcelas)
      .map((i) => ({
        nome: i.nome,
        valor: Number(i.valor) || 0,
        monthsUntilEnd: i.totalParcelas - i.parcelaAtual,
      }));

    if (withRemaining.length === 0) return null;

    const minRemaining = Math.min(...withRemaining.map((i) => i.monthsUntilEnd));
    const endingThen = withRemaining.filter((i) => i.monthsUntilEnd === minRemaining);
    const reliefMonth = addMonths(currentMonth, minRemaining + 1);
    const reliefAmount =
      Math.round(endingThen.reduce((acc, item) => acc + item.valor, 0) * 100) / 100;

    return {
      isNextMonth: false,
      monthLabel: formatShortMonthLabel(reliefMonth),
      amount: reliefAmount,
      names: endingThen.map((i) => i.nome),
    };
  }, [summary.alivioProximoMes, summary.igorEncerrando, summary.igorFixos, currentMonth]);

  // Category distribution for Igor's active bills
  const categoryBreakdown = useMemo(() => {
    const totals = new Map();
    summary.igorFixos.forEach((item) => {
      const cat = item.categoria || 'Outros';
      totals.set(cat, (totals.get(cat) || 0) + (Number(item.valor) || 0));
    });

    const grand = summary.totalIgorFixos || 1;
    return Array.from(totals.entries())
      .map(([name, total]) => ({
        name,
        total: Math.round(total * 100) / 100,
        percent: Math.round((total / grand) * 100),
      }))
      .sort((a, b) => b.total - a.total);
  }, [summary.igorFixos, summary.totalIgorFixos]);

  // Desktop right-column filtered list & subtotal
  const filteredDesktopBills = useMemo(() => {
    return summary.igorFixos.filter((item) => {
      if (desktopFilter === 'pendentes') return !item.pago;
      if (desktopFilter === 'pagas') return item.pago;
      return true;
    });
  }, [summary.igorFixos, desktopFilter]);

  const filteredSubtotal = useMemo(() => {
    return (
      Math.round(
        filteredDesktopBills.reduce((acc, item) => acc + (Number(item.valor) || 0), 0) * 100
      ) / 100
    );
  }, [filteredDesktopBills]);

  const pendingCount = summary.igorTotalCount - summary.igorPaidCount;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Column (col-span-5): Budget Overview + Category Distribution */}
      <div className="space-y-5 lg:col-span-5">
        {/* Main Budget Card */}
        <section className="surface-panel px-5 py-6 sm:px-6">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
              Orçamento do mês
            </p>
            <span className="font-mono-num text-[11px] text-zinc-400 dark:text-zinc-500">
              {summary.igorPaidCount}/{summary.igorTotalCount} pagas
            </span>
          </div>

          {/* Hero Net Balance with Split-Cents Fintech Typography */}
          <div className="mt-2.5 flex items-baseline">
            <p
              className={`font-num text-4xl font-semibold leading-none tracking-tight ${
                isPositive
                  ? 'text-[#09090B] dark:text-[#FAFAFA]'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              <span>{saldoParts.main}</span>
              {saldoParts.cents && (
                <span className="text-[0.58em] font-medium opacity-55">
                  {saldoParts.cents}
                </span>
              )}
            </p>
          </div>

          <p className="font-num mt-2 text-[12px] text-zinc-500 dark:text-zinc-500">
            Entradas {formatCurrency(summary.totalEntradas)} − Minhas contas{' '}
            {formatCurrency(summary.totalIgorFixos)}
          </p>

          {/* 3-Segment Flow Bar (8px height) */}
          <div className="mt-5">
            <div
              className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-200/75 dark:bg-zinc-800/80"
              role="img"
              aria-label="Fluxo mensal: já pago, falta pagar e saldo livre"
            >
              {paidPct > 0 && (
                <div
                  className="h-full bg-[#09090B] transition-all duration-500 dark:bg-[#FAFAFA]"
                  style={{ width: `${paidPct}%` }}
                />
              )}
              {pendingPct > 0 && (
                <div
                  className="flow-pending-stripe h-full transition-all duration-500"
                  style={{ width: `${pendingPct}%` }}
                />
              )}
              {freePct > 0 && (
                <div
                  className="h-full bg-transparent transition-all duration-500"
                  style={{ width: `${freePct}%` }}
                />
              )}
            </div>

            {/* Clean 3-item Flow Legend */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600/85 dark:bg-emerald-400/85" />
                  <span className="whitespace-nowrap text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    Já pago
                  </span>
                </div>
                <p className="font-num mt-0.5 text-[12px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                  {formatCurrency(summary.totalIgorPago)}
                </p>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500/80 dark:bg-rose-400/80" />
                  <span className="whitespace-nowrap text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    Falta pagar
                  </span>
                </div>
                <p className="font-num mt-0.5 text-[12px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                  {formatCurrency(summary.totalIgorPendente)}
                </p>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                  <span className="whitespace-nowrap text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    Saldo livre
                  </span>
                </div>
                <p className="font-num mt-0.5 text-[12px] font-semibold text-zinc-500 dark:text-zinc-400">
                  {formatCurrency(saldoLivre)}
                </p>
              </div>
            </div>
          </div>

          {/* Discreet Next-Cycle Projection */}
          {projection && (
            <div className="mt-4 flex items-start gap-2 border-t border-black/[0.06] pt-3.5 text-[11.5px] leading-snug text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
              <ArrowDownRight
                size={14}
                className="mt-0.5 shrink-0 text-[#059669] dark:text-[#34D399]"
              />
              {projection.isNextMonth ? (
                <p>
                  Próximo mês: parcelas caem{' '}
                  <span className="font-num font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                    {formatCurrency(projection.amount)}
                  </span>{' '}
                  <span className="text-zinc-400 dark:text-zinc-500">
                    ({projection.names.join(', ')})
                  </span>
                </p>
              ) : (
                <p>
                  Próxima queda em{' '}
                  <span className="font-mono-num font-medium text-[#09090B] dark:text-[#FAFAFA]">
                    {projection.monthLabel}
                  </span>
                  :{' '}
                  <span className="font-num font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                    −{formatCurrency(projection.amount)}
                  </span>{' '}
                  <span className="text-zinc-400 dark:text-zinc-500">
                    ({projection.names.join(', ')})
                  </span>
                </p>
              )}
            </div>
          )}

          {/* Hairline-divided Income & Secondary Links */}
          <div className="mt-4 divide-y divide-black/[0.06] border-t border-black/[0.06] dark:divide-white/[0.07] dark:border-white/[0.07]">
            <EditableIncomeLine
              label="Salário"
              value={incomeInfo.salario}
              isCustom={incomeInfo.isSalarioCustom}
              monthKey={currentMonth}
              onSaveMonth={(val) => onUpdateIncome('salario', val, 'month')}
              onSaveDefault={(val) => onUpdateIncome('salario', val, 'default')}
              onResetMonth={() => onUpdateIncome('salario', null, 'reset')}
            />

            <EditableIncomeLine
              label="Grana extra"
              value={incomeInfo.extra}
              isCustom={incomeInfo.isExtraCustom}
              monthKey={currentMonth}
              onSaveMonth={(val) => onUpdateIncome('extra', val, 'month')}
              onSaveDefault={(val) => onUpdateIncome('extra', val, 'default')}
              onResetMonth={() => onUpdateIncome('extra', null, 'reset')}
            />

            <button
              type="button"
              onClick={() => onNavigateTab('contas')}
              className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:opacity-80 lg:hidden"
            >
              <span className="text-[13px] font-medium text-zinc-600 dark:text-zinc-400">
                Minhas contas ({summary.igorTotalCount})
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="font-num text-[13.5px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                  {formatCurrency(summary.totalIgorFixos)}
                </span>
                <ChevronRight size={14} className="text-zinc-400 dark:text-zinc-500" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('cartao-mae')}
              className="flex w-full items-center justify-between gap-3 pt-3.5 text-left transition hover:opacity-80"
            >
              <div className="min-w-0">
                <span className="text-[13px] font-medium text-zinc-600 dark:text-zinc-400">
                  Cartão & Mãe
                </span>
                <p className="font-num mt-0.5 truncate text-[11px] text-zinc-400 dark:text-zinc-500">
                  Fixos {formatCurrency(summary.totalMaeFixos)} · Cartão{' '}
                  {formatCurrency(summary.totalCartao)} · fora do saldo
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="font-num text-[13.5px] font-semibold text-zinc-600 dark:text-zinc-300">
                  {formatCurrency(summary.totalMaeFixos + summary.totalCartao)}
                </span>
                <ChevronRight size={14} className="text-zinc-400 dark:text-zinc-500" />
              </div>
            </button>
          </div>
        </section>

        {/* Compact Category Distribution Panel */}
        {categoryBreakdown.length > 0 && (
          <section className="surface-panel px-5 py-5 sm:px-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                Distribuição por categoria
              </h3>
              <span className="font-num text-[11px] text-zinc-400 dark:text-zinc-500">
                {formatCurrency(summary.totalIgorFixos)}
              </span>
            </div>

            <div className="space-y-3.5">
              {categoryBreakdown.map((cat) => (
                <div key={cat.name}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#09090B] dark:text-[#FAFAFA]">
                      {cat.name}
                    </span>
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono-num text-[11px] text-zinc-400 dark:text-zinc-500">
                        {String(cat.percent).padStart(2, '0')}%
                      </span>
                      <span className="font-num font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                        {formatCurrency(cat.total)}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800/80">
                    <div
                      className="h-full rounded-full bg-[#09090B]/85 transition-all duration-500 dark:bg-[#FAFAFA]/85"
                      style={{ width: `${Math.max(2, cat.percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Right Column (col-span-7 on Desktop): Complete Bills Panel with Sticky Header, Quick Filter & Footer Totalizer */}
      <div className="hidden lg:col-span-7 lg:block">
        <section className="surface-panel overflow-hidden">
          {/* Fixed Panel Header + Integrated Quick Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.07]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                Minhas contas · Igor
              </p>
              <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                {summary.igorPaidCount} de {summary.igorTotalCount} pagas neste ciclo
              </p>
            </div>

            <div className="inline-flex rounded-full border border-black/[0.07] bg-black/[0.03] p-0.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
              {[
                { id: 'todas', label: `Todas (${summary.igorTotalCount})` },
                { id: 'pendentes', label: `Pendentes (${pendingCount})` },
                { id: 'pagas', label: `Pagas (${summary.igorPaidCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDesktopFilter(tab.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    desktopFilter === tab.id
                      ? 'bg-[#FFFFFF] text-[#09090B] shadow-sm dark:bg-white/[0.12] dark:text-[#FAFAFA]'
                      : 'text-zinc-500 hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-[#FAFAFA]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accounts List */}
          {filteredDesktopBills.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
              {desktopFilter === 'pendentes' && summary.igorTotalCount > 0 ? (
                <>
                  <CheckCircle2
                    size={22}
                    strokeWidth={1.6}
                    className="mb-2 text-[#059669] dark:text-[#34D399]"
                  />
                  <p className="text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                    Tudo pago neste ciclo
                  </p>
                </>
              ) : (
                <p className="text-xs text-zinc-400 dark:text-zinc-500">
                  Nenhuma conta neste filtro.
                </p>
              )}
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {filteredDesktopBills.map((item) => (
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

          {/* Discreet Footer Totalizer */}
          <div className="flex items-center justify-between border-t border-black/[0.06] bg-black/[0.015] px-5 py-3 text-xs dark:border-white/[0.07] dark:bg-white/[0.02]">
            <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-500">
              {filteredDesktopBills.length}{' '}
              {filteredDesktopBills.length === 1 ? 'lançamento' : 'lançamentos'}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-500">Total</span>
              <span className="font-num text-[13px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                {formatCurrency(filteredSubtotal)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
