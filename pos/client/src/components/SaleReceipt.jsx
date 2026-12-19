import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Printer } from 'lucide-react';
import { api } from '../api';
import Modal from './Modal';
import Spinner from './Spinner';

export default function SaleReceipt({ saleId, onClose, autoPrint = true, onNewSale }) {
  const frameRef = useRef(null);
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const writeReceipt = (markup) => {
    const frame = frameRef.current;
    if (!frame) return;
    const doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
    if (!doc) return;
    doc.open();
    doc.write(markup);
    doc.close();
  };

  const print = () => {
    try {
      writeReceipt(html);
      const frame = frameRef.current;
      if (frame && frame.contentWindow) {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      }
    } catch {
      setError('Your browser blocked printing. Use your browser print dialog instead.');
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.text(`/sales/${saleId}/receipt?format=html`)
      .then((markup) => {
        if (!active) return;
        // The server includes its own auto-print script; we print explicitly below.
        const clean = markup.replace(/<script>[\s\S]*?<\/script>/gi, '');
        setHtml(clean);
        writeReceipt(clean);
        if (autoPrint) {
          setTimeout(() => {
            if (!active) return;
            try {
              const frame = frameRef.current;
              if (frame && frame.contentWindow) {
                frame.contentWindow.focus();
                frame.contentWindow.print();
              }
            } catch {
              /* printing can be blocked in embedded browsers */
            }
          }, 350);
        }
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saleId, autoPrint]);

  return (
    <Modal
      open
      onClose={onClose}
      title="Sale receipt"
      subtitle={loading ? 'Preparing receipt…' : 'Receipt has been sent to the printer.'}
      size="sm"
      footer={
        <>
          {onNewSale && <button type="button" className="btn btn-ghost" onClick={onNewSale}>New sale</button>}
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
          <button type="button" className="btn btn-primary" onClick={print} disabled={!html}>
            <Printer size={16} /> Print again
          </button>
        </>
      }
    >
      <iframe ref={frameRef} title="Printable receipt" className="receipt-frame" />
      {loading && <div className="receipt-status"><Spinner label="Loading receipt…" /></div>}
      {!loading && !error && (
        <div className="receipt-status">
          The receipt was sent to the printer. If nothing printed, use “Print again”.
        </div>
      )}
      {error && (
        <div className="receipt-status error-text">
          <AlertCircle size={18} /> {error}
        </div>
      )}
    </Modal>
  );
}
