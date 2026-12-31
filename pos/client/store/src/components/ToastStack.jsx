import { Icon } from './Icons.jsx';

export default function ToastStack({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="store-toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`store-toast store-toast-${toast.type || 'info'}`}>
          <Icon name={toast.type === 'error' ? 'close' : toast.type === 'success' ? 'check-circle' : 'sparkle'} size={17} />
          <span>{toast.message}</span>
          <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification">
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
