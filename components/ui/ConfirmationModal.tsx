import React from 'react';
import Modal from './Modal';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'default';
  isLoading?: boolean;
  /** Shown instead of the question once the action has finished */
  resultMessage?: string;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen, onClose, onConfirm, title = 'Are you sure?', message, confirmText = 'Yes', cancelText = 'Cancel',
  variant = 'danger', isLoading = false, resultMessage,
}) => {
  if (!isOpen) return null;
  if (resultMessage) {
    return (
      <Modal title="Done" onClose={onClose}>
        <p role="status">{resultMessage}</p>
        <button className="btn wide" onClick={onClose} autoFocus>Close</button>
      </Modal>
    );
  }
  return (
    <Modal title={title} onClose={onClose} locked={isLoading}>
      <p>{message}</p>
      <div className="two">
        <button className="btn line" onClick={onClose} disabled={isLoading}>{cancelText}</button>
        <button className={`btn ${variant === 'danger' ? 'bad' : ''}`} onClick={onConfirm} disabled={isLoading} autoFocus>
          {isLoading ? 'Working…' : confirmText}
        </button>
      </div>
    </Modal>
  );
};

export default ConfirmationModal;
