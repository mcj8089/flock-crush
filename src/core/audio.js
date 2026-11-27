/**
 * ============================================================================
 * audio.js —— WebAudio 音频管理（音效通道池 + BGM 循环 + 静音降级）
 * ----------------------------------------------------------------------------
 * · play(name)：即时播放音效（同一音效高频触发时叠加播放，与原作多通道一致）；
 * · music(name)：循环 BGM（菜单/游戏内切换，带淡入）；
 * · 需用户手势解锁：main.js 在首次 pointerdown 时调用 unlock()；
 * · 任何失败静默降级（file:// 单文件版自动静音）。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';

export class AudioManager {
  constructor(assets) {
    this.assets = assets;
    this.muted = !!GAME_CONFIG.debug.mute;
    this._music = null;       // 当前 BGM AudioBufferSourceNode
    this._musicName = null;
  }

  /** 用户手势后调用，解锁 AudioContext */
  unlock() {
    const ctx = this.assets.getAudioContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** 播放一次性音效 */
  play(name, volume = 1) {
    if (this.muted) return;
    const ctx = this.assets.getAudioContext();
    const buf = this.assets.buf(name);
    if (!ctx || !buf) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = volume * GAME_CONFIG.audio.volume;
      src.connect(gain).connect(ctx.destination);
      src.start();
    } catch (e) { /* 忽略 */ }
  }

  /** 循环 BGM（同名重复调用忽略；切曲自动替换） */
  music(name) {
    if (this._musicName === name) return;
    this.stopMusic();
    if (this.muted || !name) return;
    const ctx = this.assets.getAudioContext();
    const buf = this.assets.buf(name);
    if (!ctx || !buf) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(GAME_CONFIG.audio.musicVolume, ctx.currentTime + 0.8);
      src.connect(gain).connect(ctx.destination);
      src.start();
      this._music = { src, gain };
      this._musicName = name;
    } catch (e) { /* 忽略 */ }
  }

  stopMusic() {
    if (this._music) {
      try {
        const { src, gain } = this._music;
        const ctx = this.assets.getAudioContext();
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25);
        setTimeout(() => { try { src.stop(); } catch (e) {} }, 300);
      } catch (e) {}
      this._music = null;
      this._musicName = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopMusic();
    return this.muted;
  }
}
