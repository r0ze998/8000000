import React from 'react';
import { getNextTreeStage, getStageLabel, parseTree } from '../../../constants/trees';
import { GameState, TreeId } from '../../../types';
import { findTreePrayers, getTreeLabel, hasGrownOn, listTrees } from '../../../utils/shrineGame';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import './TreePicker.css';

interface TreePickerProps {
  state: GameState;
  now: number;
  selected: TreeId | null;
  /** いま植えると育つ木の見本。今日の1本がもう育っていれば null で、植えられない */
  sample: TreeId | null;
  onSelect: (id: TreeId | null) => void;
  onClose: () => void;
}

/** 祈る木を選ぶ。新しく植えるか、持っている木を育てるか */
const TreePicker: React.FC<TreePickerProps> = ({ state, now, selected, sample, onSelect, onClose }) => {
  const describe = (id: TreeId) => {
    if (hasGrownOn(state, id, now)) return '今日はもう育ちました';
    const look = parseTree(id);
    const next = look && getNextTreeStage(look.growth);
    if (next) return `あと${next.growth - look.growth}日で${getStageLabel(next, look.species)}`;
    return `祈り ${findTreePrayers(state, id).length}回`;
  };

  return (
    <Modal title="祈る木を選ぶ" onClose={onClose}>
      <div className="tree-picker">
        <h2>どの木に祈りますか</h2>
        {sample ? (
          <button type="button" className="tree-picker-new" aria-pressed={selected === null} onClick={() => onSelect(null)}>
            <PartThumb id={sample} size={64} />
            <span>
              <b>新しく植える</b>
              若木から、育てはじめます
            </span>
          </button>
        ) : (
          <p className="tree-picker-done">木が育つのは、1日に1本です。今日の祈りは、選んだ木の年輪に残ります。</p>
        )}
        <ul>
          {listTrees(state).map(id => (
            <li key={id}>
              <button type="button" aria-pressed={selected === id} onClick={() => onSelect(id)}>
                <PartThumb id={id} size={88} />
                <b>{getTreeLabel(state, id)}</b>
                <small>{describe(id)}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
};

export default TreePicker;
