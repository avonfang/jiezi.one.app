/**
 * 三套小红书爆款主题皮肤定义：
 * 1) champagne — 香槟金夜（经典高奢、男女通吃）
 * 2) rose      — 粉金雪夜（少女浪漫、情侣/闺蜜爆款）
 * 3) aurora    — 冰蓝极光（清冷高级、冬日氛围感）
 */

export const THEMES = {
    champagne: {
        id: 'champagne',
        name: '香槟金夜',
        badge: '✨ 经典高奢',
        bg: 0x040b16,
        fog: 0x040b16,
        bgCss: 'radial-gradient(circle at 50% 35%, #0c1d38 0%, #040b16 74%)',
        primary: 0xffd966,
        secondary: 0x062916,
        accent: 0xb81424,
        garland: 0xfff0c2,
        dust: 0xffeebb,
        starColor: 0xffe494,
        starEmissive: 0xffb326,
        frameColor: 0xffd966,
        frameEmissive: 0x332400,
        innerLight: 0xffb84d,
        spotMain: 0xffd27d,
        spotBack: 0x5588ff,
        cardGrad: ['#0b1d38', '#040b16'],
        cardAccent: '#f5d37a',
        cardText: '#fff6e0',
    },
    rose: {
        id: 'rose',
        name: '粉金雪夜',
        badge: '🌸 少女浪漫',
        bg: 0x140818,
        fog: 0x140818,
        bgCss: 'radial-gradient(circle at 50% 35%, #2c1030 0%, #140818 74%)',
        primary: 0xffc6d9,
        secondary: 0x451636,
        accent: 0xff5c97,
        garland: 0xffe8f2,
        dust: 0xffd4e5,
        starColor: 0xffe3ed,
        starEmissive: 0xff7eb3,
        frameColor: 0xf7c2cc,
        frameEmissive: 0x3b1224,
        innerLight: 0xff8ab8,
        spotMain: 0xffb6d0,
        spotBack: 0x9b72ff,
        cardGrad: ['#2d1133', '#140818'],
        cardAccent: '#ffb8d1',
        cardText: '#fff0f6',
    },
    aurora: {
        id: 'aurora',
        name: '冰蓝极光',
        badge: '❄️ 清冷梦幻',
        bg: 0x03111c,
        fog: 0x03111c,
        bgCss: 'radial-gradient(circle at 50% 35%, #0a2a3d 0%, #03111c 74%)',
        primary: 0xaeeeff,
        secondary: 0x083440,
        accent: 0x4ef2c8,
        garland: 0xe6fbff,
        dust: 0xbff6ff,
        starColor: 0xe6fbff,
        starEmissive: 0x5ce1ff,
        frameColor: 0xbceeff,
        frameEmissive: 0x0d2e3d,
        innerLight: 0x62e5ff,
        spotMain: 0x9be7ff,
        spotBack: 0x48f0c8,
        cardGrad: ['#0b2c40', '#03111c'],
        cardAccent: '#9be7ff',
        cardText: '#ecfaff',
    },
};

export const THEME_ORDER = ['champagne', 'rose', 'aurora'];

export function getTheme(id) {
    return THEMES[id] || THEMES.champagne;
}
