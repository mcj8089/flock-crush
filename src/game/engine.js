/**
 * ============================================================================
 * engine.js —— 核心玩法引擎（原作《Squishy Bird》逻辑 1:1 锁定）
 * ----------------------------------------------------------------------------
 * 红线：本文件的所有数值 / 节奏 / 判定与原作保持一致，禁止改动。
 *   · 固定 20ms 步长（fr 帧计数）；
 *   · 点击 / 触屏 / 空格 → 合拢指令（want_pound），合拢进行中则排队重试；
 *   · 合拢：gap -= 50/帧 → 压到 -3 保持 5 帧 → lerp 0.15 回弹到 270；
 *   · 危险区 xx∈[pipe_x-40, pipe_x+178] 进入濒死（贴管随动）；
 *   · 濒死后按位置三分类：左缘踢飞 / 右缘踢飞 / 中间压扁；
 *     踢飞后 5 帧无敌防连踢，anger+1（音效 kick1~5 随激怒递进）；
 *   · 得分 = (Σ(1+anger)) × kill_combo，再平方；coin1~4 随规模递进；
 *   · 空击：closing==1 帧时无杀无踢 → clang + 破碎机晃动 12 帧；
 *   · 漏鸟：xx > pipe_x+148+200 → 游戏结束；
 *   · 生成：fr % fnbfr == 1 生成，nbfr = (nbfr-13)*0.996+13 递减；
 *     svx = 3 + rand*2 + ((100-nbfr)/20)^2，vy = -13 - rand*13；
 *   · 物理：vy += 0.6；触底（gap/2-40）反弹 vy = -8 - rand*6；
 *   · 愤怒表现：anger_fr += anger/8，alpha = .5*(1-cos(anger_fr))*min(1,anger/3)。
 * 仅有的表现层增强（不改判定）：压扁冲击云 / 羽毛 / 得分浮字。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { Sprites } from '../art/sprites.js';
import { FxSystem } from './fx.js';

const P = GAME_CONFIG.play;
const B = P.bird;

export class GameEngine {
  /**
   * @param {Assets} assets
   * @param {AudioManager} audio
   * @param {{onGameOver:(stats)=>void, onScore:(points)=>void}} hooks
   */
  constructor(assets, audio, hooks) {
    this.assets = assets;
    this.audio = audio;
    this.hooks = hooks;
    this.sprites = new Sprites(assets);
    this.fx = new FxSystem(this.sprites);

    // 画布尺寸（resize 时更新，与原作 resize 逻辑一致）
    this.ww = 768;
    this.hh = 920;
    this.dpr = 1;
    this.fx.groundY = this.hh - P.groundH;   // 碎屑落地粘附线

    // 原作状态变量（1:1）
    this.pipeGap = P.bottomPipeGap;
    this.pipeCenter = 500;
    this.pipeX = 0;
    this.pipeClosing = -1;
    this.pipeOpening = -1;
    this.clanging = -1;

    this.fr = 0;              // 游戏帧
    this.nbfr = B.spawnStart;
    this.fnbfr = B.spawnStart;

    this.birds = [];
    this.wantPound = false;

    this.points = 0;
    this.started = false;
    this.ended = false;

    // 扩展统计（结算展示 / 埋点，不影响玩法）
    this.stats = { crushed: 0, maxCombo: 0 };

    // 原作音效表
    this.kicks = ['kick1', 'kick2', 'kick3', 'kick4', 'kick5'];
    this.coins = ['coin1', 'coin2', 'coin3', 'coin4'];
    this.squishes = ['squish1', 'squish2'];
  }

  /* ------------------------------------------------------------ 布局 */

  resize(ww, hh, dpr) {
    this.ww = ww;
    this.hh = hh;
    this.dpr = dpr;
    this.fx.groundY = hh - P.groundH;
    this.pipeCenter = (hh - P.groundH) / 2;
    this.pipeX = Math.floor(ww / 2 - P.pipeW / 2);
    // 压扁特效若悬挂在旧位置，重新锚定到新钳口中心
  }

  get pipeCenterX() { return this.pipeX + P.pipeW / 2; }

  /* ------------------------------------------------------------ 输入 */

  /** 合拢指令（点击 / 触屏 / 空格；原作 poundPipes 1:1） */
  pound() {
    if (this.ended) return false;      // 结束后必须点「再来一局」
    if (!this.started) this.startRun();
    this.wantPound = true;
    if (this.pipeOpening === -1) {
      if (this.pipeClosing === -1) {
        this.pipeClosing = 0;
        this.wantPound = false;
        this.audio.play('slide');
        return true;
      }
    }
    return false;
  }

  /** 开局 / 重开（原作 start 分支 1:1） */
  startRun() {
    this.fr = 0;
    this.nbfr = this.fnbfr = B.spawnStart;
    this.points = 0;
    this.stats = { crushed: 0, maxCombo: 0 };
    for (const b of this.birds) this._removeBirdCanvas(b);
    this.birds.length = 0;
    this.fx.chunks.length = 0;
    this.fx.popups.length = 0;
    this.started = true;
    this.ended = false;
    this.hooks.onScore(0);
    this.hooks.onRunStart && this.hooks.onRunStart();
  }

  /* ------------------------------------------------------------ 生成 */

  newBird() {
    const bird = {
      cw: 150, ch: 150,
      xx: -200 - Math.random() * 360,
      yy: 0 - Math.random() * 280,
      svx: B.vxBase + Math.random() * B.vxRand + Math.pow((B.spawnStart - this.nbfr) / 20, 2),
      vy: B.vyMin - Math.random() * B.vyRand,
      vr: 0, ar: 0, ang: 0,
      fr: 0,
      anger: 0,
      anger_fr: 0,
      dying: false,
      dead: false,
      stuck_side: 0,
      invincible: 0,
    };
    bird.vx = bird.svx;
    this.birds.push(bird);
  }

  _removeBirdCanvas() { /* 单画布渲染，无需清理 DOM */ }

  /* ------------------------------------------------------------ 主步进 */

  /** 每个逻辑帧（20ms）调用一次 */
  step() {
    const g = this;

    // 生成节奏（原作 1:1）
    if (g.started) {
      g.fr++;
      if ((g.fr % g.fnbfr) === 1) {
        g.newBird();
        if (g.nbfr > B.spawnFloor) {
          g.nbfr = (g.nbfr - B.gapKeep) * B.spawnDecay + B.gapKeep;
          g.fnbfr = Math.ceil(g.nbfr);
        }
      }
    }

    // 排队中的合拢指令（原作 want_pound 处理）
    if (g.wantPound) {
      g.wantPound = !g.pound();
    }

    // 合拢 / 回弹（原作 1:1：closing 期间不合拢外全部走 lerp 回弹，
    // opening 只是 15 帧的「禁止再次合拢」计时器，与回弹并行）
    if (g.pipeClosing >= 0) {
      g.pipeGap -= P.pipeCloseSpeed;
      if (g.pipeGap <= P.pipeGapMin) {
        g.pipeGap = P.pipeGapMin;
        g.pipeClosing++;
        if (g.pipeClosing >= P.pipeHoldFrames) {
          g.pipeClosing = -1;
          g.pipeOpening = 0;
        }
        this._resolveCrushAtClose();
      }
    } else {
      if (g.pipeOpening >= 0) {
        g.pipeOpening++;
        if (g.pipeOpening >= 15) g.pipeOpening = -1;
      }
      g.pipeGap += (P.bottomPipeGap - g.pipeGap) * P.pipeOpenLerp;
    }

    // 晃动（原作 clanging 1:1）
    if (g.clanging >= 0) g.clanging--;

    // 特效推进
    g.fx.step();

    // 小鸟更新（原作 1:1）
    if (g.started) this._updateBirds();
  }

  /**
   * 合拢到底帧的判定（原作 pipe_gap<=-3 分支 1:1）
   * 注意原作该分支在「压到 -3」的每一帧执行（保持期每帧都判）。
   */
  _resolveCrushAtClose() {
    const g = this;
    let killCombo = 0;
    let newPoints = 0;
    let kicked = 0;
    let wnb = false;
    for (let i = g.birds.length - 1; i >= 0; i--) {
      const bird = g.birds[i];
      if (bird.invincible === 0 && bird.dying) {
        if (bird.xx <= (g.pipeX + B.squishEdge)) {
          // 左缘踢飞
          bird.invincible = B.invincibleFrames;
          bird.vx = -10 - Math.random() * 20 - bird.anger * B.angerKickMul;
          bird.vy = 0;
          bird.ar = Math.random() * 6 - 3;
          bird.dying = false;
          g.audio.play(this.kicks[Math.min(bird.anger, 4)]);
          bird.anger++;
          kicked++;
        } else if (bird.xx >= (g.pipeX + P.pipeW - B.squishEdge)) {
          // 右缘踢飞
          bird.vx = 10 + Math.random() * 20;
          bird.vy = 0;
          bird.ar = Math.random() * 6 - 3;
          bird.dying = false;
          bird.anger++;
        } else {
          // 中间压扁
          bird.dead = true;
          wnb = true;
          newPoints += P.score.base + bird.anger * P.score.angerBonus;
          killCombo++;
        }
      }
    }
    if (g.pipeClosing === 1 && killCombo === 0 && kicked === 0) {
      // 空击：金属声 + 晃动
      g.audio.play('clang');
      g.clanging = P.clangShakeFrames;
    }
    if (wnb) {
      g.fx.crush(g.pipeCenterX, g.pipeCenter, killCombo);
      g.audio.play(this.squishes[Math.floor(Math.random() * this.squishes.length)]);
      g.stats.crushed += killCombo;
      g.stats.maxCombo = Math.max(g.stats.maxCombo, killCombo);
      // 连击提示（≥2 只同屏压扁时触发，纯表现层）
      if (killCombo >= 2) {
        this.hooks.onCombo && this.hooks.onCombo(killCombo);
      }
    }
    // 计分（原作公式：(Σ分) × 连击数，再平方）
    if (newPoints > 0) {
      newPoints *= killCombo;
      newPoints = Math.pow(newPoints, 2);
      if (newPoints === 1) g.audio.play(this.coins[0]);
      else if (newPoints < 8) g.audio.play(this.coins[1]);
      else if (newPoints < 50) g.audio.play(this.coins[2]);
      else g.audio.play(this.coins[3]);
      g.points += newPoints;
      g.fx.popup(g.pipeCenterX, g.pipeCenter - 60, '+' + newPoints);
      this.hooks.onScore(g.points);
    }
  }

  /** 小鸟更新（原作 1:1） */
  _updateBirds() {
    const g = this;
    for (let i = g.birds.length - 1; i >= 0; i--) {
      const bird = g.birds[i];
      if (bird.invincible > 0) bird.invincible--;

      // 旋转 / 翅膀动画
      if (!bird.dying) {
        bird.vr += bird.ar;
        bird.vr *= 0.8;
        bird.ar *= 0.95;
      }
      bird.fr += B.wingFps;
      bird.fr %= 4;  // 帧序列 1,2,3,2

      if (bird.dying) {
        // 濒死：贴在钳口上随动（原作 stuck_side 1:1）
        bird.yy = bird.stuck_side === 1
          ? g.pipeGap / 2 - 30
          : 30 - g.pipeGap / 2;
      } else {
        // vx 向 svx 回复（原作 1:1）
        if (bird.vx < bird.svx) {
          bird.vx++;
          if (bird.vx >= bird.svx) bird.vx = bird.svx;
        } else if (bird.vx > bird.svx) {
          bird.vx--;
          if (bird.vx <= bird.svx) bird.vx = bird.svx;
        }
        bird.xx += bird.vx + bird.anger * B.angerSpeedUp;
        bird.yy += bird.vy;
        bird.vy += B.gravity;

        // 触底反弹
        if (bird.yy > (B.bounceLine)) {
          bird.yy = B.bounceLine - 1;
          bird.vy = B.bounceVyMin - Math.random() * B.bounceVyRand;
        }

        // 危险区判定（原作 1:1）
        if (g.pipeClosing !== -1) {
          if (bird.xx >= (g.pipeX - B.dangerL) && bird.xx <= (g.pipeX + P.pipeW + B.dangerR)) {
            if (bird.invincible === 0) {
              bird.dying = true;
              bird.stuck_side = bird.yy > 0 ? 1 : 2;
            }
          }
        } else {
          // 管道可能正从上次合拢张开：越界小鸟被弹飞（原作 1:1）
          if (!bird.dying &&
              bird.xx >= (g.pipeX - B.dangerL) &&
              bird.xx <= (g.pipeX + P.pipeW + B.dangerR) &&
              Math.abs(bird.yy) > (g.pipeGap / 2 + 20)) {
            bird.vx = -10 - Math.random() * 20 - bird.anger * B.angerKickMul;
            bird.vy = 0;
            bird.ar = Math.random() * 6 - 3;
            g.audio.play(this.kicks[Math.min(bird.anger, 4)]);
            bird.anger++;
          }
        }
      }

      // 漏鸟 → 游戏结束（原作 1:1）
      if (bird.xx > (g.pipeX + P.pipeW + B.missLine)) {
        g.started = false;
        g.ended = true;
        this.hooks.onGameOver({
          score: g.points,
          crushed: g.stats.crushed,
          maxCombo: g.stats.maxCombo,
        });
      }
      // 回收
      if (bird.dead || bird.xx > (g.ww + B.despawnX)) {
        g.birds.splice(i, 1);
      }
    }
  }

  /* ------------------------------------------------------------ 渲染 */

  render(g) {
    const { ww, hh } = this;
    const A = GAME_CONFIG.art;

    // 背景三层
    this.sprites.drawSky(g, ww, hh);
    this.sprites.drawMidground(g, ww, hh, P.groundH, A.midH);

    // 破碎机（晃动偏移与原作一致：cos(fr*PI)*3）
    const shake = this.clanging >= 0 ? Math.cos(this.fr * Math.PI) * P.clangShakeAmp : 0;
    const topEdge = this.pipeCenter - this.pipeGap / 2;
    const bottomEdge = this.pipeCenter + this.pipeGap / 2;
    this.sprites.drawCrusher(g, this.pipeCenterX, topEdge, true,
                             P.pipeW, A.crusherHeadH, A.shaftTileH, shake, 0);
    this.sprites.drawCrusher(g, this.pipeCenterX, bottomEdge, false,
                             P.pipeW, A.crusherHeadH, A.shaftTileH, shake, hh);

    // 地面（盖住破碎机下沿，与原作遮挡关系一致）
    this.sprites.drawGround(g, ww, hh, P.groundH);

    // 特效（羽毛在鸟后、冲击云在鸟前由 fx 内部顺序控制）
    this.fx.draw(g);

    // 小鸟
    for (const bird of this.birds) {
      const fr = Math.floor(bird.fr);
      const frameIdx = fr === 3 ? 2 : fr + 1;  // 1,2,3,2 循环（原作推入首帧的循环）
      let angerAlpha = 0;
      if (bird.anger > 0) {
        bird.anger_fr += bird.anger / 8;
        angerAlpha = 0.5 * (1 - Math.cos(bird.anger_fr)) * Math.min(1, bird.anger / 3);
      }
      const ang = (!bird.dying && bird.vy > 11)
        ? Math.atan2(bird.vy, bird.vx) * Math.max(0, Math.min(1, 0.1 * (bird.vy - 11)))
        : 0;
      const rot = bird.dying ? 0 : (-0.4 + ang + bird.vr);
      this.sprites.drawBird(g, frameIdx,
                            bird.xx, this.pipeCenter + bird.yy,
                            rot, B.drawH, bird.anger, angerAlpha, bird.dying);
    }

    if (GAME_CONFIG.debug.showHitAreas) this._debugDraw(g);
  }

  _debugDraw(g) {
    g.save();
    g.strokeStyle = '#ff00ff';
    g.lineWidth = 1;
    g.strokeRect(this.pipeX - B.dangerL, 0, P.pipeW + B.dangerL + B.dangerR, this.hh);
    g.strokeRect(this.pipeX, 0, P.pipeW, this.hh);
    g.restore();
  }
}
