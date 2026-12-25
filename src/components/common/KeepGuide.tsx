import React from 'react';
import Icon from './Icon';
import './KeepGuide.css';

/** iPhone と iPad で、ホーム画面に加える手順 */
const KeepGuide: React.FC = () => (
  <ol className="keep-guide">
    <li>
      <span>
        Safariで開き、共有ボタン
        <Icon name="share" size={20} />
        を押す
      </span>
    </li>
    <li><span>「ホーム画面に追加」を選ぶ</span></li>
    <li><span>ホーム画面にできた印から開く</span></li>
  </ol>
);

export default KeepGuide;
