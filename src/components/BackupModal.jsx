import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  RotateCcw,
  Smartphone,
  ShieldCheck,
  AlertTriangle,
  Cloud,
  RefreshCw,
  ExternalLink,
  Unlink,
  Lock,
  KeyRound,
  Check,
} from 'lucide-react';
import { GITHUB_TOKEN_CREATE_URL } from '../utils/cloudSync';

export default function BackupModal({
  isOpen,
  onClose,
  onExport,
  onImportFile,
  onResetDefaults,
  deferredPrompt,
  onInstallPWA,
  cloudConfig,
  syncState,
  syncError,
  onConnectCloud,
  onDisconnectCloud,
  onManualSync,
  onChangePin,
  onLockNow,
}) {
  const fileInputRef = useRef(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [localError, setLocalError] = useState('');

  const [showPinForm, setShowPinForm] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [pinError, setPinError] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setConfirmReset(false);
    setLocalError('');
    setShowPinForm(false);
    setNewPin('');
    setPinError('');
    onClose();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportFile(file);
    e.target.value = '';
  };

  const handleConnectSubmit = async (e) => {
    e.preventDefault();
    if (!tokenInput.trim()) {
      setLocalError('Cole sua chave do GitHub com permissão "gist".');
      return;
    }
    setLocalError('');
    setConnecting(true);
    try {
      await onConnectCloud(tokenInput.trim());
      setTokenInput('');
    } catch (err) {
      setLocalError(err?.message || 'Não foi possível conectar ao GitHub.');
    } finally {
      setConnecting(false);
    }
  };

  const handleSavePin = (e) => {
    e.preventDefault();
    const cleaned = newPin.replace(/\D/g, '');
    if (cleaned.length !== 4) {
      setPinError('Digite exatamente 4 números.');
      return;
    }
    setPinError('');
    onChangePin(cleaned);
    setNewPin('');
    setShowPinForm(false);
  };

  const formatSyncTime = (iso) => {
    if (!iso) return 'Agora há pouco';
    try {
      return new Date(iso).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nuvem, PIN e Backup"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl border border-black/[0.08] bg-white/95 p-5 backdrop-blur-xl shadow-2xl dark:border-white/[0.10] dark:bg-zinc-950/90 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#09090B] dark:text-[#FAFAFA]">
              Nuvem, PIN & Backup
            </h2>
            <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-400 dark:text-zinc-500">
              Meridian
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] transition hover:bg-zinc-100 hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:bg-[#09090B] dark:hover:text-[#FAFAFA]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="divide-y divide-[#E4E4E7] dark:divide-[#27272A]">
          {/* 1. Cloud Sync */}
          <section className="pb-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Cloud
                  size={17}
                  className={
                    cloudConfig?.connected
                      ? 'text-[#09090B] dark:text-[#FAFAFA]'
                      : 'text-[#A1A1AA] dark:text-[#71717A]'
                  }
                />
                <div>
                  <h3 className="text-[13px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                    Sincronização na Nuvem
                  </h3>
                  <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    {cloudConfig?.connected
                      ? `@${cloudConfig.username || 'GitHub'} · Gist cifrado (AES-GCM)`
                      : 'GitHub Gist privado com criptografia AES-GCM'}
                  </p>
                </div>
              </div>
              {cloudConfig?.connected && (
                <span className="rounded-full border border-emerald-500/20 bg-emerald-500/[0.08] px-2 py-0.5 text-[10px] font-semibold text-emerald-700/90 dark:text-emerald-300/90">
                  Cifrado
                </span>
              )}
            </div>

            {cloudConfig?.connected ? (
              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#71717A] dark:text-[#A1A1AA]">
                    Última sincronização
                  </span>
                  <span className="font-medium text-[#09090B] dark:text-[#FAFAFA]">
                    {syncState === 'syncing'
                      ? 'Sincronizando...'
                      : formatSyncTime(cloudConfig.lastSyncedAt)}
                  </span>
                </div>

                <p className="text-[11px] leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                  Para conectar outro aparelho com segurança, cole sua mesma chave do GitHub na tela de nuvem do segundo dispositivo.
                </p>

                {syncError && (
                  <p className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {syncError}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={syncState === 'syncing'}
                    onClick={onManualSync}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#09090B] py-2.5 text-xs font-semibold text-[#FFFFFF] transition hover:bg-zinc-800 disabled:opacity-60 active:scale-[0.99] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-zinc-200"
                  >
                    <RefreshCw
                      size={13}
                      className={syncState === 'syncing' ? 'animate-spin' : ''}
                    />
                    Sincronizar
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnectCloud}
                    title="Desconectar nuvem"
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E4E4E7] px-3 py-2.5 text-xs font-medium text-[#71717A] transition hover:bg-[#FAFAFA] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:bg-[#09090B]"
                  >
                    <Unlink size={14} />
                    <span>Desconectar</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConnectSubmit} className="mt-3 space-y-2.5">
                <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                  <li>
                    Toque no link abaixo (abre o GitHub com a permissão{' '}
                    <code className="rounded bg-zinc-100 px-1 py-0.5 text-[11px] font-semibold text-[#09090B] dark:bg-[#09090B] dark:text-[#FAFAFA]">
                      gist
                    </code>{' '}
                    marcada).
                  </li>
                  <li>
                    Role até o fim, clique em <strong>Generate token</strong> e copie o código{' '}
                    <code className="text-[11px]">ghp_...</code>.
                  </li>
                  <li>
                    Cole aqui para sincronizar com criptografia AES-GCM. Use a mesma chave no outro aparelho.
                  </li>
                </ol>

                <a
                  href={GITHUB_TOKEN_CREATE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#09090B] underline underline-offset-4 hover:opacity-75 dark:text-[#FAFAFA]"
                >
                  <span>Criar chave no GitHub (permissão gist)</span>
                  <ExternalLink size={12} />
                </a>

                <input
                  type="password"
                  autoComplete="off"
                  placeholder="Cole sua chave ghp_... aqui"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5 text-xs font-medium text-[#09090B] outline-none focus:border-[#09090B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA] dark:focus:border-[#FAFAFA]"
                />

                {localError && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {localError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={connecting}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#09090B] py-2.5 text-xs font-semibold text-[#FFFFFF] transition hover:bg-zinc-800 disabled:opacity-60 active:scale-[0.99] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-zinc-200"
                >
                  <Cloud size={14} />
                  {connecting ? 'Conectando...' : 'Conectar e Sincronizar'}
                </button>
              </form>
            )}
          </section>

          {/* 2. PIN Security */}
          <section className="py-5">
            <div className="flex items-center gap-2.5">
              <Lock size={16} className="text-[#71717A] dark:text-[#A1A1AA]" />
              <div>
                <h3 className="text-[13px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                  Bloqueio por PIN (4 dígitos)
                </h3>
                <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  Recuperação liberada apenas com nuvem validada
                </p>
              </div>
            </div>

            {showPinForm ? (
              <form onSubmit={handleSavePin} className="mt-3 space-y-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoFocus
                  placeholder="Novo PIN (4 números)"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-center text-base font-bold tracking-[0.4em] text-[#09090B] outline-none focus:border-[#09090B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA] dark:focus:border-[#FAFAFA]"
                />
                {pinError && <p className="text-xs font-medium text-rose-500">{pinError}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPinForm(false);
                      setNewPin('');
                      setPinError('');
                    }}
                    className="flex-1 rounded-xl border border-[#E4E4E7] py-2 text-xs font-medium text-[#71717A] dark:border-[#27272A] dark:text-[#A1A1AA]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#09090B] py-2 text-xs font-semibold text-[#FFFFFF] dark:bg-[#FAFAFA] dark:text-[#09090B]"
                  >
                    <Check size={13} />
                    Salvar PIN
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPinForm(true)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E4E4E7] py-2 text-xs font-medium text-[#09090B] transition hover:bg-[#FAFAFA] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:bg-[#09090B]"
                >
                  <KeyRound size={13} />
                  Alterar PIN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onLockNow();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E4E4E7] py-2 text-xs font-medium text-[#09090B] transition hover:bg-[#FAFAFA] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:bg-[#09090B]"
                >
                  <Lock size={13} />
                  Bloquear agora
                </button>
              </div>
            )}
          </section>

          {/* 3. Manual Backup & PWA */}
          <section className="space-y-3 py-5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExport}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#E4E4E7] py-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#FAFAFA] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:bg-[#09090B]"
              >
                <Download size={14} />
                Exportar .json
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#E4E4E7] py-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#FAFAFA] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:bg-[#09090B]"
              >
                <Upload size={14} />
                Importar .json
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {deferredPrompt ? (
              <button
                type="button"
                onClick={onInstallPWA}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] py-2.5 text-xs font-semibold text-[#09090B] transition hover:bg-zinc-100 dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
              >
                <Smartphone size={14} />
                Instalar Meridian na tela inicial
              </button>
            ) : (
              <p className="flex items-center gap-2 text-[11px] text-[#71717A] dark:text-[#71717A]">
                <ShieldCheck size={14} className="shrink-0 text-[#71717A] dark:text-[#A1A1AA]" />
                <span>Dados na nuvem cifrados com AES-GCM; token protegido localmente.</span>
              </p>
            )}
          </section>

          {/* 4. Reset local cache only (never wipes cloud Gist) */}
          <section className="pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium text-rose-500 transition hover:bg-rose-50 dark:hover:bg-rose-950/20"
              >
                <RotateCcw size={13} />
                Limpar dados locais deste aparelho
              </button>
            ) : (
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.06] p-3">
                <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <AlertTriangle size={14} />
                  <span>Limpar apenas os dados locais? (A nuvem não será apagada.)</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 rounded-lg border border-[#E4E4E7] bg-[#FFFFFF] py-2 text-xs font-medium text-[#71717A] dark:border-[#27272A] dark:bg-[#121215] dark:text-[#A1A1AA]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetDefaults();
                    }}
                    className="flex-1 rounded-lg bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
