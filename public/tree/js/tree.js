/**
 * 圣诞树主体构建 + 实时主题换肤支持。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { getTheme } from './themes.js';
import { mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';
import { createCaneTexture } from './utils.js';

let starMesh = null;
const themeMats = {
    primary: null,
    secondary: null,
    accent: null,
    garland: null,
    dust: null,
};

export function createTree(themeId = 'champagne') {
    const theme = getTheme(themeId);

    const caneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.5, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.12, 0.52, 0),
        new THREE.Vector3(0.32, 0.4, 0),
    ]);

    const geo = {
        sphere: new THREE.SphereGeometry(0.46, 24, 24),
        box: new THREE.BoxGeometry(0.52, 0.52, 0.52),
        octa: new THREE.OctahedronGeometry(0.42, 0),
        cane: new THREE.TubeGeometry(caneCurve, 16, 0.08, 8, false),
    };

    themeMats.primary = new THREE.MeshStandardMaterial({
        color: theme.primary,
        metalness: 1.0,
        roughness: 0.12,
        envMapIntensity: 2.0,
        emissive: theme.frameEmissive,
        emissiveIntensity: 0.38,
    });

    themeMats.secondary = new THREE.MeshStandardMaterial({
        color: theme.secondary,
        metalness: 0.28,
        roughness: 0.65,
        emissive: theme.secondary,
        emissiveIntensity: 0.32,
    });

    themeMats.accent = new THREE.MeshPhysicalMaterial({
        color: theme.accent,
        metalness: 0.25,
        roughness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        emissive: theme.accent,
        emissiveIntensity: 0.28,
    });

    const caneMat = new THREE.MeshStandardMaterial({
        map: createCaneTexture(),
        roughness: 0.38,
        metalness: 0.1,
    });

    const kinds = [
        { type: 'EMERALD',     geo: geo.octa,   mat: themeMats.secondary, weight: 0.38 },
        { type: 'GOLD_BOX',    geo: geo.box,    mat: themeMats.primary,   weight: 0.27 },
        { type: 'GOLD_SPHERE', geo: geo.sphere, mat: themeMats.primary,   weight: 0.22 },
        { type: 'RUBY_SPHERE', geo: geo.sphere, mat: themeMats.accent,    weight: 0.09 },
        { type: 'CANDY_CANE',  geo: geo.cane,   mat: caneMat,             weight: 0.04 },
    ];

    const counts = distributeByWeight(kinds, CONFIG.particles.count);

    kinds.forEach((kind, idx) => {
        const total = counts[idx];
        if (!total) return;

        const instanced = makeInstancedMesh(kind.geo, kind.mat, total);
        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();
            holder.scale.setScalar(0.38 + Math.random() * 0.54);
            holder.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
            particleSystem.push(
                new Particle(holder, kind.type, {
                    instanced: { mesh: instanced, index: i },
                })
            );
        }
    });

    createSpiralGarland(theme);

    starMesh = createStarTopper(theme);
    mainGroup.add(starMesh);
}

function createSpiralGarland(theme) {
    const count = CONFIG.particles.garlandCount;
    if (!count) return;

    const geometry = new THREE.SphereGeometry(0.16, 12, 12);
    themeMats.garland = new THREE.MeshBasicMaterial({
        color: theme.garland,
    });
    const instanced = makeInstancedMesh(geometry, themeMats.garland, count);

    const h = CONFIG.particles.treeHeight;
    const turns = 6.5;

    for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const y = t * h - h / 2;
        const r = Math.max(CONFIG.particles.treeRadius * (1.0 - t), 0.55) * 1.04;
        const angle = t * Math.PI * 2 * turns;

        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.85 + Math.random() * 0.45);
        const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);

        particleSystem.push(
            new Particle(holder, 'GARLAND', {
                isGarland: true,
                treePos,
                instanced: { mesh: instanced, index: i },
            })
        );
    }
}

export function createDust(themeId = 'champagne') {
    const count = CONFIG.particles.dustCount;
    if (!count) return;
    const theme = getTheme(themeId);

    const geometry = new THREE.TetrahedronGeometry(0.09, 0);
    themeMats.dust = new THREE.MeshBasicMaterial({
        color: theme.dust,
        transparent: true,
        opacity: 0.85,
    });
    const instanced = makeInstancedMesh(geometry, themeMats.dust, count);

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.45 + Math.random() * 0.95);
        particleSystem.push(
            new Particle(holder, 'DUST', {
                isDust: true,
                instanced: { mesh: instanced, index: i },
            })
        );
    }
}

export function applyTreeTheme(themeId) {
    const theme = getTheme(themeId);

    if (themeMats.primary) {
        themeMats.primary.color.setHex(theme.primary);
        themeMats.primary.emissive.setHex(theme.frameEmissive);
    }
    if (themeMats.secondary) {
        themeMats.secondary.color.setHex(theme.secondary);
        themeMats.secondary.emissive.setHex(theme.secondary);
    }
    if (themeMats.accent) {
        themeMats.accent.color.setHex(theme.accent);
        themeMats.accent.emissive.setHex(theme.accent);
    }
    if (themeMats.garland) {
        themeMats.garland.color.setHex(theme.garland);
    }
    if (themeMats.dust) {
        themeMats.dust.color.setHex(theme.dust);
    }
    if (starMesh) {
        starMesh.material.color.setHex(theme.starColor);
        starMesh.material.emissive.setHex(theme.starEmissive);
    }
}

export function updateStar() {
    if (!starMesh) return;
    starMesh.lookAt(camera.position);
    starMesh.material.emissiveIntensity = 1.15 + 0.4 * Math.sin(clock.elapsedTime * 2.0);
}

function createStarTopper(theme) {
    const shape = new THREE.Shape();
    const spikes = 5;
    const outerR = 1.55;
    const innerR = 0.68;

    for (let i = 0; i < spikes * 2; i++) {
        const angle = (i * Math.PI) / spikes + Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.36,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.1,
        bevelSegments: 2,
    });
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
        color: theme.starColor,
        emissive: theme.starEmissive,
        emissiveIntensity: 1.2,
        metalness: 0.95,
        roughness: 0.08,
    });

    const star = new THREE.Mesh(geometry, material);
    star.position.set(0, CONFIG.particles.treeHeight / 2 + 1.35, 0);
    return star;
}

function distributeByWeight(kinds, total) {
    const counts = new Array(kinds.length).fill(0);
    for (let i = 0; i < total; i++) {
        let r = Math.random();
        let k = 0;
        while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
        counts[k]++;
    }
    return counts;
}

function makeInstancedMesh(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}
