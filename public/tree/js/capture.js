/**
 * 导出干净、带当前主题配色与定制文案的高清圣诞明信片 PNG。
 */
import { STATE } from './config.js';
import { getTheme } from './themes.js';
import { composer, renderer } from './scene.js';

export async function savePostcard() {
    const glCanvas = renderer.domElement;
    composer.render();

    const out = document.createElement('canvas');
    out.width = glCanvas.width;
    out.height = glCanvas.height;
    const ctx = out.getContext('2d');

    ctx.drawImage(glCanvas, 0, 0);
    drawHeaderAndFooter(ctx, out.width, out.height);

    const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
    if (!blob) return false;

    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const filename = `lumiere-tree-${stamp}.png`;

    const ok = isIOS() ? Boolean(window.open(url, '_blank')) : triggerDownload(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return ok;
}

function drawHeaderAndFooter(ctx, width, height) {
    const theme = getTheme(STATE.theme);
    const gift = STATE.gift || {};
    const title = gift.title || 'Merry Christmas';
    const scale = Math.max(width / 1600, 0.55);
    const fontSize = Math.round(54 * scale);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = theme.cardAccent;
    ctx.shadowBlur = 30 * scale;
    ctx.font = `600 ${fontSize}px Cinzel, Georgia, serif`;
    if ('letterSpacing' in ctx) {
        ctx.letterSpacing = `${Math.round(5 * scale)}px`;
    }

    const grad = ctx.createLinearGradient(0, 50 * scale, 0, 50 * scale + fontSize);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.8, theme.cardAccent);
    ctx.fillStyle = grad;
    ctx.fillText(title, width / 2, (56 + 50) * scale);

    if (gift.recipient || gift.sender) {
        ctx.shadowBlur = 12 * scale;
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(2 * scale)}px`;
        ctx.font = `400 ${Math.round(19 * scale)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.fillStyle = theme.cardText;
        const sign = [gift.recipient ? `To ${gift.recipient}` : '', gift.sender ? `From ${gift.sender}` : '']
            .filter(Boolean)
            .join('  ·  ');
        ctx.fillText(sign, width / 2, height - 38 * scale);
    }

    ctx.restore();
}

function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    return true;
}

function isIOS() {
    const ua = navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
