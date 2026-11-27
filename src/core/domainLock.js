/**
 * ============================================================================
 * domainLock.js —— 域名授权锁
 * ----------------------------------------------------------------------------
 * 仅允许 config/domains.config.js 白名单内的主机运行本游戏；
 * 未授权域名：资源加载完成后展示全屏警告并 3 秒倒计时，随后自动跳转
 * redirectUrl（pipygames.com）。file:// 协议按配置放行（双击即玩）。
 * 若 window.GameSDK 存在（公共 SDK），则优先调用其 guardDomain 能力。
 * ============================================================================
 */
import { DOMAIN_CONFIG } from '../../config/domains.config.js';

export class DomainLock {
  /** @returns {boolean} 是否授权通过 */
  static check() {
    if (!DOMAIN_CONFIG.enabled) return true;
    try {
      if (location.protocol === 'file:') return !!DOMAIN_CONFIG.allowFileProtocol;
      const host = location.hostname.toLowerCase();
      if (DOMAIN_CONFIG.allowExact.includes(host)) return true;
      for (const suf of DOMAIN_CONFIG.allowSuffix) {
        if (host.endsWith(suf)) return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  /**
   * 启动域名守卫（未授权时在 #ui-root 上渲染锁定层并倒计时跳转）
   * @param {{onLock:(total:number)=>void, onTick:(left:number)=>void}} [hooks]
   */
  static guard(hooks = {}) {
    if (this.check()) return true;
    const total = DOMAIN_CONFIG.redirectDelay;
    if (typeof hooks.onLock === 'function') hooks.onLock(total);
    let left = total;
    const timer = setInterval(() => {
      left -= 1;
      if (typeof hooks.onTick === 'function') hooks.onTick(Math.max(0, left));
      if (left <= 0) {
        clearInterval(timer);
        try { location.href = DOMAIN_CONFIG.redirectUrl; } catch (e) {}
      }
    }, 1000);
    return false;
  }
}
