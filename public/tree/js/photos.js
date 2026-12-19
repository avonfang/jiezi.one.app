/**
 * 拍立得金框照片墙：
 * 支持礼物定制包内嵌照片（含专属配文与日期）、images/manifest.json、文件/文件夹/拖拽上传，
 * 以及前后切换回忆故事与动态边框换肤。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { getTheme } from './themes.js';
import { mainGroup } from './scene.js';
import { Particle, particleSystem } from './particle.js';
import { createFestiveCardTexture } from './utils.js';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const DEFAULT_STORIES = [
    { date: '2026.12.24', caption: '极光落进冬夜，愿今年所有的温柔都奔你而来' },
    { date: '2026.12.25', caption: '把满天星光折进这棵树里，只为你一个人点亮' },
    { date: 'WINTER · 01', caption: '雪落满松林的时候，最想和你一起听风声' },
    { date: 'WINTER · 02', caption: '十二月的暖灯和热可可，都不及你在身旁' },
    { date: 'FIRST SNOW', caption: '初雪降临的那一刻，心里默念的愿望是你' },
    { date: 'ALWAYS', caption: '岁岁年年，万喜万般宜，圣诞快乐 ✨' },
];

export const photoMeshGroup = new THREE.Group();
const textureLoader = new THREE.TextureLoader();

const FRAME_GEO = new THREE.BoxGeometry(1.36, 1.36, 0.055);
const FRAME_MAT = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.champagneGold,
    metalness: 0.96,
    roughness: 0.14,
    emissive: 0x332400,
    emissiveIntensity: 0.25,
});

let layoutQueued = false;
let hasCustomPhotos = false;

export function initPhotos(themeId = 'champagne') {
    applyPhotoTheme(themeId);
    mainGroup.add(photoMeshGroup);
}

export function applyPhotoTheme(themeId) {
    const theme = getTheme(themeId);
    FRAME_MAT.color.setHex(theme.frameColor);
    FRAME_MAT.emissive.setHex(theme.frameEmissive);
}

export function photoCount() {
    return photoMeshGroup.children.length;
}

export function getPhotoList() {
    return particleSystem.filter((p) => p.type === 'PHOTO').map((p) => p.mesh);
}

export function pickRandomPhoto(excludeMesh = null) {
    const list = getPhotoList();
    if (!list.length) return null;
    if (list.length === 1) return list[0];

    const candidates = excludeMesh ? list.filter((m) => m !== excludeMesh) : list;
    const pool = candidates.length ? candidates : list;
    return pool[Math.floor(Math.random() * pool.length)];
}

export function stepPhoto(currentMesh, delta = 1) {
    const list = getPhotoList();
    if (!list.length) return null;
    const idx = list.indexOf(currentMesh);
    if (idx === -1) return list[0];
    const next = (idx + delta + list.length) % list.length;
    return list[next];
}

export async function loadInitialPhotos(giftPhotos = []) {
    if (Array.isArray(giftPhotos) && giftPhotos.length) {
        await Promise.all(
            giftPhotos.slice(0, CONFIG.photos.maxCount).map((item) =>
                loadPhotoUrl(item.src, true, { caption: item.caption || '', date: item.date || '' })
            )
        );
    }

    if (photoCount() === 0) {
        const localList = await readManifest();
        if (localList.length) {
            await Promise.all(localList.map((name) => loadPhotoUrl(`./images/${name}`, true)));
        }
    }

    if (photoCount() === 0) {
        for (let i = 0; i < CONFIG.photos.defaultCardCount; i++) {
            const story = DEFAULT_STORIES[i % DEFAULT_STORIES.length];
            addPhotoToScene(createFestiveCardTexture(i), false, story);
        }
    }
}

async function readManifest() {
    try {
        const res = await fetch(CONFIG.preload.manifest, { cache: 'no-cache' });
        if (!res.ok) return [];
        const list = await res.json();
        return Array.isArray(list) ? list.filter((n) => typeof n === 'string') : [];
    } catch {
        return [];
    }
}

function loadPhotoUrl(url, isCustom, meta = {}) {
    return new Promise((resolve) => {
        textureLoader.load(
            url,
            (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                addPhotoToScene(texture, isCustom, meta);
                resolve(true);
            },
            undefined,
            () => resolve(false)
        );
    });
}

function clearDefaultCards() {
    for (let i = particleSystem.length - 1; i >= 0; i--) {
        const p = particleSystem[i];
        if (p.type === 'PHOTO' && p.mesh.userData.isDefaultCard) {
            photoMeshGroup.remove(p.mesh);
            p.mesh.traverse((child) => {
                if (child.isMesh && child.geometry !== FRAME_GEO) {
                    child.geometry.dispose();
                    if (child.material?.map) child.material.map.dispose();
                    child.material?.dispose();
                }
            });
            particleSystem.splice(i, 1);
        }
    }
}

export function addPhotoToScene(texture, isCustom = true, meta = {}) {
    if (isCustom && !hasCustomPhotos) {
        hasCustomPhotos = true;
        clearDefaultCards();
    }

    if (photoCount() >= CONFIG.photos.maxCount) {
        texture.dispose();
        return false;
    }

    let width = 1.24;
    let height = 1.24;
    if (texture.image && texture.image.width && texture.image.height) {
        const aspect = texture.image.width / texture.image.height;
        if (aspect > 1) height = width / aspect;
        else width = height * aspect;
    }

    const frame = new THREE.Mesh(FRAME_GEO, FRAME_MAT);
    frame.scale.set((width + 0.14) / 1.36, (height + 0.14) / 1.36, 1);

    const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
    );
    photo.position.z = 0.036;

    const group = new THREE.Group();
    group.userData.isPhotoCard = true;
    group.userData.isDefaultCard = !isCustom;
    group.userData.caption = meta.caption || '';
    group.userData.date = meta.date || '';
    group.add(frame, photo);
    group.scale.setScalar(0.84);

    photoMeshGroup.add(group);
    particleSystem.push(new Particle(group, 'PHOTO'));

    queueLayout();
    return true;
}

function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    queueMicrotask(() => {
        layoutQueued = false;
        updatePhotoLayout();
    });
}

export function updatePhotoLayout() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return;

    const fullH = CONFIG.particles.treeHeight;
    const spanH = fullH * 0.86;
    const stepY = spanH / photos.length;

    photos.forEach((p, i) => {
        const y = -spanH / 2 + stepY * i + stepY / 2;
        const normalizedH = (y + fullH / 2) / fullH;
        const r = Math.max(CONFIG.particles.treeRadius * (1.0 - normalizedH), 1.2) + 3.1;
        const angle = normalizedH * Math.PI * 2 * CONFIG.photos.loops + i * GOLDEN_ANGLE;

        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    });
}

export function loadImageFiles(fileList, onLoaded) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return 0;

    const room = CONFIG.photos.maxCount - (hasCustomPhotos ? photoCount() : 0);
    if (room <= 0) return 0;

    const batch = files.slice(0, room);
    let done = 0;

    batch.forEach((file) => {
        const url = URL.createObjectURL(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '');
        textureLoader.load(
            url,
            (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                addPhotoToScene(texture, true, { caption: cleanName, date: '' });
                URL.revokeObjectURL(url);
                done++;
                if (done === batch.length && typeof onLoaded === 'function') {
                    onLoaded(batch.length);
                }
            },
            undefined,
            () => {
                URL.revokeObjectURL(url);
                done++;
            }
        );
    });

    return batch.length;
}
