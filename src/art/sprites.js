/**
 * ============================================================================
 * sprites.js —— 精灵渲染层
 * ----------------------------------------------------------------------------
 * · 背景三层：天空整图 cover / 中景条带镜像平铺 / 地面条带镜像平铺
 *   （镜像平铺消除接缝，比原作硬拼接更平滑）；
 * · 破碎机：轴身中段垂直平铺 + 机头压在钳口边缘（上下镜像）；
 * · 小鸟：三帧翅膀动画 + 预合成的「激怒红色调」帧（离屏 canvas，
 *   source-atop 叠加红色，运行期零开销）。
 * ============================================================================
 */

export class Sprites {
  constructor(assets) {
    this.assets = assets;
    this._angryFrames = null;  // 预合成激怒帧
  }

  /** 预合成激怒（红色）小鸟帧，须在图片加载完成后调用一次 */
  buildAngryFrames() {
    this._angryFrames = [1, 2, 3].map((i) => {
      const src = this.assets.img('bird' + i);
      if (!src) return null;
      const cv = document.createElement('canvas');
      cv.width = src.naturalWidth;
      cv.height = src.naturalHeight;
      const g = cv.getContext('2d');
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      // 红色激怒色调（多层叠加：主色 + 顶部高光减弱）
      g.fillStyle = 'rgba(255,42,24,0.62)';
      g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'source-over';
      return cv;
    });
  }

  /**
   * 天空背景：cover 模式铺满（裁切居中）
   */
  drawSky(g, ww, hh) {
    const img = this.assets.img('bg_sky') || this.assets.img('bg_sky.jpg');
    if (!img) {
      const grad = g.createLinearGradient(0, 0, 0, hh);
      grad.addColorStop(0, '#2a1633');
      grad.addColorStop(0.55, '#7a2a24');
      grad.addColorStop(1, '#d96a2a');
      g.fillStyle = grad;
      g.fillRect(0, 0, ww, hh);
      return;
    }
    const s = Math.max(ww / img.naturalWidth, hh / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    g.drawImage(img, (ww - w) / 2, (hh - h) / 2, w, h);
  }

  /**
   * 镜像平铺条带（消除接缝）：alternate 翻转绘制
   */
  _mirrorTile(g, img, y, h, ww) {
    if (!img) return;
    const s = h / img.naturalHeight;
    const w = img.naturalWidth * s;
    let x = 0, flip = false;
    while (x < ww) {
      if (!flip) {
        g.drawImage(img, x, y, w, h);
      } else {
        g.save();
        g.translate(x + w, y);
        g.scale(-1, 1);
        g.drawImage(img, 0, 0, w, h);
        g.restore();
      }
      x += w;
      flip = !flip;
    }
  }

  /** 中景（工业天际线剪影）：逻辑高 216，紧贴地面上沿 */
  drawMidground(g, ww, hh, groundH, midH) {
    const img = this.assets.img('bg_mid');
    if (!img) return;
    const y = hh - groundH - midH;
    this._mirrorTile(g, img, y, midH, ww);
  }

  /** 地面：逻辑高 88 */
  drawGround(g, ww, hh, groundH) {
    const img = this.assets.img('bg_ground');
    if (!img) return;
    this._mirrorTile(g, img, hh - groundH, groundH, ww);
  }

  /**
   * 绘制破碎机列（一侧）
   * @param g 画布
   * @param cx 破碎机中心 x
   * @param gapEdge 钳口边缘 y（上列=下边缘，下列=上边缘）
   * @param top true=上列（从屏幕顶垂下）false=下列（向屏幕底延伸）
   * @param w 破碎机逻辑宽 148
   * @param headH 机头逻辑高
   * @param tileH 轴身逻辑高（未用，保留参数兼容）
   * @param shakeX 晃动偏移
   * @param limitY 延伸边界（下列延伸到地面下沿）
   */
  drawCrusher(g, cx, gapEdge, top, w, headH, tileH, shakeX, limitY) {
    const head = this.assets.img('crusher_head');
    const shaft = this.assets.img('crusher_shaft');
    const x = cx - w / 2 + (shakeX || 0);
    const s = head ? w / head.naturalWidth : 1;
    const headPx = head ? head.naturalHeight * s : headH;

    if (top) {
      // 轴身：从屏幕顶平铺到机头顶部
      const headTop = gapEdge - headPx;
      if (shaft) {
        const ts = w / shaft.naturalWidth;
        const th = shaft.naturalHeight * ts;
        let y = 0;
        while (y < headTop) {
          g.drawImage(shaft, x, y, w, Math.min(th, headTop - y + 2));
          y += th;
        }
      }
      // 机头：底边（钳口）贴 gapEdge
      if (head) g.drawImage(head, x, gapEdge - headPx, w, headPx);
    } else {
      // 下列：机头垂直镜像，钳口朝上贴 gapEdge，占据 [gapEdge, gapEdge+headPx]
      if (head) {
        g.save();
        g.translate(x, gapEdge + headPx);
        g.scale(1, -1);
        g.drawImage(head, 0, 0, w, headPx);
        g.restore();
      }
      // 轴身：从机头底平铺到屏幕底（地面会盖住出界部分）
      const headBottom = gapEdge + headPx;
      if (shaft) {
        const ts = w / shaft.naturalWidth;
        const th = shaft.naturalHeight * ts;
        let y = headBottom - 2;
        while (y < limitY) {
          g.drawImage(shaft, x, y, w, th);
          y += th;
        }
      }
    }
  }

  /**
   * 绘制小鸟
   * @param frameIdx 1..3（翅膀帧）
   * @param drawH 绘制高（等比宽）
   * @param anger 0..N 激怒等级；angerAlpha 激怒叠加透明度
   */
  drawBird(g, frameIdx, x, y, rot, drawH, anger, angerAlpha, dying) {
    const img = this.assets.img('bird' + frameIdx);
    if (!img) return;
    const s = drawH / img.naturalHeight;
    const w = img.naturalWidth * s;
    g.save();
    g.translate(x, y);
    if (!dying) g.rotate(rot);
    g.drawImage(img, -w / 2, -drawH / 2, w, drawH);
    if (anger > 0 && angerAlpha > 0.01 && this._angryFrames) {
      const af = this._angryFrames[frameIdx - 1];
      if (af) {
        g.globalAlpha = Math.min(1, angerAlpha);
        g.drawImage(af, -w / 2, -drawH / 2, w, drawH);
        // 头顶怒气蒸汽
        const steam = this.assets.img('anger_steam');
        if (steam) {
          const ss = (drawH * 0.42) / steam.naturalHeight;
          g.globalAlpha = Math.min(1, angerAlpha * 0.9);
          g.drawImage(steam, -steam.naturalWidth * ss / 2,
                      -drawH / 2 - steam.naturalHeight * ss * 0.72,
                      steam.naturalWidth * ss, steam.naturalHeight * ss);
        }
        g.globalAlpha = 1;
      }
    }
    g.restore();
  }

  /** 特效图（poof / 羽毛），带旋转缩放 */
  drawFx(g, name, x, y, scale, rot, alpha) {
    const img = this.assets.img(name);
    if (!img) return;
    const s = scale;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.globalAlpha = Math.max(0, Math.min(1, alpha));
    g.drawImage(img, -img.naturalWidth * s / 2, -img.naturalHeight * s / 2,
                img.naturalWidth * s, img.naturalHeight * s);
    g.globalAlpha = 1;
    g.restore();
  }
}
