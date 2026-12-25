import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { CheckCircle2, BarChart3, X, ArrowRight } from 'lucide-react';
import { AnalyticsSessionRecord, NewSessionHistoryInput } from '../types';
import {
  buildSessionRecord,
  loadUserSessionHistory,
  saveUserSessionHistory,
} from '../utils/analyticsStorage';

interface SavedToastState {
  record: AnalyticsSessionRecord;
  createdAt: number;
}

interface SessionHistoryContextValue {
  sessionHistory: AnalyticsSessionRecord[];
  recordSession: (
    entry: NewSessionHistoryInput,
    options?: { showToast?: boolean }
  ) => AnalyticsSessionRecord;
  resetSessionHistory: () => void;
  lastSavedToast: SavedToastState | null;
  dismissSavedToast: () => void;
  navigateToAnalytics: () => void;
}

const SessionHistoryContext = createContext<SessionHistoryContextValue | null>(
  null
);

interface SessionHistoryProviderProps {
  children: React.ReactNode;
  onNavigateToAnalytics: () => void;
}

export const SessionHistoryProvider: React.FC<SessionHistoryProviderProps> = ({
  children,
  onNavigateToAnalytics,
}) => {
  const [sessionHistory, setSessionHistory] = useState<AnalyticsSessionRecord[]>(
    () => loadUserSessionHistory()
  );
  const [lastSavedToast, setLastSavedToast] = useState<SavedToastState | null>(
    null
  );

  // Sync across tabs if localStorage changes externally
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'pathway_session_history_v3') {
        setSessionHistory(loadUserSessionHistory());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Auto-dismiss confirmation toast after 9 seconds
  useEffect(() => {
    if (!lastSavedToast) return;
    const timer = window.setTimeout(() => {
      setLastSavedToast(null);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [lastSavedToast]);

  const recordSession = useCallback(
    (
      entry: NewSessionHistoryInput,
      options?: { showToast?: boolean }
    ): AnalyticsSessionRecord => {
      const record = buildSessionRecord(entry);
      setSessionHistory((prev) => {
        const next = [record, ...prev].sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        saveUserSessionHistory(next);
        return next;
      });
      if (options?.showToast !== false) {
        setLastSavedToast({
          record,
          createdAt: Date.now(),
        });
      }
      return record;
    },
    []
  );

  const resetSessionHistory = useCallback(() => {
    try {
      localStorage.removeItem('pathway_session_history_v3');
      localStorage.removeItem('pathway_analytics_sessions_v2');
      localStorage.removeItem('pathway_analytics_sessions_v1');
      localStorage.removeItem('pathway_unlocked_badges_v1');
      localStorage.removeItem('pathway_interview_history_v1');
    } catch {
      // ignore storage errors
    }
    setSessionHistory([]);
    setLastSavedToast(null);
  }, []);

  const dismissSavedToast = useCallback(() => {
    setLastSavedToast(null);
  }, []);

  const navigateToAnalytics = useCallback(() => {
    setLastSavedToast(null);
    onNavigateToAnalytics();
  }, [onNavigateToAnalytics]);

  return (
    <SessionHistoryContext.Provider
      value={{
        sessionHistory,
        recordSession,
        resetSessionHistory,
        lastSavedToast,
        dismissSavedToast,
        navigateToAnalytics,
      }}
    >
      {children}

      {lastSavedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-18 sm:top-20 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-slate-900 text-white rounded-2xl border border-slate-700 shadow-xl p-3.5 sm:p-4 animate-fadeIn"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">
                  Session saved to Analytics
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                  {lastSavedToast.record.moduleType} · {lastSavedToast.record.topicOrRole} ·{' '}
                  <span className="font-mono tabular-nums font-semibold text-emerald-300">
                    {lastSavedToast.record.scorePercent}%
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={dismissSavedToast}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={navigateToAnalytics}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>View Updated Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </SessionHistoryContext.Provider>
  );
};

export function useSessionHistory(): SessionHistoryContextValue {
  const ctx = useContext(SessionHistoryContext);
  if (!ctx) {
    throw new Error(
      'useSessionHistory must be used within a SessionHistoryProvider'
    );
  }
  return ctx;
}
