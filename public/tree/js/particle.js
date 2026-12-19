/**
 * 粒子核心状态机：负责在「树形(TREE)」「星云散开(SCATTER)」「照片特写(FOCUS)」之间平滑过渡。
 * 复用临时向量与矩阵，避免每帧产生 GC 抖动。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { camera, mainGroup, clock } from './scene.js';
import { damp } from './utils.js';

const _tmpScale = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _invMatrix = new THREE.Matrix4();
const _focusDir = new THREE.Vector3();

export const particleSystem = [];
export const instancedMeshes = [];

export function registerInstancedMesh(mesh) {
    instancedMeshes.push(mesh);
    return mesh;
}

export class Particle {
    /**
     * @param {THREE.Object3D} mesh 照片是场景中的 Group；装饰物/灯珠/金尘是轻量的游离 Object3D
     * @param {string} type
     * @param {object} options
     */
    constructor(mesh, type, options = {}) {
        this.mesh = mesh;
        this.type = type;
        this.isDust = Boolean(options.isDust);
        this.isGarland = Boolean(options.isGarland);
        this.instanced = options.instanced || null;
        this.phase = Math.random() * Math.PI * 2;

        this.posTree = new THREE.Vector3();
        this.posScatter = new THREE.Vector3();
        this.baseScale = mesh.scale.x;

        const speedMult = type === 'PHOTO' ? 0.28 : 1.9;
        this.spinSpeed = new THREE.Vector3(
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult
        );

        if (options.treePos) {
            this.posTree.copy(options.treePos);
        } else {
            this.computeDefaultTreePosition();
        }
        this.computeScatterPosition(this.isDust ? 12 : 9, this.isDust ? 22 : 14);
        this.mesh.position.copy(this.posTree);
    }

    computeDefaultTreePosition() {
        if (this.type === 'PHOTO') {
            this.posTree.set(0, 0, 0);
            return;
        }
        const h = CONFIG.particles.treeHeight;
        // 偏向底部略密、顶部渐细的自然树形分布
        const t = Math.pow(Math.random(), 0.78);
        const y = t * h - h / 2;

        const rMax = Math.max(CONFIG.particles.treeRadius * (1.0 - t), 0.45);
        const angle = t * 52 * Math.PI + Math.random() * Math.PI * 2;
        const r = rMax * (0.72 + Math.random() * 0.42);

        this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }

    computeScatterPosition(minR, spread) {
        const r = minR + Math.random() * spread;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        this.posScatter.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.sin(phi) * Math.sin(theta),
            r * Math.cos(phi)
        );
    }

    update(dt, mode, focusTargetMesh) {
        const isFocused = mode === 'FOCUS' && this.mesh === focusTargetMesh;

        let target;
        if (isFocused) {
            // 动态放到当前相机正前方 15 单位处，无论怎么拖拽视角，照片都稳稳飞到眼前
            camera.getWorldDirection(_focusDir);
            _tmpTarget.copy(camera.position).addScaledVector(_focusDir, 15.5);
            _invMatrix.copy(mainGroup.matrixWorld).invert();
            target = _tmpTarget.applyMatrix4(_invMatrix);
        } else if (mode === 'SCATTER' || mode === 'FOCUS') {
            target = this.posScatter;
        } else {
            target = this.posTree;
        }

        this.mesh.position.lerp(target, damp(isFocused ? 5.5 : 2.2, dt));

        if (mode === 'SCATTER') {
            this.mesh.rotation.x += this.spinSpeed.x * dt;
            this.mesh.rotation.y += this.spinSpeed.y * dt;
            this.mesh.rotation.z += this.spinSpeed.z * dt;
        } else if (mode === 'TREE') {
            if (this.type === 'PHOTO') {
                this.mesh.lookAt(0, this.mesh.position.y, 0);
                this.mesh.rotateY(Math.PI);
            } else {
                const k = damp(1.2, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, 0, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
                this.mesh.rotation.y += 0.55 * dt;
            }
        }

        if (isFocused) {
            this.mesh.lookAt(camera.position);
        }

        const nextScale = this.computeTargetScale(mode, isFocused);
        this.mesh.scale.lerp(_tmpScale.setScalar(nextScale), damp(4.5, dt));

        if (this.instanced) {
            this.mesh.updateMatrix();
            this.instanced.mesh.setMatrixAt(this.instanced.index, this.mesh.matrix);
        }
    }

    computeTargetScale(mode, isFocused) {
        const t = clock.elapsedTime;
        if (this.isDust) {
            if (mode === 'TREE') return 0;
            return this.baseScale * (0.75 + 0.45 * Math.sin(t * 3.8 + this.phase));
        }
        if (this.isGarland) {
            const twinkle = 0.72 + 0.45 * Math.sin(t * 4.6 + this.phase);
            return this.baseScale * (mode === 'SCATTER' ? twinkle * 1.25 : twinkle);
        }
        if (mode === 'SCATTER' && this.type === 'PHOTO') {
            return this.baseScale * 2.1;
        }
        if (mode === 'FOCUS') {
            return isFocused ? 4.4 : this.baseScale * 0.78;
        }
        return this.baseScale;
    }
}

export function updateParticles(dt, mode, focusTarget) {
    for (let i = 0; i < particleSystem.length; i++) {
        particleSystem[i].update(dt, mode, focusTarget);
    }
    for (let i = 0; i < instancedMeshes.length; i++) {
        instancedMeshes[i].instanceMatrix.needsUpdate = true;
    }
}
