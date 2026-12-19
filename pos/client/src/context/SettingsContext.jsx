import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken } from '../api';

const SettingsContext = createContext(null);

const FALLBACK = {
  businessName: 'ElytePOS',
  address: 'Nairobi, Kenya',
  phone: '',
  email: '',
  currency: 'KES',
  currencySymbol: 'KSh',
  taxRate: 0,
  taxLabel: 'VAT',
  receiptFooter: 'Thank you for choosing us. Karibu tena!',
  receiptHeader: '',
  lowStockThreshold: 10,
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
  allowNegativeStock: false,
  autoPrintReceipt: false,
  invoicePrefix: 'POS'
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) return FALLBACK;
    setLoading(true);
    try {
      const res = await api.get('/settings');
      const next = { ...FALLBACK, ...(res.data || {}) };
      setSettings(next);
      return next;
    } catch {
      return settings;
    } finally {
      setLoading(false);
    }
  }, [settings]);

  useEffect(() => {
    refresh();
    // Load once when the provider mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(() => ({ settings, loading, refresh, setSettings }), [settings, loading, refresh]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used inside SettingsProvider');
  return context;
}
