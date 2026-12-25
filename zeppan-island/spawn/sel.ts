/** CSS の選択子を、右から照合できる形にほどく。組み立て時と実行時の両方で使う */
export interface Part { tag?: string; cls: string[]; attrs: [string, string | null][]; not: Part[]; pseudo: string[]; rel?: ' ' | '>' | '+' | '~' }
export interface Sel { parts: Part[]; el: '' | 'before' | 'after'; spec: number }

function part(src: string): { p: Part; el: Sel['el']; spec: number } {
  const p: Part = { cls: [], attrs: [], not: [], pseudo: [] };
  let el: Sel['el'] = '', spec = 0, s = src;
  while (s) {
    let m: RegExpExecArray | null;
    if ((m = /^::?(before|after)/.exec(s))) { el = m[1] as Sel['el']; spec += 1; }
    else if ((m = /^::[a-z-]+/.exec(s))) p.pseudo.push('never');
    else if ((m = /^:not\(([^)]*\)?)\)/.exec(s))) { const q = part(m[1]!); p.not.push(q.p); spec += q.spec; }
    else if ((m = /^:([a-z-]+(?:\([^)]*\))?)/.exec(s))) { p.pseudo.push(m[1]!); spec += 100; }
    else if ((m = /^\.([\w-]+)/.exec(s))) { p.cls.push(m[1]!); spec += 100; }
    else if ((m = /^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/.exec(s))) { p.attrs.push([m[1]!, m[2] ?? null]); spec += 100; }
    else if ((m = /^#([\w-]+)/.exec(s))) { p.attrs.push(['id', m[1]!]); spec += 10000; }
    else if ((m = /^\*/.exec(s))) { /* すべてに当たる */ }
    else if ((m = /^[a-zA-Z][\w-]*/.exec(s))) { p.tag = m[0].toLowerCase(); spec += 1; }
    else throw new Error('選択子を読めない: ' + src);
    s = s.slice(m[0].length);
  }
  return { p, el, spec };
}
export function parse(src: string): Sel {
  const toks = src.trim().replace(/\s*([>+~])\s*(?![^()]*\))/g, ' $1 ').split(/\s+/);
  const parts: Part[] = []; let rel: Part['rel'] = ' ', spec = 0, el: Sel['el'] = '';
  for (const t of toks) {
    if (t === '>' || t === '+' || t === '~') { rel = t; continue; }
    const q = part(t); if (parts.length) q.p.rel = rel; parts.push(q.p); spec += q.spec; el = q.el; rel = ' ';
  }
  return { parts, el, spec };
}
