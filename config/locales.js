/**
 * ============================================================================
 * FLOCK CRUSH · 粉碎鸟群 —— 多语言文案（英文 / 中文）
 * ----------------------------------------------------------------------------
 * 默认语言为英文（GAME_CONFIG.meta.lang 控制），URL ?lang=zh 可临时覆盖；
 * 游戏内不提供语言切换按钮，语言统一由配置决定。
 * 全部页面只显示一种语言，禁止中英混排。
 * ============================================================================
 */

/** 文案表：key => { en, zh } */
const STRINGS = {
  /* ---------- 开屏加载 ---------- */
  loading:        { en: 'LOADING',                 zh: '加载中' },
  splashSite:     { en: 'pipygames.com',           zh: 'pipygames.com' },
  splashTip:      { en: 'SLAM THE CRUSHERS!',      zh: '合拢破碎机！' },

  /* ---------- 通用 ---------- */
  tapToStart:     { en: 'CLICK TO START',          zh: '点击开始' },
  tapOrSpace:     { en: 'CLICK OR PRESS SPACE',    zh: '点击或按空格' },
  score:          { en: 'SCORE',                   zh: '分数' },
  best:           { en: 'BEST',                    zh: '最高分' },
  comboPop:       { en: 'COMBO ×{0}!',             zh: '{0} 连击！' },
  playAgain:      { en: 'PLAY AGAIN',              zh: '再来一局' },
  shareGame:      { en: 'SHARE',                   zh: '分享' },

  /* ---------- 玩法引导 ---------- */
  guideTitle:     { en: 'CRUSH THE FLOCK!',        zh: '粉碎鸟群！' },
  guideLine1:     { en: 'Birds are coming to steal your gears.', zh: '小鸟们正飞来偷你的齿轮。' },
  guideLine2:     { en: 'Click / tap / Space to slam the crushers shut.', zh: '点击 / 触屏 / 空格，让破碎机瞬间合拢。' },
  guideLine3:     { en: 'Squish them between the jaws — but never let one slip past!', zh: '把小鸟压扁在钳口之间——千万别放走一只！' },
  guideEdge:      { en: 'EDGE HITS = ANGRY BIRDS', zh: '打到边缘 = 激怒小鸟' },
  guideGo:        { en: 'GOT IT, GO!',             zh: '知道了，开始！' },

  /* ---------- 结算 ---------- */
  overTitle:      { en: 'GAME OVER',               zh: '游戏结束' },
  overScore:      { en: 'SCORE',                   zh: '本局分数' },
  overBest:       { en: 'BEST',                    zh: '最高分' },
  newBest:        { en: 'NEW BEST!',               zh: '新纪录！' },
  birdCrushed:    { en: 'BIRDS CRUSHED',           zh: '压扁小鸟' },
  maxCombo:       { en: 'MAX COMBO',               zh: '最高连击' },

  /* ---------- 难度分段 ---------- */
  stage1:         { en: 'WARM-UP',                 zh: '热身' },
  stage2:         { en: 'RUSH',                    zh: '加速' },
  stage3:         { en: 'STORM',                   zh: '风暴' },
  stage4:         { en: 'FRENZY',                  zh: '狂潮' },

  /* ---------- 域名锁 ---------- */
  domainWarn:     { en: 'This site is not authorized to run this game.', zh: '当前站点未获得授权，无法运行本游戏。' },
  domainJump:     { en: 'Redirecting to pipygames.com in {0}s...',       zh: '{0} 秒后自动跳转至 pipygames.com...' },

  /* ---------- 分享 ---------- */
  shareTitle:     { en: 'SHARE THE FUN',           zh: '分享快乐' },
  shareNick:      { en: 'Your nickname (optional)', zh: '你的昵称（可选）' },
  shareCopied:    { en: 'Link copied! Paste it in the App.', zh: '链接已复制，去 App 粘贴发布吧！' },
  shareCard:      { en: 'Card saved! Post it with the link.', zh: '卡片已保存，配上链接发布吧！' },
  shareNative:    { en: 'Thanks for sharing!',     zh: '感谢分享！' },
  shareInvite:    { en: 'invites you to crush the flock at', zh: '邀请你来「粉碎鸟群」一起压扁小鸟：' },

  /* ---------- 竖屏提示 ---------- */
  rotateHint:     { en: 'Please rotate your device to landscape', zh: '请将设备横过来游玩' },
};

/** 当前语言（由 initLocale 设置） */
let currentLang = 'en';

/**
 * 初始化语言：优先 URL ?lang=，其次配置默认值
 * @param {string} def 默认语言（GAME_CONFIG.meta.lang）
 * @returns {string} 生效语言
 */
export function initLocale(def) {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    currentLang = (q === 'zh' || q === 'en') ? q : (def || 'en');
  } catch (e) { currentLang = def || 'en'; }
  return currentLang;
}

/** 获取当前语言 */
export function getLang() { return currentLang; }

/**
 * 取文案（缺失时回落英文，再缺失返回 key 本身）
 * @param {string} key 文案键
 * @param {...(string|number)} args {0} 占位参数
 * @returns {string}
 */
export function t(key, ...args) {
  const s = STRINGS[key];
  if (!s) return key;
  let out = s[currentLang] != null ? s[currentLang] : s.en;
  args.forEach((a, i) => { out = out.replace('{' + i + '}', String(a)); });
  return out;
}
