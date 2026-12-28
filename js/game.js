/**
 * 像素黄金矿工主循环、物理判定与 UI 控制器
 */
(function (global) {
  const Sprites = global.PixelSprites;
  const Audio = global.PixelAudio;
  const Levels = global.LevelSystem;

  const { VIRTUAL_W, VIRTUAL_H, GROUND_Y } = Sprites;
  const HIGH_SCORE_KEY = 'pixel_gold_miner_highscore_v1';

  // 主画布与低分辨率离屏像素画布
  const canvas = document.getElementById('game-canvas');
  const mainCtx = canvas.getContext('2d');
  mainCtx.imageSmoothingEnabled = false;

  const bufferCanvas = document.createElement('canvas');
  bufferCanvas.width = VIRTUAL_W;
  bufferCanvas.height = VIRTUAL_H;
  const ctx = bufferCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // UI 元素引用
  const ui = {
    score: document.getElementById('ui-score'),
    target: document.getElementById('ui-target'),
    level: document.getElementById('ui-level'),
    time: document.getElementById('ui-time'),
    dynamite: document.getElementById('ui-dynamite'),
    highscore: document.getElementById('ui-highscore'),
    buffTags: document.getElementById('buff-tags'),
    btnDynamite: document.getElementById('btn-dynamite'),
    btnSound: document.getElementById('btn-sound'),
    btnPause: document.getElementById('btn-pause'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayPause: document.getElementById('overlay-pause'),
    overlayShop: document.getElementById('overlay-shop'),
    overlayGameover: document.getElementById('overlay-gameover'),
    shopTitle: document.getElementById('shop-title'),
    shopMoney: document.getElementById('shop-money'),
    shopItems: document.getElementById('shop-items'),
    shopNextTarget: document.getElementById('shop-next-target'),
    gameoverReason: document.getElementById('gameover-reason'),
    overLevel: document.getElementById('over-level'),
    overScore: document.getElementById('over-score'),
    overHigh: document.getElementById('over-high'),
  };

  // 游戏状态机
  const state = {
    mode: 'title', // 'title' | 'playing' | 'paused' | 'shop' | 'gameover'
    timeSec: 0,
    level: 1,
    score: 0,
    highScore: Number(localStorage.getItem(HIGH_SCORE_KEY) || 0),
    target: Levels.getLevelTarget(1),
    timeLeft: Levels.getLevelDuration(),
    lastIntSecond: 60,
    dynamite: 1,
    buffs: {
      strength: false,
      clover: false,
      polish: false,
      rockbook: false,
    },
    items: [],
    shopStock: [],
    particles: [],
    floatingTexts: [],
    shakeTime: 0,
    clouds: [],
    soilSpecks: [],
    hook: {
      pivotX: VIRTUAL_W / 2,
      pivotY: GROUND_Y - 5,
      angle: Math.PI / 2,
      swingDir: 1,
      swingSpeed: 1.55,
      length: 14,
      minLength: 14,
      status: 'swinging', // 'swinging' | 'extending' | 'retracting'
      caughtItem: null,
    },
  };

  function initEnvironment() {
    state.clouds = [
      { x: 18, y: 7, scale: 1, speed: 5.5 },
      { x: 112, y: 15, scale: 0.85, speed: 3.8 },
      { x: 196, y: 6, scale: 1.15, speed: 6.4 },
      { x: 268, y: 21, scale: 0.75, speed: 3.1 },
    ];

    state.soilSpecks = [];
    const speckColors = ['#875129', '#b07443', '#663a1c', '#4a2813', '#2e180c'];
    for (let i = 0; i < 120; i++) {
      const y = GROUND_Y + 4 + Math.random() * (VIRTUAL_H - GROUND_Y - 8);
      const colorIdx = y < GROUND_Y + 30 ? 0 : y < GROUND_Y + 80 ? 2 : 4;
      state.soilSpecks.push({
        x: Math.floor(Math.random() * VIRTUAL_W),
        y: Math.floor(y),
        w: Math.random() < 0.7 ? 2 : 3,
        h: Math.random() < 0.8 ? 1 : 2,
        color: speckColors[Math.min(speckColors.length - 1, colorIdx + (Math.random() < 0.35 ? 1 : 0))],
      });
    }
  }

  function resetHook() {
    state.hook.angle = Math.PI / 2;
    state.hook.swingDir = 1;
    state.hook.length = state.hook.minLength;
    state.hook.status = 'swinging';
    state.hook.caughtItem = null;
  }

  function startNewGame() {
    Audio.init();
    state.level = 1;
    state.score = 0;
    state.dynamite = 1;
    state.buffs = { strength: false, clover: false, polish: false, rockbook: false };
    beginLevel(1);
  }

  function beginLevel(levelNum) {
    state.level = levelNum;
    state.target = Levels.getLevelTarget(levelNum);
    state.timeLeft = Levels.getLevelDuration();
    state.lastIntSecond = Math.ceil(state.timeLeft);
    state.items = Levels.generateLevelItems(levelNum);
    state.particles = [];
    state.floatingTexts = [];
    state.shakeTime = 0;
    resetHook();
    state.mode = 'playing';
    hideAllOverlays();
    syncHUD();
  }

  function hideAllOverlays() {
    ui.overlayTitle.classList.add('hidden');
    ui.overlayPause.classList.add('hidden');
    ui.overlayShop.classList.add('hidden');
    ui.overlayGameover.classList.add('hidden');
  }

  function syncHUD() {
    ui.score.textContent = `$${state.score}`;
    ui.target.textContent = `$${state.target}`;
    ui.level.textContent = `第 ${state.level} 关`;
    const sec = Math.max(0, Math.ceil(state.timeLeft));
    ui.time.textContent = `${sec}s`;
    ui.time.classList.toggle('urgent', sec <= 10 && state.mode === 'playing');
    ui.dynamite.textContent = String(state.dynamite);
    ui.highscore.textContent = `$${state.highScore}`;

    const canUseDynamite =
      state.mode === 'playing' &&
      state.dynamite > 0 &&
      state.hook.status === 'retracting' &&
      state.hook.caughtItem !== null;
    ui.btnDynamite.disabled = !canUseDynamite;

    // 增益标签
    const tags = [];
    if (state.buffs.strength) tags.push('🧪 大力药水');
    if (state.buffs.clover) tags.push('🍀 幸运草');
    if (state.buffs.polish) tags.push('💎 钻石抛光');
    if (state.buffs.rockbook) tags.push('📘 奇石收藏');
    ui.buffTags.innerHTML = tags.map((t) => `<span class="buff-tag">${t}</span>`).join('');
  }

  function saveHighScore() {
    if (state.score > state.highScore) {
      state.highScore = state.score;
      localStorage.setItem(HIGH_SCORE_KEY, String(state.highScore));
    }
  }

  function launchHook() {
    if (state.mode !== 'playing') return;
    if (state.hook.status !== 'swinging') return;
    Audio.init();
    state.hook.status = 'extending';
    Audio.playLaunch();
  }

  function useDynamite() {
    if (state.mode !== 'playing') return;
    if (state.dynamite <= 0) return;
    if (state.hook.status !== 'retracting' || !state.hook.caughtItem) return;

    const item = state.hook.caughtItem;
    state.dynamite -= 1;
    state.hook.caughtItem = null;
    state.items = state.items.filter((it) => it.id !== item.id);
    spawnExplosion(item.x, item.y, 26);
    addFloatingText(item.x, item.y - 6, '轰！炸毁', '#ff7b54');
    state.shakeTime = 0.25;
    Audio.playExplosion();
    syncHUD();
  }

  function triggerTntExplosion(tntItem) {
    const blastRadius = 42;
    spawnExplosion(tntItem.x, tntItem.y, 40);
    state.shakeTime = 0.35;
    Audio.playExplosion();
    addFloatingText(tntItem.x, tntItem.y - 6, 'TNT 爆破!', '#ff595e');

    // 清除 TNT 自身及周围爆炸范围内的矿产
    state.items = state.items.filter((it) => {
      if (it.id === tntItem.id) return false;
      const d = Math.hypot(it.x - tntItem.x, it.y - tntItem.y);
      if (d <= blastRadius + it.radius) {
        spawnExplosion(it.x, it.y, 12);
        return false;
      }
      return true;
    });
  }

  function spawnExplosion(x, y, count) {
    const colors = ['#fff3bf', '#ffd43b', '#ff922b', '#ff595e', '#495057'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 18 + Math.random() * 75;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.25 + Math.random() * 0.35,
        size: Math.random() < 0.5 ? 2 : 3,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  function spawnSparkles(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 12 + Math.random() * 38;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 12,
        life: 0.3 + Math.random() * 0.3,
        size: 2,
        color,
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    state.floatingTexts.push({
      x: Math.max(24, Math.min(VIRTUAL_W - 24, x)),
      y: Math.max(16, y),
      text,
      color,
      life: 1.05,
    });
  }

  function settleCaughtItem(item) {
    let earned = item.value;
    let label = '';
    let color = '#ffd43b';

    if (item.type === 'diamond' || item.type === 'mole_diamond') {
      if (state.buffs.polish) {
        earned = item.type === 'diamond' ? 900 : 905;
      }
      color = '#5ce1ff';
      label = `+$${earned}`;
    } else if (item.type === 'rock') {
      if (state.buffs.rockbook) {
        earned = item.value * 3;
      }
      color = '#cfd8e3';
      label = `+$${earned}`;
    } else if (item.type === 'bag') {
      const roll = Math.random();
      const cloverBonus = state.buffs.clover ? 0.22 : 0;
      if (roll < 0.18 + cloverBonus * 0.5) {
        state.dynamite += 1;
        earned = 0;
        label = '获得 炸药 +1!';
        color = '#ff7b54';
      } else if (roll < 0.36 + cloverBonus) {
        state.buffs.strength = true;
        earned = 0;
        label = '获得 大力效果!';
        color = '#70e000';
      } else {
        const minMoney = state.buffs.clover ? 320 : 100;
        const maxMoney = state.buffs.clover ? 850 : 620;
        earned = Math.round((minMoney + Math.random() * (maxMoney - minMoney)) / 10) * 10;
        label = `神秘袋 +$${earned}`;
        color = '#ffe066';
      }
    } else {
      label = `+$${earned}`;
    }

    if (earned > 0) {
      state.score += earned;
      saveHighScore();
      Audio.playScore(earned);
    } else {
      Audio.playBuy();
    }

    addFloatingText(state.hook.pivotX, GROUND_Y - 16, label, color);
    spawnSparkles(state.hook.pivotX, GROUND_Y - 8, color);
    state.items = state.items.filter((it) => it.id !== item.id);
    syncHUD();
  }

  function handleLevelEnd() {
    saveHighScore();
    if (state.score >= state.target) {
      Audio.playLevelClear();
      openShop();
    } else {
      Audio.playGameOver();
      state.mode = 'gameover';
      ui.gameoverReason.textContent = `本关目标 $${state.target}，还差 $${state.target - state.score}`;
      ui.overLevel.textContent = `第 ${state.level} 关`;
      ui.overScore.textContent = `$${state.score}`;
      ui.overHigh.textContent = `$${state.highScore}`;
      ui.overlayGameover.classList.remove('hidden');
      syncHUD();
    }
  }

  function openShop() {
    state.mode = 'shop';
    // 重置上一关的一次性消耗增益（进入商店重新选购）
    state.buffs = { strength: false, clover: false, polish: false, rockbook: false };
    state.shopStock = Levels.generateShopStock(state.level);
    ui.shopTitle.textContent = `第 ${state.level} 关通过！欢迎来到矿工商店`;
    ui.shopNextTarget.textContent = `下一关（第 ${state.level + 1} 关）目标：$${Levels.getLevelTarget(state.level + 1)}`;
    renderShop();
    ui.overlayShop.classList.remove('hidden');
    syncHUD();
  }

  function renderShop() {
    ui.shopMoney.textContent = `$${state.score}`;
    ui.shopItems.innerHTML = '';

    state.shopStock.forEach((prod) => {
      const card = document.createElement('div');
      card.className = `shop-item${prod.bought ? ' bought' : ''}`;
      const canBuy = !prod.bought && state.score >= prod.price;

      card.innerHTML = `
        <div>
          <div class="shop-item-icon">${prod.icon}</div>
          <div class="shop-item-name">${prod.name}</div>
          <div class="shop-item-desc">${prod.desc}</div>
        </div>
        <div>
          <div class="shop-item-price">$${prod.price}</div>
          <button class="pixel-btn mini ${canBuy ? 'primary' : ''}" ${canBuy ? '' : 'disabled'}>
            ${prod.bought ? '已购买' : state.score >= prod.price ? '购买' : '金币不足'}
          </button>
        </div>
      `;

      const btn = card.querySelector('button');
      btn.addEventListener('click', () => buyShopItem(prod));
      ui.shopItems.appendChild(card);
    });
  }

  function buyShopItem(prod) {
    if (prod.bought || state.score < prod.price) return;
    state.score -= prod.price;
    if (prod.id === 'dynamite') {
      state.dynamite += 1;
    } else {
      state.buffs[prod.id] = true;
      prod.bought = true;
    }
    Audio.playBuy();
    renderShop();
    syncHUD();
  }

  function update(dt) {
    state.timeSec += dt;

    // 蓝天白云始终缓缓飘动（标题/游玩/商店都生动）
    for (const c of state.clouds) {
      c.x += c.speed * dt;
      if (c.x > VIRTUAL_W + 12) {
        c.x = -32 * c.scale;
      }
    }

    if (state.mode !== 'playing') return;

    // 震屏衰减
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    // 倒计时
    state.timeLeft -= dt;
    const currentSec = Math.ceil(state.timeLeft);
    if (currentSec !== state.lastIntSecond) {
      state.lastIntSecond = currentSec;
      if (currentSec <= 10 && currentSec > 0) {
        Audio.playTick();
      }
      syncHUD();
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      handleLevelEnd();
      return;
    }

    // 矿鼠左右游动
    for (const it of state.items) {
      if ((it.type === 'mole' || it.type === 'mole_diamond') && !it.caught) {
        it.x += it.dir * it.speed * dt;
        if (it.x < 16) {
          it.x = 16;
          it.dir = 1;
        } else if (it.x > VIRTUAL_W - 16) {
          it.x = VIRTUAL_W - 16;
          it.dir = -1;
        }
      }
    }

    // 钩爪物理更新
    const h = state.hook;
    const minAngle = 0.16;
    const maxAngle = Math.PI - 0.16;

    if (h.status === 'swinging') {
      h.angle += h.swingDir * h.swingSpeed * dt;
      if (h.angle >= maxAngle) {
        h.angle = maxAngle;
        h.swingDir = -1;
      } else if (h.angle <= minAngle) {
        h.angle = minAngle;
        h.swingDir = 1;
      }
    } else if (h.status === 'extending') {
      const extendSpeed = 165;
      h.length += extendSpeed * dt;
      const hx = h.pivotX + Math.cos(h.angle) * h.length;
      const hy = h.pivotY + Math.sin(h.angle) * h.length;

      // 边界检测
      if (hx <= 4 || hx >= VIRTUAL_W - 4 || hy >= VIRTUAL_H - 4) {
        h.status = 'retracting';
      } else {
        // 物品碰撞检测
        for (const it of state.items) {
          const dist = Math.hypot(hx - it.x, hy - it.y);
          if (dist <= it.radius + 4) {
            if (it.type === 'tnt') {
              triggerTntExplosion(it);
              h.status = 'retracting';
            } else {
              it.caught = true;
              h.caughtItem = it;
              h.status = 'retracting';
              Audio.playGrab(it.type);
            }
            syncHUD();
            break;
          }
        }
      }
    } else if (h.status === 'retracting') {
      let pullSpeed = 195;
      if (h.caughtItem) {
        const powerFactor = state.buffs.strength ? 1.85 : 1.0;
        pullSpeed = Math.max(24, (132 / h.caughtItem.weight) * powerFactor);
        Audio.playReelTick(performance.now(), h.caughtItem.weight >= 3.2 && !state.buffs.strength);
      }
      h.length -= pullSpeed * dt;

      if (h.caughtItem) {
        h.caughtItem.x = h.pivotX + Math.cos(h.angle) * (h.length + h.caughtItem.radius * 0.65);
        h.caughtItem.y = h.pivotY + Math.sin(h.angle) * (h.length + h.caughtItem.radius * 0.65);
      }

      if (h.length <= h.minLength) {
        h.length = h.minLength;
        h.status = 'swinging';
        if (h.caughtItem) {
          const delivered = h.caughtItem;
          h.caughtItem = null;
          settleCaughtItem(delivered);
        }
        syncHUD();

        // 若场上所有可得分矿产都挖空，提前过关（已达标）
        const hasValuable = state.items.some((it) => it.type !== 'tnt');
        if (!hasValuable && state.score >= state.target) {
          handleLevelEnd();
          return;
        }
      }
    }

    // 粒子更新
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // 飘字更新
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const t = state.floatingTexts[i];
      t.y -= 18 * dt;
      t.life -= dt;
      if (t.life <= 0) state.floatingTexts.splice(i, 1);
    }
  }

  function render() {
    ctx.save();
    if (state.shakeTime > 0) {
      const mag = 3;
      ctx.translate(
        Math.round((Math.random() - 0.5) * mag * 2),
        Math.round((Math.random() - 0.5) * mag * 2)
      );
    }

    // 1. 蓝天白云、太阳、远山与草地
    Sprites.drawSkyAndSurface(ctx, state.timeSec, state.clouds);

    // 2. 分层地下泥土
    Sprites.drawUnderground(ctx, state.soilSpecks);

    // 3. 地下所有未抓取矿产
    for (const it of state.items) {
      if (!it.caught) {
        Sprites.drawItem(ctx, it, state.timeSec);
      }
    }

    // 4. 矿工与绞盘
    const h = state.hook;
    const isHeavy = h.caughtItem !== null && h.caughtItem.weight >= 3.2 && !state.buffs.strength;
    Sprites.drawMiner(ctx, state.timeSec, h.status, isHeavy, state.buffs.strength);

    // 5. 绳索与钩爪
    const hookX = h.pivotX + Math.cos(h.angle) * h.length;
    const hookY = h.pivotY + Math.sin(h.angle) * h.length;
    Sprites.drawHookAndRope(ctx, h.pivotX, h.pivotY, hookX, hookY, h.angle, h.caughtItem !== null);

    // 6. 被抓起的矿产（绘制在钩爪前方）
    if (h.caughtItem) {
      Sprites.drawItem(ctx, h.caughtItem, state.timeSec);
    }

    // 7. 像素粒子与飘浮得分
    Sprites.drawParticles(ctx, state.particles);
    Sprites.drawFloatingTexts(ctx, state.floatingTexts);

    ctx.restore();

    // 整数倍放大渲染到主画布（无插值模糊）
    mainCtx.imageSmoothingEnabled = false;
    mainCtx.clearRect(0, 0, canvas.width, canvas.height);
    mainCtx.drawImage(bufferCanvas, 0, 0, canvas.width, canvas.height);
  }

  // 事件绑定
  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      ui.overlayPause.classList.remove('hidden');
      syncHUD();
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      ui.overlayPause.classList.add('hidden');
      syncHUD();
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      if (state.mode === 'playing') launchHook();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (state.mode === 'playing') useDynamite();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state.mode === 'playing' || state.mode === 'paused') {
        togglePause();
      }
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    launchHook();
  });

  document.getElementById('btn-start').addEventListener('click', startNewGame);
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-restart-pause').addEventListener('click', startNewGame);
  document.getElementById('btn-next-level').addEventListener('click', () => beginLevel(state.level + 1));
  document.getElementById('btn-retry').addEventListener('click', startNewGame);
  document.getElementById('btn-back-title').addEventListener('click', () => {
    state.mode = 'title';
    hideAllOverlays();
    ui.overlayTitle.classList.remove('hidden');
    syncHUD();
  });

  ui.btnDynamite.addEventListener('click', useDynamite);
  ui.btnPause.addEventListener('click', togglePause);
  ui.btnSound.addEventListener('click', () => {
    const on = Audio.toggle();
    ui.btnSound.textContent = on ? '🔊' : '🔇';
  });

  // 启动主循环
  initEnvironment();
  // 在标题界面也预生成一屏矿藏，让蓝天白云与地下宝藏都可见
  state.items = Levels.generateLevelItems(1);
  syncHUD();

  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})(window);
