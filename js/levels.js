/**
 * 关卡目标、矿产配置、随机防重叠布矿与关间商店道具
 */
(function (global) {
  const { VIRTUAL_W, VIRTUAL_H, GROUND_Y } = global.PixelSprites;

  const ITEM_PRESETS = {
    gold_small: { type: 'gold', radius: 6, weight: 1.4, value: 50, label: '小金块' },
    gold_mid: { type: 'gold', radius: 10, weight: 2.6, value: 150, label: '中金块' },
    gold_big: { type: 'gold', radius: 15, weight: 4.9, value: 500, label: '大金块' },
    rock_small: { type: 'rock', radius: 8, weight: 3.3, value: 15, label: '小石头' },
    rock_big: { type: 'rock', radius: 13, weight: 5.8, value: 25, label: '大石头' },
    diamond: { type: 'diamond', radius: 6, weight: 1.0, value: 600, label: '钻石' },
    bag: { type: 'bag', radius: 7, weight: 2.0, value: 0, label: '神秘袋' },
    tnt: { type: 'tnt', radius: 9, weight: 1.0, value: 0, label: 'TNT炸药桶' },
    mole: { type: 'mole', radius: 7, weight: 1.1, value: 5, label: '小矿鼠', speed: 24 },
    mole_diamond: { type: 'mole_diamond', radius: 7, weight: 1.1, value: 605, label: '钻鼠', speed: 28 },
  };

  function getLevelTarget(level) {
    if (level === 1) return 650;
    if (level === 2) return 1250;
    if (level === 3) return 2100;
    // 之后每关稳步增加目标额度
    return Math.round(2100 + (level - 3) * 950 + Math.pow(level - 3, 1.35) * 180);
  }

  function getLevelDuration() {
    return 60;
  }

  /**
   * 为指定关卡生成矿产列表
   */
  function generateLevelItems(level) {
    const plan = [];

    if (level === 1) {
      plan.push(
        'gold_big', 'gold_big',
        'gold_mid', 'gold_mid', 'gold_mid',
        'gold_small', 'gold_small', 'gold_small', 'gold_small',
        'rock_small', 'rock_small', 'rock_big',
        'bag', 'bag'
      );
    } else if (level === 2) {
      plan.push(
        'gold_big', 'gold_big',
        'gold_mid', 'gold_mid', 'gold_mid',
        'gold_small', 'gold_small', 'gold_small',
        'diamond',
        'rock_small', 'rock_small', 'rock_big', 'rock_big',
        'bag', 'bag',
        'tnt'
      );
    } else if (level === 3) {
      plan.push(
        'gold_big', 'gold_big', 'gold_big',
        'gold_mid', 'gold_mid',
        'gold_small', 'gold_small',
        'diamond', 'diamond',
        'mole_diamond', 'mole',
        'rock_small', 'rock_small', 'rock_big', 'rock_big',
        'bag', 'bag',
        'tnt'
      );
    } else {
      // 动态高阶关卡
      const bigGolds = Math.min(4, 2 + Math.floor(level / 3));
      const diamonds = Math.min(4, 1 + Math.floor(level / 2));
      const moles = Math.min(3, 1 + Math.floor(level / 3));
      const tnts = Math.min(3, 1 + Math.floor(level / 4));
      const rocks = Math.min(6, 3 + Math.floor(level / 2));

      for (let i = 0; i < bigGolds; i++) plan.push('gold_big');
      for (let i = 0; i < 3; i++) plan.push('gold_mid');
      for (let i = 0; i < 3; i++) plan.push('gold_small');
      for (let i = 0; i < diamonds; i++) plan.push('diamond');
      for (let i = 0; i < moles; i++) plan.push(i % 2 === 0 ? 'mole_diamond' : 'mole');
      for (let i = 0; i < 2; i++) plan.push('bag');
      for (let i = 0; i < tnts; i++) plan.push('tnt');
      for (let i = 0; i < rocks; i++) plan.push(i % 2 === 0 ? 'rock_big' : 'rock_small');
    }

    const items = [];
    let idCounter = 1;

    for (const key of plan) {
      const preset = ITEM_PRESETS[key];
      const placed = findNonOverlappingPos(preset, items);
      if (!placed) continue;

      items.push({
        id: idCounter++,
        presetKey: key,
        type: preset.type,
        x: placed.x,
        y: placed.y,
        radius: preset.radius,
        weight: preset.weight,
        value: preset.value,
        label: preset.label,
        speed: preset.speed || 0,
        dir: Math.random() < 0.5 ? 1 : -1,
        seed: Math.random() * 10,
        caught: false,
      });
    }

    return items;
  }

  function findNonOverlappingPos(preset, existing) {
    const marginX = preset.radius + 12;
    const minY = GROUND_Y + 24 + preset.radius;
    const maxY = VIRTUAL_H - preset.radius - 8;

    // 偏重、价值高的大金块和钻石倾向放在较深土层
    const preferDeep = preset.type === 'diamond' || preset.radius >= 14;
    const startY = preferDeep ? GROUND_Y + 62 : minY;

    for (let attempt = 0; attempt < 90; attempt++) {
      const x = marginX + Math.random() * (VIRTUAL_W - marginX * 2);
      const y = startY + Math.random() * Math.max(10, maxY - startY);

      // 避免紧贴矿工正下方太浅的位置
      if (Math.abs(x - VIRTUAL_W / 2) < 28 && y < GROUND_Y + 38) continue;

      let overlap = false;
      for (const other of existing) {
        const dist = Math.hypot(x - other.x, y - other.y);
        if (dist < preset.radius + other.radius + 7) {
          overlap = true;
          break;
        }
      }
      if (!overlap) {
        return { x, y };
      }
    }
    return null;
  }

  /**
   * 生成本关结束后的商店货架商品
   */
  function generateShopStock(level) {
    const scale = 1 + Math.min(level - 1, 8) * 0.12;
    const randPrice = (base, spread) =>
      Math.round((base + Math.random() * spread) * scale / 5) * 5;

    return [
      {
        id: 'dynamite',
        icon: '💣',
        name: '矿工炸药',
        desc: '拉回石头等重物时按 W / ↑ 键引爆，立刻摆脱负担！',
        price: randPrice(120, 120),
        bought: false,
        repeatable: true,
      },
      {
        id: 'strength',
        icon: '🧪',
        name: '大力药水',
        desc: '下一关拉回重物的速度大幅提升，轻松起吊大金块！',
        price: randPrice(160, 120),
        bought: false,
      },
      {
        id: 'clover',
        icon: '🍀',
        name: '幸运四叶草',
        desc: '下一关打开神秘袋时，更容易获得巨额金币或炸药！',
        price: randPrice(100, 90),
        bought: false,
      },
      {
        id: 'polish',
        icon: '💎',
        name: '钻石抛光剂',
        desc: '下一关所有钻石光彩倍增，单颗价值飙升至 $900！',
        price: randPrice(200, 120),
        bought: false,
      },
      {
        id: 'rockbook',
        icon: '📘',
        name: '奇石收藏册',
        desc: '下一关所有石头的收购价格翻 3 倍，不再白忙活！',
        price: randPrice(70, 70),
        bought: false,
      },
    ];
  }

  global.LevelSystem = {
    getLevelTarget,
    getLevelDuration,
    generateLevelItems,
    generateShopStock,
  };
})(window);
