// Эффект падения снежинок
(() => {
  'use strict';

  // Количество снежинок, которое будет на экране одновременно
  const snowmax = 40;

  // Цвета для снежинок. Для каждой конкретной снежинки цвет выбирается случайно из этого массива.
  const snowcolor = ["#b9dff5", "#7fc7ff", "#7fb1ff", "#7fc7ff", "#b9dff5"];

  // Шрифт для снежинок
  const snowtype = ["Times"];

  // Символ (*) и есть снежинка, в место нее можно вставить любой другой символ.
  const snowletter = "\u2744"; // ❄ (&#10052;)

  // Скорость движения снежинок (от 0.3 до 2)
  const sinkspeed = 0.4;

  // Максимальный размер для снежинок
  const snowmaxsize = 40;

  // Минимальный размер для снежинок
  const snowminsize = 10;

  const canvas = document.getElementById('snowCanvas');
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  const flakes = [];

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  function makeFlake(fromAnywhere) {
    const size = rand(snowminsize, snowmaxsize);
    return {
      x: rand(0, W),
      y: fromAnywhere ? rand(-H * 0.2, H) : rand(-size * 3, -size),
      size,
      sink: sinkspeed * rand(30, 100) * (size / 25),
      drift: rand(-18, 18),
      sway: rand(8, 26),
      swaySpeed: rand(0.5, 1.5),
      phase: rand(0, Math.PI * 2),
      angle: rand(0, Math.PI * 2),
      spin: rand(-0.5, 0.5),
      color: pick(snowcolor),
      alpha: rand(0.65, 0.95),
      font: pick(snowtype),
    };
  }

  function fontFamily(name) {
    return name === 'Times' ? '"Times New Roman", Times, serif' : `"${name}", serif`;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flakes.length = 0;
    for (let i = 0; i < snowmax; i++) flakes.push(makeFlake(true));
  }
  window.addEventListener('resize', resize);
  resize();

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    ctx.clearRect(0, 0, W, H);

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.sink * dt;
      f.x += (f.drift + Math.sin((now / 1000) * f.swaySpeed + f.phase) * f.sway) * dt;
      f.angle += f.spin * dt;

      if (f.y > H + f.size) {
        flakes[i] = makeFlake(false);
        continue;
      }
      if (f.x < -f.size) f.x = W + f.size;
      else if (f.x > W + f.size) f.x = -f.size;

      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = f.color;
      ctx.font = `${f.size}px ${fontFamily(f.font)}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.fillText(snowletter, 0, 0);
      ctx.restore();
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
