/**
 * 圣诞音乐引擎：
 * 1) 默认模式：纯 Web Audio API 合成晶莹温暖的圣诞八音盒（零版权风险、零 MP3 体积、离线可用），
 *    循环演奏《Silent Night（平安夜）》与《We Wish You a Merry Christmas》轻柔八音盒变奏。
 * 2) 自定义模式：支持商家/买家填入或内嵌自己的 MP3 音乐链接。
 * 3) 附带开箱/解锁魔法风铃音效。
 */

const NOTE_FREQ = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51,
};

// [主旋律音符, 伴奏低音, 拍数(秒)] —— 轻柔慢板八音盒
const MELODY_SEQUENCE = [
    // Silent Night 片段
    ['G5', 'C4', 0.72], ['A5', null, 0.28], ['G5', 'G4', 0.50], ['E5', 'C4', 1.35],
    ['G5', 'C4', 0.72], ['A5', null, 0.28], ['G5', 'G4', 0.50], ['E5', 'C4', 1.35],
    ['D6', 'G4', 0.96], ['D6', null, 0.48], ['B5', 'D4', 1.38],
    ['C6', 'C4', 0.96], ['C6', null, 0.48], ['G5', 'E4', 1.38],
    ['A5', 'F4', 0.92], ['A5', null, 0.46], ['C6', 'C4', 0.70], ['B5', null, 0.26], ['A5', 'F4', 0.48],
    ['G5', 'C4', 0.72], ['A5', null, 0.26], ['G5', 'G4', 0.48], ['E5', 'C4', 1.38],
    ['D6', 'G4', 0.92], ['D6', null, 0.46], ['F5', 'B4', 0.70], ['D6', null, 0.26], ['B5', 'G4', 0.48],
    ['C6', 'C4', 1.35], ['E6', 'G4', 1.55],
    // 过门琶音
    ['C5', 'C4', 0.36], ['E5', null, 0.36], ['G5', null, 0.36], ['C6', null, 0.85],
    // We Wish You a Merry Christmas 轻柔八音盒片段
    ['G5', 'C4', 0.44], ['C6', 'E4', 0.44], ['C6', null, 0.24], ['D6', null, 0.24], ['C6', null, 0.24], ['B5', null, 0.24],
    ['A5', 'F4', 0.44], ['A5', 'C4', 0.44], ['A5', null, 0.44],
    ['D6', 'G4', 0.44], ['D6', null, 0.24], ['E6', null, 0.24], ['D6', null, 0.24], ['C6', null, 0.24],
    ['B5', 'G4', 0.44], ['G5', 'D4', 0.44], ['G5', null, 0.44],
    ['E6', 'C4', 0.44], ['E6', null, 0.24], ['F5', null, 0.24], ['E6', null, 0.24], ['D6', null, 0.24],
    ['C6', 'A4', 0.44], ['A5', 'F4', 0.44], ['G5', null, 0.24], ['G5', null, 0.24],
    ['A5', 'F4', 0.46], ['D6', 'G4', 0.46], ['B5', 'G4', 0.46], ['C6', 'C4', 1.65],
];

class AudioEngine {
    constructor() {
        this.mode = 'musicbox'; // 'musicbox' | 'custom' | 'none'
        this.customUrl = '';
        this.isPlaying = false;
        this.ctx = null;
        this.masterGain = null;
        this.delayNode = null;
        this.htmlAudio = null;
        this.timer = null;
        this.stepIndex = 0;
        this.onStateChange = null;
    }

    configure(mode, customUrl = '') {
        this.mode = mode || 'musicbox';
        this.customUrl = customUrl || '';

        if (this.mode === 'custom' && this.customUrl) {
            if (!this.htmlAudio) {
                this.htmlAudio = new Audio();
                this.htmlAudio.loop = true;
                this.htmlAudio.crossOrigin = 'anonymous';
                this.htmlAudio.volume = 0.65;
            }
            if (this.htmlAudio.src !== this.customUrl) {
                this.htmlAudio.src = this.customUrl;
            }
        }
    }

    ensureContext() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            this.ctx = new AudioCtx();

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.34;

            // 轻柔回声延迟，营造冬夜八音盒空间感
            this.delayNode = this.ctx.createDelay(1.0);
            this.delayNode.delayTime.value = 0.32;
            const feedback = this.ctx.createGain();
            feedback.gain.value = 0.28;
            const wetGain = this.ctx.createGain();
            wetGain.gain.value = 0.26;

            this.masterGain.connect(this.ctx.destination);
            this.masterGain.connect(this.delayNode);
            this.delayNode.connect(feedback);
            feedback.connect(this.delayNode);
            this.delayNode.connect(wetGain);
            wetGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    playChime() {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const notes = ['C5', 'E5', 'G5', 'B5', 'C6'];
        notes.forEach((n, i) => {
            this.triggerBell(NOTE_FREQ[n], ctx.currentTime + i * 0.075, 0.24, 1.3);
        });
    }

    async start() {
        if (this.mode === 'none') return false;
        if (this.isPlaying) return true;

        if (this.mode === 'custom' && this.customUrl && this.htmlAudio) {
            try {
                await this.htmlAudio.play();
                this.isPlaying = true;
                this.emit();
                return true;
            } catch (err) {
                console.warn('[audio] 自定义音乐播放失败，回退至内置八音盒', err);
            }
        }

        const ctx = this.ensureContext();
        if (!ctx) return false;
        this.isPlaying = true;
        this.emit();
        this.scheduleNext();
        return true;
    }

    stop() {
        this.isPlaying = false;
        clearTimeout(this.timer);
        this.timer = null;
        if (this.htmlAudio) {
            this.htmlAudio.pause();
        }
        this.emit();
    }

    async toggle() {
        if (this.isPlaying) {
            this.stop();
            return false;
        }
        return this.start();
    }

    emit() {
        if (typeof this.onStateChange === 'function') {
            this.onStateChange(this.isPlaying);
        }
    }

    scheduleNext() {
        if (!this.isPlaying || !this.ctx) return;
        const [melody, bass, dur] = MELODY_SEQUENCE[this.stepIndex];
        this.stepIndex = (this.stepIndex + 1) % MELODY_SEQUENCE.length;

        const now = this.ctx.currentTime + 0.02;
        if (melody && NOTE_FREQ[melody]) {
            this.triggerBell(NOTE_FREQ[melody], now, 0.22, Math.max(1.2, dur * 1.4));
        }
        if (bass && NOTE_FREQ[bass]) {
            this.triggerBell(NOTE_FREQ[bass], now, 0.11, Math.max(1.6, dur * 1.8));
        }

        this.timer = setTimeout(() => this.scheduleNext(), dur * 1000);
    }

    triggerBell(freq, startTime, volume, decay) {
        if (!this.ctx || !this.masterGain) return;

        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        // 正弦基音 + 轻微二倍/三倍泛音，模拟金属八音盒琴齿音色
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, startTime);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(freq * 2, startTime);

        const overtoneGain = this.ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.16, startTime);
        overtoneGain.gain.exponentialRampToValueAtTime(0.001, startTime + decay * 0.45);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

        osc1.connect(gain);
        osc2.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(this.masterGain);

        osc1.start(startTime);
        osc2.start(startTime);
        osc1.stop(startTime + decay + 0.05);
        osc2.stop(startTime + decay + 0.05);
    }
}

export const audioEngine = new AudioEngine();
