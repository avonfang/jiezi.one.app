/**
 * 演示模式（URL 加 ?demo=1）：自动隐藏全部 UI 并循环展示「聚成树 → 星云散开 → 照片特写」，
 * 适合录屏制作短视频素材或投大屏做节日氛围背景。
 */
import { setMode } from './config.js';
import { pickRandomPhoto } from './photos.js';

const SEQUENCE = [
    { mode: 'TREE', hold: 6.0 },
    { mode: 'SCATTER', hold: 5.0 },
    { mode: 'FOCUS', hold: 4.0 },
];

let active = false;
let step = 0;
let elapsed = 0;

export function isDemoMode() {
    return active;
}

export function initDemo() {
    active = new URLSearchParams(location.search).get('demo') === '1';
    if (!active) return false;

    document.body.classList.add('ui-hidden-all');
    applyStep(0);
    return true;
}

export function updateDemo(dt) {
    if (!active) return;

    elapsed += dt;
    if (elapsed < SEQUENCE[step].hold) return;

    elapsed = 0;
    step = (step + 1) % SEQUENCE.length;
    applyStep(step);
}

function applyStep(idx) {
    const mode = SEQUENCE[idx].mode;
    if (mode === 'FOCUS') {
        setMode('FOCUS', pickRandomPhoto());
    } else {
        setMode(mode);
    }
}
