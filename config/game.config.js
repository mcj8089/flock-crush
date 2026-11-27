/**
 * ============================================================================
 * FLOCK CRUSH · 粉碎鸟群 —— 全局游戏配置
 * ----------------------------------------------------------------------------
 * 集中管理：元信息 / 画布 / 全部玩法数值（对齐原作 1:1，禁止改动手感） /
 * 美术尺寸 / 音频 / 主题。所有需要调参的地方都改这里，逻辑禁止硬编码数字。
 * ----------------------------------------------------------------------------
 * 「对齐原作」注记（原作《Squishy Bird》数值，全部 1:1 锁定）：
 *   固定步长 20ms（每帧）；管道宽 148，水平居中；
 *   默认开口 bottom_pipe_gap = 270，合拢速度 -50/帧，压到 -3 后保持 5 帧，
 *   张开用 lerp 0.15 回弹；
 *   小鸟生成间隔 nbfr 从 100 递减：nbfr = (nbfr-13)*0.996 + 13（下限 ~13）；
 *   小鸟初速 svx = 3 + rand*2 + ((100-nbfr)/20)^2，vy = -13 - rand*13；
 *   重力 +0.6/帧，触底反弹 vy = -8 - rand*6，反弹线 bottom_pipe_gap/2 - 40；
 *   判定：xx ∈ [pipe_x-40, pipe_x+178] 进入危险区；压扁判定 xx 距管边 10px；
 *   得分 = (Σ(1+anger)) × 连击数，再平方；漏鸟（xx > pipe_x+148+200）判负。
 * ============================================================================
 */
export const GAME_CONFIG = {
  /* ---------------- 版本与标识 ---------------- */
  meta: {
    id: 'flock-crush',                     // 游戏 ID（存档 / 埋点 / 分享文件名共用）
    title: 'Flock Crush',                  // 英文标题
    titleZh: '粉碎鸟群',                    // 中文标题
    version: '1.0.0',
    site: 'pipygames.com',
    siteUrl: 'https://pipygames.com',
    lang: 'en',                            // 界面语言（'en' | 'zh'），URL ?lang= 可临时覆盖
  },

  /* ---------------- 画布（全屏横版，禁止竖屏） ---------------- */
  canvas: {
    fit: 'fullscreen',                     // 全屏：画布 = 窗口尺寸（与原作一致）
    maxPixelRatio: 2,                      // DPR 上限，防高分屏过度绘制
    portraitHint: true,                    // 竖屏时显示「请横屏游玩」提示层
  },

  /* ---------------- 玩法数值（原作 1:1 锁定，禁止改动） ---------------- */
  play: {
    stepMs: 20,                            // 固定逻辑步长（原作 20ms）
    maxCatchUp: 10,                        // 落后帧补偿上限（原作 10）
    groundH: 88,                           // 地面高度（原作 88）
    pipeW: 148,                            // 破碎机宽度（原作管道 148）
    bottomPipeGap: 270,                    // 默认开口（原作 270）
    pipeGapMin: -3,                        // 合拢极限（原作 -3，两侧机头重叠 3px）
    pipeCloseSpeed: 50,                    // 合拢速度（原作每帧 -50）
    pipeHoldFrames: 5,                     // 压底保持帧数（原作 5）
    pipeOpenLerp: 0.15,                    // 张开回弹插值（原作 0.15）
    clangShakeFrames: 12,                  // 空击金属晃动帧数（原作 12）
    clangShakeAmp: 3,                      // 晃动幅度 px（原作 cos(fr*PI)*3）
    // 小鸟（原作数值）
    bird: {
      spawnStart: 100,                     // 初始生成间隔（帧）
      spawnFloor: 13,                      // 生成间隔下限
      spawnDecay: 0.996,                   // 间隔衰减系数
      gapKeep: 13,                         // 间隔公式常数
      w: 85, h: 60,                        // 逻辑碰撞盒（原作 85x60）
      drawH: 92,                           // 实际绘制高（新美术等比）
      vyMin: -13, vyRand: 13,              // 初始 vy = -13 - rand*13
      vxBase: 3, vxRand: 2,                // svx = 3 + rand*2 + ((100-nbfr)/20)^2
      gravity: 0.6,                        // 重力（原作 +0.6/帧）
      vxRestore: 1,                        // vx 向 svx 回复速度
      angerSpeedUp: 1.5,                   // 每级激怒附加前冲（原作 +1.5）
      bounceVyMin: -8, bounceVyRand: 6,    // 触底反弹 vy = -8 - rand*6
      bounceLine: 95,                      // 反弹线 = bottomPipeGap/2 - 40
      dangerL: 40, dangerR: 30,            // 危险区外扩（原作 -40 / +148+30）
      squishEdge: 10,                      // 压扁/踢飞边缘判定（原作 10px）
      invincibleFrames: 5,                 // 踢飞后无敌帧（原作 5）
      missLine: 200,                       // 漏鸟判负线 = pipe_x + 148 + 200
      despawnX: 311,                       // 出屏回收 = ww + 311
      angerKickMul: 8,                     // 踢飞速度激怒加成（原作 *8）
      wingFps: 0.4,                        // 翅膀动画帧推进（原作 +0.4）
    },
    // 计分（原作公式）
    score: {
      base: 1,                             // 每只基础分
      angerBonus: 1,                       // 每级激怒附加
      comboMul: true,                      // × 连击数
      square: true,                        // 再平方（原作 new_points^2）
    },
  },

  /* ---------------- 美术资源尺寸（2x 资源，逻辑尺寸绘制） ---------------- */
  art: {
    crusherHeadH: 205,                     // 机头逻辑高（296x410 → 148 宽等比）
    shaftTileH: 202,                       // 轴身逻辑高（296x405 → 148 宽等比）
    bgSky: 'assets/images/bg_sky.jpg',
    bgMid: 'assets/images/bg_mid.png',
    bgGround: 'assets/images/bg_ground.png',
    midH: 216,                             // 中景逻辑高（原作 trees 216）
    groundH: 88,
  },

  /* ---------------- 音频 ---------------- */
  audio: {
    volume: 0.9,
    musicVolume: 0.55,
    bgmGame: 'assets/audio/bgm_game.wav',
    bgmMenu: 'assets/audio/bgm_menu.wav',
  },

  /* ---------------- 主题配色（工业钢铁 × 天空蓝，全新配色） ---------------- */
  theme: {
    skyTint: 'rgba(120,190,235,0.10)',
    hudOutline: 'rgba(20,26,38,0.92)',
    hudFill: '#ffffff',
    scoreSize: 34,
    accentOrange: '#ff8a2b',
    accentCyan: '#37e0ff',
    danger: '#ff5340',
  },

  /* ---------------- 调试 ---------------- */
  debug: {
    showHitAreas: false,                   // 显示判定热区（调试）
    skipSplash: false,                     // 跳过开屏（调试）
    mute: false,                           // 静音（调试）
  },
};
