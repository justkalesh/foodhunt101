import React, { useId } from 'react';
import Picker, { Option } from './Picker';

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

export const Choice: React.FC<Common & { options: readonly Option[]; value?: string | number } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'value'>> = ({ label, hint, id, ...input }) => {
  const auto = useId();
  return (
    <div className="field">
      <label htmlFor={id || auto}>{label}</label>
      <Picker id={id || auto} title={label} {...input} />
      {hint && <p className="soft">{hint}</p>}
    </div>
  );
};
