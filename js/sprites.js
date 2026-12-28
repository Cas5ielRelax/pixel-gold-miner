/**
 * 像素风绘制引擎
 * 基于虚拟低分辨率像素网格（逻辑画布 320x200，按 3x 整数倍放大到 960x600）
 * 所有场景、蓝天白云、矿工、地下土层与矿产均以锐利像素块绘制
 */
(function (global) {
  const VIRTUAL_W = 320;
  const VIRTUAL_H = 200;
  const GROUND_Y = 56; // 地平线 Y 坐标（上方为蓝天白云，下方为地下矿层）

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /**
   * 绘制像素蓝天、太阳、远山、动态白云与草地
   */
  function drawSkyAndSurface(ctx, timeSec, clouds) {
    // 1. 分层像素蓝天渐变
    const skyBands = [
      { y: 0, h: 10, color: '#3898ff' },
      { y: 10, h: 12, color: '#53b2ff' },
      { y: 22, h: 12, color: '#74c8ff' },
      { y: 34, h: 12, color: '#9cdbff' },
      { y: 46, h: 10, color: '#c4ecff' },
    ];
    for (const band of skyBands) {
      px(ctx, 0, band.y, VIRTUAL_W, band.h, band.color);
    }

    // 2. 像素太阳（右上角，带微弱像素光芒闪烁）
    const sunX = 278;
    const sunY = 14;
    const pulse = Math.floor(timeSec * 2) % 2 === 0;
    px(ctx, sunX - 2, sunY - 2, 12, 12, '#fff099');
    px(ctx, sunX, sunY, 8, 8, '#ffd43b');
    px(ctx, sunX + 1, sunY + 1, 3, 3, '#fff9d6');
    // 光芒像素点
    const rayOffset = pulse ? 4 : 5;
    px(ctx, sunX + 3, sunY - rayOffset, 2, 2, '#fff5b8');
    px(ctx, sunX + 3, sunY + 8 + rayOffset - 2, 2, 2, '#fff5b8');
    px(ctx, sunX - rayOffset, sunY + 3, 2, 2, '#fff5b8');
    px(ctx, sunX + 8 + rayOffset - 2, sunY + 3, 2, 2, '#fff5b8');

    // 3. 远景像素青山轮廓
    drawPixelHill(ctx, 26, GROUND_Y, 46, 16, '#64a889', '#7ec29f');
    drawPixelHill(ctx, 98, GROUND_Y, 36, 12, '#57997c', '#73b897');
    drawPixelHill(ctx, 232, GROUND_Y, 54, 18, '#5f9e84', '#7abf9f');
    drawPixelHill(ctx, 294, GROUND_Y, 36, 13, '#518c72', '#6bae8e');

    // 4. 漂浮的像素白云
    for (const c of clouds) {
      drawPixelCloud(ctx, c.x, c.y, c.scale);
    }

    // 5. 草地与地表像素装饰
    px(ctx, 0, GROUND_Y - 4, VIRTUAL_W, 4, '#59c74c');
    px(ctx, 0, GROUND_Y - 2, VIRTUAL_W, 2, '#3ea336');
    // 像素草丛与野花
    const decorPositions = [14, 38, 66, 94, 118, 202, 228, 256, 286, 304];
    for (let i = 0; i < decorPositions.length; i++) {
      const dx = decorPositions[i];
      px(ctx, dx, GROUND_Y - 6, 1, 2, '#59c74c');
      px(ctx, dx + 2, GROUND_Y - 5, 1, 1, '#79e06c');
      if (i % 2 === 0) {
        px(ctx, dx + 5, GROUND_Y - 5, 2, 1, i % 4 === 0 ? '#ffe066' : '#ff85a1');
      }
    }

    // 6. 矿井木质平台与滑轮支架（中央）
    px(ctx, 138, GROUND_Y - 3, 44, 4, '#7d4c27');
    px(ctx, 138, GROUND_Y - 3, 44, 1, '#a66b3c');
    // 左右木柱
    px(ctx, 141, GROUND_Y - 12, 3, 9, '#5e361a');
    px(ctx, 176, GROUND_Y - 12, 3, 9, '#5e361a');
    // 小木牌
    px(ctx, 118, GROUND_Y - 12, 14, 7, '#8c552b');
    px(ctx, 124, GROUND_Y - 5, 2, 5, '#5e361a');
    px(ctx, 120, GROUND_Y - 10, 10, 1, '#ffe066');
    px(ctx, 120, GROUND_Y - 8, 7, 1, '#f2c14e');
  }

  function drawPixelHill(ctx, cx, baseY, width, height, darkColor, lightColor) {
    for (let row = 0; row < height; row++) {
      const ratio = 1 - row / height;
      const w = Math.max(4, Math.floor(width * ratio));
      const x = cx - Math.floor(w / 2);
      const y = baseY - row - 4;
      px(ctx, x, y, w, 1, darkColor);
      px(ctx, x + 2, y, Math.max(1, Math.floor(w * 0.45)), 1, lightColor);
    }
  }

  function drawPixelCloud(ctx, x, y, scale) {
    const s = scale;
    const ix = Math.round(x);
    const iy = Math.round(y);
    // 云底阴影
    px(ctx, ix + 2 * s, iy + 5 * s, 20 * s, 3 * s, '#d8f1ff');
    // 云朵主体
    px(ctx, ix, iy + 3 * s, 24 * s, 4 * s, '#ffffff');
    px(ctx, ix + 3 * s, iy + 1 * s, 16 * s, 3 * s, '#ffffff');
    px(ctx, ix + 6 * s, iy, 9 * s, 2 * s, '#ffffff');
    // 顶部亮边
    px(ctx, ix + 7 * s, iy, 6 * s, 1 * s, '#ffffff');
  }

  /**
   * 绘制分层像素地下泥土与静态纹理
   */
  function drawUnderground(ctx, soilSpecks) {
    // 表层泥土 -> 中层红褐土 -> 深层岩土
    px(ctx, 0, GROUND_Y, VIRTUAL_W, 24, '#9c6234');
    px(ctx, 0, GROUND_Y + 24, VIRTUAL_W, 44, '#7d4925');
    px(ctx, 0, GROUND_Y + 68, VIRTUAL_W, 46, '#5c341a');
    px(ctx, 0, GROUND_Y + 114, VIRTUAL_W, VIRTUAL_H - (GROUND_Y + 114), '#3d2214');

    // 地层交界像素锯齿过渡
    for (let x = 0; x < VIRTUAL_W; x += 6) {
      const shift = (x % 12 === 0) ? 1 : 0;
      px(ctx, x, GROUND_Y + 23 + shift, 4, 2, '#7d4925');
      px(ctx, x, GROUND_Y + 67 + shift, 5, 2, '#5c341a');
      px(ctx, x, GROUND_Y + 113 + shift, 4, 2, '#3d2214');
    }

    // 地表草根阴影
    px(ctx, 0, GROUND_Y, VIRTUAL_W, 2, '#693d1d');

    // 随机像素小石粒与纹理点
    for (const sp of soilSpecks) {
      px(ctx, sp.x, sp.y, sp.w, sp.h, sp.color);
    }
  }

  /**
   * 绘制像素矿工大叔与绞盘机器
   */
  function drawMiner(ctx, timeSec, state, isHeavy, powerBuff) {
    const baseX = 160;
    const baseY = GROUND_Y - 3;

    // 绞盘底座与转轮
    px(ctx, baseX - 9, baseY - 7, 18, 7, '#5a6978');
    px(ctx, baseX - 8, baseY - 6, 16, 2, '#8b9bb4');
    px(ctx, baseX - 5, baseY - 5, 10, 4, '#2f3842');
    // 绞盘转动轮辐
    const spin = state === 'retracting' || state === 'extending';
    const angleFrame = spin ? Math.floor(timeSec * (isHeavy ? 6 : 16)) % 2 : 0;
    px(ctx, baseX - 3, baseY - 4, 6, 3, '#c98a12');
    px(ctx, baseX - 2 + angleFrame, baseY - 4, 2, 3, '#ffd43b');

    // 矿工身体（站在绞盘右侧稍偏后）
    const mx = baseX + 8;
    const strain = state === 'retracting' && isHeavy ? Math.round(Math.sin(timeSec * 24)) : 0;
    const bob = state === 'swinging' ? (Math.floor(timeSec * 2) % 2) : 0;
    const my = baseY - 19 + bob;

    // 裤子与靴子
    px(ctx, mx + 2, my + 13, 3, 6, '#2d4f8f');
    px(ctx, mx + 7, my + 13, 3, 6, '#2d4f8f');
    px(ctx, mx + 1, my + 17, 4, 2, '#382214');
    px(ctx, mx + 7, my + 17, 4, 2, '#382214');

    // 上衣（红衬衫 + 背带裤）
    px(ctx, mx + 1, my + 7, 10, 7, powerBuff ? '#ff6b35' : '#c93b3b');
    px(ctx, mx + 3, my + 9, 6, 5, '#3b66b8');
    px(ctx, mx + 3, my + 7, 1, 3, '#3b66b8');
    px(ctx, mx + 8, my + 7, 1, 3, '#3b66b8');
    px(ctx, mx + 3, my + 10, 1, 1, '#ffd43b');
    px(ctx, mx + 8, my + 10, 1, 1, '#ffd43b');

    // 手臂（操控绞盘摇柄）
    const armY = my + 9 + strain;
    px(ctx, mx - 3, armY, 5, 2, '#f7c59f');
    px(ctx, mx - 4, armY - 1, 2, 3, '#382214');

    // 头部与白胡子
    px(ctx, mx + 2, my + 2, 8, 6, '#f7c59f');
    // 眼睛
    px(ctx, mx + 3, my + 4, 1, 1, '#1a1423');
    px(ctx, mx + 6, my + 4, 1, 1, '#1a1423');
    // 蓬松白胡子
    px(ctx, mx + 1, my + 6, 9, 3, '#f0f4f8');
    px(ctx, mx + 2, my + 8, 7, 1, '#d1dce6');

    // 黄色矿工安全帽 + 头灯
    px(ctx, mx + 1, my, 10, 3, '#ffd43b');
    px(ctx, mx + 2, my - 1, 8, 1, '#ffe98a');
    px(ctx, mx, my + 2, 12, 1, '#c98a12');
    // 头灯
    px(ctx, mx + 1, my, 2, 2, '#ffffff');

    // 拉重物时的汗滴像素动画
    if (state === 'retracting' && isHeavy) {
      const dropY = my + 1 + (Math.floor(timeSec * 8) % 5);
      px(ctx, mx + 11, dropY, 1, 2, '#74c8ff');
    }
    // 大力水光环提示
    if (powerBuff) {
      const spark = Math.floor(timeSec * 6) % 2;
      px(ctx, mx + 11, my + 4 - spark, 2, 2, '#ffe066');
    }
  }

  /**
   * 绘制绳索与像素金属钩爪
   */
  function drawHookAndRope(ctx, pivotX, pivotY, hookX, hookY, angle, clamped) {
    // 像素化绳索（逐点绘制，避免斜线发虚）
    const dx = hookX - pivotX;
    const dy = hookY - pivotY;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
    for (let i = 0; i <= steps; i++) {
      const rx = pivotX + (dx * i) / steps;
      const ry = pivotY + (dy * i) / steps;
      px(ctx, rx, ry, 1, 1, i % 3 === 0 ? '#2b221a' : '#4a3a2a');
    }

    // 钩爪主体
    ctx.save();
    ctx.translate(Math.round(hookX), Math.round(hookY));
    ctx.rotate(angle - Math.PI / 2);

    // 钩爪连接环
    px(ctx, -2, -2, 4, 4, '#8b9bb4');
    px(ctx, -1, -1, 2, 2, '#d9e3f0');

    // 左右两只像素爪子（抓取时向内收拢）
    const spread = clamped ? 2 : 4;
    // 左爪
    px(ctx, -spread - 2, 2, 3, 2, '#5a6978');
    px(ctx, -spread - 3, 4, 2, 4, '#8b9bb4');
    px(ctx, -spread - 1, 7, 2, 2, '#d9e3f0');
    // 右爪
    px(ctx, spread - 1, 2, 3, 2, '#5a6978');
    px(ctx, spread + 1, 4, 2, 4, '#8b9bb4');
    px(ctx, spread - 1, 7, 2, 2, '#d9e3f0');

    ctx.restore();
  }

  /**
   * 绘制单个矿产/物品
   */
  function drawItem(ctx, item, timeSec) {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    const r = Math.round(item.radius);

    if (item.type === 'gold') {
      drawGoldNugget(ctx, x, y, r, timeSec, item.seed);
    } else if (item.type === 'rock') {
      drawRock(ctx, x, y, r);
    } else if (item.type === 'diamond') {
      drawDiamond(ctx, x, y, r, timeSec);
    } else if (item.type === 'bag') {
      drawMysteryBag(ctx, x, y, r);
    } else if (item.type === 'tnt') {
      drawTntBarrel(ctx, x, y, r);
    } else if (item.type === 'mole' || item.type === 'mole_diamond') {
      drawMole(ctx, x, y, item.dir, item.type === 'mole_diamond', timeSec);
    }
  }

  function drawGoldNugget(ctx, x, y, r, timeSec, seed) {
    // 外轮廓
    px(ctx, x - r + 1, y - r + 2, r * 2 - 2, r * 2 - 4, '#7a4900');
    px(ctx, x - r + 3, y - r, r * 2 - 6, r * 2, '#7a4900');
    // 暗金阴影
    px(ctx, x - r + 2, y - r + 3, r * 2 - 4, r * 2 - 6, '#cc8400');
    px(ctx, x - r + 4, y - r + 1, r * 2 - 8, r * 2 - 2, '#cc8400');
    // 主金体
    px(ctx, x - r + 3, y - r + 2, r * 2 - 6, r * 2 - 5, '#ffd43b');
    px(ctx, x - r + 5, y - r + 1, r * 2 - 10, r * 2 - 4, '#ffd43b');
    // 高光面
    px(ctx, x - r + 4, y - r + 3, Math.max(2, Math.floor(r * 0.7)), Math.max(2, Math.floor(r * 0.45)), '#fff4a3');

    // 定时像素闪光
    const blink = Math.floor(timeSec * 3 + seed) % 5 === 0;
    if (blink) {
      px(ctx, x + Math.floor(r * 0.3), y - Math.floor(r * 0.4), 2, 2, '#ffffff');
    }
  }

  function drawRock(ctx, x, y, r) {
    px(ctx, x - r + 1, y - r + 2, r * 2 - 2, r * 2 - 4, '#2c2f36');
    px(ctx, x - r + 3, y - r, r * 2 - 6, r * 2, '#2c2f36');
    px(ctx, x - r + 2, y - r + 3, r * 2 - 4, r * 2 - 6, '#5c6370');
    px(ctx, x - r + 4, y - r + 1, r * 2 - 8, r * 2 - 2, '#5c6370');
    px(ctx, x - r + 3, y - r + 2, Math.max(3, r), Math.max(2, r - 2), '#838b99');
    // 裂缝细节
    px(ctx, x, y, Math.max(2, Math.floor(r * 0.5)), 1, '#3b4048');
    px(ctx, x + 1, y + 1, 1, Math.max(2, Math.floor(r * 0.4)), '#3b4048');
  }

  function drawDiamond(ctx, x, y, r, timeSec) {
    // 像素菱形钻石
    px(ctx, x - 3, y - 4, 6, 2, '#2aa8d6');
    px(ctx, x - 5, y - 2, 10, 2, '#5ce1ff');
    px(ctx, x - 4, y, 8, 2, '#35b8e8');
    px(ctx, x - 2, y + 2, 4, 2, '#1f88b8');
    px(ctx, x - 1, y + 4, 2, 1, '#15668c');
    // 高光切面
    px(ctx, x - 2, y - 3, 3, 2, '#d9fbff');
    px(ctx, x - 1, y - 1, 2, 2, '#ffffff');
    // 星芒闪烁
    if (Math.floor(timeSec * 5) % 2 === 0) {
      px(ctx, x + 4, y - 4, 1, 3, '#ffffff');
      px(ctx, x + 3, y - 3, 3, 1, '#ffffff');
    }
  }

  function drawMysteryBag(ctx, x, y, r) {
    // 袋口
    px(ctx, x - 3, y - 6, 6, 2, '#c29259');
    px(ctx, x - 2, y - 4, 4, 1, '#8c2d2d');
    // 袋身
    px(ctx, x - 6, y - 3, 12, 9, '#7a5228');
    px(ctx, x - 5, y - 2, 10, 7, '#c29259');
    px(ctx, x - 4, y - 1, 8, 5, '#deb178');
    // 红色像素问号
    px(ctx, x - 1, y - 1, 3, 1, '#9e1c1c');
    px(ctx, x + 1, y, 1, 2, '#9e1c1c');
    px(ctx, x, y + 1, 1, 1, '#9e1c1c');
    px(ctx, x, y + 3, 1, 1, '#9e1c1c');
  }

  function drawTntBarrel(ctx, x, y, r) {
    px(ctx, x - 7, y - 8, 14, 16, '#401414');
    px(ctx, x - 6, y - 7, 12, 14, '#c92a2a');
    // 铁箍
    px(ctx, x - 6, y - 5, 12, 2, '#5a6978');
    px(ctx, x - 6, y + 3, 12, 2, '#5a6978');
    // 中间白色标签与像素字标
    px(ctx, x - 5, y - 2, 10, 4, '#fff3bf');
    px(ctx, x - 4, y - 1, 2, 2, '#c92a2a');
    px(ctx, x - 1, y - 1, 2, 2, '#1a1423');
    px(ctx, x + 2, y - 1, 2, 2, '#c92a2a');
  }

  function drawMole(ctx, x, y, dir, hasDiamond, timeSec) {
    const step = Math.floor(timeSec * 8) % 2;
    const f = dir >= 0 ? 1 : -1;
    // 身体
    px(ctx, x - 6, y - 3, 12, 7, '#4f3b32');
    px(ctx, x - 5, y - 2, 10, 5, '#73574a');
    // 鼻子与眼睛
    px(ctx, x + f * 5, y - 1, 2, 2, '#ff9eb5');
    px(ctx, x + f * 3, y - 2, 1, 1, '#111');
    // 小脚
    px(ctx, x - 4 + step, y + 4, 2, 2, '#ff9eb5');
    px(ctx, x + 2 - step, y + 4, 2, 2, '#ff9eb5');
    // 如果头顶叼着钻石
    if (hasDiamond) {
      drawDiamond(ctx, x + f * 4, y - 6, 4, timeSec);
    }
  }

  /**
   * 绘制像素粒子与飘浮得分
   */
  function drawParticles(ctx, particles) {
    for (const p of particles) {
      px(ctx, p.x, p.y, p.size, p.size, p.color);
    }
  }

  function drawFloatingTexts(ctx, texts) {
    ctx.save();
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    for (const t of texts) {
      ctx.fillStyle = '#000000';
      ctx.fillText(t.text, Math.round(t.x) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
    }
    ctx.restore();
  }

  global.PixelSprites = {
    VIRTUAL_W,
    VIRTUAL_H,
    GROUND_Y,
    drawSkyAndSurface,
    drawUnderground,
    drawMiner,
    drawHookAndRope,
    drawItem,
    drawParticles,
    drawFloatingTexts,
  };
})(window);
