(() => {
  'use strict';

  // Пути к ресурсам
  const ASSETS = {
    map: 'Resourses/Map/Path.jpg',
    player: 'Resourses/Player/Perc2.png',   // управляемый персонаж
    follower: 'Resourses/Player/Perc1.png', // идёт следом за игроком
    marker: 'Resourses/Map/Marker.png',
    hint: 'Resourses/Map/podzkazka.png',
    memories: [
      'Resourses/Map/1vosp.png',
      'Resourses/Map/2vosp.png',
      'Resourses/Map/3vosp.png',
      'Resourses/Map/4vosp.png',
    ],
  };

  const MAP_W = 1672;
  const MAP_H = 941;
  const RENDER_SCALE = 2;

  const menuScreen = document.getElementById('menuScreen');
  const gameScreen = document.getElementById('gameScreen');
  const startBtn = document.getElementById('startBtn');
  const coordsEl = document.getElementById('coords');
  const memoryModal = document.getElementById('memoryModal');
  const memoryImage = document.getElementById('memoryImage');
  const endingScreen = document.getElementById('endingScreen');
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.scale(RENDER_SCALE, RENDER_SCALE);

  const mapImg = new Image();
  const playerImg = new Image();
  const followerImg = new Image();
  const markerImg = new Image();
  const hintImg = new Image();
  const memoryImgs = ASSETS.memories.map(src => {
    const img = new Image();
    img.src = src;
    return img;
  });
  let mapReady = false;
  mapImg.onload = () => { mapReady = true; };
  mapImg.src = ASSETS.map;
  playerImg.src = ASSETS.player;
  followerImg.src = ASSETS.follower;
  markerImg.src = ASSETS.marker;
  hintImg.src = ASSETS.hint;

  const PLAYER_H = 115;
  const FOLLOWER_H = 95;
  const SPEED = 260;         // логических пикселей в секунду
  const FOLLOW_SPEED = 235;
  const FOLLOW_DIST = 95;    // дистанция между персонажами
  const TRAIL_STEP = 6;      // шаг записи следа
  const SPAWN = { x: 167, y: 613 };

  // Маркеры воспоминаний и позиция подсказки
  const MARKERS = [
    { x: 546, y: 221, phase: 0 },
    { x: 1465, y: 310, phase: 1.4 },
    { x: 503, y: 825, phase: 2.8 },
    { x: 1390, y: 831, phase: 4.2 },
  ];
  const MARKER_H = 150;
  const NEAR_DIST = 95;
  const HINT_W = 440;
  const HINT_ANCHOR = { x: 900, y: 900 }; // низ подсказки поднимается сюда

  let activeMarker = -1;
  let hintProgress = 0;
  let memoryOpen = false;

  const player = {
    x: SPAWN.x, y: SPAWN.y, facing: 1, walking: false, step: 0,
  };
  const follower = {
    x: SPAWN.x - FOLLOW_DIST, y: SPAWN.y, facing: 1, walking: false, step: 0,
  };

  // След игрока: follower движется к точке на FOLLOW_DIST пикселей позади головы следа
  let trail = [];
  let trailLen = 0;

  function segLen(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  const DIR_CODES = {
    up: ['KeyW', 'ArrowUp'],
    down: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
  };
  const heldCodes = new Set();
  const heldTouch = new Set();

  function clearInput() {
    heldCodes.clear();
    heldTouch.clear();
    document.querySelectorAll('.dpad-btn.pressed').forEach(b => b.classList.remove('pressed'));
  }

  function isDirHeld(dir) {
    if (heldTouch.has(dir)) return true;
    return DIR_CODES[dir].some(code => heldCodes.has(code));
  }

  function reset() {
    player.x = SPAWN.x;
    player.y = SPAWN.y;
    player.facing = 1;
    player.walking = false;
    player.step = 0;

    follower.x = SPAWN.x - FOLLOW_DIST;
    follower.y = SPAWN.y;
    follower.facing = 1;
    follower.walking = false;
    follower.step = 0;

    trail = [{ x: follower.x, y: follower.y }, { x: player.x, y: player.y }];
    trailLen = FOLLOW_DIST;
  }

  const collected = new Array(MARKERS.length).fill(false);
  let collectedCount = 0;
  let endingTimer = null;
  let endingActive = false;

  function clearEndingState() {
    if (endingTimer) {
      clearTimeout(endingTimer);
      endingTimer = null;
    }
    endingActive = false;
    endingScreen.classList.remove('run');
    endingScreen.hidden = true;
  }

  function resetProgress() {
    collected.fill(false);
    collectedCount = 0;
  }

  function scheduleEnding() {
    if (endingTimer || endingActive) return;
    endingTimer = setTimeout(beginEnding, 5000);
  }

  function beginEnding() {
    endingTimer = null;
    endingActive = true;
    memoryModal.hidden = true;
    memoryOpen = false;
    activeMarker = -1;
    hintProgress = 0;
    clearInput();
    endingScreen.hidden = false;
    endingScreen.classList.remove('run');
    void endingScreen.offsetWidth; // перезапуск CSS-анимаций
    endingScreen.classList.add('run');
  }

  function startGame() {
    if (menuScreen.hidden) return;
    clearEndingState();
    resetProgress();
    clearInput();
    reset();
    menuScreen.hidden = true;
    gameScreen.hidden = false;
    last = performance.now();
  }

  function showMenu() {
    memoryModal.hidden = true;
    memoryOpen = false;
    clearEndingState();
    resetProgress();
    clearInput();
    gameScreen.hidden = true;
    menuScreen.hidden = false;
  }

  function openMemory(index) {
    if (index < 0 || index >= ASSETS.memories.length) return;
    if (!collected[index]) {
      collected[index] = true;
      collectedCount++;
    }
    memoryImage.src = ASSETS.memories[index];
    memoryModal.hidden = false;
    memoryOpen = true;
    clearInput();
  }

  function closeMemory() {
    if (!memoryOpen) return;
    memoryModal.hidden = true;
    memoryOpen = false;
    if (collectedCount === MARKERS.length && menuScreen.hidden) {
      scheduleEnding();
    }
  }

  startBtn.addEventListener('click', startGame);
  memoryModal.addEventListener('click', closeMemory);

  window.addEventListener('keydown', e => {
    if (!menuScreen.hidden) {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startGame();
      }
      return;
    }

    if (endingActive) {
      if (e.code === 'Escape') {
        e.preventDefault();
        showMenu();
      }
      return;
    }

    if (memoryOpen) {
      if (e.code === 'KeyE' || e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!e.repeat) closeMemory();
      }
      return;
    }

    if (e.code === 'Escape') {
      e.preventDefault();
      showMenu();
      return;
    }
    if (e.code === 'KeyE' && activeMarker >= 0 && !e.repeat) {
      e.preventDefault();
      openMemory(activeMarker);
      return;
    }
    if (Object.values(DIR_CODES).flat().includes(e.code)) e.preventDefault();
    heldCodes.add(e.code);
    if (e.code === 'KeyR') reset();
  });
  window.addEventListener('keyup', e => heldCodes.delete(e.code));
  window.addEventListener('blur', clearInput);

  document.querySelectorAll('.dpad-btn').forEach(btn => {
    const dir = btn.dataset.dir;
    const down = e => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      heldTouch.add(dir);
      btn.classList.add('pressed');
    };
    const up = e => {
      e.preventDefault();
      heldTouch.delete(dir);
      btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
  });

  function charSize(img, h, widthFix) {
    const aspect = img.naturalWidth && img.naturalHeight
      ? img.naturalWidth / img.naturalHeight
      : 0.5;
    return { w: h * aspect * widthFix, h };
  }

  function canStand(x, y, w, h) {
    return x >= w / 2 && x <= MAP_W - w / 2 &&
           y >= h - 6 && y <= MAP_H - 6;
  }

  // Точка на следе на расстоянии distFromHead от головы следа
  function pointBehind(distFromHead) {
    const target = Math.max(0, trailLen - distFromHead);
    let acc = 0;
    for (let i = 1; i < trail.length; i++) {
      const seg = segLen(trail[i - 1], trail[i]);
      if (acc + seg >= target && seg > 0) {
        const t = (target - acc) / seg;
        return {
          x: trail[i - 1].x + (trail[i].x - trail[i - 1].x) * t,
          y: trail[i - 1].y + (trail[i].y - trail[i - 1].y) * t,
        };
      }
      acc += seg;
    }
    return trail[trail.length - 1];
  }

  function update(dt) {
    const widthFix = canvas.clientWidth / MAP_W > 0 && canvas.clientHeight / MAP_H > 0
      ? (canvas.clientHeight / MAP_H) / (canvas.clientWidth / MAP_W)
      : 1;
    const pSize = charSize(playerImg, PLAYER_H, widthFix);
    const fSize = charSize(followerImg, FOLLOWER_H, widthFix);

    let dx = (isDirHeld('right') ? 1 : 0) - (isDirHeld('left') ? 1 : 0);
    let dy = (isDirHeld('down') ? 1 : 0) - (isDirHeld('up') ? 1 : 0);

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      if (dx !== 0) player.facing = dx > 0 ? 1 : -1;

      const stepX = dx * SPEED * dt;
      const stepY = dy * SPEED * dt;
      if (canStand(player.x + stepX, player.y, pSize.w, PLAYER_H)) player.x += stepX;
      if (canStand(player.x, player.y + stepY, pSize.w, PLAYER_H)) player.y += stepY;

      player.walking = true;
      player.step += dt;

      // Дописываем след игрока
      const lastPoint = trail[trail.length - 1];
      const d = segLen(lastPoint, player);
      if (d >= TRAIL_STEP) {
        trail.push({ x: player.x, y: player.y });
        trailLen += d;
      }
    } else {
      player.walking = false;
    }

    // Follower идёт к точке на следе позади игрока
    const target = pointBehind(FOLLOW_DIST);
    const tx = target.x - follower.x;
    const ty = target.y - follower.y;
    const dist = Math.hypot(tx, ty);
    if (dist > 1.5) {
      const move = Math.min(FOLLOW_SPEED * dt, dist);
      const nx = follower.x + (tx / dist) * move;
      const ny = follower.y + (ty / dist) * move;
      if (canStand(nx, follower.y, fSize.w, FOLLOWER_H)) follower.x = nx;
      if (canStand(follower.x, ny, fSize.w, FOLLOWER_H)) follower.y = ny;
      if (Math.abs(tx) > 0.5) follower.facing = tx > 0 ? 1 : -1;
      follower.walking = true;
      follower.step += dt;
    } else {
      follower.walking = false;
    }

    // Удаляем старые точки следа, которые больше не нужны follower'у
    while (trail.length > 2 && trailLen - segLen(trail[0], trail[1]) > FOLLOW_DIST + 150) {
      trailLen -= segLen(trail[0], trail[1]);
      trail.shift();
    }

    // Ближайший маркер рядом с главным персонажем
    activeMarker = -1;
    let best = NEAR_DIST;
    for (let i = 0; i < MARKERS.length; i++) {
      const d = Math.hypot(player.x - MARKERS[i].x, player.y - MARKERS[i].y);
      if (d < best) {
        best = d;
        activeMarker = i;
      }
    }
    const targetProgress = activeMarker >= 0 ? 1 : 0;
    hintProgress += (targetProgress - hintProgress) * Math.min(1, dt * 8);

    coordsEl.textContent =
      `Perc2  X:${Math.round(player.x)}  Y:${Math.round(player.y)}\n` +
      `Perc1  X:${Math.round(follower.x)}  Y:${Math.round(follower.y)}`;
  }

  function drawCharacter(ch, img, size) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 18, 30, 0.35)';
    ctx.beginPath();
    ctx.ellipse(ch.x, ch.y - 2, size.w * 0.36, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const bob = ch.walking ? Math.abs(Math.sin(ch.step * 11)) * 3 : 0;
    const tilt = ch.walking ? Math.sin(ch.step * 11) * 0.03 : 0;
    ctx.save();
    ctx.translate(ch.x, ch.y - bob);
    ctx.rotate(tilt);
    ctx.scale(ch.facing, 1);
    ctx.drawImage(img, -size.w / 2, -size.h + 6, size.w, size.h);
    ctx.restore();
  }

  function drawMarkers(time, widthFix) {
    if (!markerImg.naturalWidth) return;
    const w = MARKER_H * (markerImg.naturalWidth / markerImg.naturalHeight) * widthFix;

    for (let i = 0; i < MARKERS.length; i++) {
      const m = MARKERS[i];
      const float = Math.sin(time * 2.2 + m.phase) * 8;

      ctx.save();
      ctx.fillStyle = 'rgba(12, 18, 30, 0.35)';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y - 2, w * 0.75, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = i === activeMarker ? 1 : (collected[i] ? 0.4 : 0.92);
      ctx.drawImage(markerImg, m.x - w / 2, m.y - MARKER_H + float, w, MARKER_H);
      ctx.restore();
    }
  }

  function drawHint(widthFix) {
    if (hintProgress < 0.01 || !hintImg.naturalWidth) return;
    const drawW = HINT_W * widthFix;
    const drawH = HINT_W * (hintImg.naturalHeight / hintImg.naturalWidth);
    const eased = 1 - Math.pow(1 - hintProgress, 3);
    const startY = MAP_H + drawH + 40;
    const bottomY = startY + (HINT_ANCHOR.y - startY) * eased;

    ctx.save();
    ctx.globalAlpha = hintProgress;
    ctx.drawImage(hintImg, HINT_ANCHOR.x - drawW / 2, bottomY - drawH, drawW, drawH);
    ctx.restore();
  }

  function render(now) {
    ctx.clearRect(0, 0, MAP_W, MAP_H);

    if (mapReady) {
      ctx.drawImage(mapImg, 0, 0, MAP_W, MAP_H);
    } else {
      ctx.fillStyle = '#33396d';
      ctx.fillRect(0, 0, MAP_W, MAP_H);
      return;
    }

    // Сохраняем пропорции спрайтов при растяжении карты на весь экран
    const sx = canvas.clientWidth / MAP_W;
    const sy = canvas.clientHeight / MAP_H;
    const widthFix = sx > 0 && sy > 0 ? sy / sx : 1;

    drawMarkers(now / 1000, widthFix);

    const actors = [
      { ch: player, img: playerImg, size: charSize(playerImg, PLAYER_H, widthFix) },
      { ch: follower, img: followerImg, size: charSize(followerImg, FOLLOWER_H, widthFix) },
    ].sort((a, b) => a.ch.y - b.ch.y);

    for (const actor of actors) {
      drawCharacter(actor.ch, actor.img, actor.size);
    }

    drawHint(widthFix);
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!gameScreen.hidden && !endingActive) {
      update(dt);
      render(now);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
