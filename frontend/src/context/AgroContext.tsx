import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { checkApiHealth } from '../services/api';
import { PredictionTab, ThemeMode } from '../types/agro';

interface AgroContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  apiOnline: boolean;
  setApiOnline: (online: boolean) => void;
  loading: boolean;
  drawerOpen: boolean;
  drawerTab: PredictionTab;
  openDrawer: (tab?: PredictionTab) => void;
  closeDrawer: () => void;
  assistantOpen: boolean;
  openAssistant: (autoListen?: boolean) => void;
  closeAssistant: () => void;
  assistantListenTrigger: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AgroContext = createContext<AgroContextValue | null>(null);

export const AgroProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [apiOnline, setApiOnline] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<PredictionTab>('disease');
  const [assistantOpen, setAssistantOpen] = useState<boolean>(false);
  const [assistantListenTrigger, setAssistantListenTrigger] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    let active = true;
    void checkApiHealth().then((ok) => {
      if (!active) return;
      setApiOnline(ok);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const openDrawer = useCallback((tab: PredictionTab = 'disease') => {
    setDrawerTab(tab);
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const openAssistant = useCallback((autoListen = false) => {
    setAssistantOpen(true);
    if (autoListen) setAssistantListenTrigger((n) => n + 1);
  }, []);

  const closeAssistant = useCallback(() => {
    setAssistantOpen(false);
  }, []);

  return (
    <AgroContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        apiOnline,
        setApiOnline,
        loading,
        drawerOpen,
        drawerTab,
        openDrawer,
        closeDrawer,
        assistantOpen,
        openAssistant,
        closeAssistant,
        assistantListenTrigger,
        toastMessage,
        showToast,
      }}
    >
      {children}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-lime-400/40 bg-[#0D1A12]/95 px-5 py-2.5 text-xs font-semibold text-lime-200 shadow-2xl backdrop-blur-md">
          {toastMessage}
        </div>
      )}
    </AgroContext.Provider>
  );
};

export function useAgro(): AgroContextValue {
  const ctx = useContext(AgroContext);
  if (!ctx) throw new Error('useAgro must be used within AgroProvider');
  return ctx;
}
