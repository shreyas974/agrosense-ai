import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { MOCK_FIELDS_DASHBOARD, MOCK_OPERATIONS_OVERVIEW } from '../data/mockData';
import {
  fetchFieldsDashboard,
  fetchOperationsOverview,
  snoozeFieldAlertApi,
  toggleTaskApi,
  triggerFieldWateringApi,
} from '../services/api';
import {
  FieldsDashboardResponse,
  OperationsOverviewResponse,
  PredictionTab,
  StressStatus,
  ThemeMode,
} from '../types/agro';

interface AgroContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  apiOnline: boolean;
  setApiOnline: (online: boolean) => void;
  fieldsData: FieldsDashboardResponse;
  operationsData: OperationsOverviewResponse;
  loading: boolean;
  refreshAll: () => Promise<void>;
  triggerWatering: (fieldId: string) => Promise<void>;
  snoozeAlert: (fieldId: string, minutes?: number) => Promise<void>;
  toggleTask: (taskId: string) => Promise<void>;
  drawerOpen: boolean;
  drawerTab: PredictionTab;
  openDrawer: (tab?: PredictionTab) => void;
  closeDrawer: () => void;
  selectedFieldId: string | null;
  setSelectedFieldId: (fieldId: string | null) => void;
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
  const [fieldsData, setFieldsData] = useState<FieldsDashboardResponse>(() =>
    structuredClone(MOCK_FIELDS_DASHBOARD)
  );
  const [operationsData, setOperationsData] = useState<OperationsOverviewResponse>(() =>
    structuredClone(MOCK_OPERATIONS_OVERVIEW)
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<PredictionTab>('crop');
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>('field-2');
  const [assistantOpen, setAssistantOpen] = useState<boolean>(false);
  const [assistantListenTrigger, setAssistantListenTrigger] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    const [fRes, oRes] = await Promise.all([fetchFieldsDashboard(), fetchOperationsOverview()]);
    setFieldsData(fRes.data);
    setOperationsData(oRes.data);
    setApiOnline(fRes.online || oRes.online);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const openDrawer = useCallback((tab: PredictionTab = 'crop') => {
    setDrawerTab(tab);
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const openAssistant = useCallback((autoListen = false) => {
    setAssistantOpen(true);
    if (autoListen) {
      setAssistantListenTrigger((n) => n + 1);
    }
  }, []);

  const closeAssistant = useCallback(() => {
    setAssistantOpen(false);
  }, []);

  const triggerWatering = useCallback(
    async (fieldId: string) => {
      const res = await triggerFieldWateringApi(fieldId);
      setApiOnline(res.online);

      setFieldsData((prev) => {
        const nextFields = prev.fields.map((f) => {
          if (f.id !== fieldId) return f;
          if (res.field) return res.field;
          const nextStress = Math.max(18, f.stressIndex - 32);
          const nextStatus: StressStatus =
            nextStress >= 65 ? 'critical' : nextStress >= 38 ? 'moderate' : 'optimal';
          return {
            ...f,
            irrigationActive: true,
            waterSupplyPct: Math.min(96, f.waterSupplyPct + 28),
            soilMoistureKpa: Math.max(22, f.soilMoistureKpa - 24),
            stressIndex: nextStress,
            status: nextStatus,
            lastIrrigated: 'Active Now · Automated Drip',
            alert: f.alert?.category === 'moisture' ? null : f.alert,
          };
        });

        const avgStress = Math.round(nextFields.reduce((s, f) => s + f.stressIndex, 0) / nextFields.length);
        const avgMoisture = Math.round(
          nextFields.reduce((s, f) => s + f.soilMoistureKpa, 0) / nextFields.length
        );
        const activeAlertsCount = nextFields.filter((f) => f.alert && !f.alert.snoozedUntil).length;

        return {
          ...prev,
          fields: nextFields,
          summary: {
            ...prev.summary,
            avgStressIndex: avgStress,
            avgMoistureKpa: avgMoisture,
            activeAlertsCount,
          },
        };
      });

      setOperationsData((prev) => ({
        ...prev,
        criticalAlerts: prev.criticalAlerts.filter(
          (a) => !(a.fieldId === fieldId && a.category === 'moisture')
        ),
      }));

      const target = fieldsData.fields.find((f) => f.id === fieldId);
      showToast(`Irrigation valve activated on ${target?.name ?? fieldId}`);
    },
    [fieldsData.fields, showToast]
  );

  const snoozeAlert = useCallback(
    async (fieldId: string, minutes = 120) => {
      const res = await snoozeFieldAlertApi(fieldId, minutes);
      setApiOnline(res.online);
      const snoozedUntil = new Date(Date.now() + minutes * 60_000).toISOString();

      setFieldsData((prev) => {
        const nextFields = prev.fields.map((f) => {
          if (f.id !== fieldId) return f;
          if (res.field) return res.field;
          return f.alert ? { ...f, alert: { ...f.alert, snoozedUntil } } : f;
        });
        return {
          ...prev,
          fields: nextFields,
          summary: {
            ...prev.summary,
            activeAlertsCount: nextFields.filter((f) => f.alert && !f.alert.snoozedUntil).length,
          },
        };
      });

      setOperationsData((prev) => ({
        ...prev,
        criticalAlerts: prev.criticalAlerts.filter((a) => a.fieldId !== fieldId),
      }));

      showToast(`Alert snoozed for ${minutes} minutes`);
    },
    [showToast]
  );

  const toggleTask = useCallback(async (taskId: string) => {
    const res = await toggleTaskApi(taskId);
    setApiOnline(res.online);

    setFieldsData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? (res.task ?? { ...t, completed: !t.completed }) : t
      ),
    }));
    setOperationsData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? (res.task ?? { ...t, completed: !t.completed }) : t
      ),
    }));
  }, []);

  return (
    <AgroContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        apiOnline,
        setApiOnline,
        fieldsData,
        operationsData,
        loading,
        refreshAll,
        triggerWatering,
        snoozeAlert,
        toggleTask,
        drawerOpen,
        drawerTab,
        openDrawer,
        closeDrawer,
        selectedFieldId,
        setSelectedFieldId,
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
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-full border border-lime-400/30 bg-[#121A14]/95 px-4 py-2.5 text-sm font-medium text-lime-200 shadow-glass backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
          {toastMessage}
        </div>
      )}
    </AgroContext.Provider>
  );
};

export function useAgro() {
  const ctx = useContext(AgroContext);
  if (!ctx) throw new Error('useAgro must be used inside AgroProvider');
  return ctx;
}
