import * as THREE from 'three';

/**
 * 帧率无关的指数阻尼系数，确保 60Hz / 120Hz / 144Hz 屏幕动画手感一致。
 */
export function damp(lambda, dt) {
    return 1 - Math.exp(-lambda * dt);
}

/**
 * 程序化生成红白斜条纹拐杖糖贴图。
 */
export function createCaneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fff9f2';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#9e1120';
    ctx.beginPath();
    for (let i = -128; i < 256; i += 32) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 32, 128);
        ctx.lineTo(i + 15, 128);
        ctx.lineTo(i - 17, 0);
    }
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
}

/**
 * 生成柔焦星光雪花贴图。
 */
export function createSnowflakeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.38, 'rgba(225,240,255,0.75)');
    grad.addColorStop(0.72, 'rgba(180,210,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    return new THREE.CanvasTexture(canvas);
}

/**
 * 生成内置的艺术风格冬日插画明信片贴图，确保离线无外链时依然画面精致。
 */
const DEFAULT_CARDS = [
    { title: 'SILENT NIGHT', subtitle: 'Winter Aurora', c1: '#0a1f3d', c2: '#1d4e68', accent: '#ffd966', motif: 'aurora' },
    { title: 'WARM WISHES', subtitle: 'Golden Starlight', c1: '#2d1222', c2: '#6b1d2e', accent: '#ffdf8c', motif: 'star' },
    { title: 'SNOWY PINES', subtitle: 'Moonlit Forest', c1: '#0b2221', c2: '#1b473f', accent: '#e8f7ff', motif: 'pines' },
    { title: 'COZY MOMENTS', subtitle: 'December Glow', c1: '#2b1b12', c2: '#663c1f', accent: '#ffd27a', motif: 'orbs' },
    { title: 'FIRST SNOW', subtitle: 'Crystal Eve', c1: '#111b36', c2: '#2d3f70', accent: '#d8ebff', motif: 'snowflake' },
    { title: 'JOY & PEACE', subtitle: 'Holiday Magic', c1: '#231333', c2: '#4f2454', accent: '#ffe18f', motif: 'wreath' },
];

export function createFestiveCardTexture(index) {
    const spec = DEFAULT_CARDS[index % DEFAULT_CARDS.length];
    const w = 512;
    const h = 600;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // 拍立得米白底卡
    ctx.fillStyle = '#faf6ee';
    ctx.fillRect(0, 0, w, h);

    // 画框内部插画区
    const pad = 28;
    const artW = w - pad * 2;
    const artH = 445;

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, artW, artH);
    ctx.clip();

    const bg = ctx.createLinearGradient(0, pad, w, pad + artH);
    bg.addColorStop(0, spec.c1);
    bg.addColorStop(1, spec.c2);
    ctx.fillStyle = bg;
    ctx.fillRect(pad, pad, artW, artH);

    // 星空细点
    for (let i = 0; i < 42; i++) {
        const sx = pad + ((i * 97 + index * 31) % artW);
        const sy = pad + ((i * 53 + index * 19) % (artH * 0.75));
        const sr = 1 + (i % 3) * 0.9;
        ctx.fillStyle = `rgba(255, 248, 224, ${0.35 + (i % 5) * 0.13})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
    }

    drawMotif(ctx, spec.motif, pad + artW / 2, pad + artH / 2, spec.accent);

    // 柔和暗角
    const vig = ctx.createRadialGradient(w / 2, pad + artH / 2, artW * 0.25, w / 2, pad + artH / 2, artW * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = vig;
    ctx.fillRect(pad, pad, artW, artH);
    ctx.restore();

    // 底部拍立得手写风格字样
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2a2219';
    ctx.font = '600 24px Cinzel, Georgia, serif';
    ctx.fillText(spec.title, w / 2, pad + artH + 54);

    ctx.fillStyle = '#8b7355';
    ctx.font = '400 16px Georgia, serif';
    ctx.fillText(spec.subtitle, w / 2, pad + artH + 84);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

function drawMotif(ctx, motif, cx, cy, accent) {
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;

    if (motif === 'aurora') {
        const ribbon = ctx.createLinearGradient(cx - 180, cy - 120, cx + 180, cy + 40);
        ribbon.addColorStop(0, 'rgba(92, 232, 198, 0.05)');
        ribbon.addColorStop(0.5, 'rgba(130, 245, 212, 0.55)');
        ribbon.addColorStop(1, 'rgba(255, 217, 102, 0.15)');
        ctx.fillStyle = ribbon;
        ctx.beginPath();
        ctx.moveTo(cx - 230, cy - 30);
        ctx.bezierCurveTo(cx - 80, cy - 160, cx + 80, cy + 20, cx + 230, cy - 90);
        ctx.lineTo(cx + 230, cy + 40);
        ctx.bezierCurveTo(cx + 70, cy + 110, cx - 70, cy - 50, cx - 230, cy + 60);
        ctx.closePath();
        ctx.fill();

        // 远山剪影
        ctx.fillStyle = 'rgba(6, 16, 32, 0.85)';
        ctx.beginPath();
        ctx.moveTo(cx - 240, cy + 220);
        ctx.lineTo(cx - 90, cy + 80);
        ctx.lineTo(cx + 10, cy + 145);
        ctx.lineTo(cx + 120, cy + 65);
        ctx.lineTo(cx + 240, cy + 220);
        ctx.closePath();
        ctx.fill();
    } else if (motif === 'star') {
        const glow = ctx.createRadialGradient(cx, cy - 10, 6, cx, cy - 10, 140);
        glow.addColorStop(0, 'rgba(255, 236, 168, 0.85)');
        glow.addColorStop(0.5, 'rgba(255, 200, 96, 0.25)');
        glow.addColorStop(1, 'rgba(255, 200, 96, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 140, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = accent;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            const r = i % 2 === 0 ? 96 : 24;
            const x = cx + Math.cos(a) * r;
            const y = cy - 10 + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
    } else if (motif === 'pines') {
        // 满月
        ctx.fillStyle = 'rgba(255, 245, 214, 0.9)';
        ctx.beginPath();
        ctx.arc(cx + 70, cy - 90, 48, 0, Math.PI * 2);
        ctx.fill();

        // 三棵松树剪影
        const trees = [
            { x: cx - 100, y: cy + 180, s: 1.0 },
            { x: cx + 10, y: cy + 195, s: 1.25 },
            { x: cx + 115, y: cy + 185, s: 0.9 },
        ];
        ctx.fillStyle = 'rgba(7, 25, 24, 0.9)';
        for (const t of trees) {
            for (let layer = 0; layer < 3; layer++) {
                const topY = t.y - (150 - layer * 36) * t.s;
                const baseY = t.y - (75 - layer * 36) * t.s;
                const halfW = (42 + layer * 16) * t.s;
                ctx.beginPath();
                ctx.moveTo(t.x, topY);
                ctx.lineTo(t.x - halfW, baseY);
                ctx.lineTo(t.x + halfW, baseY);
                ctx.closePath();
                ctx.fill();
            }
        }
    } else if (motif === 'orbs') {
        const orbs = [
            { x: cx - 80, y: cy - 40, r: 46, a: 0.72 },
            { x: cx + 55, y: cy + 25, r: 62, a: 0.65 },
            { x: cx - 15, y: cy + 85, r: 34, a: 0.85 },
            { x: cx + 90, y: cy - 85, r: 28, a: 0.55 },
        ];
        for (const o of orbs) {
            const g = ctx.createRadialGradient(o.x - o.r * 0.3, o.y - o.r * 0.3, 4, o.x, o.y, o.r);
            g.addColorStop(0, `rgba(255, 248, 218, ${o.a})`);
            g.addColorStop(0.6, `rgba(255, 196, 92, ${o.a * 0.6})`);
            g.addColorStop(1, 'rgba(255, 160, 60, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (motif === 'snowflake') {
        ctx.translate(cx, cy);
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
            ctx.rotate(Math.PI / 3);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -108);
            ctx.moveTo(0, -54);
            ctx.lineTo(-26, -78);
            ctx.moveTo(0, -54);
            ctx.lineTo(26, -78);
            ctx.moveTo(0, -82);
            ctx.lineTo(-18, -98);
            ctx.moveTo(0, -82);
            ctx.lineTo(18, -98);
            ctx.stroke();
        }
    } else {
        // 节日花环
        ctx.lineWidth = 14;
        ctx.strokeStyle = 'rgba(245, 211, 122, 0.85)';
        ctx.beginPath();
        ctx.arc(cx, cy, 88, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const bx = cx + Math.cos(a) * 88;
            const by = cy + Math.sin(a) * 88;
            ctx.fillStyle = i % 3 === 0 ? '#d93848' : '#ffe394';
            ctx.beginPath();
            ctx.arc(bx, by, i % 3 === 0 ? 8 : 5.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}
