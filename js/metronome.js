// 节拍器 · 页面逻辑
// 设计目标：简约、适合移动端单手操作、新手一眼会用。
//   - 整个表盘就是开关：点一下开始，再点一下停止
//   - 速度 = 大号数字 + 左右两个大按钮（按住不放连续调整）
//   - 不知道该调多快？「轻点测速」跟着感觉点几下就出来了
//   - 下方一排圆点就是一小节里的每一拍，首拍带重音
//
// 声音不走 setInterval 直接响（会越走越飘）。走拍调度整体放在 renderjs
// （视图层 webview）里用 Web Audio 时钟提前排期——App 端逻辑层（v8）
// 没有 AudioContext，只有视图层才有。逻辑层只负责 UI（表盘/震动），
// 用 Date.now() 做一套同结构的时间基准，两边各自精确、互不依赖。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";

const STORE_KEY = "mb_metronome_settings";
const BPM_MIN = 30;
const BPM_MAX = 240;
// 调度参数：唤醒间隔 / 向前排期的时长（秒）
const TICK_MS = 25;
const LOOKAHEAD = 0.15;

const clampBpm = (v) => Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(v)));

// 速度术语（意大利文 + 中文），新手据此判断"这个数字算快还是算慢"
const TEMPOS = [
	{ max: 56, name: "甚缓板", hint: "非常慢" },
	{ max: 66, name: "广板", hint: "缓慢" },
	{ max: 76, name: "柔板", hint: "从容" },
	{ max: 108, name: "行板", hint: "散步的速度" },
	{ max: 120, name: "中板", hint: "适中" },
	{ max: 156, name: "快板", hint: "轻快" },
	{ max: 200, name: "活板", hint: "很快" },
	{ max: 999, name: "急板", hint: "非常快" },
];

// 拍号选项：显示成乐理写法，实际只取"每小节几拍"
const METER_OPTIONS = [
	{ beats: 2, label: "2/4" },
	{ beats: 3, label: "3/4" },
	{ beats: 4, label: "4/4" },
	{ beats: 6, label: "6/8" },
];

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,			bpm: 90,
			beats: 4,
			accent: true, // 每小节第一拍加重音
			haptic: true, // 每拍轻震
			running: false,
			// 高亮/呼吸圈都由视图层 renderjs 驱动，逻辑层不再维护当前拍
			meters: METER_OPTIONS,
			presets: [60, 80, 100, 120],
			// 轻点测速的状态
			tapCount: 0,
			tapBpm: 0,
			// 发声指令（纯数据，经桥传给 renderjs 在视图层用 Web Audio 走拍）
			audioCmd: { seq: 0 },
		};
	},
	computed: {
		tempo() {
			return TEMPOS.find((t) => this.bpm <= t.max) || TEMPOS[TEMPOS.length - 1];
		},
		beatDots() {
			const list = [];
			for (let i = 0; i < this.beats; i++) {
				list.push({
					index: i,
					// 首拍：开了重音时用橙色区分
					// 高亮（active）不在这里算——由 renderjs 在视图层直接写，
					// 和声音同一个时钟，真机上才不会慢半拍、改速度也不会漂
					down: this.accent && i === 0,
				});
			}
			return list;
		},
		activePreset() {
			return this.presets.indexOf(this.bpm);
		},
		// 表盘提示：开始/停止；测速过程中临时提示进度
		dialHint() {
			if (this.tapCount >= 2) return `已记录 ${this.tapCount} 下 · ${this.tapBpm} BPM`;
			if (this.tapCount === 1) return "继续跟着点…";
			return this.running ? "轻点停止" : "轻点开始";
		},
	},
	onLoad() {
		this.loadSettings();
	},
	onHide() {
		// 切到后台就停：看不见表盘的节拍器只会变成"来历不明的哒哒声"
		this.stop();
	},
	onUnload() {
		this.stop();
		this.closeAudio();
	},
	beforeUnmount() {
		this.stop();
		this.closeAudio();
	},
	methods: {
		goBack() {
			this.vibrate();
			uni.navigateBack();
		},
		vibrate(ms = 10) {
			if (!this.haptic) return;
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate)
					navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		// ---------- 设置持久化 ----------
		loadSettings() {
			try {
				const saved = uni.getStorageSync(STORE_KEY);
				if (saved && typeof saved === "object") {
					this.bpm = clampBpm(saved.bpm) || this.bpm;
					if (METER_OPTIONS.some((m) => m.beats === saved.beats)) {
						this.beats = saved.beats;
					}
					this.accent = saved.accent !== false;
					this.haptic = saved.haptic !== false;
				}
			} catch (e) {}
		},
		saveSettings() {
			try {
				uni.setStorageSync(STORE_KEY, {
					bpm: this.bpm,
					beats: this.beats,
					accent: this.accent,
					haptic: this.haptic,
				});
			} catch (e) {}
		},

		// ---------- 音频（指令经桥发给 renderjs，视图层有 AudioContext） ----------
		sendAudio(cmd) {
			this.audioCmd = Object.assign(
				{ seq: (this._cmdSeq = (this._cmdSeq || 0) + 1) },
				cmd,
			);
		},
		// renderjs 建不起 AudioContext 时回调（仅 App 端极老 WebView 才会发生）
		onAudioUnsupported() {
			this.stop();
			uni.showToast({ title: "当前环境不支持发声", icon: "none" });
		},
		closeAudio() {
			// stop 只停调度，close 才真正释放 AudioContext（renderjs 无销毁钩子）
			this.sendAudio({ action: "stop" });
			this.sendAudio({ action: "close" });
		},
		// 运行时让屏幕保持常亮（仅 App 生效，H5 静默跳过）
		setWakelock(on) {
			try {
				if (typeof plus !== "undefined" && plus.device && plus.device.setWakelock) {
					plus.device.setWakelock(on);
				}
			} catch (e) {}
		},

		// ---------- 走拍 ----------
		toggle() {
			if (this.running) {
				this.stop();
			} else {
				this.start();
			}
		},
		start() {
			this.clearTap();
			this.running = true;
			this._beat = 0;
			// UI/震动用 Date.now() 做基准，与 renderjs 的音频时钟同起点
			this._nextUiAt = Date.now() + 120;
			this._timers = [];
			this._ticker = setInterval(() => this.tickUi(), TICK_MS);
			this.tickUi();
			this.sendAudio({
				action: "start",
				bpm: this.bpm,
				beats: this.beats,
				accent: this.accent,
			});
			this.setWakelock(true);
		},
		stop() {
			if (this._ticker) {
				clearInterval(this._ticker);
				this._ticker = null;
			}
			if (this._timers) {
				this._timers.forEach((id) => clearTimeout(id));
				this._timers = [];
			}
			// 关键：视图层的走拍调度必须一起叫停。
			// 之前只清本地定时器，renderjs 那边还在按自己的时钟排期发声，点了停止声音还在响。
			this.sendAudio({ action: "stop" });
			// 页面隐藏/卸载时一并收掉长按连调与测速提示，避免离开后还在改数值
			this.onHoldEnd();
			if (this._tapTimer) {
				clearTimeout(this._tapTimer);
				this._tapTimer = null;
			}
			this.tapCount = 0;
			this.tapBpm = 0;
			this.running = false;
			this.setWakelock(false);
		},
		// 把 LOOKAHEAD 窗口内该亮的拍子按同一时刻安排视觉/震动（声音由 renderjs 排期）
		tickUi() {
			if (!this.running) return;
			const horizon = this._nextUiAt + LOOKAHEAD * 1000;
			while (this._nextUiAt < horizon) {
				const at = this._nextUiAt;
				const idx = this._beat;
				const delay = Math.max(0, at - Date.now());
				this._timers.push(setTimeout(() => this.onBeat(idx), delay));
				// 间隔在每一拍重新读取：运行中改速度，下一拍立刻生效
				this._nextUiAt += 60000 / this.bpm;
				this._beat = (idx + 1) % this.beats;
			}
			// 定时器 id 只增不减会攒着，清掉早已触发的前半段
			if (this._timers.length > 240) this._timers.splice(0, 120);
		},
		// 逻辑层只剩震动：圆点高亮和呼吸圈已交给视图层（renderjs）同帧处理
		onBeat(index) {
			if (!this.running) return;
			this.vibrate(index === 0 && this.accent ? 28 : 12);
		},

		// ---------- 调速 ----------
		setBpm(value) {
			const next = clampBpm(value);
			if (next === this.bpm) return;
			this.bpm = next;
			this.saveSettings();
			if (this.running) this.sendAudio({ action: "update", bpm: this.bpm });
			this.vibrate(6);
		},
		stepBpm(delta) {
			this.setBpm(this.bpm + delta);
		},
		// 按住不放：先等 400ms，之后每 80ms 走一步
		onHoldStart(delta) {
			this._holdAt = Date.now();
			this.stepBpm(delta);
			this.onHoldEnd();
			this._holdTimer = setTimeout(() => {
				this._holdTimer = null;
				this._holdRepeat = setInterval(() => this.stepBpm(delta), 80);
			}, 400);
		},
		onHoldEnd() {
			if (this._holdTimer) {
				clearTimeout(this._holdTimer);
				this._holdTimer = null;
			}
			if (this._holdRepeat) {
				clearInterval(this._holdRepeat);
				this._holdRepeat = null;
			}
		},
		// 桌面鼠标点按的回退：移动端 touchstart 之后浏览器还会补一个 click，按时间窗去重
		onStepClick(delta) {
			if (Date.now() - (this._holdAt || 0) < 600) return;
			this.stepBpm(delta);
		},
		setPreset(bpm) {
			this.setBpm(bpm);
		},

		// ---------- 拍号 / 开关 ----------
		setBeats(beats) {
			if (beats === this.beats) return;
			this.beats = beats;
			if (this._beat != null) this._beat = this._beat % beats;
			this.saveSettings();
			if (this.running)
				this.sendAudio({ action: "update", beats: this.beats });
			this.vibrate(8);
		},
		toggleAccent() {
			this.accent = !this.accent;
			this.saveSettings();
			if (this.running)
				this.sendAudio({ action: "update", accent: this.accent });
			this.vibrate(8);
		},
		toggleHaptic() {
			this.haptic = !this.haptic;
			this.saveSettings();
			this.vibrate(8);
		},

		// ---------- 轻点测速 ----------
		// 连点几下，取最近几下的平均间隔换算 BPM；停顿超过 2s 视为重新开始
		tapTempo() {
			const now = Date.now();
			if (now - (this._lastTap || 0) > 2000) {
				this._taps = [];
				this._gaps = [];
				this.tapCount = 0;
			}
			this._lastTap = now;
			this._taps = this._taps || [];
			if (this._taps.length) {
				const gap = now - this._taps[this._taps.length - 1];
				this._gaps = (this._gaps || []).concat(gap).slice(-6);
			}
			this._taps.push(now);
			this.tapCount = this._taps.length;
			if (this._gaps && this._gaps.length) {
				const avg = this._gaps.reduce((a, b) => a + b, 0) / this._gaps.length;
				this.tapBpm = clampBpm(60000 / avg);
				// 两下就开始跟随，之后每点一下都修正，边点边看数字变
				this.bpm = this.tapBpm;
			}
			this.vibrate(10);
			if (this._tapTimer) clearTimeout(this._tapTimer);
			this._tapTimer = setTimeout(() => this.clearTap(), 2200);
		},
		// 测速提示停留一会儿后自动收起，并把最终速度存下来
		clearTap() {
			if (this._tapTimer) {
				clearTimeout(this._tapTimer);
				this._tapTimer = null;
			}
			if (this.tapCount >= 2) this.saveSettings();
			this.tapCount = 0;
			this.tapBpm = 0;
			this._taps = [];
			this._gaps = [];
		},
	},
};
