/**
 * ============================================================================
 * main.js —— FLOCK CRUSH · 粉碎鸟群 入口
 * ----------------------------------------------------------------------------
 * 流程：域名锁守卫 → 开屏加载（动画进度）→ 菜单（LOGO + 引导 + 点击开始）
 *   → 游戏循环（20ms 固定步长，原作节奏）→ 结算 → 分享 / 再来一局。
 * 输入：鼠标点击 / 触屏 / 空格 = 合拢破碎机（与原作一致）。
 * ============================================================================
 */
import { GAME_CONFIG } from '../config/game.config.js';
import { initLocale, t } from '../config/locales.js';
import { Assets } from './core/assets.js';
import { AudioManager } from './core/audio.js';
import { GameLoop } from './core/loop.js';
import { DomainLock } from './core/domainLock.js';
import { Save } from './core/save.js';
import { Share } from './core/share.js';
import { Ads } from './core/ads.js';
import { SDK } from './sdk/sdk.js';
import { GameEngine } from './game/engine.js';
import { UI } from './ui/ui.js';

/* ---------------------------------------------------------------- 基础 */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const uiRoot = document.getElementById('ui-root');

initLocale(GAME_CONFIG.meta.lang);
SDK.init();

/* ---------------------------------------------------------------- 域名锁 */
const authorized = DomainLock.guard({
  onLock: (total) => ui.buildDomainLock(total),
  onTick: (left) => ui.updateDomainCount(left),
});

/* ---------------------------------------------------------------- 资源清单 */
const MANIFEST = {
  images: [
    'assets/images/crusher_head.png',
    'assets/images/crusher_shaft.png',
    'assets/images/bird1.png',
    'assets/images/bird2.png',
    'assets/images/bird3.png',
    'assets/images/logo.png',
    'assets/images/gameover.png',
    'assets/images/button.png',
    'assets/images/hand.png',
    'assets/images/blood_drop.png',
    'assets/images/anger_steam.png',
    'assets/images/bg_sky.jpg',
    'assets/images/bg_mid.png',
    'assets/images/bg_ground.png',
  ],
  audio: [
    'assets/audio/slide.wav', 'assets/audio/clang.wav',
    'assets/audio/kick1.wav', 'assets/audio/kick2.wav', 'assets/audio/kick3.wav',
    'assets/audio/kick4.wav', 'assets/audio/kick5.wav',
    'assets/audio/squish1.wav', 'assets/audio/squish2.wav',
    'assets/audio/coin1.wav', 'assets/audio/coin2.wav', 'assets/audio/coin3.wav',
    'assets/audio/coin4.wav', 'assets/audio/ui_click.wav', 'assets/audio/ui_open.wav',
    'assets/audio/gameover.wav', 'assets/audio/best.wav',
    'assets/audio/bgm_game.wav', 'assets/audio/bgm_menu.wav',
  ],
};

const assets = new Assets();
const audio = new AudioManager(assets);
const ads = new Ads();
ads.onEvent = (name, data) => SDK.track(name, data);
Share.hook((name, data) => SDK.track(name, data));

const engine = new GameEngine(assets, audio, {
  onScore: (n) => ui.setScore(n),
  onCombo: (n) => ui.showCombo(n),
  onGameOver: (result) => handleGameOver(result),
  onRunStart: () => {
    SDK.trackStart({ score: 0 });
    audio.music(GAME_CONFIG.audio.bgmGame);
    ui.showMenu(false);
    hideGuideHand();
  },
});
const ui = new UI(uiRoot);

/* ---------------------------------------------------------------- 状态 */
let state = 'loading';        // loading → menu → playing → over
let best = Save.getBest();
let currentResult = null;

/* ---------------------------------------------------------------- 画布尺寸 */
function resize() {
  const ww = Math.ceil(window.innerWidth);
  const hh = Math.ceil(window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, GAME_CONFIG.canvas.maxPixelRatio);
  canvas.width = ww * dpr;
  canvas.height = hh * dpr;
  canvas.style.width = ww + 'px';
  canvas.style.height = hh + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  engine.resize(ww, hh, dpr);
  // 竖屏提示
  if (GAME_CONFIG.canvas.portraitHint) {
    ui.setRotate(hh > ww * 1.05 && 'ontouchstart' in window);
  }
}
window.addEventListener('resize', resize);

/* ---------------------------------------------------------------- 渲染 */
const loop = new GameLoop(
  () => { if (state === 'playing' || state === 'over') engine.step(); },
  () => {
    engine.render(ctx);
  },
);

/* ---------------------------------------------------------------- 输入 */
function pound() {
  audio.unlock();
  if (!authorized) return;
  if (state === 'menu') {
    startGame();
    return;
  }
  if (state === 'playing') {
    engine.pound();
  }
  // state === 'over'：必须点「再来一局」按钮（与原作一致）
}

document.body.addEventListener('mousedown', pound);
document.body.addEventListener('touchstart', (e) => {
  // 分享面板 / 引导按钮内的触摸不触发合拢
  if (e.target.closest('.share-layer, .guide, .gameover, .domain-lock')) return;
  pound();
}, { passive: true });
document.body.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.key === ' ') {
    e.preventDefault();
    pound();
  }
});

/* ---------------------------------------------------------------- 流程 */
function startGame() {
  ui.showMenu(false);
  engine.startRun();
  state = 'playing';
  // 首次游玩：显示操作引导浮层
  if (!Save.getGuideSeen()) {
    ui.buildGuide();
  } else {
    showGuideHand();
  }
}

let handTimer = 0;
function showGuideHand() {
  // 开局前 5 秒显示手势提示（点击图标在破碎机附近律动）
  const hud = document.querySelector('.hud');
  if (!hud || hud.querySelector('.tap-hand')) return;
  const hand = document.createElement('div');
  hand.className = 'tap-hand';
  hand.innerHTML = `<img alt="" src="${(window.__EMBEDDED_IMAGES__ && window.__EMBEDDED_IMAGES__['assets/images/hand.png']) || 'assets/images/hand.png'}"/><span>${t('tapOrSpace')}</span>`;
  hud.appendChild(hand);
  handTimer = setTimeout(() => hideGuideHand(), 5200);
}
function hideGuideHand() {
  if (handTimer) { clearTimeout(handTimer); handTimer = 0; }
  const hand = document.querySelector('.tap-hand');
  if (hand) { hand.classList.add('out'); setTimeout(() => hand.remove(), 350); }
}

async function handleGameOver(result) {
  state = 'over';
  currentResult = result;
  audio.music(null);
  audio.play('gameover');
  const isNewBest = result.score > best;
  if (isNewBest) {
    best = result.score;
    Save.setBest(best);
    setTimeout(() => audio.play('best'), 900);
  }
  SDK.trackGameOver({ score: result.score, crushed: result.crushed, maxCombo: result.maxCombo });
  ui.buildGameOver(result, isNewBest);
  // 插屏广告（按频次与开关，失败静默）
  ads.showInterstitial('gameover_interstitial');
}

/* ---------------------------------------------------------------- 分享 */
ui.onShare = async (platform, nickname) => {
  const how = await Share.share(platform, nickname);
  if (how === 'card') ui.shareFeedback(t('shareCard'));
  else if (how === 'url' || how === 'native') ui.shareFeedback(t('shareNative'));
};

/* ---------------------------------------------------------------- 启动 */
async function boot() {
  resize();
  if (!authorized) return;

  // 开屏加载（动画进度，禁止纯静态进度条）
  const splash = ui.buildSplash();
  await assets.load(MANIFEST, (l, total) => splash.setProgress(l / total));
  splash.setProgress(1);
  SDK.trackLoad({});

  engine.sprites.buildAngryFrames();
  Share.setSnapshot(() => {
    try { return canvas.toDataURL('image/png'); } catch (e) { return null; }
  });
  const logoImg = assets.img('logo');
  if (logoImg) Share.setLogo(logoImg);
  await ads.init();

  ui.buildHud();
  ui.setScore(0);
  ui.buildMenu(best);
  ui.buildRotateHint();

  // 「再来一局」回调
  ui.onPound = () => {
    state = 'playing';
    engine.startRun();
    audio.music(GAME_CONFIG.audio.bgmGame);
    if (!Save.getGuideSeen()) ui.buildGuide();
  };

  setTimeout(() => {
    splash.finish();
    state = 'menu';
    audio.music(GAME_CONFIG.audio.bgmMenu);
    ui.showMenu(true);
  }, 600);

  loop.start();
}

boot();

/* 调试 / 采集钩子（交付工具 capture.cjs 使用，线上无副作用） */
window.__FC__ = {
  get engine() { return engine; },
  get state() { return state; },
  startGame,
};
