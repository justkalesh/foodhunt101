import React from 'react';

/** Split layout for sign-in pages: a big line on the left, the form on the right. */
const Gate: React.FC<{ line: string; text: string; children: React.ReactNode }> = ({ line, text, children }) => (
  <div className="gate">
    <div className="poster pad">
      <p className="giant" style={{ fontWeight: 800 }} aria-hidden="true">{line}</p>
      <p>{text}</p>
    </div>
    <div className="pad" style={{ display: 'grid' }}>{children}</div>
  </div>
);

export default Gate;
