import { cleanAvatar, DEFAULT_AVATAR, FACES, HAIRS, parseAvatarPicture, toAvatarPicture } from './avatar';

test('絵の番号から、同じ姿へ戻せる', () => {
  HAIRS.forEach(({ id: hair }) =>
    FACES.forEach(({ id: face }) => {
      const avatar = { ...DEFAULT_AVATAR, hair, face };
      expect(parseAvatarPicture(toAvatarPicture(avatar, 'body'))).toEqual({ avatar, part: 'body' });
    })
  );
  expect(parseAvatarPicture('sakura-1')).toBeNull();
  expect(parseAvatarPicture('avatar-head-short-black')).toBeNull();
});

test('読めない欄だけを、はじめの姿で補う', () => {
  expect(cleanAvatar(null)).toBeNull();
  expect(cleanAvatar(undefined)).toBeNull();
  expect(cleanAvatar({ hair: 'bun', robe: 'gacha', extra: 1 })).toEqual({ ...DEFAULT_AVATAR, hair: 'bun' });
});
