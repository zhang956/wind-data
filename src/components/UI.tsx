import { useEffect, useRef, type ReactNode } from 'react';
import { X, Inbox, LoaderCircle } from 'lucide-react';

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge ${tone}`}><i />{children}</span>;
}
export function Demo({ source }: { source: string }) {
  return source === 'demo' ? <span className="demo-tag">演示</span> : <span className="manual-tag">人工记录</span>;
}
export function Empty({ title = '暂无记录', children }: { title?: string; children?: ReactNode }) {
  return <div className="empty"><Inbox size={30} strokeWidth={1.3} /><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}
export function Busy() { return <LoaderCircle size={16} className="spin" />; }

export function Modal({ title, subtitle, children, onClose, wide = false }: {
  title: string; subtitle?: string; children: ReactNode; onClose: () => void; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { dialog.close(); document.body.style.overflow = overflow; };
  }, []);
  return <dialog ref={ref} className={`modal ${wide ? 'wide' : ''}`} aria-label={title}
    onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose(); } }}>
    <div className="modal-header"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-button" aria-label="关闭" onClick={onClose}><X size={20} /></button></div>
    <div className="modal-body">{children}</div>
  </dialog>;
}
