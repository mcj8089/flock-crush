/**
 * ============================================================================
 * fx.js —— 特效系统（压扁血滴喷溅 / 得分浮字）
 * ----------------------------------------------------------------------------
 * · chunks：血液滴抛物线飞散、旋转、重力下坠，落地粘附淡出（模拟血渍）；
 *   数量随连击增加，纯表现层，不影响判定；
 * · popups：得分浮字（+N）上飘淡出，强化连击反馈。
 * ============================================================================
 */
import { Sprites } from '../art/sprites.js';

export class FxSystem {
  constructor(sprites) {
    this.sprites = sprites;
    this.chunks = [];     // {x,y,vx,vy,rot,vr,fr,life,scale,stuck}
    this.popups = [];     // {x,y,text,fr}
  }

  /** 压扁血滴喷溅（位置：钳口中心） */
  crush(x, y, combo) {
    const n = 12 + Math.min(10, combo * 2);   // 血滴数量随连击增加
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 7;
      this.chunks.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 4.5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.5,
        fr: 0,
        life: 34 + Math.random() * 22,
        scale: 0.03 + Math.random() * 0.045,
        stuck: false,
      });
    }
  }

  /** 得分浮字 */
  popup(x, y, text) {
    this.popups.push({ x, y, text, fr: 0 });
  }

  /** 每逻辑帧推进 */
  step() {
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      if (!c.stuck) {
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.4;              // 重力较大，血滴下坠感强
        c.vx *= 0.99;
        c.rot += c.vr;
        // 落到地面附近 → 粘附（停止运动，原地淡出，模拟血渍挂地）
        if (c.y > this.groundY - 8 && c.vy > 0) {
          c.stuck = true;
          c.y = this.groundY - 6;
          c.life = Math.min(c.life, c.fr + 26);
        }
      }
      if (++c.fr >= c.life) this.chunks.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y -= 1.6;
      if (++p.fr >= 44) this.popups.splice(i, 1);
    }
  }

  /** 渲染 */
  draw(g) {
    for (const c of this.chunks) {
      const fade = c.fr > c.life - 14 ? (c.life - c.fr) / 14 : 1;
      this.sprites.drawFx(g, 'blood_drop', c.x, c.y, c.scale, c.rot, fade);
    }
    g.textAlign = 'center';
    for (const p of this.popups) {
      const alpha = p.fr < 30 ? 1 : (44 - p.fr) / 14;
      g.globalAlpha = Math.max(0, Math.min(1, alpha));
      g.font = '800 30px "Arial Rounded MT Bold", Verdana, sans-serif';
      g.lineWidth = 6;
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(20,12,14,0.92)';
      g.fillStyle = '#ffb14d';
      g.strokeText(p.text, p.x, p.y);
      g.fillText(p.text, p.x, p.y);
      g.globalAlpha = 1;
    }
  }
}
