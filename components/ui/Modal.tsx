import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Wider box for long forms */
  wide?: boolean;
  /** Sits in the bottom-right corner on desktop (FoodieBot) */
  corner?: boolean;
  /** Skip the padded body wrapper */
  bare?: boolean;
  /** Extra control beside the close button */
  action?: React.ReactNode;
  /** Can't be closed while something is being saved */
  locked?: boolean;
}

const stack: symbol[] = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])';

const Modal: React.FC<ModalProps> = ({ title, onClose, children, wide, corner, bare, action, locked }) => {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = useRef(onClose);
  close.current = locked ? () => {} : onClose;

  useEffect(() => {
    const me = Symbol();
    stack.push(me);
    const before = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    if (!box.current?.contains(document.activeElement)) box.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab' || !box.current) return;
      const items = Array.from<HTMLElement>(box.current.querySelectorAll(FOCUSABLE)).filter(el => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || at === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(me), 1);
      if (!stack.length) document.body.style.overflow = '';
      before?.focus?.();
    };
  }, []);

  return createPortal(
    <div className={`veil ${corner ? 'corner' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) close.current(); }}>
      <div ref={box} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} style={{ outline: 0 }}>
        <div className="dhead">
          <h2 className={corner ? 'small' : 'mid'} id={titleId} style={{ flex: 1 }}>{title}</h2>
          {action}
          <button type="button" className="iconbtn" onClick={() => close.current()} aria-label="Close"><X /></button>
        </div>
        {bare ? children : <div className="mbody">{children}</div>}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
