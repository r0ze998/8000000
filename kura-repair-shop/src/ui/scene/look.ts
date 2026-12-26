/** 工程ごとの道具の持ち替え。画面の札と、台の上の模型の両方が使う */
import type { Kind, StepId, ToolId } from '../../engine';
import type { Key } from '../i18n';

/** 工程に合う実物。名前は i18n の札と揃える */
export type Look = ToolId | 'press' | 'rust' | 'coat' | 'paste' | 'coal' | 'tai';
export function lookOf(id: ToolId, step?: StepId | null): Look {
  if (id === 'brush') return step === 'press' ? 'press' : step === 'rust' ? 'rust' : 'brush'; if (id === 'fude') return step === 'coat' ? 'coat' : step === 'lining' ? 'paste' : 'fude'; if (id === 'stone') return step === 'polish' ? 'coal' : step === 'migaki' ? 'tai' : 'stone'; return id;
}
/** 道具の名前。持ち替えた実物の名で呼ぶ */
export const toolKey = (id: ToolId, step?: StepId | null, kind?: Kind): Key => { if (id === 'cloth' && step === 'toku') return kind === 'lacquer' ? 'l_oil' : 'l_yu'; if (id === 'cloth' && step === 'urushi') return 'l_wipe'; if (id === 'cloth' && step === 'care') return 'l_shine'; if (step === 'katame' && id === 'fude') return 'l_soak'; const l = lookOf(id, step); return l === 'press' || l === 'rust' || l === 'coat' || l === 'paste' || l === 'coal' || l === 'tai' ? `l_${l}` : l; };
