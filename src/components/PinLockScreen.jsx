import React, { useState, useEffect, useCallback } from 'react';
import { Delete, RefreshCw, KeyRound, ShieldAlert } from 'lucide-react';
import {
  verifyPin,
  setDeviceUnlocked,
  savePinHash,
  updatePin,
  getPinLockoutState,
  recordPinFailure,
  clearPinFailures,
} from '../utils/pin';
import {
  loadCloudMeta,
  syncPinHashFromCloud,
  recoverPinWithCloudVerification,
} from '../utils/cloudSync';
import BrandMark from './BrandMark';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export default function PinLockScreen({ onUnlock, onCloudRecoveryApplied }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [checkingCloud, setCheckingCloud] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  // Cloud-verified recovery form state
  const [showRecoveryForm, setShowRecoveryForm] = useState(false);
  const [recoveryToken, setRecoveryToken] = useState('');
  const [recoveryNewPin, setRecoveryNewPin] = useState('');
  const [recoveryError, setRecoveryError] = useState('');

  // Lockout countdown
  const [lockoutSeconds, setLockoutSeconds] = useState(() =>
    Math.ceil(getPinLockoutState().remainingMs / 1000)
  );

  const hasCloudConfig = Boolean(loadCloudMeta()?.connected);
  const isLockedOut = lockoutSeconds > 0;

  useEffect(() => {
    if (lockoutSeconds <= 0) return undefined;
    const timer = window.setInterval(() => {
      const rem = Math.ceil(getPinLockoutState().remainingMs / 1000);
      setLockoutSeconds(rem);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  // Sync latest PIN hash from private Gist automatically in background on load
  useEffect(() => {
    if (!hasCloudConfig) return;
    let active = true;
    setCheckingCloud(true);

    syncPinHashFromCloud(savePinHash)
      .then((res) => {
        if (!active) return;
        if (res?.synced) {
          setStatusMessage('PIN sincronizado com a nuvem.');
        }
      })
      .catch(() => {
        // Offline fallback
      })
      .finally(() => {
        if (active) setCheckingCloud(false);
      });

    return () => {
      active = false;
    };
  }, [hasCloudConfig]);

  const handleComplete = useCallback(
    async (candidate) => {
      const lockState = getPinLockoutState();
      if (lockState.remainingMs > 0) {
        setLockoutSeconds(Math.ceil(lockState.remainingMs / 1000));
        setPin('');
        return;
      }

      if (verifyPin(candidate)) {
        clearPinFailures();
        setDeviceUnlocked(true);
        onUnlock();
        return;
      }

      if (loadCloudMeta()?.connected) {
        setCheckingCloud(true);
        setStatusMessage('Verificando PIN na nuvem...');
        try {
          await syncPinHashFromCloud(savePinHash);
          if (verifyPin(candidate)) {
            clearPinFailures();
            setCheckingCloud(false);
            setDeviceUnlocked(true);
            onUnlock();
            return;
          }
        } catch {
          // Proceed to reject if offline or still mismatch
        } finally {
          setCheckingCloud(false);
          setStatusMessage('');
        }
      }

      const failState = recordPinFailure();
      if (failState.remainingMs > 0) {
        setLockoutSeconds(Math.ceil(failState.remainingMs / 1000));
      }

      setError(true);
      window.setTimeout(() => {
        setPin('');
        setError(false);
      }, 550);
    },
    [onUnlock]
  );

  const appendDigit = useCallback(
    (digit) => {
      if (error || checkingCloud || isLockedOut || showRecoveryForm || pin.length >= 4) return;
      const next = pin + digit;
      setPin(next);
      if (next.length === 4) {
        window.setTimeout(() => handleComplete(next), 90);
      }
    },
    [pin, error, checkingCloud, isLockedOut, showRecoveryForm, handleComplete]
  );

  const removeDigit = useCallback(() => {
    if (error || checkingCloud || isLockedOut || showRecoveryForm) return;
    setPin((prev) => prev.slice(0, -1));
  }, [error, checkingCloud, isLockedOut, showRecoveryForm]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (showRecoveryForm) return;
      if (/^[0-9]$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        removeDigit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, removeDigit, showRecoveryForm]);

  const handleManualCloudSync = async () => {
    if (!loadCloudMeta()?.connected) {
      setStatusMessage('Recuperação indisponível sem sincronização ativa com a nuvem.');
      return;
    }
    setCheckingCloud(true);
    setStatusMessage('Validando e sincronizando PIN na nuvem...');
    try {
      const res = await syncPinHashFromCloud(savePinHash);
      if (res?.synced) {
        setStatusMessage('PIN validado e atualizado da nuvem. Digite seu PIN.');
      } else {
        setStatusMessage('Não foi possível validar o PIN na nuvem.');
      }
    } catch {
      setStatusMessage('Falha ao acessar a nuvem. Verifique sua conexão.');
    } finally {
      setCheckingCloud(false);
      setPin('');
    }
  };

  const handleRecoverySubmit = async (e) => {
    e.preventDefault();
    setRecoveryError('');
    setCheckingCloud(true);
    try {
      const { payload } = await recoverPinWithCloudVerification(
        recoveryToken,
        recoveryNewPin,
        updatePin
      );
      clearPinFailures();
      setDeviceUnlocked(true);
      if (onCloudRecoveryApplied) {
        onCloudRecoveryApplied(payload);
      }
      onUnlock();
    } catch (err) {
      setRecoveryError(err?.message || 'Não foi possível validar a recuperação na nuvem.');
    } finally {
      setCheckingCloud(false);
    }
  };

  return (
    <div className="app-ambient flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="surface-panel flex w-full max-w-[376px] flex-col items-center px-7 py-9">
        <BrandMark size={46} />

        <h1 className="mt-4 pl-[0.28em] text-[13px] font-semibold uppercase tracking-[0.28em] text-[#09090B] dark:text-[#FAFAFA]">
          MERIDIAN
        </h1>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          {showRecoveryForm
            ? 'Recuperação validada pela nuvem'
            : 'Digite seu PIN de 4 dígitos'}
        </p>

        {!showRecoveryForm ? (
          <>
            {/* PIN Dots */}
            <div
              className={`mt-7 flex items-center gap-4 ${error ? 'animate-shake' : ''}`}
              aria-label="Indicador de PIN"
            >
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pin.length;
                return (
                  <span
                    key={idx}
                    className={`h-3 w-3 rounded-full border-[1.5px] transition-all duration-150 ${
                      error
                        ? 'border-rose-500 bg-rose-500'
                        : filled
                          ? 'border-[#09090B] bg-[#09090B] dark:border-[#FAFAFA] dark:bg-[#FAFAFA]'
                          : 'border-zinc-300 bg-transparent dark:border-white/25'
                    }`}
                  />
                );
              })}
            </div>

            <div className="mt-3 min-h-[18px] text-center">
              {isLockedOut ? (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  Muitas tentativas. Aguarde {lockoutSeconds}s.
                </p>
              ) : error ? (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  PIN incorreto. Tente novamente.
                </p>
              ) : statusMessage ? (
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {statusMessage}
                </p>
              ) : null}
            </div>

            {/* Numeric Keypad */}
            <div className="mt-4 grid w-full max-w-[248px] grid-cols-3 gap-3">
              {DIGITS.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={checkingCloud || isLockedOut}
                  onClick={() => appendDigit(digit)}
                  className="font-mono-num flex h-14 w-full items-center justify-center rounded-xl border border-black/[0.07] bg-black/[0.02] text-lg font-medium text-[#09090B] transition hover:bg-black/[0.05] active:scale-95 disabled:opacity-40 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-[#FAFAFA] dark:hover:bg-white/[0.08]"
                >
                  {digit}
                </button>
              ))}

              <div />

              <button
                type="button"
                disabled={checkingCloud || isLockedOut}
                onClick={() => appendDigit('0')}
                className="font-mono-num flex h-14 w-full items-center justify-center rounded-xl border border-black/[0.07] bg-black/[0.02] text-lg font-medium text-[#09090B] transition hover:bg-black/[0.05] active:scale-95 disabled:opacity-40 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-[#FAFAFA] dark:hover:bg-white/[0.08]"
              >
                0
              </button>

              <button
                type="button"
                disabled={checkingCloud || isLockedOut}
                onClick={removeDigit}
                aria-label="Apagar dígito"
                className="flex h-14 w-full items-center justify-center rounded-xl border border-black/[0.07] bg-black/[0.02] text-zinc-500 transition hover:bg-black/[0.05] active:scale-95 disabled:opacity-40 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-400 dark:hover:bg-white/[0.08]"
              >
                <Delete size={18} strokeWidth={1.65} />
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleRecoverySubmit} className="mt-6 w-full space-y-3">
            <p className="text-center text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              Para redefinir seu PIN, confirme sua chave do GitHub vinculada à sincronização.
            </p>

            <input
              type="password"
              autoComplete="off"
              placeholder="Token do GitHub (ghp_...)"
              value={recoveryToken}
              onChange={(e) => setRecoveryToken(e.target.value)}
              className="w-full rounded-xl border border-black/[0.08] bg-black/[0.02] px-3 py-2.5 text-xs font-medium text-[#09090B] outline-none focus:border-[#09090B] dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-[#FAFAFA] dark:focus:border-[#FAFAFA]"
            />

            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="Novo PIN (4 números)"
              value={recoveryNewPin}
              onChange={(e) => setRecoveryNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="font-mono-num w-full rounded-xl border border-black/[0.08] bg-black/[0.02] px-3 py-2.5 text-center text-sm font-semibold tracking-[0.4em] text-[#09090B] outline-none focus:border-[#09090B] dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-[#FAFAFA] dark:focus:border-[#FAFAFA]"
            />

            {recoveryError && (
              <p className="text-center text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {recoveryError}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowRecoveryForm(false);
                  setRecoveryToken('');
                  setRecoveryNewPin('');
                  setRecoveryError('');
                }}
                className="flex-1 rounded-xl border border-black/[0.08] py-2.5 text-xs font-medium text-zinc-500 dark:border-white/[0.10] dark:text-zinc-400"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={checkingCloud}
                className="flex-1 rounded-xl bg-[#09090B] py-2.5 text-xs font-semibold text-[#FFFFFF] transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-[#FAFAFA] dark:text-[#050507]"
              >
                {checkingCloud ? 'Validando...' : 'Validar e redefinir'}
              </button>
            </div>
          </form>
        )}

        {/* Strict Cloud-Only PIN Recovery Footer */}
        {!showRecoveryForm && (
          <div className="mt-6 w-full border-t border-black/[0.06] pt-4 text-center dark:border-white/[0.07]">
            {!showHelp ? (
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className="text-[11px] font-medium text-zinc-500 underline decoration-zinc-300 underline-offset-4 transition hover:text-[#09090B] dark:text-zinc-400 dark:decoration-zinc-700 dark:hover:text-[#FAFAFA]"
              >
                Problemas com o PIN?
              </button>
            ) : hasCloudConfig ? (
              <div className="space-y-2">
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={checkingCloud}
                    onClick={handleManualCloudSync}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#09090B] px-3 py-2 text-[11px] font-semibold text-[#FFFFFF] transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-[#FAFAFA] dark:text-[#050507] dark:hover:bg-zinc-200"
                  >
                    <RefreshCw
                      size={12}
                      className={checkingCloud ? 'animate-spin' : ''}
                    />
                    Sincronizar PIN da nuvem
                  </button>
                  <button
                    type="button"
                    disabled={checkingCloud}
                    onClick={() => {
                      setShowHelp(false);
                      setShowRecoveryForm(true);
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] bg-transparent px-3 py-2 text-[11px] font-medium text-[#09090B] transition hover:bg-black/[0.03] dark:border-white/[0.10] dark:text-[#FAFAFA] dark:hover:bg-white/[0.05]"
                  >
                    <KeyRound size={12} />
                    Redefinir PIN (requer chave GitHub)
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  className="text-[11px] text-zinc-500 hover:text-[#09090B] dark:hover:text-[#FAFAFA]"
                >
                  Fechar
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/15 bg-rose-500/[0.06] px-3 py-2.5 text-left text-[11px] leading-relaxed text-rose-700/90 dark:text-rose-300/90">
                  <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                  <span>
                    Recuperação bloqueada: não há sincronização válida com a nuvem neste
                    dispositivo.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  className="text-[11px] text-zinc-500 hover:text-[#09090B] dark:hover:text-[#FAFAFA]"
                >
                  Fechar
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
