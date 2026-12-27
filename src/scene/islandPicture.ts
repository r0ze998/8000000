import { Avatar, PartId, Season, Sky } from '../types';
import { SharedIsland } from '../utils/islandLink';
import { createAvatar } from './avatar';
import { AVATAR_SCALE } from './avatarWalk';
import { paintSky } from './photo';
import { Stage } from './stage';
import { lightIsland, openIsland } from './widgetArt';

export const ISLAND_PICTURE = { width: 960, height: 760 } as const;

/** 目は島の右手前にある。手前の3マスが空いている、いちばん社に近い所へ立たせる */
const findSpot = (radius: number, ground: Map<string, PartId>) => {
  const isLow = (x: number, y: number) => /^(path|gravel|moss|stepping)/.test(ground.get(`${x},${y}`) ?? 'path') && !(x === 0 && y === 0);
  let best = { x: radius, y: radius };
  let least = Infinity;
  for (let x = -radius; x <= radius; x += 1) {
    for (let y = -radius; y <= radius; y += 1) {
      if (!isLow(x, y)) continue;
      const hidden = [[1, 0], [0, 1], [1, 1]].filter(([dx, dy]) => !isLow(x + (dx as number), y + (dy as number))).length;
      const score = hidden * 6 + Math.hypot(x, y - 1.4) + (y < 1 ? 2 : 0);
      if (score < least) [least, best] = [score, { x, y }];
    }
  }
  return best;
};

const stand = (stage: Stage, avatar: Avatar, radius: number, ground: Map<string, PartId>) => {
  const { root } = createAvatar(stage, avatar);
  const { x, y } = findSpot(radius, ground);
  root.scale.setScalar(AVATAR_SCALE);
  root.position.set(x, 0.03, y);
  root.rotation.y = Math.atan2(9, 13);
  stage.root.add(root);
};

/** 人に見せる島の絵。リンクを開いた相手に見えるものと、同じ物だけを写す */
export const renderIslandPicture = async ({ radius, placed, avatar }: SharedIsland, sky: Sky, season: Season): Promise<string> => {
  const { width, height } = ISLAND_PICTURE;
  // 島のまわりに空を残す
  const [w, h] = [Math.round(width * 0.94), Math.round(height * 0.94)];
  await new Promise(resolve => setTimeout(resolve, 60));
  const { stage, camera, ground } = openIsland(placed, radius, season, w, h);
  try {
    if (avatar) stand(stage, avatar, radius, ground);
    lightIsland(stage, sky, season);
    stage.renderer.render(stage.scene, camera);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    paintSky(context, sky, 1, width, height);
    context.drawImage(stage.renderer.domElement, (width - w) / 2, (height - h) / 2);
    return canvas.toDataURL('image/jpeg', 0.93);
  } finally {
    stage.dispose();
  }
};
