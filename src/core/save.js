/**
 * ============================================================================
 * save.js —— 本地存档（最高分 / 引导标记 / 昵称）
 * ----------------------------------------------------------------------------
 * localStorage 封装；若 window.GameSDK.shield 可用则走 SDK 存档防作弊校验。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';

const KEY = (k) => `fc_${GAME_CONFIG.meta.id}_${k}`;

function rawGet(k) {
  try { return localStorage.getItem(KEY(k)); } catch (e) { return null; }
}
function rawSet(k, v) {
  try { localStorage.setItem(KEY(k), v); } catch (e) {}
}

export const Save = {
  /** 最高分（含 SDK shield 校验） */
  getBest() {
    const v = parseInt(rawGet('best') || '0', 10) || 0;
    const shield = window.GameSDK && window.GameSDK.shield;
    if (shield && typeof shield.verify === 'function') {
      try {
        if (!shield.verify({ best: v, sig: rawGet('bestSig') })) {
          return 0;  // 校验失败按 0 处理（防作弊）
        }
      } catch (e) {}
    }
    return v;
  },

  setBest(v) {
    rawSet('best', String(v));
    const shield = window.GameSDK && window.GameSDK.shield;
    if (shield && typeof shield.save === 'function') {
      try { rawSet('bestSig', shield.save({ best: v })); } catch (e) {}
    }
  },

  /** 是否已看过玩法引导 */
  getGuideSeen() { return rawGet('guide') === '1'; },
  setGuideSeen() { rawSet('guide', '1'); },

  /** 分享昵称记忆 */
  getNickname() { return rawGet('nick') || ''; },
  setNickname(n) { rawSet('nick', n || ''); },
};
