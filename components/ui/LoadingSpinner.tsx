import React from 'react';

export const PageLoading: React.FC<{ message?: string }> = ({ message = 'Loading…' }) => (
  <div className="loading" role="status"><i aria-hidden="true" />{message}</div>
);

export default PageLoading;
