/**
 * 独立于树身旋转的立体飘雪系统。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { scene, clock } from './scene.js';
import { createSnowflakeTexture } from './utils.js';

const AREA = { x: 110, y: 65, z: 70 };
const RESET_BELOW = -32;
const RESET_TO = 33;

let snowPoints = null;
let fallSpeeds = null;
let swayAmps = null;

export function createSnow() {
    const count = CONFIG.particles.snowCount;
    const positions = new Float32Array(count * 3);
    fallSpeeds = new Float32Array(count);
    swayAmps = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
        positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(AREA.y);
        positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
        fallSpeeds[i] = 4.5 + Math.random() * 9.5;
        swayAmps[i] = 0.25 + Math.random() * 0.75;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.45,
        map: createSnowflakeTexture(),
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });

    snowPoints = new THREE.Points(geometry, material);
    snowPoints.frustumCulled = false;
    scene.add(snowPoints);
}

export function updateSnow(dt) {
    if (!snowPoints) return;

    const positions = snowPoints.geometry.attributes.position.array;
    const t = clock.elapsedTime;
    const count = CONFIG.particles.snowCount;

    for (let i = 0; i < count; i++) {
        const idx = i * 3;
        positions[idx + 1] -= fallSpeeds[i] * dt;
        positions[idx] += Math.sin(t * 1.6 + i * 0.7) * swayAmps[i] * dt;

        if (positions[idx + 1] < RESET_BELOW) {
            positions[idx] = THREE.MathUtils.randFloatSpread(AREA.x);
            positions[idx + 1] = RESET_TO;
            positions[idx + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
        }
    }

    snowPoints.geometry.attributes.position.needsUpdate = true;
}
