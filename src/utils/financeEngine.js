import { diffMonths } from './months';

/**
 * Projects a single expense into the target competence month ("AAAA-MM").
 * Returns null if the expense does not occur in that month.
 */
export function projectExpenseForMonth(expense, targetMonth) {
  if (!expense || !expense.mesInicio) return null;

  if (Array.isArray(expense.mesesExcluidos) && expense.mesesExcluidos.includes(targetMonth)) {
    return null;
  }

  if (expense.mesFim && diffMonths(expense.mesFim, targetMonth) > 0) {
    return null;
  }

  const diff = diffMonths(expense.mesInicio, targetMonth);

  if (expense.recorrente) {
    if (diff < 0) return null;
    return {
      ...expense,
      parcelaAtual: null,
      isUltimaParcela: false,
      parcelaLabel: 'Recorrente',
    };
  }

  const parcelaInicial = Number(expense.parcelaInicial) || 1;
  const totalParcelas = Number(expense.totalParcelas) || 1;
  const parcelaAtual = parcelaInicial + diff;

  if (parcelaAtual < 1 || parcelaAtual > totalParcelas) {
    return null;
  }

  const isAvista = totalParcelas === 1;

  return {
    ...expense,
    parcelaAtual,
    isUltimaParcela: parcelaAtual === totalParcelas,
    parcelaLabel: isAvista ? 'À vista (1/1)' : `${parcelaAtual} de ${totalParcelas}`,
  };
}

/**
 * Returns all projected expenses active in targetMonth, enriched with paid status.
 */
export function getExpensesForMonth(expenses, targetMonth, statusMap) {
  const projected = [];

  for (const expense of expenses) {
    const item = projectExpenseForMonth(expense, targetMonth);
    if (!item) continue;

    const statusKey = `status_${expense.id}_${targetMonth}`;
    const isPaid = statusMap[statusKey] === 'pago';

    projected.push({
      ...item,
      statusKey,
      pago: isPaid,
    });
  }

  return projected.sort((a, b) => {
    const dayA = a.diaVencimento ?? 99;
    const dayB = b.diaVencimento ?? 99;
    if (dayA !== dayB) return dayA - dayB;
    return b.valor - a.valor;
  });
}

/**
 * Computes complete financial summary for a given competence month.
 * Rule: Gasto Fixo (Igor) includes ONLY items with responsavel === 'Igor' && tipo === 'fixo'.
 * Mom's bills and Credit Card do NOT deduct from Igor's balance.
 */
export function calculateMonthSummary(monthExpenses, incomeForMonth) {
  const igorFixos = monthExpenses.filter(
    (item) => item.responsavel === 'Igor' && item.tipo === 'fixo'
  );
  const maeFixos = monthExpenses.filter(
    (item) => item.responsavel === 'Mãe' && item.tipo === 'fixo'
  );
  const cartaoItems = monthExpenses.filter((item) => item.tipo === 'cartao');

  const sum = (list) =>
    Math.round(list.reduce((acc, item) => acc + (Number(item.valor) || 0), 0) * 100) / 100;

  const totalIgorFixos = sum(igorFixos);
  const totalIgorPago = sum(igorFixos.filter((item) => item.pago));
  const totalIgorPendente = Math.round((totalIgorFixos - totalIgorPago) * 100) / 100;
  const igorPaidCount = igorFixos.filter((item) => item.pago).length;
  const igorProgress =
    totalIgorFixos > 0 ? Math.min(100, Math.round((totalIgorPago / totalIgorFixos) * 100)) : 100;

  const salario = Number(incomeForMonth?.salario) || 0;
  const extra = Number(incomeForMonth?.extra) || 0;
  const totalEntradas = Math.round((salario + extra) * 100) / 100;
  const saldoPrevisto = Math.round((totalEntradas - totalIgorFixos) * 100) / 100;

  const totalMaeFixos = sum(maeFixos);
  const totalMaeFixosPago = sum(maeFixos.filter((item) => item.pago));
  const totalCartao = sum(cartaoItems);
  const totalCartaoPago = sum(cartaoItems.filter((item) => item.pago));

  const maeCartaoItems = cartaoItems.filter((item) => item.responsavel === 'Mãe');
  const totalMaeCartao = sum(maeCartaoItems);
  const totalMaeGeral = Math.round((totalMaeFixos + totalMaeCartao) * 100) / 100;
  const totalMaeGeralPago = Math.round(
    (totalMaeFixosPago + sum(maeCartaoItems.filter((item) => item.pago))) * 100
  ) / 100;

  const igorEncerrando = igorFixos.filter((item) => !item.recorrente && item.isUltimaParcela);
  const alivioProximoMes = sum(igorEncerrando);

  return {
    salario,
    extra,
    totalEntradas,
    igorFixos,
    totalIgorFixos,
    totalIgorPago,
    totalIgorPendente,
    igorPaidCount,
    igorTotalCount: igorFixos.length,
    igorProgress,
    saldoPrevisto,
    maeFixos,
    cartaoItems,
    totalMaeFixos,
    totalMaeFixosPago,
    totalCartao,
    totalCartaoPago,
    totalMaeCartao,
    totalMaeGeral,
    totalMaeGeralPago,
    igorEncerrando,
    alivioProximoMes,
  };
}
