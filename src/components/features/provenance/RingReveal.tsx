import React from 'react';
import { PrayerRecord, TreeId } from '../../../types';
import { RingDisc } from './TreeRings';
import './RingReveal.css';

/** はじめの木に、1本目の年輪が刻まれたことを見せる。一度きり */
const RingReveal: React.FC<{ id: TreeId; prayers: PrayerRecord[] }> = ({ id, prayers }) => (
  <div className="ring-reveal">
    <div>
      <RingDisc id={id} prayers={prayers} selected={prayers.length - 1} />
    </div>
    <h2>1本目の年輪が、刻まれました</h2>
    <p>祈るたび、外へひとつずつ重なっていきます</p>
  </div>
);

export default RingReveal;
