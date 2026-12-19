/**
 * MediaPipe 手势识别 + 实时手部骨架绘制。
 * 后台异步加载，任何环境/权限/网络异常都会优雅降级为鼠标与键盘控制。
 */
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { CONFIG, STATE, setMode } from './config.js';
import { pickRandomPhoto } from './photos.js';
import { setStatus, setDebug } from './ui.js';

const WASM_PATH = './vendor/mediapipe/wasm';
const MODEL_PATH = './vendor/mediapipe/models/hand_landmarker.task';

const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17],
];

const MODE_LABEL = {
    TREE: '✊ 握拳 · 聚成圣诞树',
    SCATTER: '🖐️ 张掌 · 旋转星云',
    FOCUS: '🤏 捏合 · 照片特写',
};

const ERROR_LIMIT = 30;

let handLandmarker = null;
let video = null;
let handCanvas = null;
let handCtx = null;
let lastVideoTime = -1;
let consecutiveErrors = 0;

// 轻量防抖：连续命中 holdFrames 帧才真正切换形态
let pendingGesture = null;
let pendingCount = 0;

export async function initGestures() {
    video = document.getElementById('webcam');
    handCanvas = document.getElementById('hand-canvas');
    handCtx = handCanvas ? handCanvas.getContext('2d') : null;

    try {
        const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
        try {
            handLandmarker = await HandLandmarker.createFromOptions(vision, {
                baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
                runningMode: 'VIDEO',
                numHands: 1,
            });
        } catch {
            // 部分低配设备或浏览器不支持 GPU delegate 时回退 CPU
            handLandmarker = await HandLandmarker.createFromOptions(vision, {
                baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
                runningMode: 'VIDEO',
                numHands: 1,
            });
        }
    } catch (err) {
        console.warn('[tree] 手势模型加载失败，已降级为鼠标/键盘模式', err);
        disableWebcamUI('仅鼠标 / 键盘模式');
        return false;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
        disableWebcamUI('浏览器不支持摄像头');
        return false;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        });
        video.srcObject = stream;
        video.addEventListener('loadeddata', predictWebcam, { once: true });
        setStatus('摄像头就绪 · 伸出手试试');
        return true;
    } catch (err) {
        console.warn('[tree] 未开启摄像头，已降级为鼠标/键盘模式', err);
        disableWebcamUI('未开启摄像头 · 鼠标可用');
        return false;
    }
}

function disableWebcamUI(message) {
    const wrapper = document.getElementById('webcam-wrapper');
    if (wrapper) wrapper.style.display = 'none';
    setStatus(message);
}

function predictWebcam() {
    requestAnimationFrame(predictWebcam);

    if (!handLandmarker || !video || video.readyState < 2 || video.currentTime === lastVideoTime) {
        return;
    }
    lastVideoTime = video.currentTime;

    try {
        const result = handLandmarker.detectForVideo(video, performance.now());
        processGestures(result);
        consecutiveErrors = 0;
    } catch (err) {
        if (++consecutiveErrors === ERROR_LIMIT) {
            console.warn(`[tree] 手势识别连续 ${ERROR_LIMIT} 帧失败`, err);
            setStatus('手势异常 · 可用鼠标操作');
        }
    }
}

function drawLandmarks(landmarks) {
    if (!handCtx || !handCanvas) return;
    const { width, height } = handCanvas;
    handCtx.clearRect(0, 0, width, height);
    if (!landmarks) return;

    handCtx.strokeStyle = 'rgba(245, 211, 122, 0.72)';
    handCtx.lineWidth = 1.6;
    handCtx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
        const p1 = landmarks[a];
        const p2 = landmarks[b];
        handCtx.moveTo(p1.x * width, p1.y * height);
        handCtx.lineTo(p2.x * width, p2.y * height);
    }
    handCtx.stroke();

    handCtx.fillStyle = '#fff3cf';
    for (let i = 0; i < landmarks.length; i++) {
        const p = landmarks[i];
        const r = i === 4 || i === 8 ? 3.2 : 2.1;
        handCtx.beginPath();
        handCtx.arc(p.x * width, p.y * height, r, 0, Math.PI * 2);
        handCtx.fill();
    }
}

function processGestures(result) {
    if (!result.landmarks?.length) {
        STATE.hand.detected = false;
        pendingGesture = null;
        pendingCount = 0;
        drawLandmarks(null);
        setStatus('未检测到手掌');
        setDebug('—');
        return;
    }

    const lm = result.landmarks[0];
    drawLandmarks(lm);

    const wrist = lm[0];
    const middleMCP = lm[9];
    const handSize = Math.hypot(middleMCP.x - wrist.x, middleMCP.y - wrist.y);

    if (handSize < CONFIG.gestures.minHandSize) {
        STATE.hand.detected = false;
        return;
    }

    STATE.hand.detected = true;
    // 与 CSS scaleX(-1) 镜像画面保持一致，手往右移树就顺直觉右转
    STATE.hand.x = -(middleMCP.x - 0.5) * 2;
    STATE.hand.y = (middleMCP.y - 0.5) * 2;

    const tips = [lm[8], lm[12], lm[16], lm[20]];
    const avgTipDist =
        tips.reduce((acc, tip) => acc + Math.hypot(tip.x - wrist.x, tip.y - wrist.y), 0) / tips.length;

    const extRatio = avgTipDist / handSize;
    const pinchRatio = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / handSize;

    setDebug(`size ${handSize.toFixed(3)} · ext ${extRatio.toFixed(2)} · pinch ${pinchRatio.toFixed(2)}`);

    const g = CONFIG.gestures;
    let detectedMode = null;

    // 握拳优先级高于捏合，避免大拇指贴靠食指时被误认成捏合
    if (extRatio < g.fistExtensionRatio) {
        detectedMode = 'TREE';
    } else if (pinchRatio < g.pinchRatio) {
        detectedMode = 'FOCUS';
    } else if (extRatio > g.openExtensionRatio) {
        detectedMode = 'SCATTER';
    }

    if (detectedMode) {
        if (detectedMode === pendingGesture) {
            pendingCount++;
        } else {
            pendingGesture = detectedMode;
            pendingCount = 1;
        }

        if (pendingCount >= g.holdFrames && detectedMode !== STATE.mode) {
            if (detectedMode === 'FOCUS') {
                setMode('FOCUS', pickRandomPhoto(STATE.focusTarget));
            } else {
                setMode(detectedMode);
            }
        }
    }

    setStatus(MODE_LABEL[STATE.mode] ?? STATE.mode);
}
