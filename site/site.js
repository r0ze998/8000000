// 紹介ページの動き。文の位置に合わせて島と空を替え、季節のものを降らせる

(() => {
  const root = document.documentElement;
  const stage = document.querySelector('.stage');
  const islands = [...document.querySelectorAll('.island img')];
  const scenes = [...document.querySelectorAll('.scene')];
  const marks = [...document.querySelectorAll('.track i')];
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)');

  /** 場面ごとに降らせるもの。アプリの季節の漂いと同じ色 */
  const PETAL = { kind: 'petal', colors: ['#fbc4d2', '#ffe4eb', '#f7aebf'], count: 26, fall: 26, sway: 26, size: 5 };
  const FALLS = {
    spring: PETAL,
    summer: { kind: 'round', colors: ['#ffffff', '#fff6c8'], count: 14, fall: 7, sway: 14, size: 2.2 },
    autumn: { kind: 'petal', colors: ['#e0672f', '#f2a23a', '#c9402a'], count: 22, fall: 30, sway: 34, size: 6 },
    winter: { kind: 'round', colors: ['#ffffff', '#dfe8ff'], count: 60, fall: 22, sway: 12, size: 2.1 }
  };

  let fall = null;
  const show = step => {
    if (stage.dataset.step === String(step)) return;
    const { sky, season } = scenes[step].dataset;
    stage.dataset.step = step;
    stage.dataset.sky = sky;
    fall = FALLS[season] || null;
    islands.forEach((image, i) => image.classList.toggle('on', i === step));
    scenes.forEach((scene, i) => scene.classList.toggle('on', i === step));
  };

  root.classList.add('js');
  show(0);

  // 画面の真ん中にある目印が、いまの場面
  const watcher = new IntersectionObserver(
    entries => entries.forEach(entry => entry.isIntersecting && show(marks.indexOf(entry.target))),
    { rootMargin: '-50% 0px -50% 0px' }
  );
  marks.forEach(mark => watcher.observe(mark));

  // 神さまや授かりものは、見えているあいだだけ動かす
  const lively = new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle('seen', entry.isIntersecting)), { rootMargin: '140px 0px' });
  document.querySelectorAll('.sheet, .start').forEach(sheet => lively.observe(sheet));

  // 流れる帯。触れるか、指している間は止まる
  const loader = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    target.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
    loader.unobserve(target);
  }), { rootMargin: '900px 0px' });
  document.querySelectorAll('.belt').forEach(belt => {
    const copy = belt.firstElementChild.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    belt.append(copy);
    belt.classList.add('runs');
    belt.addEventListener('pointerup', event => event.pointerType !== 'mouse' && belt.classList.toggle('held'));
    belt.addEventListener('pointerenter', event => event.pointerType === 'mouse' && belt.classList.add('held'));
    belt.addEventListener('pointerleave', event => event.pointerType === 'mouse' && belt.classList.remove('held'));
    loader.observe(belt);
  });

  // ---- 降るもの ----

  const canvas = document.querySelector('.drift');
  const pen = canvas.getContext('2d');
  const bits = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), turn: Math.random() * 6.3, pace: 0.6 + Math.random() * 0.8, tone: Math.random() }));
  let frame = 0;
  let before = 0;

  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const draw = now => {
    frame = requestAnimationFrame(draw);
    const delta = Math.min((now - before) / 1000, 0.05);
    before = now;
    const { clientWidth: width, clientHeight: height } = canvas;
    pen.clearRect(0, 0, width, height);
    if (!fall) return;
    bits.slice(0, fall.count).forEach(bit => {
      bit.y += (fall.fall * bit.pace * delta) / height;
      bit.x += (Math.sin(now / 1700 + bit.turn * 3) * fall.sway * delta) / width;
      bit.turn += delta * bit.pace;
      if (bit.y > 1.03) Object.assign(bit, { y: -0.03, x: Math.random() });
      pen.save();
      pen.translate(bit.x * width, bit.y * height);
      pen.rotate(bit.turn);
      pen.globalAlpha = 0.85;
      pen.fillStyle = fall.colors[Math.floor(bit.tone * fall.colors.length)];
      pen.beginPath();
      pen.ellipse(0, 0, fall.size * bit.pace, fall.kind === 'petal' ? fall.size * bit.pace * (0.25 + 0.35 * Math.abs(Math.cos(bit.turn * 1.7))) : fall.size * bit.pace, 0, 0, 6.3);
      pen.fill();
      pen.restore();
    });
  };

  // 見えていないあいだと、動きを減らす設定では描かない
  let isSeen = false;
  const update = () => {
    cancelAnimationFrame(frame);
    if (isSeen && !isCalm.matches && !document.hidden) {
      before = performance.now();
      frame = requestAnimationFrame(draw);
    } else if (isCalm.matches) {
      pen.clearRect(0, 0, canvas.width, canvas.height);
    }
  };
  resize();
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', update);
  isCalm.addEventListener('change', update);
  new IntersectionObserver(([entry]) => {
    isSeen = entry.isIntersecting;
    update();
  }).observe(stage);
})();

// ブラウザ版が置いた古い仕組みが残っていると、このページの代わりに昔の画面が出る
navigator.serviceWorker?.getRegistrations().then(items => items.forEach(item => item.unregister())).catch(() => undefined);
