import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { BASE_MONTH } from './data/initialData';
import { addMonths, formatShortMonthLabel } from './utils/months';
import { getExpensesForMonth, calculateMonthSummary } from './utils/financeEngine';
import {
  loadExpenses,
  saveExpenses,
  loadIncomeConfig,
  saveIncomeConfig,
  getIncomeForMonth,
  loadAllStatuses,
  saveExpenseStatus,
  loadTheme,
  saveTheme,
  exportBackupPayload,
  importBackupPayload,
  resetAllData,
  getLocalUpdatedAt,
  touchLocalUpdatedAt,
} from './utils/storage';
import {
  loadCloudMeta,
  loadCloudConfigAsync,
  saveCloudConfigAsync,
  clearCloudConfig,
  connectAndSync,
  pullFromGist,
  pushToGist,
  hasMeaningfulData,
  mergeSyncPayloads,
} from './utils/cloudSync';
import { isDeviceUnlocked, setDeviceUnlocked, updatePin } from './utils/pin';
import SplashScreen from './components/SplashScreen';
import Header from './components/Header';
import FloatingDock from './components/FloatingDock';
import PixCalcHud from './components/PixCalcHud';
import SummaryTab from './components/SummaryTab';
import MyBillsTab from './components/MyBillsTab';
import CardAndMomTab from './components/CardAndMomTab';
import ExpenseModal from './components/ExpenseModal';
import BackupModal from './components/BackupModal';
import PinLockScreen from './components/PinLockScreen';

const THEME_CYCLE = ['system', 'light', 'dark'];

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);
  const [splashRunId, setSplashRunId] = useState(1);

  const [unlocked, setUnlocked] = useState(() => isDeviceUnlocked());
  const [currentMonth, setCurrentMonth] = useState(BASE_MONTH);
  const [activeTab, setActiveTab] = useState('resumo');
  const [themePref, setThemePref] = useState(() => loadTheme());

  const [expenses, setExpenses] = useState(() => loadExpenses());
  const [incomeConfig, setIncomeConfig] = useState(() => loadIncomeConfig());
  const [statusMap, setStatusMap] = useState(() => loadAllStatuses());

  const [cloudConfig, setCloudConfig] = useState(() => loadCloudMeta());
  const [syncState, setSyncState] = useState('idle');
  const [syncError, setSyncError] = useState('');

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  // Non-intrusive "Modo Soma Pix" state
  const [pixMode, setPixMode] = useState(false);
  const [pixSelectedIds, setPixSelectedIds] = useState(() => new Set());
  const [pixManualDelta, setPixManualDelta] = useState(0);

  const pushTimerRef = useRef(null);
  const syncInFlightRef = useRef(false);
  const splashFadeTimerRef = useRef(null);
  const splashHideTimerRef = useRef(null);
  const hiddenAtRef = useRef(null);

  const triggerSplash = useCallback(() => {
    window.clearTimeout(splashFadeTimerRef.current);
    window.clearTimeout(splashHideTimerRef.current);
    setSplashRunId((id) => id + 1);
    setSplashFading(false);
    setShowSplash(true);
    splashFadeTimerRef.current = window.setTimeout(() => setSplashFading(true), 2600);
    splashHideTimerRef.current = window.setTimeout(() => setShowSplash(false), 3050);
  }, []);

  // Show cinematic SplashScreen (~2.6s + 450ms fade) on every launch and on PWA resume after > 15s
  useEffect(() => {
    splashFadeTimerRef.current = window.setTimeout(() => setSplashFading(true), 2600);
    splashHideTimerRef.current = window.setTimeout(() => setShowSplash(false), 3050);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAtRef.current !== null) {
        const elapsedMs = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (elapsedMs > 15000) {
          triggerSplash();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearTimeout(splashFadeTimerRef.current);
      window.clearTimeout(splashHideTimerRef.current);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [triggerSplash]);

  // OS prefers-color-scheme real-time sync + 3-state override
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolvedDark =
        themePref === 'dark' || (themePref === 'system' && media.matches);
      const root = document.documentElement;
      if (resolvedDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      const meta = document.getElementById('theme-color-meta');
      if (meta) {
        meta.setAttribute('content', resolvedDark ? '#060608' : '#F4F4F6');
      }
    };

    applyTheme();
    saveTheme(themePref);

    if (themePref === 'system') {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [themePref]);

  const handleCycleTheme = () => {
    setThemePref((current) => {
      const idx = THEME_CYCLE.indexOf(current);
      const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
      const labels = {
        system: 'Tema: automático do sistema',
        light: 'Tema claro ativado',
        dark: 'Tema escuro ativado',
      };
      showToast(labels[next]);
      return next;
    });
  };

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(window.__meridianToastTimer);
    window.__meridianToastTimer = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  const scheduleCloudPush = useCallback(() => {
    const meta = loadCloudMeta();
    if (!meta?.connected || !meta?.gistId) return;

    window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(async () => {
      const cfg = await loadCloudConfigAsync();
      if (!cfg?.token || !cfg?.gistId || syncInFlightRef.current) return;

      syncInFlightRef.current = true;
      setSyncState('syncing');
      setSyncError('');
      try {
        let payloadToPush = exportBackupPayload({ includePinHash: true });

        // Pre-push conflict check & safe merge to prevent accidental overwrite
        const { payload: remote, gistUpdatedAt } = await pullFromGist(cfg.token, cfg.gistId);
        const remoteHasData = hasMeaningfulData(remote);
        const localHasData = hasMeaningfulData(payloadToPush);

        if (remoteHasData && !localHasData) {
          // Never overwrite populated cloud Gist with empty local state
          const restored = importBackupPayload(remote, {
            preserveRemoteTimestamp: true,
            allowPinHash: true,
          });
          setExpenses(restored.expenses);
          setIncomeConfig(restored.incomeConfig);
          setStatusMap(restored.statuses);
          const updatedMeta = await saveCloudConfigAsync({
            ...cfg,
            lastSyncedAt: new Date().toISOString(),
            lastRemoteUpdatedAt: gistUpdatedAt,
          });
          setCloudConfig(updatedMeta);
          setSyncState('synced');
          return;
        }

        if (
          remoteHasData &&
          cfg.lastRemoteUpdatedAt &&
          gistUpdatedAt &&
          gistUpdatedAt !== cfg.lastRemoteUpdatedAt
        ) {
          // Another device updated the Gist since our last sync — merge safely before pushing
          payloadToPush = mergeSyncPayloads(payloadToPush, remote);
          const restored = importBackupPayload(payloadToPush, {
            preserveRemoteTimestamp: true,
            allowPinHash: true,
          });
          setExpenses(restored.expenses);
          setIncomeConfig(restored.incomeConfig);
          setStatusMap(restored.statuses);
        }

        const { syncedAt, remoteUpdatedAt } = await pushToGist(
          cfg.token,
          cfg.gistId,
          payloadToPush
        );
        const updatedMeta = await saveCloudConfigAsync({
          ...cfg,
          lastSyncedAt: syncedAt,
          lastRemoteUpdatedAt: remoteUpdatedAt,
        });
        setCloudConfig(updatedMeta);
        setSyncState('synced');
      } catch (err) {
        setSyncState('error');
        setSyncError(err?.message || 'Sem conexão. Salvo localmente.');
      } finally {
        syncInFlightRef.current = false;
      }
    }, 650);
  }, []);

  const syncWithCloud = useCallback(
    async ({ silent = true } = {}) => {
      const cfg = await loadCloudConfigAsync();
      if (!cfg?.token || !cfg?.gistId || syncInFlightRef.current) return;

      syncInFlightRef.current = true;
      setSyncState('syncing');
      setSyncError('');

      try {
        const { payload: remote, wasEncrypted, gistUpdatedAt } = await pullFromGist(
          cfg.token,
          cfg.gistId
        );
        const localPayload = exportBackupPayload({ includePinHash: true });
        const localUpdatedAt = getLocalUpdatedAt();
        const remoteTime = remote?.updatedAt ? Date.parse(remote.updatedAt) : 0;
        const localTime = localUpdatedAt ? Date.parse(localUpdatedAt) : 0;
        const remoteHasData = hasMeaningfulData(remote);
        const localHasData = hasMeaningfulData(localPayload);

        let finalRemoteUpdatedAt = gistUpdatedAt;

        if (remoteHasData && !localHasData) {
          // Empty device: always pull cloud data and never overwrite
          const restored = importBackupPayload(remote, {
            preserveRemoteTimestamp: true,
            allowPinHash: true,
          });
          setExpenses(restored.expenses);
          setIncomeConfig(restored.incomeConfig);
          setStatusMap(restored.statuses);
          if (!wasEncrypted) {
            const res = await pushToGist(cfg.token, cfg.gistId, remote);
            finalRemoteUpdatedAt = res.remoteUpdatedAt;
          }
          if (!silent) showToast('Dados restaurados da nuvem!');
        } else if (remoteHasData && remoteTime > localTime) {
          const restored = importBackupPayload(remote, {
            preserveRemoteTimestamp: true,
            allowPinHash: true,
          });
          setExpenses(restored.expenses);
          setIncomeConfig(restored.incomeConfig);
          setStatusMap(restored.statuses);
          if (!wasEncrypted) {
            const res = await pushToGist(cfg.token, cfg.gistId, remote);
            finalRemoteUpdatedAt = res.remoteUpdatedAt;
          }
          if (!silent) showToast('Atualizado a partir da nuvem!');
        } else if (localHasData && (localTime > remoteTime || !remoteHasData || !wasEncrypted)) {
          const toPush =
            remoteHasData &&
            cfg.lastRemoteUpdatedAt &&
            gistUpdatedAt &&
            gistUpdatedAt !== cfg.lastRemoteUpdatedAt
              ? mergeSyncPayloads(localPayload, remote)
              : localPayload;
          const res = await pushToGist(cfg.token, cfg.gistId, toPush);
          finalRemoteUpdatedAt = res.remoteUpdatedAt;
          if (!silent) showToast('Dados cifrados e sincronizados!');
        } else if (!silent) {
          showToast('Tudo já está sincronizado!');
        }

        const updatedMeta = await saveCloudConfigAsync({
          ...cfg,
          lastSyncedAt: new Date().toISOString(),
          lastRemoteUpdatedAt: finalRemoteUpdatedAt,
        });
        setCloudConfig(updatedMeta);
        setSyncState('synced');
      } catch (err) {
        setSyncState('error');
        setSyncError(err?.message || 'Erro ao sincronizar com a nuvem.');
        if (!silent) showToast(err?.message || 'Erro na sincronização.');
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!unlocked || !cloudConfig?.connected || !cloudConfig?.gistId) return;

    syncWithCloud({ silent: true });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncWithCloud({ silent: true });
      }
    };
    const handleFocus = () => syncWithCloud({ silent: true });

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncWithCloud({ silent: true });
      }
    }, 30000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, [unlocked, cloudConfig?.connected, cloudConfig?.gistId, syncWithCloud]);

  // Derived financial calculations (unchanged business engine)
  const incomeInfo = useMemo(
    () => getIncomeForMonth(incomeConfig, currentMonth),
    [incomeConfig, currentMonth]
  );

  const monthExpenses = useMemo(
    () => getExpensesForMonth(expenses, currentMonth, statusMap),
    [expenses, currentMonth, statusMap]
  );

  const summary = useMemo(
    () => calculateMonthSummary(monthExpenses, incomeInfo),
    [monthExpenses, incomeInfo]
  );

  const pixSelectedItems = useMemo(
    () => monthExpenses.filter((item) => pixSelectedIds.has(item.id)),
    [monthExpenses, pixSelectedIds]
  );

  const handleTogglePixMode = () => {
    setPixMode((prev) => {
      const next = !prev;
      if (next) {
        // On mobile (<1024px) when on Visão Geral, switch to Minhas Contas so the list is immediately visible
        if (window.innerWidth < 1024 && activeTab === 'resumo') {
          setActiveTab('contas');
        }
      } else {
        setPixSelectedIds(new Set());
        setPixManualDelta(0);
      }
      return next;
    });
  };

  const handleTogglePixSelect = (item) => {
    setPixSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  };

  const handleClosePixMode = () => {
    setPixMode(false);
    setPixSelectedIds(new Set());
    setPixManualDelta(0);
  };

  const handleTogglePaid = (expenseId, isPaid) => {
    const { key, value } = saveExpenseStatus(expenseId, currentMonth, isPaid);
    setStatusMap((prev) => ({ ...prev, [key]: value }));
    scheduleCloudPush();
  };

  const handleMarkListPaid = (items, isPaid) => {
    const updates = {};
    items.forEach((item) => {
      const { key, value } = saveExpenseStatus(item.id, currentMonth, isPaid);
      updates[key] = value;
    });
    setStatusMap((prev) => ({ ...prev, ...updates }));
    scheduleCloudPush();
    showToast('Fatura marcada como paga!');
  };

  const handleUpdateIncome = (field, value, scope) => {
    setIncomeConfig((prev) => {
      const next = {
        defaults: { ...prev.defaults },
        overrides: { ...prev.overrides },
      };

      if (scope === 'default') {
        next.defaults[field] = value;
        if (next.overrides[currentMonth]) {
          const monthCopy = { ...next.overrides[currentMonth] };
          delete monthCopy[field];
          if (Object.keys(monthCopy).length === 0) {
            delete next.overrides[currentMonth];
          } else {
            next.overrides[currentMonth] = monthCopy;
          }
        }
        showToast('Valor padrão atualizado!');
      } else if (scope === 'month') {
        next.overrides[currentMonth] = {
          ...(next.overrides[currentMonth] || {}),
          [field]: value,
        };
        showToast(`Ajustado para ${formatShortMonthLabel(currentMonth)}!`);
      } else if (scope === 'reset') {
        if (next.overrides[currentMonth]) {
          const monthCopy = { ...next.overrides[currentMonth] };
          delete monthCopy[field];
          if (Object.keys(monthCopy).length === 0) {
            delete next.overrides[currentMonth];
          } else {
            next.overrides[currentMonth] = monthCopy;
          }
        }
        showToast('Voltado para o valor padrão.');
      }

      saveIncomeConfig(next);
      return next;
    });
    scheduleCloudPush();
  };

  const handleOpenNewExpense = () => {
    setEditingExpense(null);
    setExpenseModalOpen(true);
  };

  const handleOpenEditExpense = (projectedItem) => {
    const raw = expenses.find((e) => e.id === projectedItem.id) || projectedItem;
    setEditingExpense(raw);
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = (expensePayload, isEditing) => {
    setExpenses((prev) => {
      const next = isEditing
        ? prev.map((e) => (e.id === expensePayload.id ? expensePayload : e))
        : [...prev, expensePayload];
      saveExpenses(next);
      return next;
    });
    setExpenseModalOpen(false);
    setEditingExpense(null);
    scheduleCloudPush();
    showToast(isEditing ? 'Despesa atualizada!' : 'Despesa adicionada!');
  };

  const handleDeleteExpense = (expenseId, mode) => {
    setExpenses((prev) => {
      let next;
      if (mode === 'all') {
        next = prev.filter((e) => e.id !== expenseId);
      } else if (mode === 'month') {
        next = prev.map((e) => {
          if (e.id !== expenseId) return e;
          const excluded = new Set(e.mesesExcluidos || []);
          excluded.add(currentMonth);
          return { ...e, mesesExcluidos: Array.from(excluded) };
        });
      } else if (mode === 'from_here') {
        const prevMonth = addMonths(currentMonth, -1);
        next = prev.map((e) => {
          if (e.id !== expenseId) return e;
          return { ...e, mesFim: prevMonth };
        });
      } else {
        next = prev;
      }
      saveExpenses(next);
      return next;
    });

    setExpenseModalOpen(false);
    setEditingExpense(null);
    scheduleCloudPush();
    if (mode === 'month') {
      showToast(`Removida apenas de ${formatShortMonthLabel(currentMonth)}.`);
    } else if (mode === 'from_here') {
      showToast(`Encerrada a partir de ${formatShortMonthLabel(currentMonth)}.`);
    } else {
      showToast('Despesa excluída.');
    }
  };

  const handleConnectCloud = async (token) => {
    const localPayload = exportBackupPayload({ includePinHash: true });
    const localUpdatedAt = getLocalUpdatedAt();
    const { config, action, payload } = await connectAndSync(
      token,
      localPayload,
      localUpdatedAt
    );

    if ((action === 'pulled' || action === 'merged') && payload) {
      const restored = importBackupPayload(payload, {
        preserveRemoteTimestamp: true,
        allowPinHash: true,
      });
      setExpenses(restored.expenses);
      setIncomeConfig(restored.incomeConfig);
      setStatusMap(restored.statuses);
    }

    setCloudConfig(config);
    setSyncState('synced');
    setSyncError('');
    showToast(
      action === 'pulled'
        ? 'Nuvem conectada e dados restaurados!'
        : action === 'merged'
          ? 'Nuvem conectada e dados mesclados!'
          : 'Nuvem conectada e cifrada!'
    );
  };

  const handleDisconnectCloud = () => {
    clearCloudConfig();
    setCloudConfig(null);
    setSyncState('idle');
    setSyncError('');
    showToast('Sincronização na nuvem desconectada.');
  };

  const handleChangePin = (newPin) => {
    updatePin(newPin);
    touchLocalUpdatedAt();
    scheduleCloudPush();
    showToast('PIN de 4 dígitos atualizado!');
  };

  const handleLockNow = () => {
    setDeviceUnlocked(false);
    setUnlocked(false);
  };

  const handleExportBackup = () => {
    // Manual JSON backups omit pinHash so lost files cannot be used to crack the PIN offline
    const payload = exportBackupPayload({ includePinHash: false });
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `meridian-backup-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Backup exportado (.json)!');
  };

  const handleImportBackup = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const restored = importBackupPayload(parsed, { allowPinHash: false });
        setExpenses(restored.expenses);
        setIncomeConfig(restored.incomeConfig);
        setStatusMap(restored.statuses);
        setBackupModalOpen(false);
        scheduleCloudPush();
        showToast('Backup restaurado com sucesso!');
      } catch (err) {
        showToast(err?.message || 'Erro ao ler o arquivo JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleResetDefaults = () => {
    const restored = resetAllData();
    setExpenses(restored.expenses);
    setIncomeConfig(restored.incomeConfig);
    setStatusMap(restored.statuses);
    setCurrentMonth(BASE_MONTH);
    setBackupModalOpen(false);
    // Intentionally does NOT push empty data over the cloud Gist
    showToast('Dados locais limpos (nuvem preservada).');
  };

  const handleInstallPWA = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setBackupModalOpen(false);
  };

  return (
    <>
      {showSplash && <SplashScreen key={splashRunId} fading={splashFading} />}

      {!unlocked ? (
        <PinLockScreen
          onUnlock={() => setUnlocked(true)}
          onCloudRecoveryApplied={(payload) => {
            if (payload) {
              const restored = importBackupPayload(payload, {
                preserveRemoteTimestamp: true,
                allowPinHash: true,
              });
              setExpenses(restored.expenses);
              setIncomeConfig(restored.incomeConfig);
              setStatusMap(restored.statuses);
            }
            setCloudConfig(loadCloudMeta());
            setSyncState('synced');
          }}
        />
      ) : (
        <div className="app-ambient min-h-dvh text-[#09090B] dark:text-[#FAFAFA]">
          {/* Centered Futuristic Header (Unified Mobile & Desktop) */}
          <Header
            currentMonth={currentMonth}
            onPrevMonth={() => setCurrentMonth((m) => addMonths(m, -1))}
            onNextMonth={() => setCurrentMonth((m) => addMonths(m, 1))}
            onJumpToBase={() => setCurrentMonth(BASE_MONTH)}
            themePref={themePref}
            onCycleTheme={handleCycleTheme}
            onOpenBackup={() => setBackupModalOpen(true)}
            syncState={syncState}
            isCloudConnected={Boolean(cloudConfig?.connected)}
          />

          {/* Unified Symmetric Workspace */}
          <main
            className={`mx-auto w-full max-w-5xl px-4 pt-6 md:px-8 md:pt-8 ${
              pixMode ? 'pb-48 md:pb-52' : 'pb-28 md:pb-32'
            }`}
          >
            {activeTab === 'resumo' && (
              <SummaryTab
                currentMonth={currentMonth}
                summary={summary}
                incomeInfo={incomeInfo}
                onUpdateIncome={handleUpdateIncome}
                onNavigateTab={setActiveTab}
                onTogglePaid={handleTogglePaid}
                onEditExpense={handleOpenEditExpense}
                pixMode={pixMode}
                pixSelectedIds={pixSelectedIds}
                onTogglePixSelect={handleTogglePixSelect}
              />
            )}

            {activeTab === 'contas' && (
              <MyBillsTab
                summary={summary}
                onTogglePaid={handleTogglePaid}
                onEditExpense={handleOpenEditExpense}
                pixMode={pixMode}
                pixSelectedIds={pixSelectedIds}
                onTogglePixSelect={handleTogglePixSelect}
              />
            )}

            {activeTab === 'cartao-mae' && (
              <CardAndMomTab
                summary={summary}
                onTogglePaid={handleTogglePaid}
                onMarkListPaid={handleMarkListPaid}
                onEditExpense={handleOpenEditExpense}
                pixMode={pixMode}
                pixSelectedIds={pixSelectedIds}
                onTogglePixSelect={handleTogglePixSelect}
              />
            )}
          </main>

          {/* Non-Intrusive Pix Calculator HUD Bar */}
          {pixMode && (
            <PixCalcHud
              selectedItems={pixSelectedItems}
              manualDelta={pixManualDelta}
              onAdjustManual={(delta) =>
                setPixManualDelta((prev) => Math.round((prev + delta) * 100) / 100)
              }
              onClearAll={() => {
                setPixSelectedIds(new Set());
                setPixManualDelta(0);
              }}
              onClose={handleClosePixMode}
            />
          )}

          {/* Centered Floating Glass Dock + Independent Circular + Sphere */}
          <FloatingDock
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            onNewExpense={handleOpenNewExpense}
            onTogglePixMode={handleTogglePixMode}
            pixMode={pixMode}
          />

          {/* Toast feedback */}
          {toast && (
            <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 md:bottom-24">
              <div className="whitespace-nowrap rounded-full border border-black/[0.08] bg-[#09090B]/95 px-4 py-2 text-xs font-medium text-[#FFFFFF] backdrop-blur-md shadow-lg dark:border-white/[0.10] dark:bg-[#FAFAFA]/95 dark:text-[#050507]">
                {toast}
              </div>
            </div>
          )}

          {/* Modals */}
          <ExpenseModal
            isOpen={expenseModalOpen}
            onClose={() => {
              setExpenseModalOpen(false);
              setEditingExpense(null);
            }}
            onSave={handleSaveExpense}
            onDelete={handleDeleteExpense}
            initialExpense={editingExpense}
            currentMonth={currentMonth}
            defaultTab={activeTab}
          />

          <BackupModal
            isOpen={backupModalOpen}
            onClose={() => setBackupModalOpen(false)}
            onExport={handleExportBackup}
            onImportFile={handleImportBackup}
            onResetDefaults={handleResetDefaults}
            deferredPrompt={deferredPrompt}
            onInstallPWA={handleInstallPWA}
            cloudConfig={cloudConfig}
            syncState={syncState}
            syncError={syncError}
            onConnectCloud={handleConnectCloud}
            onDisconnectCloud={handleDisconnectCloud}
            onManualSync={() => syncWithCloud({ silent: false })}
            onChangePin={handleChangePin}
            onLockNow={handleLockNow}
          />
        </div>
      )}
    </>
  );
}
