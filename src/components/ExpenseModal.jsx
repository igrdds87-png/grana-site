import React, { useState, useEffect } from 'react';
import { X, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { CATEGORIES } from '../data/initialData';
import {
  formatInputNumber,
  parseCurrencyInput,
  formatShortMonthLabel,
} from '../utils/months';

export default function ExpenseModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  initialExpense,
  currentMonth,
  defaultTab,
}) {
  const isEditing = Boolean(initialExpense);
  const [confirmDeleteMode, setConfirmDeleteMode] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [nome, setNome] = useState('');
  const [valor, setValor] = useState('');
  const [categoria, setCategoria] = useState('Outros');
  const [diaVencimento, setDiaVencimento] = useState('1');

  const [tipo, setTipo] = useState('fixo');
  const [responsavel, setResponsavel] = useState('Igor');
  const [modalidade, setModalidade] = useState('avista');
  const [parcelaInicial, setParcelaInicial] = useState('1');
  const [totalParcelas, setTotalParcelas] = useState('1');
  const [mesInicio, setMesInicio] = useState(currentMonth);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDeleteMode(false);
    setError('');

    if (initialExpense) {
      setNome(initialExpense.nome || '');
      setValor(formatInputNumber(initialExpense.valor));
      setCategoria(initialExpense.categoria || 'Outros');
      setDiaVencimento(
        initialExpense.diaVencimento != null ? String(initialExpense.diaVencimento) : ''
      );
      setTipo(initialExpense.tipo || 'fixo');
      setResponsavel(initialExpense.responsavel || 'Igor');
      if (initialExpense.recorrente) {
        setModalidade('recorrente');
        setParcelaInicial('1');
        setTotalParcelas('12');
      } else if (Number(initialExpense.totalParcelas) === 1) {
        setModalidade('avista');
        setParcelaInicial('1');
        setTotalParcelas('1');
      } else {
        setModalidade('parcelada');
        setParcelaInicial(String(initialExpense.parcelaInicial || 1));
        setTotalParcelas(String(initialExpense.totalParcelas || 2));
      }
      setMesInicio(initialExpense.mesInicio || currentMonth);
      setShowAdvanced(true);
    } else {
      const fromMomTab = defaultTab === 'cartao-mae';
      setNome('');
      setValor('');
      setCategoria('Outros');
      setDiaVencimento('1');
      setTipo(fromMomTab ? 'cartao' : 'fixo');
      setResponsavel(fromMomTab ? 'Mãe' : 'Igor');
      setModalidade('avista');
      setParcelaInicial('1');
      setTotalParcelas('1');
      setMesInicio(currentMonth);
      setShowAdvanced(false);
    }
  }, [isOpen, initialExpense, currentMonth, defaultTab]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = nome.trim();
    const parsedValor = parseCurrencyInput(valor);

    if (!trimmedName) {
      setError('Informe o que é a despesa.');
      return;
    }
    if (parsedValor <= 0) {
      setError('Informe um valor válido.');
      return;
    }

    const isRecorrente = modalidade === 'recorrente';
    const isAvista = modalidade === 'avista';
    const pInicial =
      isRecorrente || isAvista ? 1 : Math.max(1, parseInt(parcelaInicial, 10) || 1);
    const tParcelas = isRecorrente
      ? 0
      : isAvista
        ? 1
        : Math.max(pInicial, parseInt(totalParcelas, 10) || pInicial);

    const parsedDay = diaVencimento.trim()
      ? Math.min(31, Math.max(1, parseInt(diaVencimento, 10) || 1))
      : null;

    const payload = {
      id: initialExpense?.id || `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nome: trimmedName,
      categoria,
      valor: parsedValor,
      diaVencimento: parsedDay,
      responsavel,
      tipo,
      recorrente: isRecorrente,
      parcelaInicial: pInicial,
      totalParcelas: tParcelas,
      mesInicio: mesInicio || currentMonth,
      mesesExcluidos: initialExpense?.mesesExcluidos || [],
      mesFim: initialExpense?.mesFim || null,
    };

    onSave(payload, isEditing);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Editar despesa' : 'Nova despesa'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-[460px] overflow-y-auto rounded-t-3xl border border-black/[0.08] bg-white/95 p-5 backdrop-blur-xl shadow-2xl dark:border-white/[0.10] dark:bg-zinc-950/90 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#09090B] dark:text-[#FAFAFA]">
            {isEditing ? 'Editar despesa' : 'Nova despesa'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] transition hover:bg-zinc-100 hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:bg-[#09090B] dark:hover:text-[#FAFAFA]"
          >
            <X size={18} />
          </button>
        </div>

        {confirmDeleteMode && initialExpense ? (
          <div className="space-y-2.5 py-1">
            <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Como deseja excluir{' '}
              <strong className="text-[#09090B] dark:text-[#FAFAFA]">
                {initialExpense.nome}
              </strong>
              ?
            </p>

            <button
              type="button"
              onClick={() => onDelete(initialExpense.id, 'month')}
              className="w-full rounded-xl border border-[#E4E4E7] px-4 py-3 text-left transition hover:bg-[#FAFAFA] dark:border-[#27272A] dark:hover:bg-[#09090B]"
            >
              <p className="text-xs font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                Só em {formatShortMonthLabel(currentMonth)}
              </p>
              <p className="text-[11px] text-[#71717A]">Mantém nos outros meses.</p>
            </button>

            <button
              type="button"
              onClick={() => onDelete(initialExpense.id, 'from_here')}
              className="w-full rounded-xl border border-[#E4E4E7] px-4 py-3 text-left transition hover:bg-[#FAFAFA] dark:border-[#27272A] dark:hover:bg-[#09090B]"
            >
              <p className="text-xs font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                De {formatShortMonthLabel(currentMonth)} em diante
              </p>
              <p className="text-[11px] text-[#71717A]">Mantém meses anteriores.</p>
            </button>

            <button
              type="button"
              onClick={() => onDelete(initialExpense.id, 'all')}
              className="w-full rounded-xl bg-rose-600 px-4 py-3 text-left text-white transition hover:bg-rose-700"
            >
              <p className="text-xs font-semibold">Excluir de todos os meses</p>
              <p className="text-[11px] text-rose-100">Remove definitivamente.</p>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteMode(false)}
              className="w-full py-2 text-xs font-medium text-[#71717A] hover:text-[#09090B] dark:hover:text-[#FAFAFA]"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 1. Despesa */}
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A] dark:text-[#A1A1AA]">
                Despesa
              </label>
              <input
                type="text"
                autoFocus={!isEditing}
                placeholder="Ex: Internet, Carro, Jantar..."
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-sm font-medium text-[#09090B] outline-none transition focus:border-[#09090B] focus:bg-[#FFFFFF] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA] dark:focus:border-[#FAFAFA]"
              />
            </div>

            {/* 2. Valor & 3. Dia */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A] dark:text-[#A1A1AA]">
                  Valor
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[#A1A1AA] dark:text-[#71717A]">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] py-2.5 pl-9 pr-3 text-sm font-semibold text-[#09090B] outline-none transition focus:border-[#09090B] focus:bg-[#FFFFFF] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA] dark:focus:border-[#FAFAFA]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A] dark:text-[#A1A1AA]">
                  Dia
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  placeholder="01"
                  value={diaVencimento}
                  onChange={(e) => setDiaVencimento(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5 text-sm font-semibold text-[#09090B] outline-none transition focus:border-[#09090B] focus:bg-[#FFFFFF] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA] dark:focus:border-[#FAFAFA]"
                />
              </div>
            </div>

            {/* 4. Categoria */}
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A] dark:text-[#A1A1AA]">
                Categoria
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = categoria === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setCategoria(cat.name)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-[#09090B] bg-[#09090B] text-[#FFFFFF] dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                          : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A] hover:border-zinc-300 dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA] dark:hover:border-zinc-600'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsible advanced options */}
            <div className="border-t border-[#E4E4E7] pt-2 dark:border-[#27272A]">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between py-1 text-xs font-medium text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]"
              >
                <span>Opções (parcelas, cartão, mãe)</span>
                {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                        Onde vai
                      </label>
                      <div className="grid grid-cols-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5 dark:border-[#27272A] dark:bg-[#09090B]">
                        {[
                          { id: 'fixo', label: 'Fixo' },
                          { id: 'cartao', label: 'Cartão' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setTipo(opt.id);
                              if (!isEditing && opt.id === 'cartao') setResponsavel('Mãe');
                            }}
                            className={`rounded-md py-1.5 text-xs font-medium transition ${
                              tipo === opt.id
                                ? 'bg-[#FFFFFF] text-[#09090B] shadow-sm dark:bg-[#121215] dark:text-[#FAFAFA]'
                                : 'text-[#71717A] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                        Responsável
                      </label>
                      <div className="grid grid-cols-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5 dark:border-[#27272A] dark:bg-[#09090B]">
                        {['Igor', 'Mãe'].map((resp) => (
                          <button
                            key={resp}
                            type="button"
                            onClick={() => setResponsavel(resp)}
                            className={`rounded-md py-1.5 text-xs font-medium transition ${
                              responsavel === resp
                                ? 'bg-[#FFFFFF] text-[#09090B] shadow-sm dark:bg-[#121215] dark:text-[#FAFAFA]'
                                : 'text-[#71717A] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {resp}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                      Repetição
                    </label>
                    <div className="grid grid-cols-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5 dark:border-[#27272A] dark:bg-[#09090B]">
                      {[
                        { id: 'avista', label: 'Única' },
                        { id: 'parcelada', label: 'Parcelada' },
                        { id: 'recorrente', label: 'Fixa mensal' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setModalidade(opt.id);
                            if (opt.id === 'parcelada' && Number(totalParcelas) <= 1) {
                              setTotalParcelas('12');
                            }
                          }}
                          className={`rounded-md py-1.5 text-xs font-medium transition ${
                            modalidade === opt.id
                              ? 'bg-[#FFFFFF] text-[#09090B] shadow-sm dark:bg-[#121215] dark:text-[#FAFAFA]'
                              : 'text-[#71717A] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {modalidade === 'parcelada' && (
                      <>
                        <div>
                          <label className="mb-1 block text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                            Parc. atual
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={parcelaInicial}
                            onChange={(e) => setParcelaInicial(e.target.value)}
                            className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2 text-xs font-semibold text-[#09090B] outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                            Total parc.
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={totalParcelas}
                            onChange={(e) => setTotalParcelas(e.target.value)}
                            className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2 text-xs font-semibold text-[#09090B] outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                          />
                        </div>
                      </>
                    )}

                    <div className={modalidade === 'parcelada' ? '' : 'col-span-3'}>
                      <label className="mb-1 block text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        Mês inicial
                      </label>
                      <input
                        type="month"
                        value={mesInicio}
                        onChange={(e) => setMesInicio(e.target.value)}
                        className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2 text-xs font-semibold text-[#09090B] outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <div className="flex items-center gap-2 pt-1">
              {isEditing && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteMode(true)}
                  aria-label="Excluir despesa"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E4E4E7] text-rose-600 transition hover:bg-rose-50 dark:border-[#27272A] dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  <Trash2 size={17} />
                </button>
              )}
              <button
                type="submit"
                className="h-11 flex-1 rounded-xl bg-[#09090B] text-sm font-semibold text-[#FFFFFF] transition hover:bg-zinc-800 active:scale-[0.99] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-zinc-200"
              >
                {isEditing ? 'Salvar' : 'Adicionar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
