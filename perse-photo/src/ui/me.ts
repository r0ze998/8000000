// いま自分が座っている席と、みんなの呼び名

import { PEOPLE, WHO, type Who } from '../engine';

export const my: { who: Who; names: Record<Who, string> } = { who: 'ki', names: Object.fromEntries(WHO.map((w) => [w, PEOPLE[w].name])) as Record<Who, string> };
export const nameOf = (w: Who) => (w === my.who ? 'あなた' : my.names[w]);
/** 写真に写ったものの呼び名。人なら席の名前にする */
export const called = (c: { id: string; name: string }) => (c.id in PEOPLE ? nameOf(c.id as Who) : c.name);
export const resetNames = () => { my.who = 'ki'; for (const w of WHO) my.names[w] = PEOPLE[w].name; };
/** 名前は人が打ったもの。HTML に混ぜる前に必ず通す */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
