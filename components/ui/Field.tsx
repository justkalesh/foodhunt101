import React, { useId } from 'react';

type Common = { label: React.ReactNode; hint?: string };

export const Field: React.FC<Common & React.InputHTMLAttributes<HTMLInputElement>> = ({ label, hint, id, ...input }) => {
  const auto = useId();
  return (
    <div className="field">
      <label htmlFor={id || auto}>{label}</label>
      <input id={id || auto} {...input} />
      {hint && <p className="soft">{hint}</p>}
    </div>
  );
};

export const Area: React.FC<Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ label, hint, id, ...input }) => {
  const auto = useId();
  return (
    <div className="field">
      <label htmlFor={id || auto}>{label}</label>
      <textarea id={id || auto} rows={3} {...input} />
      {hint && <p className="soft">{hint}</p>}
    </div>
  );
};

export const Choice: React.FC<Common & { options: (string | number | [string, string])[] } & React.SelectHTMLAttributes<HTMLSelectElement>> = ({ label, hint, id, options, ...input }) => {
  const auto = useId();
  return (
    <div className="field">
      <label htmlFor={id || auto}>{label}</label>
      <select id={id || auto} {...input}>
        {options.map(o => {
          const [value, text] = Array.isArray(o) ? o : [String(o), String(o)];
          return <option key={value} value={value}>{text}</option>;
        })}
      </select>
      {hint && <p className="soft">{hint}</p>}
    </div>
  );
};
