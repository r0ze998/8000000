import { cleanAvatar, DEFAULT_AVATAR, HAIRS, KINDS, parseAvatarPicture, toAvatarPicture } from './avatar';

test('絵の番号から、同じ姿へ戻せる', () => {
  KINDS.forEach(({ id: kind }) =>
    HAIRS.forEach(({ id: hair }) => {
      const avatar = { ...DEFAULT_AVATAR, kind, hair, wear: { mask: 'fox-mask', hand: 'paper-umbrella' } as const, isMasked: true };
      expect(parseAvatarPicture(toAvatarPicture(avatar, 'body'))).toEqual({ avatar, part: 'body' });
    })
  );
  expect(parseAvatarPicture(toAvatarPicture(DEFAULT_AVATAR))).toEqual({ avatar: DEFAULT_AVATAR, part: 'head' });
  expect(parseAvatarPicture('sakura-1')).toBeNull();
  expect(parseAvatarPicture('avatar-head-person_a')).toBeNull();
});

test('読めない欄だけを、はじめの姿で補う', () => {
  expect(cleanAvatar(null)).toBeNull();
  expect(cleanAvatar(undefined)).toBeNull();
  expect(cleanAvatar({ kind: 'cat', hair: 'bun', robe: 'gacha', extra: 1 })).toEqual({ ...DEFAULT_AVATAR, kind: 'cat', hair: 'bun' });
  // 着ける所の違う装いと、知らない装いは落とす
  expect(cleanAvatar({ wear: { head: 'beret', mask: 'beret', back: 'jetpack' } })).toEqual({ ...DEFAULT_AVATAR, wear: { head: 'beret' } });
});
