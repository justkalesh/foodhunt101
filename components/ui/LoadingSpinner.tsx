import React from 'react';

const many = (n: number, make: (i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => make(i));

/** Grey shapes in the place of stalls that are still loading */
export const StallSkeletons: React.FC<{ n?: number }> = ({ n = 8 }) => (
  <>{many(n, i => <div className="stall" key={i} aria-hidden="true"><i className="sk face" /><i className="sk" style={{ width: '70%', height: 24, marginTop: 12 }} /><i className="sk" style={{ width: '45%' }} /><i className="sk" style={{ width: '60%' }} /></div>)}</>
);

export const RowSkeletons: React.FC<{ n?: number }> = ({ n = 5 }) => (
  <div aria-hidden="true">{many(n, i => <div className="skrow" key={i}><i className="sk" style={{ width: `${62 - (i % 3) * 12}%`, height: 24 }} /><i className="sk" style={{ width: '38%' }} /></div>)}</div>
);

/** Chats still loading, in the inbox list */
export const ChatSkeletons: React.FC<{ n?: number }> = ({ n = 6 }) => (
  <div aria-hidden="true">{many(n, i => (
    <div className="who pics" key={i}>
      <i className="sk" style={{ width: 44, height: 44, margin: 0 }} />
      <span><i className="sk" style={{ width: `${58 - (i % 3) * 10}%`, height: 20, marginTop: 2 }} /><i className="sk" style={{ width: `${88 - (i % 2) * 18}%`, height: 14, marginTop: 8 }} /></span>
      <i className="sk" style={{ width: 38, height: 12, marginTop: 6 }} />
    </div>
  ))}</div>
);

/** Messages still loading: bubbles from both sides */
export const MessageSkeletons: React.FC = () => (
  <>{[[52, 48], [36, 48, 'me'], [64, 72], [44, 48, 'me'], [30, 48]].map(([width, height, me], i) => (
    <i className="sk" key={i} aria-hidden="true" style={{ flex: 'none', alignSelf: me ? 'flex-end' : 'flex-start', width: `${width}%`, height, margin: 0 }} />
  ))}</>
);

/** The inbox while its page file loads, in the same layout so nothing jumps */
export const InboxLoading: React.FC = () => (
  <div className="chat" data-open={false}>
    <div className="people">
      <header>
        <h1 className="mid">Inbox</h1>
        <p className="vh" role="status">Opening your inbox…</p>
        <div className="field" aria-hidden="true"><i className="sk" style={{ width: '70%', margin: 0 }} /><i className="sk" style={{ height: 48, margin: 0 }} /></div>
      </header>
      <ChatSkeletons />
    </div>
    <section className="thread" />
  </div>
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
