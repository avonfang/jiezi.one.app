/**
 * Three.js 场景搭建：渲染器、相机、灯光、金属反射环境、Bloom 后期、轨道控制与动态主题换肤。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { CONFIG, STATE } from './config.js';
import { getTheme } from './themes.js';

export let scene;
export let camera;
export let renderer;
export let composer;
export let controls;
export let mainGroup;

export const clock = new THREE.Clock();

let innerLight = null;
let spotMain = null;
let spotBack = null;

export function initScene(themeId = 'champagne') {
    const theme = getTheme(themeId);
    const container = document.getElementById('canvas-container');

    scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, 0.013);

    camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 2, CONFIG.camera.z);

    renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.render.pixelRatio));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    container.appendChild(renderer.domElement);

    mainGroup = new THREE.Group();
    scene.add(mainGroup);

    setupEnvironment();
    setupLights(theme);
    setupControls();
    setupPostProcessing();

    window.addEventListener('resize', onResize);
}

export function applySceneTheme(themeId) {
    const theme = getTheme(themeId);
    if (scene) {
        scene.background.setHex(theme.bg);
        if (scene.fog) scene.fog.color.setHex(theme.fog);
    }
    if (innerLight) innerLight.color.setHex(theme.innerLight);
    if (spotMain) spotMain.color.setHex(theme.spotMain);
    if (spotBack) spotBack.color.setHex(theme.spotBack);
}

function setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
}

function setupLights(theme) {
    scene.add(new THREE.AmbientLight(0xdce7ff, 0.52));

    innerLight = new THREE.PointLight(theme.innerLight, 3.2, 26);
    innerLight.position.set(0, 3, 0);
    mainGroup.add(innerLight);

    spotMain = new THREE.SpotLight(theme.spotMain, 1300);
    spotMain.position.set(28, 42, 38);
    spotMain.angle = 0.55;
    spotMain.penumbra = 0.6;
    scene.add(spotMain);

    spotBack = new THREE.SpotLight(theme.spotBack, 900);
    spotBack.position.set(-32, 22, -32);
    spotBack.angle = 0.6;
    spotBack.penumbra = 0.7;
    scene.add(spotBack);

    const fill = new THREE.DirectionalLight(0xfff1d6, 0.9);
    fill.position.set(0, 4, 52);
    scene.add(fill);
}

function setupControls() {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = CONFIG.camera.minDistance;
    controls.maxDistance = CONFIG.camera.maxDistance;
    controls.target.set(0, 1.8, 0);

    controls.addEventListener('start', () => { STATE.userControllingCamera = true; });
    controls.addEventListener('end', () => { STATE.userControllingCamera = false; });
    controls.update();
}

function setupPostProcessing() {
    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.52,
        0.45,
        0.62
    );

    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloomPass);
}

function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
}
