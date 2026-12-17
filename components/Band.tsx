import React from 'react';

/** The coloured strip at the top of a page. Its colour comes from the area set in App. */
const Band: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <header className="zone"><div className={`band pad ${className}`}>{children}</div></header>
);

/** Plain reading page: big title, then text. */
export const Reading: React.FC<{ title: string; lead?: string; children: React.ReactNode }> = ({ title, lead, children }) => (
  <>
    <Band className="middle"><h1 className="big">{title}</h1>{lead && <p className="lead">{lead}</p>}</Band>
    <div className="pad read middle">{children}</div>
  </>
);

export default Band;
