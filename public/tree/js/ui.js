/**
 * 商业版 UI 交互中枢：
 * - 开屏拆礼物信封 + 4 位纪念日密码锁（解锁同时启动圣诞八音盒）
 * - 三套爆款皮肤一键实时切换
 * - 照片聚焦时的专属故事配文浮层（支持前后翻看回忆）
 * - 手机摇一摇切换星云炸裂 + 射线点击照片 + 拖拽传图 + 快捷键
 */
import * as THREE from 'three';
import { STATE, setMode } from './config.js';
import { getTheme } from './themes.js';
import { camera, renderer } from './scene.js';
import { photoMeshGroup, getPhotoList, pickRandomPhoto, stepPhoto, loadImageFiles } from './photos.js';
import { audioEngine } from './audio.js';
import { savePostcard } from './capture.js';
import { isDemoMode } from './demo.js';

let statusEl = null;
let debugEl = null;
let toastEl = null;
let toastTimer = null;
let onUnlockCallback = null;

export function initUI({ onThemeSwitch, onUnlock } = {}) {
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');
    toastEl = document.getElementById('toast');
    onUnlockCallback = onUnlock || null;

    if (STATE.isGiftRecipient) {
        document.body.classList.add('recipient-mode');
    }

    applyGiftCopy();
    setupModeDock();
    setupPhotoStoryPlaque();
    setupMusicToggle();
    setupThemeSwitcher(onThemeSwitch);
    setupGiftCover();
    setupFileInputs();
    setupDragDrop();
    setupPhotoClick();
    setupHelpModal();
    setupSaveButton();
    setupKeyboard();
    setupShakeToScatter();
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (loader) loader.classList.add('hidden');
}

export function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
}

export function setDebug(text) {
    if (debugEl) debugEl.textContent = text;
}

export function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
}

function applyGiftCopy() {
    const gift = STATE.gift;
    if (!gift) return;

    const titleEl = document.getElementById('tree-title');
    const subEl = document.getElementById('tree-subtitle');
    if (titleEl) titleEl.textContent = gift.title;
    if (subEl) {
        subEl.textContent = gift.subtitle || (gift.recipient ? `For ${gift.recipient}` : '');
    }
    document.title = `${gift.title} · ${gift.recipient ? `To ${gift.recipient}` : '3D 粒子圣诞树'}`;
}

function setupModeDock() {
    const dockButtons = Array.from(document.querySelectorAll('.dock-btn'));
    const syncDock = (mode) => {
        dockButtons.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });
    };
    STATE.onModeChange = syncDock;
    syncDock(STATE.mode);

    dockButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            const next = btn.dataset.mode;
            if (next === 'FOCUS') {
                setMode('FOCUS', pickRandomPhoto(STATE.focusTarget));
            } else {
                setMode(next);
            }
        });
    });
}

function setupPhotoStoryPlaque() {
    const plaque = document.getElementById('photo-story');
    const dateEl = document.getElementById('story-date');
    const idxEl = document.getElementById('story-index');
    const captionEl = document.getElementById('story-caption');
    const prevBtn = document.getElementById('story-prev');
    const nextBtn = document.getElementById('story-next');

    const updatePlaque = (targetMesh) => {
        if (!plaque) return;
        if (!targetMesh || STATE.mode !== 'FOCUS' || isDemoMode()) {
            plaque.hidden = true;
            return;
        }
        const list = getPhotoList();
        const idx = list.indexOf(targetMesh);
        const date = targetMesh.userData.date || '';
        const caption = targetMesh.userData.caption || '愿这份冬日星光永远留在回忆里 ✨';

        if (dateEl) {
            dateEl.textContent = date;
            dateEl.style.display = date ? 'inline' : 'none';
        }
        if (idxEl) idxEl.textContent = `${idx >= 0 ? idx + 1 : 1} / ${Math.max(list.length, 1)}`;
        if (captionEl) captionEl.textContent = caption;
        plaque.hidden = false;
    };

    STATE.onFocusChange = updatePlaque;

    prevBtn?.addEventListener('click', () => {
        setMode('FOCUS', stepPhoto(STATE.focusTarget, -1));
    });
    nextBtn?.addEventListener('click', () => {
        setMode('FOCUS', stepPhoto(STATE.focusTarget, 1));
    });
}

function setupMusicToggle() {
    const btn = document.getElementById('music-btn');
    const label = document.getElementById('music-label');
    if (!btn) return;

    if (STATE.gift?.musicMode === 'none') {
        btn.style.display = 'none';
        return;
    }

    audioEngine.onStateChange = (playing) => {
        btn.classList.toggle('playing', playing);
        if (label) label.textContent = playing ? '播放中' : '音乐';
    };

    btn.addEventListener('click', async () => {
        const playing = await audioEngine.toggle();
        showToast(playing ? '圣诞八音盒已开启 ♪' : '已暂停音乐');
    });
}

function setupThemeSwitcher(onThemeSwitch) {
    const dots = Array.from(document.querySelectorAll('.theme-dot'));
    const syncThemeUI = (themeId) => {
        document.documentElement.setAttribute('data-theme', themeId);
        dots.forEach((d) => d.classList.toggle('active', d.dataset.themeId === themeId));
    };

    syncThemeUI(STATE.theme);

    dots.forEach((dot) => {
        dot.addEventListener('click', () => {
            const id = dot.dataset.themeId;
            if (!id || id === STATE.theme) return;
            STATE.theme = id;
            syncThemeUI(id);
            if (typeof onThemeSwitch === 'function') onThemeSwitch(id);
            showToast(`已切换皮肤：${getTheme(id).name}`);
        });
    });
}

function setupGiftCover() {
    const cover = document.getElementById('gift-cover');
    if (!cover) return;

    const gift = STATE.gift;
    const shouldShowCover = !isDemoMode() && gift && (gift.showCover || Boolean(gift.passcode));

    if (!shouldShowCover) {
        STATE.unlocked = true;
        if (typeof onUnlockCallback === 'function') onUnlockCallback();
        return;
    }

    document.body.classList.add('cover-open');
    cover.hidden = false;

    const toEl = document.getElementById('cover-to');
    const letterEl = document.getElementById('cover-letter');
    const fromEl = document.getElementById('cover-from');
    if (toEl) toEl.textContent = gift.recipient ? `To ${gift.recipient}` : gift.title;
    if (letterEl) letterEl.textContent = gift.letter;
    if (fromEl) fromEl.textContent = gift.sender ? `From ${gift.sender}` : '';

    const pinSection = document.getElementById('pin-section');
    const openBtn = document.getElementById('open-gift-btn');
    const hasPasscode = Boolean(gift.passcode && gift.passcode.length === 4);

    const completeUnlock = () => {
        if (STATE.unlocked) return;
        STATE.unlocked = true;
        requestMotionPermissionIfNeeded();
        audioEngine.playChime();
        audioEngine.start();

        cover.classList.add('closing');
        document.body.classList.remove('cover-open');
        setTimeout(() => { cover.hidden = true; }, 620);

        if (typeof onUnlockCallback === 'function') onUnlockCallback();
    };

    if (!hasPasscode) {
        if (pinSection) pinSection.hidden = true;
        if (openBtn) {
            openBtn.hidden = false;
            openBtn.addEventListener('click', completeUnlock);
        }
        return;
    }

    // 4 位纪念日密码锁模式
    if (openBtn) openBtn.hidden = true;
    if (pinSection) pinSection.hidden = false;

    const hintEl = document.getElementById('pin-hint');
    if (hintEl) hintEl.textContent = gift.passcodeHint;

    const dotsWrap = document.getElementById('pin-dots');
    const dotSpans = dotsWrap ? Array.from(dotsWrap.querySelectorAll('span')) : [];
    let entered = '';

    const renderDots = () => {
        dotSpans.forEach((span, idx) => span.classList.toggle('filled', idx < entered.length));
    };

    const pushDigit = (digit) => {
        if (STATE.unlocked || entered.length >= 4) return;
        entered += digit;
        renderDots();

        if (entered.length === 4) {
            if (entered === gift.passcode) {
                setTimeout(completeUnlock, 160);
            } else {
                dotsWrap?.classList.remove('shake');
                void dotsWrap?.offsetWidth;
                dotsWrap?.classList.add('shake');
                showToast('密码不对哦，再想想纪念日 💫');
                setTimeout(() => {
                    entered = '';
                    renderDots();
                }, 380);
            }
        }
    };

    document.getElementById('pin-pad')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        if (btn.dataset.digit) {
            pushDigit(btn.dataset.digit);
        } else if (btn.dataset.action === 'clear') {
            entered = '';
            renderDots();
        } else if (btn.dataset.action === 'back') {
            entered = entered.slice(0, -1);
            renderDots();
        }
    });

    window.addEventListener('keydown', (e) => {
        if (STATE.unlocked || cover.hidden) return;
        if (/^\d$/.test(e.key)) pushDigit(e.key);
        else if (e.key === 'Backspace') {
            entered = entered.slice(0, -1);
            renderDots();
        }
    });
}

function setupFileInputs() {
    const onSelect = (e) => {
        const count = loadImageFiles(e.target.files, (loaded) => {
            showToast(`已挂上 ${loaded} 张回忆照片 ✨`);
        });
        e.target.value = '';
        if (!count) showToast('未检测到可用图片文件');
    };

    document.getElementById('file-input')?.addEventListener('change', onSelect);
    document.getElementById('folder-input')?.addEventListener('change', onSelect);
}

function setupDragDrop() {
    if (STATE.isGiftRecipient) return;
    const overlay = document.getElementById('drop-overlay');
    let depth = 0;

    window.addEventListener('dragenter', (e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
        depth++;
        if (overlay) overlay.hidden = false;
    });

    window.addEventListener('dragover', (e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
    });

    window.addEventListener('dragleave', (e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        depth = Math.max(0, depth - 1);
        if (depth === 0 && overlay) overlay.hidden = true;
    });

    window.addEventListener('drop', (e) => {
        e.preventDefault();
        depth = 0;
        if (overlay) overlay.hidden = true;
        const count = loadImageFiles(e.dataTransfer?.files, (loaded) => {
            showToast(`已将 ${loaded} 张照片挂上圣诞树 ✨`);
        });
        if (count === 0 && e.dataTransfer?.files?.length) {
            showToast('请拖入图片文件（JPG / PNG / WebP）');
        }
    });
}

function setupPhotoClick() {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
        downX = e.clientX;
        downY = e.clientY;
    });

    canvas.addEventListener('pointerup', (e) => {
        if (isDemoMode() || !STATE.unlocked) return;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;

        const rect = canvas.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(photoMeshGroup.children, true);

        if (hits.length) {
            let obj = hits[0].object;
            while (obj && !obj.userData.isPhotoCard) obj = obj.parent;
            if (obj) {
                if (STATE.mode === 'FOCUS' && STATE.focusTarget === obj) {
                    setMode('TREE');
                } else {
                    setMode('FOCUS', obj);
                }
                return;
            }
        }

        if (STATE.mode === 'FOCUS') {
            setMode('TREE');
        }
    });
}

function setupHelpModal() {
    const modal = document.getElementById('onboarding');
    const closeBtn = document.getElementById('onboarding-close');
    const helpBtn = document.getElementById('help-btn');
    if (!modal) return;

    const close = () => { modal.hidden = true; };
    closeBtn?.addEventListener('click', close);
    helpBtn?.addEventListener('click', () => { modal.hidden = false; });
    modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
    });
}

function setupSaveButton() {
    const btn = document.getElementById('save-btn');
    if (!btn) return;
    btn.addEventListener('click', async () => {
        const ok = await savePostcard();
        showToast(ok ? '已保存高清圣诞明信片 🎄' : '导出失败，请检查浏览器拦截设置');
    });
}

function setupKeyboard() {
    window.addEventListener('keydown', (e) => {
        if (!STATE.unlocked) return;

        const modal = document.getElementById('onboarding');
        if (e.key === 'Escape') {
            if (modal && !modal.hidden) modal.hidden = true;
            else if (STATE.mode === 'FOCUS') setMode('TREE');
            return;
        }

        if (isDemoMode()) return;

        const key = e.key.toLowerCase();
        if (key === 'h') {
            document.body.classList.toggle('ui-hidden');
            showToast(document.body.classList.contains('ui-hidden') ? '已隐藏界面，按 H 恢复' : '已恢复界面');
        } else if (key === 'd') {
            document.body.classList.toggle('debug-visible');
        } else if (key === 't') {
            setMode('TREE');
        } else if (key === 's') {
            setMode('SCATTER');
        } else if (key === 'f') {
            setMode('FOCUS', pickRandomPhoto(STATE.focusTarget));
        } else if (key === 'arrowright' && STATE.mode === 'FOCUS') {
            setMode('FOCUS', stepPhoto(STATE.focusTarget, 1));
        } else if (key === 'arrowleft' && STATE.mode === 'FOCUS') {
            setMode('FOCUS', stepPhoto(STATE.focusTarget, -1));
        }
    });
}

function requestMotionPermissionIfNeeded() {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission().catch(() => {});
    }
}

function setupShakeToScatter() {
    let lastShake = 0;
    window.addEventListener('devicemotion', (e) => {
        if (!STATE.unlocked || isDemoMode()) return;
        const acc = e.accelerationIncludingGravity;
        if (!acc) return;
        const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
        const now = performance.now();
        if (mag > 25 && now - lastShake > 1600) {
            lastShake = now;
            if (STATE.mode === 'SCATTER') {
                setMode('TREE');
                showToast('摇一摇 · 星光聚成圣诞树 🎄');
            } else {
                setMode('SCATTER');
                showToast('摇一摇 · 炸裂成满天星河 ✨');
            }
        }
    });
}
