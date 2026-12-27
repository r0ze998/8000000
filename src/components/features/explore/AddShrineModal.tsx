import React, { useEffect, useRef, useState } from 'react';
import { findHostAt } from '../../../constants/innerShrines';
import { Shrine } from '../../../types';
import { UserLocation } from '../../../utils/geoUtils';
import { fetchMarks, judgePlace, Verdict } from '../../../utils/marks';
import Modal from '../../common/Modal';

interface AddShrineModalProps {
  location: UserLocation;
  /** 地図に載っている神社と、もう加えた神社。同じ神社を2つ作らないために使う */
  shrines: Shrine[];
  onAdd: (shrine: Shrine) => void;
  /** もう地図にあった神社を開く */
  onOpen: (shrine: Shrine) => void;
  onClose: () => void;
}

/** 一覧にない近所の神社を、今いる場所で加える。地図に神社の印があれば、ほかの神社と同じように授かれる */
const AddShrineModal: React.FC<AddShrineModalProps> = ({ location, shrines, onAdd, onOpen, onClose }) => {
  const [name, setName] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [verdict, setVerdict] = useState<Exclude<Verdict, { kind: 'found' }> | null>(null);
  const isOpenRef = useRef(true);
  useEffect(() => {
    isOpenRef.current = true;
    return () => {
      isOpenRef.current = false;
    };
  }, []);

  const trimmed = name.trim();
  const add = ({ lat, lng }: { lat: number; lng: number }, check: Shrine['check']) => {
    const hostId = findHostAt({ lat, lng }, shrines);
    onAdd({
      id: `custom_${Date.now()}`,
      name: trimmed,
      location: { lat, lng, address: '自分で加えた神社' },
      isCustom: true,
      check,
      ...(hostId && { hostId })
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmed || isChecking) return;
    setIsChecking(true);
    const result = judgePlace(location, await fetchMarks(location), shrines);
    // 確かめている間に閉じたら、加えない
    if (!isOpenRef.current) return;
    setIsChecking(false);
    if (result.kind === 'found') add(result.mark, 'found');
    else setVerdict(result);
  };

  return (
    <Modal title="神社を加える" onClose={onClose}>
      {!verdict ? (
        <form className="modal-form" onSubmit={handleSubmit}>
          <h2>神社を加える</h2>
          <p>今いる場所に、神社の印があるかを国土地理院の地図で確かめます。加えた神社は、この端末の中だけに保存されます。</p>
          <label htmlFor="new-shrine-name">神社の名前</label>
          <input
            id="new-shrine-name"
            className="text-input"
            value={name}
            maxLength={20}
            autoComplete="off"
            disabled={isChecking}
            onChange={event => setName(event.target.value)}
          />
          <button type="submit" className="button button-primary" disabled={!trimmed || isChecking}>
            {isChecking ? '地図で確かめています…' : '加える'}
          </button>
        </form>
      ) : (
        <div className="modal-form" role="status">
          {verdict.kind === 'known' ? (
            <>
              <h2>もう地図にあります</h2>
              <p>ここには「{verdict.shrine.name}」があります。こちらから参拝を記録できます。</p>
              <button type="button" className="button button-primary" onClick={() => onOpen(verdict.shrine)}>
                「{verdict.shrine.name}」を開く
              </button>
              <button type="button" className="button button-plain" onClick={() => add(location, 'none')}>
                別の神社として、記録だけ残す
              </button>
            </>
          ) : verdict.kind === 'none' ? (
            <>
              <h2>地図に印がありません</h2>
              <p>この近くに、神社の印が見つかりませんでした。小さな社は、地図に載っていないことがあります。</p>
              <p>参拝帳に記録を残せますが、部品は授からず、境内も広がりません。地図に印が載ったら、次の参拝から授かれます。</p>
              <button type="button" className="button button-primary" onClick={() => add(location, 'none')}>
                記録だけ残す
              </button>
            </>
          ) : (
            <>
              <h2>いまは確かめられません</h2>
              <p>地図を読み込めませんでした。先に加えて、参拝を記録できます。</p>
              <p>電波のある所でこの地図を開くと、あらためて確かめます。印があれば、そのときに授かります。</p>
              <button type="button" className="button button-primary" onClick={() => add(location, 'waiting')}>
                先に加える
              </button>
            </>
          )}
        </div>
      )}
    </Modal>
  );
};

export default AddShrineModal;
