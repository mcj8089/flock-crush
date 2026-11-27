/**
 * ============================================================================
 * ui.js —— DOM 界面层（开屏 / 菜单 / HUD / 引导 / 结算 / 分享 / 域名锁）
 * ----------------------------------------------------------------------------
 * 全部界面由本模块动态构建，风格与游戏统一（钢铁破碎机主题）：
 * · 开屏：破碎机钳口动画 + 品牌标识（pipygames.com），禁止纯静态进度条；
 * · 菜单：LOGO 律动 + 玩法引导（首次进入）+ 点击开始；
 * · HUD：顶部描边大数字（与原作 49 层描边等效的多重 text-shadow）；
 * · 结算：GAME OVER 横幅 + 分数 / 最高分 / 统计 + 再来一局 + 分享；
 * · 分享：昵称输入 + 9 平台宫格（展开/收起动画）+ 卡片生成提示。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { t, getLang } from '../../config/locales.js';
import { PLATFORMS, ICON_PATHS } from '../core/share.js';
import { Save } from '../core/save.js';

const SITE = GAME_CONFIG.meta.site;

/** 便捷 DOM 构建 */
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

export class UI {
  constructor(root) {
    this.root = root;
    this.onPound = null;          // 点击开始 / 再来一局回调
    this.onShare = null;          // (platform, nickname) 回调
    this.shareOpen = false;
  }

  /* ------------------------------------------------------------ 开屏加载 */

  /**
   * 构建开屏加载层（破碎机钳口节奏开合 + 粒子 + 进度）
   * @returns {{el:HTMLElement, setProgress:(p:number)=>void, finish:()=>void}}
   */
  buildSplash() {
    const layer = el('div', 'splash');
    layer.innerHTML = `
      <div class="splash-inner">
        <div class="splash-brand">${SITE}</div>
        <div class="splash-logo">FLOCK<span>CRUSH</span></div>
        <div class="splash-crushers">
          <div class="crusher crusher-top"><i></i><i></i><i></i><b class="jaw"></b></div>
          <div class="splash-bird">🐦</div>
          <div class="crusher crusher-bot"><b class="jaw"></b><i></i><i></i><i></i></div>
        </div>
        <div class="splash-bar"><div class="splash-fill"></div></div>
        <div class="splash-pct">0%</div>
        <div class="splash-tip">${t('splashTip')}</div>
      </div>`;
    // 注意：🦁 禁止 emoji 占位 —— 用图片替换小鸟位
    const birdSlot = layer.querySelector('.splash-bird');
    birdSlot.innerHTML = '';
    const birdImg = el('img', 'splash-bird-img');
    birdImg.src = (window.__EMBEDDED_IMAGES__ && window.__EMBEDDED_IMAGES__['assets/images/bird2.png'])
      || 'assets/images/bird2.png';
    birdImg.alt = '';
    birdSlot.appendChild(birdImg);

    this.root.appendChild(layer);
    const fill = layer.querySelector('.splash-fill');
    const pct = layer.querySelector('.splash-pct');
    return {
      el: layer,
      setProgress(p) {
        const v = Math.round(Math.max(0, Math.min(1, p)) * 100);
        fill.style.width = v + '%';
        pct.textContent = v + '%';
        layer.classList.toggle('slam', v >= 100);
      },
      finish() {
        layer.classList.add('out');
        setTimeout(() => layer.remove(), 650);
      },
    };
  }

  /* ------------------------------------------------------------ 菜单 */

  buildMenu(best) {
    const layer = el('div', 'menu');
    layer.innerHTML = `
      <img class="menu-logo" alt="Flock Crush"
           src="${(window.__EMBEDDED_IMAGES__ && window.__EMBEDDED_IMAGES__['assets/images/logo.png']) || 'assets/images/logo.png'}" />
      <div class="menu-best">${t('best')} <b>${best}</b></div>
      <div class="menu-cta">${t('tapToStart')}</div>
      <div class="menu-hand"><img alt=""
        src="${(window.__EMBEDDED_IMAGES__ && window.__EMBEDDED_IMAGES__['assets/images/hand.png']) || 'assets/images/hand.png'}"/></div>
      <div class="menu-site">${SITE}</div>`;
    this.root.appendChild(layer);
    this.menuEl = layer;
    return layer;
  }

  showMenu(v) { if (this.menuEl) this.menuEl.classList.toggle('hidden', !v); }

  /* ------------------------------------------------------------ 玩法引导（首次） */

  buildGuide() {
    const layer = el('div', 'guide');
    layer.innerHTML = `
      <div class="guide-panel">
        <h2>${t('guideTitle')}</h2>
        <p>${t('guideLine1')}</p>
        <p>${t('guideLine2')}</p>
        <p>${t('guideLine3')}</p>
        <div class="guide-warn">${t('guideEdge')}</div>
        <button class="btn guide-ok">${t('guideGo')}</button>
      </div>`;
    this.root.appendChild(layer);
    return new Promise((resolve) => {
      layer.querySelector('.guide-ok').addEventListener('click', (e) => {
        e.stopPropagation();
        layer.classList.add('out');
        setTimeout(() => layer.remove(), 350);
        Save.setGuideSeen();
        resolve();
      });
      // 拦截鼠标/触摸按下，避免点弹窗时误触发破碎机合拢（不拦 click，按钮才能收到）
      layer.addEventListener('mousedown', (e) => e.stopPropagation());
      layer.addEventListener('touchstart', (e) => e.stopPropagation());
    });
  }

  /* ------------------------------------------------------------ HUD */

  buildHud() {
    const layer = el('div', 'hud');
    layer.innerHTML = `
      <div class="hud-score">0</div>
      <div class="hud-best hidden"></div>`;
    this.root.appendChild(layer);
    this.hudEl = layer;
    return layer;
  }

  setScore(n) {
    if (!this.hudEl) return;
    const scoreEl = this.hudEl.querySelector('.hud-score');
    if (!scoreEl) return;
    scoreEl.textContent = n;
    // 分值变化弹跳动画（实时反馈每次得分）
    scoreEl.classList.remove('bump');
    void scoreEl.offsetWidth;   // 强制 reflow 重新触发动画
    scoreEl.classList.add('bump');
  }

  /** 连击提示（≥2 连击时大字弹出，越大越夸张） */
  showCombo(n) {
    if (!this.hudEl) return;
    let pop = this.hudEl.querySelector('.combo-pop');
    if (!pop) {
      pop = el('div', 'combo-pop');
      this.hudEl.appendChild(pop);
    }
    pop.textContent = t('comboPop', n);
    // 连击越高字号越大（封顶 72px），颜色越暖
    const size = Math.min(40 + n * 6, 72);
    pop.style.fontSize = size + 'px';
    pop.classList.remove('hit');
    void pop.offsetWidth;       // 强制 reflow 重新触发动画
    pop.classList.add('hit');
  }

  /* ------------------------------------------------------------ 结算 */

  buildGameOver(result, isNewBest) {
    const layer = el('div', 'gameover');
    layer.innerHTML = `
      <img class="over-banner" alt="Game Over"
        src="${(window.__EMBEDDED_IMAGES__ && window.__EMBEDDED_IMAGES__['assets/images/gameover.png']) || 'assets/images/gameover.png'}" />
      ${isNewBest ? `<div class="over-newbest">${t('newBest')}</div>` : ''}
      <div class="over-stats">
        <div class="over-stat"><span>${t('overScore')}</span><b>${result.score}</b></div>
        <div class="over-stat"><span>${t('birdCrushed')}</span><b>${result.crushed}</b></div>
        <div class="over-stat"><span>${t('maxCombo')}</span><b>${result.maxCombo}</b></div>
        <div class="over-stat"><span>${t('overBest')}</span><b>${Math.max(result.score, Save.getBest())}</b></div>
      </div>
      <button class="btn over-again">${t('playAgain')}</button>
      <button class="btn btn-share over-share">${t('shareGame')}</button>`;
    this.root.appendChild(layer);
    layer.querySelector('.over-again').addEventListener('click', (e) => {
      e.stopPropagation();
      this._closeGameOver();
      this.onPound && this.onPound();
    });
    layer.querySelector('.over-share').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleShare(true);
    });
    this._overEl = layer;
    requestAnimationFrame(() => layer.classList.add('in'));
    return layer;
  }

  _closeGameOver() {
    if (this._overEl) {
      this._overEl.classList.remove('in');
      const e = this._overEl;
      setTimeout(() => e.remove(), 300);
      this._overEl = null;
    }
    this.toggleShare(false);
  }

  /* ------------------------------------------------------------ 分享面板 */

  buildSharePanel() {
    const layer = el('div', 'share-layer hidden');
    const panel = el('div', 'share-panel');
    const nick = Save.getNickname();
    panel.innerHTML = `
      <h3>${t('shareTitle')}</h3>
      <input class="share-nick" maxlength="24" placeholder="${t('shareNick')}" value="${nick || ''}" />
      <div class="share-grid"></div>
      <div class="share-msg"></div>
      <button class="share-close">✕</button>`;
    const grid = panel.querySelector('.share-grid');
    for (const p of PLATFORMS) {
      const btn = el('button', 'share-btn');
      btn.style.setProperty('--pc', p.color);
      btn.title = p.name;
      btn.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26"><path d="${ICON_PATHS[p.id]}" fill="currentColor"/></svg><span>${p.name}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nickname = panel.querySelector('.share-nick').value.trim();
        Save.setNickname(nickname);
        this.onShare && this.onShare(p.id, nickname);
      });
      grid.appendChild(btn);
    }
    panel.addEventListener('click', (e) => e.stopPropagation());
    layer.appendChild(panel);
    this.root.appendChild(layer);
    layer.addEventListener('click', () => this.toggleShare(false));
    this.shareLayer = layer;
    this.shareMsg = panel.querySelector('.share-msg');
    return layer;
  }

  toggleShare(open) {
    this.shareOpen = open;
    if (!this.shareLayer) this.buildSharePanel();
    this.shareLayer.classList.toggle('hidden', !open);
    this.shareLayer.classList.toggle('open', open);
  }

  shareFeedback(msg) {
    if (this.shareMsg) {
      this.shareMsg.textContent = msg;
      this.shareMsg.classList.add('show');
      setTimeout(() => this.shareMsg.classList.remove('show'), 2600);
    }
  }

  /* ------------------------------------------------------------ 域名锁 */

  buildDomainLock(left) {
    const layer = el('div', 'domain-lock');
    layer.innerHTML = `
      <div class="dl-panel">
        <h2>${t('domainWarn')}</h2>
        <p class="dl-count">${t('domainJump', left)}</p>
        <div class="dl-site">${SITE}</div>
      </div>`;
    this.root.appendChild(layer);
    this.domainLayer = layer;
    return layer;
  }

  updateDomainCount(left) {
    if (this.domainLayer) {
      this.domainLayer.querySelector('.dl-count').textContent = t('domainJump', left);
    }
  }

  /* ------------------------------------------------------------ 竖屏提示 */

  buildRotateHint() {
    const layer = el('div', 'rotate-hint hidden');
    layer.innerHTML = `<div class="phone"></div><div class="rotate-text">${t('rotateHint')}</div>`;
    this.root.appendChild(layer);
    this.rotateEl = layer;
    return layer;
  }

  setRotate(v) {
    if (this.rotateEl) this.rotateEl.classList.toggle('hidden', !v);
  }
}
