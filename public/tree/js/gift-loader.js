/**
 * 礼物定制数据加载器：
 * 支持三种来源（按优先级）：
 * 1) ?preview=1        —— 从商家定制台 studio.html 写入的 localStorage 实时预览
 * 2) ?gift=<slug>      —— 从同域名 ./gifts/<slug>.json 加载客户专属包（OSS/COS 一单一文件）
 * 3) 默认展示配置       —— 本地直接打开时的体验模式，可用 ?theme=champagne|rose|aurora 预览皮肤
 */

export const PREVIEW_STORAGE_KEY = 'lumiere_studio_preview_v1';

export const DEFAULT_GIFT = {
    slug: 'default',
    title: 'Merry Christmas',
    subtitle: '3D Gesture Particle Tree',
    recipient: '特别的你',
    sender: 'Lumière',
    letter: '在这个下雪的冬夜，为你点亮一棵会呼吸的星光圣诞树。挥挥手，或点击树上的照片，翻开藏在星河里的温柔回忆。',
    theme: 'champagne',
    passcode: '',
    passcodeHint: '输入 4 位纪念日密码解锁 ✨',
    musicMode: 'musicbox',       // 'musicbox' | 'custom' | 'none'
    musicUrl: '',
    showCover: true,
    enableGestures: true,
    photos: [],                  // [{ src, caption, date }]
};

export async function loadGiftConfig() {
    const params = new URLSearchParams(location.search);
    const isPreview = params.get('preview') === '1';
    const giftSlug = params.get('gift');
    const urlTheme = params.get('theme');

    let loaded = null;
    let isRecipient = false;

    if (isPreview) {
        try {
            const raw = localStorage.getItem(PREVIEW_STORAGE_KEY);
            if (raw) {
                loaded = JSON.parse(raw);
                isRecipient = true;
            }
        } catch (err) {
            console.warn('[gift] 读取本地预览配置失败', err);
        }
    } else if (giftSlug) {
        // 仅允许安全文件名字符，防止路径穿越
        const safeSlug = giftSlug.replace(/[^a-zA-Z0-9_-]/g, '');
        if (safeSlug) {
            try {
                const res = await fetch(`./gifts/${safeSlug}.json`, { cache: 'no-cache' });
                if (res.ok) {
                    loaded = await res.json();
                    isRecipient = true;
                } else {
                    console.warn(`[gift] 未找到礼物包：./gifts/${safeSlug}.json`);
                }
            } catch (err) {
                console.warn('[gift] 加载礼物包失败', err);
            }
        }
    }

    const gift = normalizeGift(loaded);

    if (urlTheme && ['champagne', 'rose', 'aurora'].includes(urlTheme)) {
        gift.theme = urlTheme;
    }

    return { gift, isRecipient };
}

export function normalizeGift(raw) {
    const g = raw && typeof raw === 'object' ? raw : {};
    const passcode = typeof g.passcode === 'string' ? g.passcode.replace(/\D/g, '').slice(0, 4) : '';

    return {
        slug: typeof g.slug === 'string' && g.slug ? g.slug : DEFAULT_GIFT.slug,
        title: typeof g.title === 'string' && g.title.trim() ? g.title.trim() : DEFAULT_GIFT.title,
        subtitle: typeof g.subtitle === 'string' ? g.subtitle.trim() : DEFAULT_GIFT.subtitle,
        recipient: typeof g.recipient === 'string' ? g.recipient.trim() : DEFAULT_GIFT.recipient,
        sender: typeof g.sender === 'string' ? g.sender.trim() : DEFAULT_GIFT.sender,
        letter: typeof g.letter === 'string' && g.letter.trim() ? g.letter.trim() : DEFAULT_GIFT.letter,
        theme: ['champagne', 'rose', 'aurora'].includes(g.theme) ? g.theme : DEFAULT_GIFT.theme,
        passcode,
        passcodeHint: typeof g.passcodeHint === 'string' && g.passcodeHint.trim()
            ? g.passcodeHint.trim()
            : DEFAULT_GIFT.passcodeHint,
        musicMode: ['musicbox', 'custom', 'none'].includes(g.musicMode) ? g.musicMode : 'musicbox',
        musicUrl: typeof g.musicUrl === 'string' ? g.musicUrl.trim() : '',
        showCover: g.showCover !== false,
        enableGestures: g.enableGestures !== false,
        photos: Array.isArray(g.photos)
            ? g.photos
                .filter((p) => p && typeof p.src === 'string' && p.src)
                .map((p) => ({
                    src: p.src,
                    caption: typeof p.caption === 'string' ? p.caption.trim() : '',
                    date: typeof p.date === 'string' ? p.date.trim() : '',
                }))
            : [],
    };
}
