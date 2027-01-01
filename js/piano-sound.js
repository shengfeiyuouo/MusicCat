// 钢琴音源：Salamander Grand Piano V2 采样（Yamaha C5，Alexander Holm 录制，公有领域）
// 30 个 mp3 按小三度（3 个半音）覆盖 A0–C8，播放时用 playbackRate 变调命中任意键。
// 通过 EQ（削高频亮刺、抬中低频厚度）+ 短混响，把 Yamaha C5 的明亮感往斯坦威的暖厚感靠。
//
// 授权：原始录音 Alexander Holm 于 2022-04-03 声明公有领域；
//       本项目的 mp3 转码来自 Tone.js 官方 audio 仓库（https://github.com/Tonejs/audio）。

// 采样音高（MIDI）与文件名。Tone.js 命名：Ds = D#，Fs = F#。
export const SAMPLE_NAMES = [
	"A0", "C1", "Ds1", "Fs1", "A1", "C2", "Ds2", "Fs2", "A2", "C3",
	"Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4", "C5", "Ds5", "Fs5",
	"A5", "C6", "Ds6", "Fs6", "A6", "C7", "Ds7", "Fs7", "A7", "C8",
];
const MIDI_OF = {
	A: 9, Ds: 3, Fs: 6, C: 0,
};
// 从名字算根音 MIDI：A0=21, C1=24, Ds1=27, Fs1=30 ...
function nameToMidi(name) {
	const m = /^([A-Za-z]+)(\d)$/.exec(name);
	const pc = MIDI_OF[m[1]];
	return (Number(m[2]) + 1) * 12 + pc;
}
const SAMPLES = SAMPLE_NAMES.map((name) => ({ name, midi: nameToMidi(name) }));

// App-Plus 里 static 资源在 _www/ 下，H5 下在 /static/ 下。
// 用运行时判断（不是条件编译注释，因为 .js 模块不会走 uni-app 的条件编译）。
// 模块顶层的 plus 可能还没注入（要在 plusready 之后才有），所以每次调用时判断
function isApp() {
	return typeof plus !== "undefined" && !!plus.io;
}
function assetUrl(name) {
	const rel = "static/audio/piano/" + name + ".mp3";
	try {
		// App-Plus：plus.io 把应用内的 _www 路径转成可 fetch 的本地 URL
		if (isApp() && plus.io.convertLocalFileSystemURL) {
			return plus.io.convertLocalFileSystemURL("_www/" + rel);
		}
	} catch (e) {}
	// H5 / 其他：相对根路径
	return "/" + rel;
}

/**
 * App 端读音频：Android WebView 的 fetch / XHR 不支持 file:// 协议，
 * 只能走 5+ 的 plus.io.FileReader 读成 ArrayBuffer 再解码。
 */
function readAppAudio(name) {
	const rel = "static/audio/piano/" + name + ".mp3";
	return new Promise((resolve, reject) => {
		plus.io.resolveLocalFileSystemURL(
			"_www/" + rel,
			(entry) => {
				entry.file(
					(file) => {
						const reader = new plus.io.FileReader();
						reader.onloadend = (e) => {
							const buf = e.target.result;
							if (buf) resolve(buf);
							else reject(new Error("empty " + name));
						};
						reader.onerror = reject;
						reader.readAsArrayBuffer(file);
					},
					reject,
				);
			},
			reject,
		);
	});
}

/** 按 MIDI 找到最近的低音采样及其变调比例（renderjs 兜底播放也用它） */
export function sampleFor(midi) {
	let pick = SAMPLES[0];
	for (let i = 0; i < SAMPLES.length; i++) {
		if (SAMPLES[i].midi <= midi) pick = SAMPLES[i];
		else break;
	}
	return { sample: pick, rate: Math.pow(2, (midi - pick.midi) / 12) };
}

/**
 * 钢琴音源实例。一个页面持有一个即可。
 * 用法：
 *   const piano = new PianoSound();
 *   piano.setBase(base);              // App 端 renderjs 里 plus 不可用时的绝对路径兜底
 *   await piano.load();               // 预解码全部采样（进入页面时调）
 *   piano.play(midi, 0.5);            // 弹一个音
 *   piano.close();                    // 页面卸载时释放
 */
export class PianoSound {
	constructor() {
		this.ctx = null;
		this.buffers = {}; // name -> AudioBuffer
		this.loading = null;
		this.ready = false;
		this.master = null;
		this.reverb = null;
		this.active = {}; // midi -> {src, env}，用于 MIDI Note Off 止音
		this._base = ""; // 采样文件目录（App 端由逻辑层 plus.io 转好传进来）
	}

	/** 注入采样目录（以 / 结尾的绝对路径或 URL）。不传则按运行环境自动判断 */
	setBase(base) {
		this._base = base || "";
	}

	urlFor(name) {
		return this._base ? this._base + name + ".mp3" : assetUrl(name);
	}

	/** 创建（或复用）AudioContext，并接好 EQ + 混响链路 */
	init() {
		if (this.ctx) return this.ctx;
		const Ctx = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
		if (!Ctx) return null;
		this.ctx = new Ctx();
		const ctx = this.ctx;

		// 输出总线：每个音符 → 干声 + 混响 → master → destination
		this.master = ctx.createGain();
		this.master.gain.value = 0.85;
		this.master.connect(ctx.destination);

		// 仿斯坦威的 EQ：削掉 Yamaha C5 偏亮的 4kHz 以上，轻微抬 250Hz 厚度
		this.eq = ctx.createBiquadFilter();
		this.eq.type = "lowshelf";
		this.eq.frequency.value = 250;
		this.eq.gain.value = 2.5;
		const cut = ctx.createBiquadFilter();
		cut.type = "highshelf";
		cut.frequency.value = 4200;
		cut.gain.value = -4.5;
		this.eq.connect(cut);
		cut.connect(this.master);
		this.dryBus = this.eq;

		// 短混响：合成一段 1.2s 指数衰减噪声作为脉冲响应
		this.reverb = ctx.createConvolver();
		this.reverb.buffer = this.makeImpulse(ctx, 1.2, 2.2);
		const wet = ctx.createGain();
		wet.gain.value = 0.18;
		this.reverb.connect(wet);
		wet.connect(this.master);
		this.wetBus = this.reverb;

		return ctx;
	}

	/** 合成混响脉冲响应：白噪声 × 指数衰减 */
	makeImpulse(ctx, seconds, decay) {
		const rate = ctx.sampleRate;
		const len = Math.floor(rate * seconds);
		const buf = ctx.createBuffer(2, len, rate);
		for (let ch = 0; ch < 2; ch++) {
			const data = buf.getChannelData(ch);
			for (let i = 0; i < len; i++) {
				data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
			}
		}
		return buf;
	}

	/** 解锁 iOS / WebView 音频输出（必须在用户手势里调） */
	unlock() {
		const ctx = this.init();
		if (!ctx) return;
		if (ctx.state === "suspended") ctx.resume();
		try {
			const src = ctx.createBufferSource();
			src.buffer = ctx.createBuffer(1, 1, 22050);
			src.connect(ctx.destination);
			src.start(0);
		} catch (e) {}
	}

	/**
	 * App 端 WebView 的 AudioContext 必须由真实手指触摸事件解锁，
	 * onLoad 里的 unlock 不算手势，所以监听第一次触摸/点击再解锁一次。
	 */
	autoUnlock() {
		if (this._unlockBound) return;
		if (typeof document === "undefined") return;
		this._unlockBound = true;
		const handler = () => {
			this.unlock();
			document.removeEventListener("touchstart", handler, true);
			document.removeEventListener("click", handler, true);
		};
		document.addEventListener("touchstart", handler, true);
		document.addEventListener("click", handler, true);
	}

	/**
	 * 预加载并解码全部采样。重复调用返回同一个 Promise。
	 * @returns {Promise<boolean>} 是否全部成功
	 */
	load() {
		if (this.loading) return this.loading;
		const ctx = this.init();
		if (!ctx) return Promise.resolve(false);
		// 串行加载：部分 App WebView 对本地 file:// 的并发 fetch 有限制，逐个来更稳。
		// 30 个文件总共才 2MB，串行的解码耗时也在百毫秒级。
		this.loading = SAMPLES.reduce(
			(chain, s) =>
				chain.then(async (allOk) => {
					try {
						// App 端走 plus.io 读文件，H5 走 fetch（App 的 fetch 不支持 file://）
						let arr;
						if (isApp()) {
							arr = await readAppAudio(s.name);
						} else {
							const res = await fetch(this.urlFor(s.name));
							if (!res.ok) return false;
							arr = await res.arrayBuffer();
						}
						const buf = await new Promise((resolve, reject) => {
							ctx.decodeAudioData(arr, resolve, reject);
						});
						this.buffers[s.name] = buf;
						return allOk;
					} catch (e) {
						return false;
					}
				}),
			Promise.resolve(true),
		).then((allOk) => {
			this.ready = allOk && Object.keys(this.buffers).length === SAMPLES.length;
			return this.ready;
		});
		return this.loading;
	}

	/** 按 MIDI 找到最近的低音采样及其变调比例 */
	sampleFor(midi) {
		return sampleFor(midi);
	}

	/**
	 * 弹一个音。
	 * @param {number} midi  MIDI 音高（A0=21, C8=108）
	 * @param {number} volume 0..1
	 * @returns {boolean} 是否成功发声（false = 采样未就绪，调用方应回退正弦）
	 */
	play(midi, volume = 0.6) {
		const ctx = this.init();
		if (!ctx) return false;
		if (ctx.state === "suspended") ctx.resume();
		const { sample, rate } = this.sampleFor(midi);
		const buf = this.buffers[sample.name];
		// 逐采样可用：base64 流式到位时，已到的键先用真采样，没到的走回退
		if (!buf) return false;
		try {
			this.release(midi); // 同键重按：先掐掉上一次，避免叠音
			const now = ctx.currentTime;
			const src = ctx.createBufferSource();
			src.buffer = buf;
			src.playbackRate.value = rate;
			const env = ctx.createGain();
			env.gain.setValueAtTime(0.0001, now);
			env.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.008);
			// 自然衰减：低音长、高音短
			const dur = Math.max(0.8, 3.2 - (midi - 21) / 108 * 2.2);
			env.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * 0.28), now + Math.min(1.4, dur * 0.5));
			env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
			src.connect(env);
			env.connect(this.dryBus);
			env.connect(this.wetBus);
			src.start(now);
			src.stop(now + dur + 0.05);
			this.active[midi] = { src, env };
			src.onended = () => {
				if (this.active[midi] && this.active[midi].src === src) delete this.active[midi];
			};
			return true;
		} catch (e) {
			return false;
		}
	}

	/** MIDI Note Off：快速淡出并停止指定音符，避免长音一直挂 */
	release(midi) {
		const hit = this.active[midi];
		if (!hit || !this.ctx) return;
		delete this.active[midi];
		try {
			const now = this.ctx.currentTime;
			hit.env.gain.cancelScheduledValues(now);
			hit.env.gain.setValueAtTime(Math.max(0.0001, hit.env.gain.value || 0.0001), now);
			hit.env.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
			hit.src.stop(now + 0.08);
		} catch (e) {}
	}

	/**
	 * 接收逻辑层经桥传来的采样（base64），解码进缓冲。
	 * App 端主通道：逻辑层 plus.io 读文件 → base64 → 这里 decodeAudioData。
	 */
	async loadBuffer(name, b64) {
		if (!name || !b64 || this.buffers[name]) return true;
		const ctx = this.init();
		if (!ctx) return false;
		try {
			const bin = atob(b64);
			const bytes = new Uint8Array(bin.length);
			for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
			const buf = await new Promise((resolve, reject) => {
				ctx.decodeAudioData(bytes.buffer, resolve, reject);
			});
			this.buffers[name] = buf;
			this.ready = Object.keys(this.buffers).length === SAMPLES.length;
			return true;
		} catch (e) {
			return false;
		}
	}

	/** 该音的采样是否已解码（bridge 决定走采样还是回退） */
	hasBuffer(midi) {
		return !!this.buffers[this.sampleFor(midi).sample.name];
	}

	close() {
		if (this.ctx) {
			try { this.ctx.close(); } catch (e) {}
			this.ctx = null;
			this.buffers = {};
			this.active = {};
			this.ready = false;
			this.loading = null;
		}
	}
}

// H5 下 fetch('/static/...') 走相对根路径；App-Plus 下 assetUrl 已转换本地路径。
// 用 fetch 而不是 uni.request，是因为只有 ArrayBuffer 能直接喂给 decodeAudioData。
