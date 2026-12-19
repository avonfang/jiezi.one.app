/**
 * 全局配置与跨模块共享运行时状态。
 */

export const CONFIG = {
    colors: {
        bg: 0x040b16,
        fog: 0x040b16,
        champagneGold: 0xffd966,
        warmLight: 0xffefc2,
        deepEmerald: 0x062614,
        rubyRed: 0xb01020,
        pearlWhite: 0xf4f7ff,
    },

    quality: {
        high:   { count: 1600, garlandCount: 240, dustCount: 2000, snowCount: 1200, pixelRatio: 2 },
        medium: { count: 1050, garlandCount: 160, dustCount: 1200, snowCount: 700,  pixelRatio: 1.5 },
        low:    { count: 650,  garlandCount: 100, dustCount: 700,  snowCount: 400,  pixelRatio: 1 },
    },

    particles: {
        treeHeight: 24,
        treeRadius: 8.2,
    },

    render: {
        pixelRatio: 2,
    },

    camera: {
        z: 50,
        minDistance: 16,
        maxDistance: 120,
    },

    photos: {
        maxCount: 100,
        loops: 3,
        defaultCardCount: 6,
    },

    preload: {
        manifest: './images/manifest.json',
    },

    gestures: {
        fistExtensionRatio: 1.5,
        openExtensionRatio: 1.75,
        pinchRatio: 0.36,
        minHandSize: 0.025,
        holdFrames: 3,
    },
};

export const STATE = {
    mode: 'TREE',                  // 'TREE' | 'SCATTER' | 'FOCUS'
    theme: 'champagne',            // 'champagne' | 'rose' | 'aurora'
    focusTarget: null,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    userControllingCamera: false,
    isGiftRecipient: false,        // 加载了 ?gift=xxx 或 ?preview=1 时为 true（隐藏商家上传按钮）
    unlocked: false,
    gift: null,                    // 当前生效的礼物定制数据
    onModeChange: null,
    onFocusChange: null,
    onThemeChange: null,
};

export function setMode(nextMode, focusTarget = null) {
    STATE.mode = nextMode;
    STATE.focusTarget = nextMode === 'FOCUS' ? focusTarget : null;
    if (typeof STATE.onModeChange === 'function') {
        STATE.onModeChange(nextMode);
    }
    if (typeof STATE.onFocusChange === 'function') {
        STATE.onFocusChange(STATE.focusTarget);
    }
}

export function applyQuality() {
    const forced = new URLSearchParams(location.search).get('quality');
    const valid = forced !== null && Object.prototype.hasOwnProperty.call(CONFIG.quality, forced);
    const tier = valid ? forced : detectTier();

    const preset = CONFIG.quality[tier];
    Object.assign(CONFIG.particles, {
        count: preset.count,
        garlandCount: preset.garlandCount,
        dustCount: preset.dustCount,
        snowCount: preset.snowCount,
    });
    CONFIG.render.pixelRatio = preset.pixelRatio;
    CONFIG.activeQuality = tier;
    return tier;
}

function detectTier() {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const cores = navigator.hardwareConcurrency || 4;
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 520;

    if (isTouch && (narrow || cores <= 4)) return 'low';
    if (isTouch || cores <= 4) return 'medium';
    return 'high';
}
