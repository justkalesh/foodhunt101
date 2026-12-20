import React from 'react';

/**
 * The badge shown next to the name of a student who has confirmed their LPU email.
 * Without a size it scales with the text around it. Put it inside a `.named` element
 * so it sits centred beside the name, and never gets cut off with it.
 */
const VerifiedBadge: React.FC<{ size?: number; label?: string }> = ({ size, label = 'Verified LPU student' }) => (
  <svg className="vbadge" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={label}>
    <title>{label}</title>
    <path fill="#ffcf33" stroke="#16245c" strokeWidth="1.5" d="M12 1.500l2.800 2.100 3.500-.200 1 3.400 2.900 1.900L21 12l1.200 3.300-2.900 1.900-1 3.400-3.500-.200L12 22.500l-2.800-2.100-3.500.200-1-3.400-2.900-1.900L3 12 1.800 8.700l2.900-1.900 1-3.400 3.500.200z" />
    <path fill="none" stroke="#16245c" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" d="M7.800 12.300l2.900 2.900 5.600-6" />
  </svg>
);

export default VerifiedBadge;
