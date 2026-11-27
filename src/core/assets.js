/**
 * ============================================================================
 * assets.js —— 资源加载器（带进度回调 + 单文件版内嵌图支持）
 * ----------------------------------------------------------------------------
 * · 图片：优先读 window.__EMBEDDED_IMAGES__（dist 单文件版的 base64 内嵌表），
 *   否则按路径 new Image() 加载；
 * · 音频：WebAudio fetch + decodeAudioData（file:// 下自动静音降级，
 *   加载失败优雅忽略，不阻塞游戏）；
 * · onProgress(loaded, total) 供开屏加载动画使用。
 * ============================================================================
 */

export class Assets {
  constructor() {
    this.images = new Map();   // key -> HTMLImageElement
    this.buffers = new Map();  // key -> AudioBuffer
    this.total = 0;
    this.loaded = 0;
    this.audioCtx = null;
  }

  /** @returns {AudioContext} 惰性创建（需用户手势后 resume） */
  getAudioContext() {
    if (!this.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.audioCtx = new AC();
    }
    return this.audioCtx;
  }

  _tick(onProgress) {
    this.loaded++;
    if (onProgress) onProgress(this.loaded, this.total);
  }

  /** 由路径派生资源短名（不含目录与扩展名）：assets/images/bird1.png → bird1 */
  static keyOf(url) {
    return url.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');
  }

  _loadImage(key, url) {
    const shortKey = Assets.keyOf(url);
    return new Promise((resolve) => {
      const embedded = (typeof window !== 'undefined' && window.__EMBEDDED_IMAGES__) || null;
      const src = (embedded && embedded[key]) || url;
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { console.warn('[assets] 图片加载失败:', url); resolve(null); };
      img.src = src;
    }).then((img) => {
      if (img) this.images.set(shortKey, img);
      this._tick(this.onProgress);
    });
  }

  _loadAudio(key, url) {
    const shortKey = Assets.keyOf(url);
    return new Promise((resolve) => {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { resolve(); return; }
      const ctx = this.getAudioContext();
      if (!ctx) { resolve(); return; }

      // ① 单文件版：优先读 base64 内嵌表（file:// 下也有完整声音）
      const embedded = (typeof window !== 'undefined' && window.__EMBEDDED_AUDIO__) || null;
      const b64 = embedded && embedded[key];
      if (b64) {
        try {
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          ctx.decodeAudioData(bytes.buffer)
            .then((audio) => { this.buffers.set(shortKey, audio); resolve(); })
            .catch(() => { console.warn('[assets] 内嵌音频解码失败:', url); resolve(); });
        } catch (e) { resolve(); }
        return;
      }

      // ② 常规路径：fetch 加载（失败优雅静音，不阻塞游戏）
      if (!window.fetch) { resolve(); return; }
      fetch(url)
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((buf) => ctx.decodeAudioData(buf))
        .then((audio) => { this.buffers.set(shortKey, audio); resolve(); })
        .catch(() => { console.warn('[assets] 音频加载失败（自动静音）:', url); resolve(); });
    }).then(() => this._tick(this.onProgress));
  }

  /**
   * 加载全部资源
   * @param {{images: string[], audio: string[]}} manifest
   * @param {(loaded:number,total:number)=>void} onProgress
   */
  async load(manifest, onProgress) {
    this.onProgress = onProgress;
    const jobs = [];
    this.total = manifest.images.length + manifest.audio.length;
    manifest.images.forEach((url) => jobs.push(this._loadImage(url, url)));
    manifest.audio.forEach((url) => jobs.push(this._loadAudio(url, url)));
    await Promise.all(jobs);
  }

  img(name) { return this.images.get(name) || null; }
  buf(name) { return this.buffers.get(name) || null; }
}
