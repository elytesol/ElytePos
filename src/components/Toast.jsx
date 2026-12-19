import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const counter = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((items) => items.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message, type = 'success', title) => {
      counter.current += 1;
      const id = `toast-${counter.current}-${Date.now()}`;
      setToasts((items) => [...items.slice(-4), { id, message, type, title }]);
      const timer = setTimeout(() => dismiss(id), 4800);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const active = timers.current;
    return () => {
      active.forEach((timer) => clearTimeout(timer));
      active.clear();
    };
  }, []);

  const helpers = useMemo(
    () => ({
      toast,
      dismiss,
      success: (message, title) => toast(message, 'success', title),
      error: (message, title) => toast(message, 'error', title),
      warning: (message, title) => toast(message, 'warning', title),
      info: (message, title) => toast(message, 'info', title),
    }),
    [toast, dismiss],
  );

  return (
    <ToastContext.Provider value={helpers}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-atomic="false">
        {toasts.map((item) => {
          const Icon = ICONS[item.type] || Info;
          return (
            <div key={item.id} className={`toast toast-${item.type}`} role="status">
              <span className="toast-icon">
                <Icon size={19} strokeWidth={2.2} />
              </span>
              <div className="toast-body">
                {item.title && <strong className="toast-title">{item.title}</strong>}
                <span className="toast-message">{item.message}</span>
              </div>
              <button className="toast-close" onClick={() => dismiss(item.id)} aria-label="Dismiss notification">
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

export default ToastContext;
