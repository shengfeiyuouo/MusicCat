// ============================================================
// 钢琴发声桥（renderjs 侧专用，视图层 webview 里运行）
// App 端逻辑层（v8）没有 AudioContext，发声必须放到视图层：
//   1. 优先 Web Audio + 采样（EQ + 混响链路，音质最好）
//   2. 采样读不到（renderjs 里可能没有 plus，fetch 又不支持 file://）
//      → 回退 HTMLAudioElement 直接播 mp3，用 playbackRate 变调
//   3. 都不行 → 正弦波兜底
// 本模块只应被 .vue 里的 <script lang="renderjs"> 导入。
// ============================================================
import { PianoSound, sampleFor } from "./piano-sound.js";

export class PianoBridge {
	constructor() {
		this.piano = new PianoSound();
		this._base = "";
		this._els = {}; // 采样名 -> Audio 元素（回退通道复用）
		this._sines = {}; // midi -> {osc, gain}，正弦兜底时支持 Note Off
		this._unlockBound = false;
	}

	/** @param base 采样目录（App 端由逻辑层 plus.io 转好绝对路径；H5 传空串走默认路径） */
	init(base) {
		this._base = base || "";
		if (base) this.piano.setBase(base);
		this.autoUnlock();
		// 采样在后台解码，不阻塞；就绪后 play 自动从正弦切到采样
		// App 端走 load（plus.io 读文件），失败也不影响 base64 流式通道
		this.piano.load().catch(() => {});
	}

	/** 接收逻辑层搬来的采样（base64），逐个解码；搬完前先靠回退通道发声 */
	receiveSample(name, b64) {
		if (!name || !b64) return;
		this.piano
			.loadBuffer(name, b64)
			.catch(() => {});
	}

	/** App 端 WebView 的 AudioContext 必须由真实手势解锁（视图层有 DOM 手势） */
	autoUnlock() {
		if (this._unlockBound || typeof document === "undefined") return;
		this._unlockBound = true;
		const handler = () => {
			this.piano.unlock();
			document.removeEventListener("touchstart", handler, true);
			document.removeEventListener("click", handler, true);
		};
		document.addEventListener("touchstart", handler, true);
		document.addEventListener("click", handler, true);
	}

	/** 弹一个音。midi 与 freq 至少给一个 */
	play(midi, freq, volume = 0.62) {
		let played = false;
		// 1) 采样 + Web Audio 链路（逐采样可用：base64 流式到位即用）
		if (midi != null && this.piano.hasBuffer(midi)) {
			played = this.piano.play(midi, volume);
		}
		// 2) Audio 元素回退（App 端 file:// 可直接播，playbackRate 变调）
		if (!played && midi != null && this._base) {
			played = this.playByElement(midi, volume);
		}
		// 3) 正弦波兜底
		if (!played) this.playSine(midi, freq, volume);
	}

	playByElement(midi, volume) {
		try {
			const { sample, rate } = sampleFor(midi);
			let el = this._els[sample.name];
			if (!el) {
				el = new Audio(this._base + sample.name + ".mp3");
				el.preload = "auto";
				this._els[sample.name] = el;
			}
			el.volume = Math.max(0, Math.min(1, volume));
			try {
				el.currentTime = 0;
			} catch (e) {}
			// Android WebView 会在 play() 开始时把 playbackRate 重置回 1，
			// 必须"播后再设"，且监听 playing 事件再补一刀，音准才稳定
			el.playbackRate = rate;
			const applyRate = () => {
				try {
					el.playbackRate = rate;
				} catch (e) {}
			};
			el.addEventListener("playing", applyRate, { once: true });
			const p = el.play();
			if (p && p.then) p.then(applyRate).catch(() => {});
			else if (p && p.catch) p.catch(() => {});
			return true;
		} catch (e) {
			return false;
		}
	}

	playSine(midi, freq, volume = 0.62) {
		try {
			const ctx = this.piano.init();
			if (!ctx) return;
			if (ctx.state === "suspended") ctx.resume();
			if (midi != null) this.release(midi);
			const f =
				freq || (midi != null ? 440 * Math.pow(2, (midi - 69) / 12) : 261.63);
			const now = ctx.currentTime;
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = "sine";
			osc.frequency.setValueAtTime(f, now);
			gain.gain.setValueAtTime(0.0001, now);
			gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume * 0.42), now + 0.006);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now);
			osc.stop(now + 0.52);
			if (midi != null) {
				this._sines[midi] = { osc, gain };
				osc.onended = () => {
					if (this._sines[midi] && this._sines[midi].osc === osc) delete this._sines[midi];
				};
			}
		} catch (e) {}
	}

	/** MIDI Note Off：采样/正弦/音频元素三路都尽量止音 */
	release(midi) {
		try {
			this.piano.release(midi);
			const hit = this._sines[midi];
			if (hit && this.piano.ctx) {
				const now = this.piano.ctx.currentTime;
				hit.gain.gain.cancelScheduledValues(now);
				hit.gain.gain.setValueAtTime(Math.max(0.0001, hit.gain.gain.value || 0.0001), now);
				hit.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
				hit.osc.stop(now + 0.07);
			}
			delete this._sines[midi];
			const { sample } = sampleFor(midi);
			const el = this._els[sample.name];
			if (el) {
				try {
					el.pause();
					el.currentTime = 0;
				} catch (e) {}
			}
		} catch (e) {}
	}

	close() {
		this.piano.close();
		this._sines = {};
		Object.keys(this._els).forEach((name) => {
			try {
				this._els[name].pause();
			} catch (e) {}
		});
	}
}
