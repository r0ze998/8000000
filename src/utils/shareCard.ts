// 記録を、余白のある1枚の絵にする。端末の中だけで描き、祈りの言葉や願いは入れない
// 画面に出ている絵をそのまま写すので、アプリの中と同じ姿になる

/** 縦長の投稿にそのまま使える大きさ */
export const CARD = { width: 1080, height: 1350 } as const;
const PAPER = '#fbf8f0';
const INK = '#2b2622';
const PALE = '#7d7468';
const DISPLAY = '"Zen Antique Soft", "Hiragino Mincho ProN", "Yu Mincho", serif';
const BODY = '"Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif';
/** 外の CSS で決めている、SVG の見た目。別の絵として読むと失われるので写し取る */
const PAINTS = ['fill', 'stroke', 'stroke-width', 'opacity', 'stroke-linecap'] as const;

export interface CardText {
  title: string;
  /** 題の下に添える、日付や回数 */
  note: string;
}

export type CardArt =
  | { kind: 'ring'; svg: SVGSVGElement }
  | { kind: 'seal'; element: HTMLElement; hasName: boolean }
  | { kind: 'photo'; src: string };

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('絵を読み込めませんでした'));
    image.src = src;
  });

const toImage = (svg: SVGSVGElement, width: number, height: number) => {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = svg.querySelectorAll('*');
  copy.querySelectorAll<SVGElement>('*').forEach((node, i) => {
    const style = getComputedStyle(from[i] as Element);
    PAINTS.forEach(name => node.setAttribute(name, style.getPropertyValue(name)));
    // 選んだ輪の線と、言葉のある祈りの点は、本人が読むための印なので写さない
    if (node.matches('.chosen, .knot')) node.setAttribute('visibility', 'hidden');
    node.removeAttribute('class');
  });
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(height));
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`);
};

/** 縦書き。長音などの向きが変わる字は、寝かせる */
const writeDown = (context: CanvasRenderingContext2D, text: string, x: number, top: number, size: number) => {
  Array.from(text).forEach((char, i) => {
    const y = top + size * 1.08 * (i + 0.5);
    context.save();
    context.translate(x, y);
    if (/[ー〜～（）()「」\-A-Za-z0-9]/.test(char)) context.rotate(Math.PI / 2);
    context.fillText(char, 0, 0);
    context.restore();
  });
};

const drawRing = async (context: CanvasRenderingContext2D, svg: SVGSVGElement) => {
  // 輪の少ないうちは切り口が小さいので、大きさをそろえて見せる
  const bark = svg.querySelector<SVGGraphicsElement>('.bark')?.getBBox();
  const scale = 640 / Math.max(90, bark?.width ?? 200);
  const size = 200 * scale;
  const image = await toImage(svg, size, size);
  context.save();
  context.shadowColor = 'rgba(60, 40, 20, 0.28)';
  context.shadowBlur = 50;
  context.shadowOffsetY = 22;
  context.drawImage(image, CARD.width / 2 - size / 2, 520 - size / 2, size, size);
  context.restore();
};

const drawSeal = async (context: CanvasRenderingContext2D, element: HTMLElement, hasName: boolean) => {
  const box = element.getBoundingClientRect();
  const width = 560;
  const scale = width / box.width;
  const height = box.height * scale;
  const [left, top] = [CARD.width / 2 - width / 2, 130];
  context.save();
  context.shadowColor = 'rgba(60, 40, 20, 0.24)';
  context.shadowBlur = 44;
  context.shadowOffsetY = 18;
  context.fillStyle = '#fffcf4';
  context.fillRect(left, top, width, height);
  context.restore();
  const svg = element.querySelector('svg');
  if (svg) context.drawImage(await toImage(svg, width, height), left, top, width, height);
  const picture = element.querySelector('img');
  if (picture) {
    const at = picture.getBoundingClientRect();
    context.drawImage(picture, left + (at.left - box.left) * scale, top + (at.top - box.top) * scale, at.width * scale, at.height * scale);
  }
  // 名前、日付、朱印の文字は、画面と同じ場所に書く
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  element.querySelectorAll<HTMLElement>('.visit-seal-name > span, .visit-seal-date, .visit-seal-stamp').forEach(node => {
    const isStamp = node.classList.contains('visit-seal-stamp');
    if (!hasName && node.parentElement?.classList.contains('visit-seal-name')) return;
    const at = node.getBoundingClientRect();
    const [x, y] = [left + (at.left - box.left) * scale, top + (at.top - box.top) * scale];
    if (isStamp) {
      context.fillStyle = '#cf3a22';
      context.beginPath();
      context.roundRect(x, y, at.width * scale, at.height * scale, 10);
      context.fill();
    }
    const text = node.textContent ?? '';
    const size = parseFloat(getComputedStyle(node).fontSize) * scale;
    context.fillStyle = isStamp ? '#fffcf4' : '#231d28';
    context.font = `${size}px ${DISPLAY}`;
    const long = size * 1.08 * Array.from(text).length;
    writeDown(context, text, x + (at.width * scale) / 2, y + (at.height * scale - long) / 2, size);
  });
};

const drawPhoto = async (context: CanvasRenderingContext2D, src: string) => {
  const image = await loadImage(src);
  const width = 900;
  const height = (width * image.naturalHeight) / image.naturalWidth;
  const [left, top] = [(CARD.width - width) / 2, 170];
  context.save();
  context.shadowColor = 'rgba(60, 40, 20, 0.22)';
  context.shadowBlur = 40;
  context.shadowOffsetY = 16;
  context.fillStyle = '#fff';
  context.fillRect(left - 22, top - 22, width + 44, height + 44);
  context.restore();
  context.drawImage(image, left, top, width, height);
};

/** 描いた絵を JPEG で返す */
export const drawShareCard = async (art: CardArt, { title, note }: CardText): Promise<string> => {
  // 字の形が届く前に測ると、置く場所がずれる
  const written = art.kind === 'seal' ? (art.element.textContent ?? '') : '';
  await Promise.all([
    document.fonts.load(`60px ${DISPLAY}`, `${title}${written}8000000`),
    document.fonts.load(`30px ${BODY}`, note)
  ]).catch(() => undefined);
  const canvas = document.createElement('canvas');
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('絵を描けませんでした');
  context.fillStyle = PAPER;
  context.fillRect(0, 0, CARD.width, CARD.height);

  if (art.kind === 'ring') await drawRing(context, art.svg);
  else if (art.kind === 'seal') await drawSeal(context, art.element, art.hasName);
  else await drawPhoto(context, art.src);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = INK;
  let size = 58;
  context.font = `${size}px ${DISPLAY}`;
  while (size > 30 && context.measureText(title).width > CARD.width - 160) {
    size -= 2;
    context.font = `${size}px ${DISPLAY}`;
  }
  context.fillText(title, CARD.width / 2, 1050);
  context.fillStyle = PALE;
  context.font = `30px ${BODY}`;
  context.fillText(note, CARD.width / 2, 1122);

  context.textAlign = 'right';
  context.font = `26px ${DISPLAY}`;
  context.fillText('8000000', CARD.width - 64, CARD.height - 62);
  return canvas.toDataURL('image/jpeg', 0.93);
};
