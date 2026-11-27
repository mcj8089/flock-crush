/**
 * ============================================================================
 * FLOCK CRUSH —— 广告 SDK 配置（PipySDK 线上接入）
 * ----------------------------------------------------------------------------
 * 已对接线上 Pipy 广告 SDK：动态 <script> 加载 pipysdk.min.js，自动探测其
 * 暴露的全局对象与方法（兼容 Promise 返回型与回调型两种签名），游戏逻辑零改动。
 * 本地降级：线上 SDK 加载失败时尝试 ./src/sdk/pipysdk.js（源码备份）。
 *
 * PipySDK 约定（适配层支持的所有形态，任选其一）：
 *   激励视频： sdk.showRewarded(cb)      / sdk.showRewarded() → Promise<boolean>
 *   插屏：     sdk.showInterstitial(cb)  / sdk.showInterstitial() → Promise
 *   回调签名： cb(success:boolean) —— 缺省/undefined 视为成功，false 视为失败
 *
 * 降级策略：SDK 加载失败 / 方法缺失 / 调用异常时，激励视频直接发放奖励
 * （ad_fallback 埋点记录），保证复活等功能不残废；插屏则静默跳过。
 * ============================================================================
 */
export const ADS_CONFIG = {
  /** 是否启用广告系统（false 时所有广告位静默直发奖励，便于本地调试） */
  enabled: true,

  /** SDK 提供方（Pipy 官方 SDK） */
  provider: {
    mode: 'pipy',
    /** 线上 SDK 地址（动态加载；404/超时/异常均走本地降级） */
    sdkUrl: 'https://pipygames.com/sdk/pipysdk.min.js',
    /** 本地源码备份（src/sdk/pipysdk.js） */
    sdkLocalUrl: './src/sdk/pipysdk.js',
    /** 全局对象探测候选（按序匹配 window 上的 SDK 挂载名） */
    globalNames: ['PipySDK', 'PipyGames', 'PipyAds', 'PipyGame', 'Pipy', 'AdSDK'],
    /** 激励视频方法名候选（按序探测） */
    rewardedMethods: ['showRewarded', 'rewarded', 'showRewardVideo', 'playRewarded', 'showVideo'],
    /** 插屏方法名候选（按序探测） */
    interstitialMethods: ['showInterstitial', 'interstitial', 'showAd', 'showInterstitialAd'],
    /** 脚本加载超时（毫秒） */
    loadTimeout: 8000,
  },

  /** 频次控制（防骚扰） */
  frequency: {
    interstitialMinGap: 150,  // 插屏最小间隔（秒）
    rewardedMaxPerSession: 20,// 每会话激励视频上限
    sessionAdCap: 40,         // 每会话总广告上限
  },

  /** 广告位注册表：key => { type, channel 开关, 展示时机说明 } */
  placements: {
    splash_interstitial: { type: 'interstitial', channel: 'pipy', note: '开屏加载完成后（可选插屏）', enabled: false },
    revive_continue:     { type: 'rewarded',    channel: 'pipy', note: '失败后原地复活继续本局（本作为纯生存玩法，预留）', enabled: false },
    reward_score_double: { type: 'rewarded',    channel: 'pipy', note: '结算页分数翻倍（预留）', enabled: false },
    gameover_interstitial:{ type: 'interstitial', channel: 'pipy', note: '结算页关闭后（按频次）', enabled: true },
    pause_banner:        { type: 'banner',      channel: 'pipy', note: '暂停页底部横幅（预留）', enabled: false },
  },
};
