/**
 * 主入口：先加载礼物定制配置，立即启动 3D 场景与渲染循环，
 * 待用户拆开信封后再启动 MediaPipe 手势识别（避免开屏弹摄像头权限打断仪式感）。
 */
import { CONFIG, STATE, applyQuality } from './config.js';
import { loadGiftConfig } from './gift-loader.js';
import { initScene, applySceneTheme, composer, controls, mainGroup, clock } from './scene.js';
import { createTree, createDust, applyTreeTheme, updateStar } from './tree.js';
import { createSnow, updateSnow } from './snow.js';
import { initPhotos, applyPhotoTheme, loadInitialPhotos } from './photos.js';
import { updateParticles } from './particle.js';
import { initGestures } from './gestures.js';
import { audioEngine } from './audio.js';
import { initUI, hideLoader, setStatus } from './ui.js';
import { initDemo, isDemoMode, updateDemo } from './demo.js';

let gesturesStarted = false;

async function boot() {
    const tier = applyQuality();
    const { gift, isRecipient } = await loadGiftConfig();

    STATE.gift = gift;
    STATE.theme = gift.theme;
    STATE.isGiftRecipient = isRecipient;

    audioEngine.configure(gift.musicMode, gift.musicUrl);

    console.info(
        `[LumiereTree] 画质=${tier} | 主题=${gift.theme} | 装饰=${CONFIG.particles.count} | 灯珠=${CONFIG.particles.garlandCount}`
    );

    initDemo();
    initScene(gift.theme);
    createTree(gift.theme);
    createDust(gift.theme);
    createSnow();
    initPhotos(gift.theme);

    initUI({
        onThemeSwitch: (nextTheme) => {
            applySceneTheme(nextTheme);
            applyTreeTheme(nextTheme);
            applyPhotoTheme(nextTheme);
        },
        onUnlock: () => {
            startGesturesOnce();
        },
    });

    animate();
    hideLoader();

    const photosReady = loadInitialPhotos(gift.photos);

    if (new URLSearchParams(location.search).get('promo_capture') === '1') {
        clock.stop();
        clock.elapsedTime = 0;
        window.__promoReady = photosReady.then(() => true);
        window.__stepPromoFrame = (dt = 1 / 30) => {
            clock.elapsedTime += dt;
            updateRotation(dt);
            mainGroup.updateMatrixWorld(true);
            updateParticles(dt, STATE.mode, STATE.focusTarget);
            updateSnow(dt);
            updateStar();
            controls.update();
            composer.render();
        };
        window.__promoAPI = { STATE, mainGroup };
        return;
    }

    if (isDemoMode()) return;
    if (STATE.unlocked) {
        startGesturesOnce();
    }
}

function startGesturesOnce() {
    if (gesturesStarted || isDemoMode()) return;
    gesturesStarted = true;

    if (STATE.gift && !STATE.gift.enableGestures) {
        const wrapper = document.getElementById('webcam-wrapper');
        if (wrapper) wrapper.style.display = 'none';
        return;
    }

    setStatus('正在加载手势模型…');
    initGestures();
}

const IS_PROMO_CAPTURE = new URLSearchParams(location.search).get('promo_capture') === '1';

function animate() {
    if (!IS_PROMO_CAPTURE) {
        requestAnimationFrame(animate);
    }

    const dt = Math.min(clock.getDelta(), 0.1);

    updateDemo(dt);
    updateRotation(dt);

    mainGroup.updateMatrixWorld(true);

    updateParticles(dt, STATE.mode, STATE.focusTarget);
    updateSnow(dt);
    updateStar();

    controls.update();
    composer.render();
}

function updateRotation(dt) {
    if (STATE.mode === 'SCATTER' && STATE.hand.detected) {
        const targetY = STATE.hand.x * Math.PI * 0.95;
        const targetX = STATE.hand.y * Math.PI * 0.28;
        STATE.rotation.y += (targetY - STATE.rotation.y) * 3.2 * dt;
        STATE.rotation.x += (targetX - STATE.rotation.x) * 3.2 * dt;
    } else if (!STATE.userControllingCamera) {
        const spin = STATE.mode === 'TREE' ? 0.28 : 0.1;
        STATE.rotation.y += spin * dt;
        if (STATE.mode === 'TREE') {
            STATE.rotation.x += (0 - STATE.rotation.x) * 2.2 * dt;
        }
    }

    mainGroup.rotation.y = STATE.rotation.y;
    mainGroup.rotation.x = STATE.rotation.x;
}

boot();
