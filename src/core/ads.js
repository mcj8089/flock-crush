/**
 * ============================================================================
 * ads.js —— 广告适配层（PipySDK 线上接入 + 本地降级）
 * ----------------------------------------------------------------------------
 * 动态加载 pipysdk.min.js（失败再试本地 src/sdk/pipysdk.js），探测全局对象与
 * 方法（Promise 返回型 / 回调型双签名兼容）；加载失败或禁用时优雅降级：
 *   · 激励视频：直接发放奖励（ad_fallback 埋点）；
 *   · 插屏：静默跳过。
 * 频次控制见 config/ads.config.js。
 * ============================================================================
 */
import { ADS_CONFIG } from '../../config/ads.config.js';

export class Ads {
  constructor() {
    this.sdk = null;
    this._loaded = false;
    this._lastInterstitial = 0;
    this._sessionAds = 0;
    this.onEvent = null;   // 埋点钩子
  }

  _track(event, data) { this.onEvent && this.onEvent(event, data); }

  /** 探测 SDK 全局对象 */
  _probe() {
    for (const name of ADS_CONFIG.provider.globalNames) {
      const g = window[name];
      if (g) {
        for (const m of ADS_CONFIG.provider.rewardedMethods) {
          if (typeof g[m] === 'function') return { global: g, rewarded: m };
        }
      }
    }
    return null;
  }

  _loadScript(url, timeout) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.async = true;
      const timer = setTimeout(() => { s.remove(); reject(new Error('timeout')); }, timeout);
      s.onload = () => { clearTimeout(timer); resolve(); };
      s.onerror = () => { clearTimeout(timer); s.remove(); reject(new Error('error')); };
      document.head.appendChild(s);
    });
  }

  /** 初始化：线上 SDK → 本地源码 → 降级 */
  async init() {
    if (this._loaded) return this.sdk;
    this._loaded = true;
    if (!ADS_CONFIG.enabled) return null;
    const p = ADS_CONFIG.provider;
    for (const url of [p.sdkUrl, p.sdkLocalUrl]) {
      try {
        await this._loadScript(url, p.loadTimeout);
        const found = this._probe();
        if (found) {
          this.sdk = found.global;
          this._rewardedMethod = found.rewarded;
          for (const m of p.interstitialMethods) {
            if (typeof this.sdk[m] === 'function') { this._interstitialMethod = m; break; }
          }
          console.info('[ads] PipySDK 已连接:', url);
          break;
        }
      } catch (e) { /* 尝试下一个来源 */ }
    }
    if (!this.sdk) console.info('[ads] SDK 不可用，进入降级模式');
    return this.sdk;
  }

  _callRewarded() {
    const g = this.sdk, m = this._rewardedMethod;
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => { if (!settled) { settled = true; resolve(ok !== false); } };
      try {
        const ret = g[m]((ok) => done(ok));
        if (ret && typeof ret.then === 'function') ret.then(done).catch(() => done(true));
        else if (ret === undefined) { /* 回调型：等待 cb */ }
        else done(ret);
        // 兜底：15s 无响应视为失败
        setTimeout(() => done(false), 15000);
      } catch (e) { done(true); }
    });
  }

  /**
   * 展示激励视频
   * @param {string} placement 广告位 key（config/ads.config.js placements）
   * @returns {Promise<boolean>} 是否完成（应发放奖励）
   */
  async showRewarded(placement) {
    this._track('ad_request', { placement, type: 'rewarded' });
    const conf = ADS_CONFIG.placements[placement];
    if (!conf || !conf.enabled) return true;                       // 位未启用 → 直发
    if (!this.sdk || !this._rewardedMethod) {                      // SDK 缺失 → 直发
      this._track('ad_fallback', { placement, reason: 'no_sdk' });
      return true;
    }
    if (this._sessionAds >= ADS_CONFIG.frequency.sessionAdCap ||
        this._countRewarded >= ADS_CONFIG.frequency.rewardedMaxPerSession) {
      return true;                                                 // 频次封顶 → 直发
    }
    const ok = await this._callRewarded();
    this._sessionAds++;
    this._countRewarded = (this._countRewarded || 0) + 1;
    this._track('ad_result', { placement, type: 'rewarded', ok });
    return ok;
  }

  /**
   * 展示插屏（按频次控制；不可用则静默跳过）
   * @param {string} placement
   */
  async showInterstitial(placement) {
    this._track('ad_request', { placement, type: 'interstitial' });
    const conf = ADS_CONFIG.placements[placement];
    if (!conf || !conf.enabled) return;
    if (!this.sdk || !this._interstitialMethod) return;
    const now = Date.now();
    if (now - this._lastInterstitial < ADS_CONFIG.frequency.interstitialMinGap * 1000) return;
    if (this._sessionAds >= ADS_CONFIG.frequency.sessionAdCap) return;
    this._lastInterstitial = now;
    this._sessionAds++;
    try {
      const g = this.sdk, m = this._interstitialMethod;
      const ret = g[m](() => {});
      if (ret && typeof ret.then === 'function') await ret.catch(() => {});
      this._track('ad_result', { placement, type: 'interstitial', ok: true });
    } catch (e) { /* 静默 */ }
  }
}
