import React from 'react';

const many = (n: number, make: (i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => make(i));

/** Grey shapes in the place of stalls that are still loading */
export const StallSkeletons: React.FC<{ n?: number }> = ({ n = 8 }) => (
  <>{many(n, i => <div className="stall" key={i} aria-hidden="true"><i className="sk face" /><i className="sk" style={{ width: '70%', height: 24, marginTop: 12 }} /><i className="sk" style={{ width: '45%' }} /><i className="sk" style={{ width: '60%' }} /></div>)}</>
);

export const RowSkeletons: React.FC<{ n?: number }> = ({ n = 5 }) => (
  <div aria-hidden="true">{many(n, i => <div className="skrow" key={i}><i className="sk" style={{ width: `${62 - (i % 3) * 12}%`, height: 24 }} /><i className="sk" style={{ width: '38%' }} /></div>)}</div>
);

interface Props { message?: string; title?: string; kind?: 'stalls' | 'rows' }

/** Whole page still loading: the coloured header straight away, shapes for the rest */
export const PageLoading: React.FC<Props> = ({ message = 'Loading…', title, kind = 'rows' }) => (
  <>
    <header className="zone"><div className="band pad">{title ? <h1 className="big">{title}</h1> : <i className="sk on-zone" style={{ width: 'min(60%, 420px)', height: 54 }} />}</div></header>
    <div className="pad skpage">
      <p className="vh" role="status">{message}</p>
      {kind === 'stalls' ? <div className="stalls"><StallSkeletons /></div> : <RowSkeletons />}
    </div>
  </>
);

export default PageLoading;
