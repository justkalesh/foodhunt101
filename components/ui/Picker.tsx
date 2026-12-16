import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export type Option = string | number | [string, string];
const pair = (o: Option): [string, string] => Array.isArray(o) ? o : [String(o), String(o)];

interface Props extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'value'> {
  options: readonly Option[];
  value?: string | number;
  title?: React.ReactNode;
}

/**
 * Dropdown in the app's own style: a list under the button, or a bottom sheet on phones.
 * A hidden native select still holds the value, so forms, "required" and onChange work as usual.
 */
const Picker: React.FC<Props> = ({ options, value, id, title, disabled, ...select }) => {
  const list = options.map(pair);
  const current = Math.max(0, list.findIndex(([v]) => v === String(value ?? '')));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(current);
  const [spot, setSpot] = useState<React.CSSProperties>({});
  const button = useRef<HTMLButtonElement>(null);
  const native = useRef<HTMLSelectElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();

  const show = () => { if (!disabled) { setActive(current); setOpen(true); } };
  const choose = (i: number) => {
    setOpen(false);
    button.current?.focus();
    if (!native.current || i === current) return;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(native.current, list[i][0]);
    native.current.dispatchEvent(new Event('change', { bubbles: true }));
  };

  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const b = button.current.getBoundingClientRect();
    const below = window.innerHeight - b.bottom - 12, up = below < 220 && b.top > below;
    setSpot({ left: b.left, minWidth: b.width, maxHeight: Math.min(380, up ? b.top - 12 : below), ...(up ? { bottom: window.innerHeight - b.top + 4 } : { top: b.bottom + 4 }) });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('scroll', away, true);
    window.addEventListener('resize', away);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('scroll', away, true); window.removeEventListener('resize', away); };
  }, [open]);

  useEffect(() => { if (open) (menu.current?.children[active] as HTMLElement)?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); }
      return;
    }
    const go: Record<string, number> = { ArrowDown: Math.min(active + 1, list.length - 1), ArrowUp: Math.max(active - 1, 0), Home: 0, End: list.length - 1 };
    if (e.key in go) { e.preventDefault(); setActive(go[e.key]); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
    else if (e.key === 'Tab') setOpen(false);
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 800 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const hit = list.findIndex(([, name]) => name.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
    }
  };

  return (
    <div className="picker">
      <button
        ref={button} id={id} type="button" className="pick" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined} aria-label={select['aria-label']} disabled={disabled}
        onClick={() => open ? setOpen(false) : show()} onKeyDown={onKey}
      >
        <span className="cut">{list[current]?.[1]}</span><ChevronDown aria-hidden="true" />
      </button>
      <select ref={native} className="ghost" tabIndex={-1} aria-hidden="true" value={value} disabled={disabled} {...select} aria-label={undefined}>
        {list.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
      </select>
      {open && createPortal(
        <div className="sheet" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="sheetbox" style={spot}>
            {title && <p className="sheettitle">{title}</p>}
            <ul ref={menu} id={listId} role="listbox">
              {list.map(([v, name], i) => (
                <li key={v} id={`${listId}-${i}`} role="option" aria-selected={i === current} className={i === active ? 'on' : ''}
                  onMouseMove={() => setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}>
                  {name}{i === current && <Check aria-hidden="true" />}
                </li>
              ))}
            </ul>
          </div>
        </div>, document.body)}
    </div>
  );
};

export default Picker;
