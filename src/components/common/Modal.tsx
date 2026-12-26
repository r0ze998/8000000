import React, { useEffect, useRef } from 'react';
import Icon from './Icon';
import './Modal.css';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** 画面の上に重ねる小窓。Esc と背景を押す操作でも閉じる */
const Modal: React.FC<ModalProps> = ({ title, onClose, children }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-label={title}
      onCancel={event => {
        event.preventDefault();
        // 上に重ねた小窓を閉じたときは、下の小窓を残す
        if (event.target === event.currentTarget) onClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-body">
        <button type="button" className="modal-close" aria-label="閉じる" onClick={onClose}>
          <Icon name="close" />
        </button>
        {children}
      </div>
    </dialog>
  );
};

export default Modal;
