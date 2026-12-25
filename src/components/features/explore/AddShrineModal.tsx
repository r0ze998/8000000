import React, { useState } from 'react';
import { Shrine } from '../../../types';
import { UserLocation } from '../../../utils/geoUtils';
import Modal from '../../common/Modal';

interface AddShrineModalProps {
  location: UserLocation;
  onAdd: (shrine: Shrine) => void;
  onClose: () => void;
}

/** 一覧にない近所の神社を、今いる場所で加える */
const AddShrineModal: React.FC<AddShrineModalProps> = ({ location, onAdd, onClose }) => {
  const [name, setName] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onAdd({
      id: `custom_${Date.now()}`,
      name: trimmed,
      location: { lat: location.lat, lng: location.lng, address: '自分で加えた神社' },
      isCustom: true
    });
  };

  return (
    <Modal title="神社を加える" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <h2>神社を加える</h2>
        <p>今いる場所に印をつけます。この端末の中だけに保存されます。</p>
        <label htmlFor="new-shrine-name">神社の名前</label>
        <input
          id="new-shrine-name"
          className="text-input"
          value={name}
          maxLength={20}
          autoComplete="off"
          onChange={event => setName(event.target.value)}
        />
        <button type="submit" className="button button-primary" disabled={!name.trim()}>
          加える
        </button>
      </form>
    </Modal>
  );
};

export default AddShrineModal;
