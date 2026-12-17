import React from 'react';
import Base from './ui/ConfirmationModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
}

/** Same dialog as ui/ConfirmationModal, but closes itself after confirming. */
const ConfirmationModal: React.FC<Props> = ({ onConfirm, onClose, isDestructive = false, ...rest }) => (
  <Base {...rest} onClose={onClose} onConfirm={() => { onConfirm(); onClose(); }} variant={isDestructive ? 'danger' : 'default'} />
);

export default ConfirmationModal;
