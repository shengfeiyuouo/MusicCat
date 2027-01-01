import {
	buildPool,
	PIANO,
	PIANO_GROUPS,
	PIANO_FROM,
	GROUP_UNITS,
	pianoGroupAtUnit,
} from "./note-groups.js";
import {
	toMidi,
	pitchLabel,
	pitchFullLabel,
	groupPitchLabel,
	groupAnswerLabel,
	octaveFromKey,
} from "./notation.js";
import { themeMixin } from "./theme.js";
import { midiPracticeMixin } from "./midi-practice-mixin.js";
// App 端采样搬运：逻辑层 plus.io 读 mp3 转 base64，经桥给 renderjs 解码
import { SAMPLE_NAMES } from "./piano-sound.js";
import { readSampleB64 } from "./sample-transfer.js";
import {
	DEFAULT_SETTINGS,
	loadCustomConfig,
	buildCustomPool,
	buildWrongPool,
	loadWrongQueue,
	recordWrongNote,
	saveResult,
	starsOf,
	pointsOf,
} from "./practice-config.js";

import APP_SVGS from "./app-svgs.js";
// 单音练习配置（练习卡齿轮页）：练习模式与通用设置在 group 模式下生效
import { loadSingleConfig } from "./single-config.js";

// 标准 88 键钢琴：A0 - C8（52 白键 + 36 黑键）
// 音高按科学音高记法计算，A4 = 440Hz
const WHITE_NAMES = ["C", "D", "E", "F", "G", "A", "B"];
const SEMITONE = {
	C: 0,
	"C#": 1,
	D: 2,
	"D#": 3,
	E: 4,
	F: 5,
	"F#": 6,
	G: 7,
	"G#": 8,
	A: 9,
	"A#": 10,
	B: 11,
};
// 可见区正好一组 7 个白键铺满一屏：每个 100/7 vw
const KEY_W = 100 / 7; // ≈14.2857vw，7 个 = 100vw，52 个共 ≈742.86vw
const BLACK_W = (100 / 7) * 0.6; // 黑键约为白键的 60%

function midiToFreq(midi) {
	return 440 * Math.pow(2, (midi - 69) / 12);
}

function keyId(name, octave) {
	return `k_${name.replace("#", "s")}${octave}`;
}

function buildKeyboard() {
	const white = [];
	const addWhite = (name, octave) => {
		const midi = (octave + 1) * 12 + SEMITONE[name];
		white.push({
			id: keyId(name, octave),
			name,
			octave,
			midi,
			full: `${name}${octave}`,
			freq: midiToFreq(midi),
			// 白键在键盘里的左边缘（vw），供钢琴条/提示把键盘滚到指定位置
			left: white.length * KEY_W,
		});
	};
	addWhite("A", 0);
	addWhite("B", 0);
	for (let oct = 1; oct <= 7; oct++) {
		WHITE_NAMES.forEach((n) => addWhite(n, oct));
	}
	addWhite("C", 8);

	const blackNames = { C: "C#", D: "D#", F: "F#", G: "G#", A: "A#" };
	const black = [];
	white.forEach((wk, i) => {
		const bn = blackNames[wk.name];
		if (!bn || !white[i + 1]) return;
		const midi = (wk.octave + 1) * 12 + SEMITONE[bn];
		black.push({
			id: keyId(bn, wk.octave),
			name: bn,
			octave: wk.octave,
			midi,
			full: `${bn}${wk.octave}`,
			freq: midiToFreq(midi),
			left: (i + 1) * KEY_W - BLACK_W / 2,
		});
	});
	return { white, black };
}

const KEYS = buildKeyboard();

export const pageOptions = {
	mixins: [themeMixin, midiPracticeMixin],
	data() {
		return {
			// 练习来源：group（分组列表）/ custom（自定义练习）/ wrong（错题本）
			svgs: APP_SVGS,
			// 谱面参数（纯数据，经桥传给 renderjs 在视图层用 VexFlow 画）
			staffSpec: null,
			// 发声指令（纯数据，经桥传给 renderjs 播放）
			soundCmd: { seq: 0 },
			mode: "group",
			retryUrl: "",
			groupName: "",
			keySignature: null, // 调号练习时画在谱头（如 G / F / Bb）
			clef: "bass",
			clefLabel: "低音谱号",
			octave: 3,
			whiteKeys: KEYS.white,
			blackKeys: KEYS.black,
			// 键盘正上方的钢琴条（7 个完整音组）：几何是常量，冻结掉不必走响应式
			stripWhites: Object.freeze(PIANO.whites),
			stripBlacks: Object.freeze(PIANO.blacks),
			stripLines: Object.freeze(PIANO.lines),
			stripWidth: PIANO.width, // 7 组 × 70 单位 = 490
			// 当前键盘正显示的那一组（0 = 大字一组 … 6 = 小字四组），遮罩跟着它走
			groupIndex: 0,
			// 键盘横向滚动位置（px），点钢琴条时直接设值，让该组正好铺满可视区
			pianoScrollLeft: 0,
			pool: [],
			questionCount: 20,
			questionIndex: 0,
			correctCount: 0,
			// 本次练习的逐题记录，结束页与错题集都用它
			answers: [],
			// 本次已经弹对的音（MIDI），开启"音符颜色标记"时在钢琴条上标出来
			practicedMidis: [],
			_seq: -1,
			_finished: false,
			currentNote: {
				name: "C",
				display: "C",
				key: "c/3",
				clef: "bass",
				shift: { id: "none", label: "", delta: 0 },
				explicitAccidental: false,
			},
			// 本题目标音：单音练习只有 1 个（与 currentNote 相同），
			// 多音练习 2~3 个（已按音高升序），谱面横向排开、依次弹出
			currentNotes: [],
			// 多音题已按对的音（MIDI），集齐自动判题
			pickedMidis: [],
			selectedKey: "",
			submitted: false,
			isCorrect: false,
			// 键盘音名标记方式：0 音组（c¹）/ 1 科学音高（A0 起）
			labelMode: 0,
			// 切换标记方式时在气泡里提示一下当前模式
			labelTip: "",
			// 工具栏按钮的瞬时按下态（纯反馈，180ms 后自动消失）
			toolActive: "",
			hintKey: "",
			elapsed: 0,
			timerId: null,
			// 限时/组合练习：到时自动结算（0 = 不限时）
			timeLimit: 0,
			settingsOpen: false,
			settings: {
				autoNext: true,
				haptics: true,
				showStats: true,
				sound: true,
				showName: false,
				autoScroll: false,
				colorMark: false,
				shuffle: true,
			},
		};
	},
	computed: {
		// 音名统一用规范写法：变音记号在字母之前（#C / bB），不再出现 C#/Bb
		answerName() {
			return this.currentNote.display || pitchLabel(this.currentNote.name);
		},
		// 多音练习开关（来自单音设置/自定义练习/错题本的通用设置）
		multiOn() {
			return this.settings.multi === true;
		},
		// 多音题已按对的音数（供「已按 x/N」进度提示）
		pickedCount() {
			return this.pickedMidis.length;
		},
		// 答案写法跟着键盘的标记方式变：
		//   0 音组：#c¹（小字一组，等音 ♭d¹）
		//   1 科学音高：#C4
		// 多音题按谱面顺序用 + 连接（与听音训练口径一致）
		answerLabel() {
			if (this.currentNotes.length > 1) {
				return this.currentNotes.map((n) => this.groupLabelOf(n)).join(" + ");
			}
			const note = this.currentNote;
			const oct = note.octave != null ? note.octave : octaveFromKey(note.key);
			if (this.labelMode === 1) return pitchFullLabel(this.answerName, oct);
			return groupAnswerLabel(this.answerName, oct);
		},
		// 第一个按钮上显示当前模式：C¹ / A0
		labelModeChip() {
			return this.labelMode === 1 ? "A0" : "C¹";
		},
		// 钢琴条上方的气泡：答完显示判定结果；刚切换标记方式时先显示模式名
		bubbleText() {
			if (this.labelTip) return this.labelTip;
			if (!this.submitted) return "";
			return this.isCorrect ? "正确" : `正确答案 ${this.answerLabel}`;
		},
		bubbleKind() {
			if (this.labelTip) return "tip";
			if (!this.submitted) return "";
			return this.isCorrect ? "ok" : "bad";
		},
		accuracy() {
			return this.questionIndex
				? Math.round((this.correctCount / this.questionIndex) * 100)
				: 0;
		},
		// 钢琴条整幅 svg：原来是模板里的 v-for，App 端模板 svg 会被丢弃，改成字符串拼
		stripSvg() {
			const w = this.stripWidth;
			let out = `<svg class="piano-svg" width="100%" height="100%" style="width:100%;height:100%;display:block" viewBox="0 0 ${w} 100" preserveAspectRatio="none">`;
			this.stripWhites.forEach((k) => {
				out += `<rect x="${k.x}" y="0" width="${k.w}" height="100" fill="#ffffff" stroke="#d8d1c1" stroke-width="0.5" vector-effect="non-scaling-stroke"/>`;
			});
			this.stripBlacks.forEach((k) => {
				out += `<rect x="${k.x}" y="0" width="${k.w}" height="62" fill="#2b2a26"/>`;
			});
			this.practicedBands.forEach((b) => {
				out += `<rect x="${b.x}" y="0" width="${b.w}" height="100" fill="#7ba05b" opacity="0.3" rx="1.5"/>`;
			});
			const band = this.stripBand;
			if (band) {
				out += `<rect x="${band.x}" y="0" width="${band.w}" height="100" fill="#3d6fd6" opacity="0.3"/>`;
			}
			this.stripLines.forEach((x) => {
				out += `<line x1="${x}" y1="0" x2="${x}" y2="100" stroke="#d4453f" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
			});
			if (band) {
				out += `<rect x="${band.x}" y="0.6" width="${band.w}" height="98.8" fill="none" stroke="#3d6fd6" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
			}
			return out + `</svg>`;
		},
		// 钢琴条上的蓝色遮罩：就是键盘正显示的那一组，宽度固定一组
		stripBand() {
			return { x: this.groupIndex * GROUP_UNITS, w: GROUP_UNITS };
		},
		// 开启「音符颜色标记」后，本次已经答对的音在钢琴条上染一层浅绿
		practicedBands() {
			if (!this.settings.colorMark) return [];
			return this.practicedMidis
				.map((midi) => PIANO.byMidi[midi])
				.filter(Boolean)
				.map((k) => ({ x: k.x, w: k.w, midi: k.midi }));
		},
		// 开启「显示音符名称」时，谱面上方给一个音名胶囊（多音用 + 连接）
		noteNameLabel() {
			if (this.currentNotes.length > 1) {
				return this.currentNotes
					.map((n) => {
						const oct = n.octave != null ? n.octave : octaveFromKey(n.key);
						const name = n.display || pitchLabel(n.name);
						return this.labelMode === 1
							? pitchFullLabel(name, oct)
							: groupPitchLabel(name, oct);
					})
					.join(" + ");
			}
			const note = this.currentNote;
			const oct = note.octave != null ? note.octave : octaveFromKey(note.key);
			const name = note.display || pitchLabel(note.name);
			if (this.labelMode === 1) return pitchFullLabel(name, oct);
			return groupPitchLabel(name, oct);
		},
		timeText() {
			const m = Math.floor(this.elapsed / 60);
			const s = this.elapsed % 60;
			return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
		},
		// 限时练习：剩余时间倒计时
		timeLeftText() {
			const left = Math.max(0, (this.timeLimit || 0) - this.elapsed);
			const m = Math.floor(left / 60);
			const s = left % 60;
			return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
		},
		// 最后一题答完后 questionIndex 会等于题数，进度不要跳成 21/20
		progressText() {
			const done = Math.min(this.questionIndex + 1, this.questionCount);
			return `${done}/${this.questionCount}题`;
		},
	},
	onLoad(options) {
		const opts = options || {};
		// 接管全局 MIDI 音符：从首页带过来的已连接键盘现在就能弹奏作答
		this.initMidiBridge();
		this.mode = opts.mode === "custom" || opts.mode === "wrong" ? opts.mode : "group";
		this.loadSettings();
		// 声音走 renderjs（视图层 webview）：App 逻辑层没有 AudioContext，
		// 采样路径在逻辑层用 plus.io 转好绝对路径传过去
		this.initSound();

		let built = null;
		if (this.mode === "custom") {
			// 自定义练习：谱表 / 音域 / 调号 / 变音记号 都来自配置页
			const cfg = loadCustomConfig();
			built = buildCustomPool(cfg);
			this.questionCount = cfg.count;
			this.settings = { ...this.settings, ...cfg.settings };
			this.retryUrl = "/pages/note-practice/note-practice?mode=custom";
		} else if (this.mode === "wrong") {
			// 错题本练习：音池 = 用户勾选的错题
			const queue = loadWrongQueue() || { notes: [], reps: 1, settings: DEFAULT_SETTINGS };
			built = buildWrongPool(queue.notes);
			const reps = Math.max(1, Number(queue.reps) || 1);
			const len = built.pool.length;
			// 每个错题过 reps 遍；最多 80 题，避免一次练太久
			this.questionCount = len ? Math.min(80, len * reps) : 0;
			this.settings = { ...this.settings, ...queue.settings };
			this.retryUrl = "/pages/note-practice/note-practice?mode=wrong";
			if (!len) {
				// 没有可练的错题：直接退场。
				// 原写法只是弹提示后继续往下走，会用兜底音池开一局假练习、
				// 起计时器并把「练习场次」+1，等 600ms 后才退回上一页。
				uni.showToast({ title: "没有可练习的错题", icon: "none" });
				this._autoNextTimer = setTimeout(() => {
					this._autoNextTimer = null;
					uni.navigateBack();
				}, 600);
				return;
			}
		} else {
			const level = Math.min(Math.max(Number(opts.level) || 0, 0), 2);
			const groupId = opts.group ? opts.group : "great";
			built = buildPool(groupId, level);
			this.retryUrl = `/pages/note-practice/note-practice?group=${groupId}&level=${level}`;
			// 单音练习配置：通用设置（随机/音名/声音/滚动/颜色标记）+ 练习模式
			const scfg = loadSingleConfig();
			this.settings = { ...this.settings, ...scfg.settings };
			if (scfg.mode === "count" || scfg.mode === "combined") {
				this._countTarget = Math.max(1, scfg.count);
			}
			if (scfg.mode === "timed" || scfg.mode === "combined") {
				this.timeLimit = scfg.timeLimit;
			}
		}

		if (built) {
			this.groupName = built.groupName;
			this.keySignature = built.keySignature || null;
			this.clef = built.clef || "bass";
			this.clefLabel = built.clefLabel || "低音谱号";
			this.octave = built.octave;
			// pool.key 是舒适区显示音高（用于谱面辨认），pool.octave 是真实八度（用于键盘弹奏）
			this.pool = built.pool;
			if (!this.pool.length) {
				this.pool = [{ name: "C", display: "C", octave: 4, key: "c/4", clef: "treble" }];
			}
			// 初始把键盘停在"本组音高的中位"所在的那一组：
			// 全音区/高音区这类跨度大的组也不会一进来就贴在最左端
			const midis = this.pool
				.map((n) => toMidi(n.name, n.octave != null ? n.octave : built.octave))
				.sort((a, b) => a - b);
			const median = midis.length ? midis[Math.floor(midis.length / 2)] : 60;
			this.groupIndex = Math.max(0, Math.min(PIANO_GROUPS - 1, Math.floor((median - PIANO_FROM) / 12)));
		}
		if (!this.questionCount) this.questionCount = 20;
		// 题量按配置走：数量/组合取配置数量；默认/限时练完整个音组
		if (this._countTarget) {
			this.questionCount = Math.min(this._countTarget, this.pool.length || this._countTarget);
		} else if (this.mode === "group") {
			this.questionCount = Math.max(1, this.pool.length);
		}
		this.newQuestion();
		this.startTimer();
		this.recordSession();
	},
	onReady() {
		// 页面 DOM 挂载完成后再画谱，避免 onLoad 阶段拿不到容器
		this.$nextTick(() => {
			this.drawStaff();
			// 首次进入：键盘滚到上面算好的那一组，遮罩一进来就落在正确位置
			this.scrollToGroup(this.groupIndex);
		});
		// App 端 renderjs 的 change 监听对"首帧前就绪的初始值"未必触发，
		// 挂载后重发一次声音初始化（幂等：bridge.init/load 内部有缓存）
		this.initSound();
	},
	onShow() {
		// 从设置等子页返回时重新接管，避免期间被 onHide 退订后收不到音符
		this.initMidiBridge();
	},
	onHide() {
		// 让出音符回调：后台页面不该继续响应外接键盘
		this.unbindMidiBridge();
	},
	onUnload() {
		this.stopTimer();
		this.unbindMidiBridge();
	},
	beforeUnmount() {
		this.stopTimer();
		this.unbindMidiBridge();
		this.closeAudio();
	},
	methods: {
		vibrate(ms = 10) {
			if (!this.settings.haptics) return;
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate)
					navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		goBack() {
			this.vibrate();
			uni.navigateBack();
		},
		// 工具栏按钮按下反馈：立刻变色，180ms 后自动复原
		flashTool(id) {
			this.toolActive = id;
			if (this._toolTimer) clearTimeout(this._toolTimer);
			this._toolTimer = setTimeout(() => {
				if (this.toolActive === id) this.toolActive = "";
			}, 180);
		},
		startTimer() {
			this.stopTimer();
			this.timerId = setInterval(() => {
				this.elapsed += 1;
				// 限时/组合练习：时间到自动结算
				if (this.timeLimit && !this._finished && this.elapsed >= this.timeLimit) {
					this.stopTimer();
					if (!this.answers.length) {
						uni.showToast({ title: "时间到，未完成练习", icon: "none" });
						// 存下 id：离开页面时由 stopTimer 清掉，避免对已销毁页面 navigateBack
						this._autoNextTimer = setTimeout(() => {
							this._autoNextTimer = null;
							uni.navigateBack();
						}, 900);
					} else {
						this.finishSession();
					}
				}
			}, 1000);
		},
		stopTimer() {
			if (this.timerId) {
				clearInterval(this.timerId);
				this.timerId = null;
			}
			// 一次性定时器一并清掉：自动下一题 / 键盘高亮 / 工具栏按下态 / 标记切换提示 / 灯泡提示。
			// 页面卸载后若还触发 nextQuestion，会对已销毁的页面出题。
			[
				"_autoNextTimer",
				"_keyFlashTimer",
				"_toolTimer",
				"_labelTipTimer",
				"_hintTimer",
			].forEach((k) => {
				if (this[k]) {
					clearTimeout(this[k]);
					this[k] = null;
				}
			});
		},
		// ---------- 发声（全部经 renderjs 在视图层执行） ----------
		// 采样目录：App 端用 plus.io 转成绝对路径传给 renderjs（那里可能没有 plus）
		initSound() {
			let base = "";
			try {
				if (
					typeof plus !== "undefined" &&
					plus.io &&
					plus.io.convertLocalFileSystemURL
				) {
					base = plus.io.convertLocalFileSystemURL("_www/static/audio/piano/");
				}
			} catch (e) {}
			this.sendSound({ action: "init", base });
			// App 端主通道：逻辑层把采样逐个读成 base64 发给 renderjs 解码。
			// 视图层可能没有 plus、fetch 又不支持 file://，只能这么搬。
			// 逐个串行发（每个 ~80KB），搬完前先靠 Audio 元素/正弦波回退发声。
			if (base && !this._samplesSending) {
				this._samplesSending = true;
				(async () => {
					for (const name of SAMPLE_NAMES) {
						try {
							const b64 = await readSampleB64(name);
							if (b64) this.sendSound({ action: "sample", name, b64 });
						} catch (e) {}
					}
					this._samplesSending = false;
				})();
			}
		},
		sendSound(cmd) {
			this.soundCmd = Object.assign(
				{ seq: (this._sndSeq = (this._sndSeq || 0) + 1) },
				cmd,
			);
		},
		// 发声：优先真钢琴采样（带仿斯坦威 EQ + 混响），renderjs 侧自行回退
		// Audio 元素（playbackRate 变调）→ 正弦波
		playTone(freq, midi) {
			this.sendSound({
				action: "play",
				midi: midi != null ? midi : null,
				freq: freq || 0,
				volume: 0.62,
			});
		},
		closeAudio() {
			this.sendSound({ action: "close" });
		},
		// 找到题目音名对应的琴键，八度跟随当前音组
		findKey(name, octave = this.octave) {
			const all = KEYS.white.concat(KEYS.black);
			return all.find((k) => k.id === keyId(name, octave)) || all.find((k) => k.name === name);
		},
		// 钢琴条点按：位置 → 第几组 → 键盘滑到该组开头
		onStripTap(e) {
			const point = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
			const clientX = point && point.clientX != null ? point.clientX : point && point.pageX;
			if (clientX == null) return;
			// 钢琴条是通栏（宽度 = 窗口宽），逻辑层无 DOM，直接按窗口宽换算
			const group = pianoGroupAtUnit((clientX / this.viewportWidth()) * PIANO.width);
			this.vibrate(8);
			this.scrollToGroup(group);
		},
		// 可视区宽度（px）：键盘宽度正好 7 个白键 = 一个音组
		viewportWidth() {
			try {
				const w = uni.getSystemInfoSync().windowWidth;
				if (w) return w;
			} catch (e) {}
			return 375;
		},
		keyWidthPx() {
			return this.viewportWidth() / 7;
		},
		// 某组的 C 在白键数组里的下标（键盘从 A0/B0 起，C1 是第 3 个白键）
		whiteIndexOfC(octave) {
			const i = KEYS.white.findIndex((k) => k.name === "C" && k.octave === octave);
			return i < 0 ? 0 : i;
		},
		maxPianoScroll() {
			return Math.max(0, KEYS.white.length * this.keyWidthPx() - this.viewportWidth());
		},
		// 直接设滚动位置；目标值和当前值相同时先挪半像素，否则 scroll-view 不会动
		setPianoScroll(px) {
			const target = Math.max(0, Math.min(this.maxPianoScroll(), px));
			if (Math.abs(this.pianoScrollLeft - target) < 1) {
				this.pianoScrollLeft = Math.min(this.maxPianoScroll(), target + 0.6);
				this.$nextTick(() => {
					this.pianoScrollLeft = target;
				});
			} else {
				this.pianoScrollLeft = target;
			}
		},
		// 切到第几组：可视区刚好一组宽，对齐到该组 C 的左边缘就正好铺满
		scrollToGroup(index) {
			const group = Math.max(0, Math.min(PIANO_GROUPS - 1, index));
			this.groupIndex = group;
			this.setPianoScroll(this.whiteIndexOfC(group + 1) * this.keyWidthPx());
		},
		// 取下一题：随机顺序关掉时按音高顺序走，随机时避免连续两题完全相同
		pickNote() {
			const pool = this.pool;
			if (!pool.length) return null;
			if (this.settings.shuffle === false && pool.length > 1) {
				this._seq = (this._seq + 1) % pool.length;
				return pool[this._seq];
			}
			let pick = pool[Math.floor(Math.random() * pool.length)];
			let guard = 0;
			while (
				pool.length > 1 &&
				pick.name === this.currentNote.name &&
				pick.octave === this.currentNote.octave &&
				guard < 6
			) {
				pick = pool[Math.floor(Math.random() * pool.length)];
				guard += 1;
			}
			return pick;
		},
		// 当前音所在的音组（用于「自动滚动」把键盘挪过去）
		noteGroupIndex() {
			const note = this.currentNote;
			const oct = note.octave != null ? note.octave : octaveFromKey(note.key);
			const midi = toMidi(note.name, oct == null ? this.octave : oct);
			return Math.max(0, Math.min(PIANO_GROUPS - 1, Math.floor((midi - PIANO_FROM) / 12)));
		},
		// 音符 → MIDI（pool 项可能自带 midi，缺了按内部音名现算）
		midiOf(note) {
			if (!note) return 0;
			if (note.midi != null) return note.midi;
			const oct = note.octave != null ? note.octave : octaveFromKey(note.key);
			return toMidi(note.name, oct == null ? this.octave : oct);
		},
		// 多音练习：取 2~3 个音组成一题。
		// 同一题只用同一种谱号的音（大谱表混谱号会让一行谱面没法画），
		// 谱面按音高升序排列（读谱习惯：左低右高），用户依次弹出。
		pickMultiTargets() {
			const first = this.pickNote();
			if (!first) return [];
			const same = this.pool.filter((n) => n.clef === first.clef);
			if (same.length < 2) return [first];
			const want = Math.random() < 0.5 ? 2 : 3;
			const targets = [first];
			if (this.settings.shuffle === false) {
				// 顺序练习：从当前位置起取相邻的音，仍是「音阶感」
				const start = same.indexOf(first);
				for (let i = 1; i < want && start + i < same.length; i++) {
					targets.push(same[start + i]);
				}
			} else {
				let guard = 0;
				while (targets.length < want && guard < 40) {
					guard += 1;
					const cand = same[Math.floor(Math.random() * same.length)];
					if (targets.some((t) => this.midiOf(t) === this.midiOf(cand))) continue;
					targets.push(cand);
				}
			}
			targets.sort((a, b) => this.midiOf(a) - this.midiOf(b));
			return targets;
		},
		newQuestion() {
			// 多音练习：2~3 个音一题；音池不足两个音时自动退化为单音
			const targets =
				this.multiOn && this.pool.length > 1
					? this.pickMultiTargets()
					: [this.pickNote()];
			const note = targets[0] || {
				name: "C",
				key: `c/${this.octave}`,
				clef: this.clef,
				shift: { id: "none", label: "", delta: 0 },
			};
			targets[0] = note;
			this.currentNotes = targets;
			this.currentNote = { ...note };
			// 谱号徽章跟随本题谱号（多音题已按同谱号选取）
			if (note.clef) {
				this.clef = note.clef;
				this.clefLabel = note.clef === "bass" ? "低音谱号" : "高音谱号";
			}
			// 多音进度清零；琴键按下态只做瞬时反馈，进入新题时务必清空，避免颜色残留
			this.pickedMidis = [];
			this.selectedKey = "";
			this.submitted = false;
			this.isCorrect = false;
			this.hintKey = "";
			this.$nextTick(() => {
				this.drawStaff();
				// 自动滚动：把键盘滑到当前音所在的音组
				if (this.settings.autoScroll) this.scrollToGroup(this.noteGroupIndex());
			});
		},
		// 触摸按下：记录起点与琴键，暂不发声
		onKeyTouchStart(key, e) {
			const t = e.touches && e.touches[0];
			this._touch = {
				key,
				x: t ? t.clientX : 0,
				y: t ? t.clientY : 0,
				moved: false,
			};
			this._touchMoved = false;
		},
		// 触摸移动：位移超过阈值即判定为滑动，不再当作点击
		onKeyTouchMove(e) {
			const t = e.touches && e.touches[0];
			if (!t || !this._touch) return;
			if (
				Math.abs(t.clientX - this._touch.x) > 12 ||
				Math.abs(t.clientY - this._touch.y) > 12
			) {
				this._touch.moved = true;
				this._touchMoved = true;
			}
		},
		// 键盘滚动：既算"滑动不算点击"，又让钢琴条遮罩跟着实际位置走
		onPianoScroll(e) {
			if (this._touch) this._touch.moved = true;
			this._touchMoved = true;
			const left = e && e.detail ? e.detail.scrollLeft : null;
			if (left == null) return;
			const keyW = this.keyWidthPx();
			if (!keyW) return;
			// 键盘前面还有 A0/B0 两个白键，减掉它们的偏移再按 7 键一组折算
			const offset = this.whiteIndexOfC(1);
			const group = Math.round((Number(left) / keyW - offset) / 7);
			this.groupIndex = Math.max(0, Math.min(PIANO_GROUPS - 1, group));
		},
		// 触摸抬起：只有未滑动、且仍在同一琴键上才发声作答
		onKeyTouchEnd(key, e) {
			const start = this._touch;
			this._touch = null;
			if (!start || start.key.id !== key.id || start.moved) return;
			this.pressKey(key);
		},
		// 桌面点击回退（移动设备 touchend 后浏览器补发的 click 会被去重）
		onKeyClick(key) {
			if (Date.now() - (this._lastTouch || 0) < 700) return;
			this.pressKey(key);
		},
		pressKey(key) {
			this._lastTouch = Date.now();
			this.vibrate(12);
			// 「播放声音」关掉时弹琴是静音的，但仍然能答题
			if (this.settings.sound !== false) this.playTone(key.freq, key.midi);
			if (this.submitted) {
				// 已判题后再按琴键 = 手动进下一题。自动下一题关闭时这是唯一推进入口；
				// 开着时也可提前跳，nextQuestion 会先清掉排队的自动跳转，不会连跳两题。
				this.nextQuestion();
				return;
			}
			this.selectedKey = key.id;
			// 琴键高亮只保留 150ms 作为“按到”的反馈，随即消失
			if (this._keyFlashTimer) clearTimeout(this._keyFlashTimer);
			const pressedId = key.id;
			this._keyFlashTimer = setTimeout(() => {
				if (this.selectedKey === pressedId) this.selectedKey = "";
			}, 150);
			// 多音练习：依次集齐谱面上的音，集齐自动判题
			if (this.multiOn && this.currentNotes.length > 1) {
				this.pressKeyMulti(key);
				return;
			}
			this.submitted = true;
			// 音名 + 真实八度都要对。谱面 key 是舒适区八度（为辨认），
			// 键盘弹奏按真实八度，故取 pool 自带的 octave 判定，而非解析 key。
			this.isCorrect =
				key.name === this.currentNote.name &&
				key.octave === this.currentNote.octave;
			this.questionIndex += 1;
			const pickedLabel = groupPitchLabel(key.name, key.octave);
			if (this.isCorrect) {
				this.correctCount += 1;
				// 音符颜色标记：把本次已答对的键记下来，钢琴条上会染一层浅绿
				if (this.settings.colorMark && this.practicedMidis.indexOf(key.midi) === -1) {
					this.practicedMidis.push(key.midi);
				}
			} else {
				// 答错的音进错题本，累积错误次数
				recordWrongNote(this.currentNote, pickedLabel);
			}
			this.answers.push({
				n: this.questionIndex,
				ok: this.isCorrect,
				answer: this.answerLabel,
				answerName: this.answerName,
				picked: pickedLabel,
				noteKey: `${this.currentNote.name}_${this.currentNote.octave}`,
				name: this.currentNote.name,
				display: this.currentNote.display || pitchLabel(this.currentNote.name),
				octave: this.currentNote.octave,
			});
			this.recordAnswer();
			this.afterAnswer();
		},
		// 多音题判题：按对一个 → 记进度，集齐后判对；
		// 按错任意键 → 立即判整题错，漏掉的音全部进错题本（与听音训练同口径）
		pressKeyMulti(key) {
			const picked = this.pickedMidis;
			// 已按对的音再按一次：忽略，不推进进度也不判错
			if (key.midi != null && picked.indexOf(key.midi) >= 0) return;
			const remaining = this.currentNotes.filter(
				(t) => picked.indexOf(this.midiOf(t)) < 0,
			);
			const hit = remaining.find(
				(t) => key.name === t.name && key.octave === t.octave,
			);
			const pickedLabel = groupPitchLabel(key.name, key.octave);
			if (hit && this.pickedMidis.length + 1 < this.currentNotes.length) {
				// 还没集齐：只记进度，不判题
				this.pickedMidis = picked.concat(this.midiOf(hit));
				return;
			}
			this.questionIndex += 1;
			this.submitted = true;
			if (!hit) {
				// 认错一个音整题判错；漏掉的音逐个记入错题本
				this.isCorrect = false;
				remaining.forEach((t) => recordWrongNote(t, pickedLabel));
			} else {
				this.isCorrect = true;
				this.pickedMidis = picked.concat(this.midiOf(hit));
				this.correctCount += 1;
				// 音符颜色标记：整题的音都染上浅绿
				if (this.settings.colorMark) {
					this.currentNotes.forEach((t) => {
						const m = this.midiOf(t);
						if (this.practicedMidis.indexOf(m) === -1) this.practicedMidis.push(m);
					});
				}
			}
			this.answers.push({
				n: this.questionIndex,
				ok: this.isCorrect,
				answer: this.answerLabel,
				answerName: this.answerLabel,
				picked: this.pickedAnswerText(key, this.isCorrect),
				// noteKey 供「错题集预勾」用，必须保持单音格式；取第一个漏掉的音
				noteKey: this.currentNotes
					.filter((t) => this.pickedMidis.indexOf(this.midiOf(t)) < 0)
					.map((t) => `${t.name}_${t.octave}`)[0] || "",
				name: this.currentNotes.map((t) => t.name).join("+"),
				display: this.answerLabel,
				octave: this.currentNotes[0].octave,
			});
			this.recordAnswer();
			this.afterAnswer();
		},
		// 多音题的「已按」文案：判对 = 全部目标音；判错 = 已按对的音 + 按错的那个键
		pickedAnswerText(wrongKey, ok) {
			const list = ok
				? this.currentNotes
				: this.currentNotes
						.filter((t) => this.pickedMidis.indexOf(this.midiOf(t)) >= 0)
						.concat(
							wrongKey
								? [{ name: wrongKey.name, octave: wrongKey.octave }]
								: [],
						);
			return list
				.map((t) =>
					groupPitchLabel(t.display || pitchLabel(t.name), t.octave),
				)
				.join(" + ");
		},
		// 判题后的推进：最后一题结算，其余按「自动下一题」设置走
		afterAnswer() {
			if (this.questionIndex >= this.questionCount) {
				// 最后一题：停一下让气泡显示完，再进练习结果页
				if (this._autoNextTimer) clearTimeout(this._autoNextTimer);
				this._autoNextTimer = setTimeout(() => {
					this._autoNextTimer = null;
					this.finishSession();
				}, 700);
			} else if (this.settings.autoNext) {
				// 存下 id：离开页面时由 stopTimer 统一清理
				if (this._autoNextTimer) clearTimeout(this._autoNextTimer);
				this._autoNextTimer = setTimeout(() => {
					this._autoNextTimer = null;
					this.nextQuestion();
				}, 600);
			}
		},
		// 音名 + 音组的规范写法（用的是 pool 里的乐理写法，降号音显示 ♭b¹）
		groupLabelOf(note) {
			if (!note) return "";
			const oct = note.octave != null ? note.octave : octaveFromKey(note.key);
			return groupPitchLabel(note.display || pitchLabel(note.name), oct);
		},
		// 结束本次练习 → 练习结果页
		finishSession() {
			if (this._finished) return;
			if (!this.answers.length) {
				uni.showToast({ title: "还没有答题", icon: "none" });
				return;
			}
			this._finished = true;
			this.stopTimer();
			const total = this.answers.length;
			const correct = this.answers.filter((a) => a.ok).length;
			const accuracy = total ? Math.round((correct / total) * 100) : 0;
			const stars = starsOf(accuracy);
			saveResult({
				mode: this.mode,
				title: this.groupName || "单音练习",
				total,
				correct,
				wrong: total - correct,
				elapsed: this.elapsed,
				accuracy,
				stars,
				points: pointsOf(correct, stars),
				answers: this.answers.slice(),
				mistakes: this.answers.filter((a) => !a.ok),
				retryUrl: this.retryUrl,
				timestamp: Date.now(),
			});
			const url = "/pages/practice-result/practice-result";
			uni.redirectTo({
				url,
				fail: () => {
					uni.navigateTo({ url });
				},
			});
		},
	nextQuestion() {
		// 手动进入下一题时，取消还在排队的那次自动跳转，避免连跳两题
		if (this._autoNextTimer) {
			clearTimeout(this._autoNextTimer);
			this._autoNextTimer = null;
		}
		// 题目已经做完：直接结算，不要清零重来
		if (this.questionIndex >= this.questionCount) {
			this.finishSession();
			return;
		}
		this.newQuestion();
	},
		// 灯泡提示：高亮正确琴键，并把键盘滚到该键。
		// 多音题提示下一个还没按对的音
		showHint() {
			this.vibrate();
			this.flashTool("hint");
			const targetNote =
				this.multiOn && this.currentNotes.length > 1
					? this.currentNotes.find(
							(t) => this.pickedMidis.indexOf(this.midiOf(t)) < 0,
						) || this.currentNotes[0]
					: this.currentNote;
			const target = this.findKey(
				targetNote.name,
				targetNote.octave != null ? targetNote.octave : this.octave,
			);
			if (target) {
				this.hintKey = target.id;
				// 把该键滚到可视区中央（left 是 vw，换成像素再减半个可视区）
				const px = (target.left / 100) * this.viewportWidth();
				this.setPianoScroll(px - this.viewportWidth() / 2 + this.keyWidthPx() / 2);
			}
			// 存下 id：离开页面时由 stopTimer 统一清理，
			// 否则离开后 1.8s 还会对已销毁的页面写 hintKey
			if (this._hintTimer) clearTimeout(this._hintTimer);
			this._hintTimer = setTimeout(() => {
				this._hintTimer = null;
				this.hintKey = "";
			}, 1800);
		},
		// 第一个按钮：实时轮换键盘音名标记的两种方式
		cycleLabelMode() {
			this.vibrate();
			this.flashTool("name");
			this.labelMode = (this.labelMode + 1) % 2;
			this.labelTip = [
				"音名标记：音组 c¹",
				"音名标记：科学音高 A0",
			][this.labelMode];
			if (this._labelTipTimer) clearTimeout(this._labelTipTimer);
			this._labelTipTimer = setTimeout(() => {
				this.labelTip = "";
			}, 1400);
		},
		// 单个白键显示什么音名（黑键不标）
		keyLabel(key) {
			const name = key.name;
			const oct = key.octave;
			if (this.labelMode === 1) return pitchFullLabel(name, oct);
			return groupPitchLabel(name, oct);
		},
		// 外接键盘弹奏时高亮对应琴键（mixin 的 onMidiEvent 回调）
		highlightMidiKey(key) {
			this.selectedKey = key.id;
			if (this._keyFlashTimer) clearTimeout(this._keyFlashTimer);
			this._keyFlashTimer = setTimeout(() => {
				if (this.selectedKey === key.id) this.selectedKey = "";
			}, 180);
		},
		// 设置面板
		toggleSettings() {
			this.vibrate(8);
			this.flashTool("settings");
			this.settingsOpen = !this.settingsOpen;
		},
		toggleSetting(key) {
			this.settings[key] = !this.settings[key];
			this.settings = { ...this.settings };
			this.vibrate(10);
			try {
				// 只保存练习页自己的通用开关。随自定义配置带进来的
				// shuffle/showName/autoScroll 等属于那套配置，不该写回全局设置，
				// 否则下次进分组练习会莫名冒出音名提示。
				uni.setStorageSync("mb_single_note_settings", {
					autoNext: this.settings.autoNext,
					haptics: this.settings.haptics,
					showStats: this.settings.showStats,
					sound: this.settings.sound,
				});
			} catch (e) {}
		},
		loadSettings() {
			try {
				const saved = uni.getStorageSync("mb_single_note_settings");
				if (saved && typeof saved === "object") {
					this.settings = { ...this.settings, ...saved };
				}
			} catch (e) {}
		},
		// 累计练习数据
		readStats() {
			try {
				const raw = uni.getStorageSync("mb_practice_stats");
				return raw && typeof raw === "object"
					? {
							total: Number(raw.total) || 0,
							correct: Number(raw.correct) || 0,
							sessions: Number(raw.sessions) || 0,
						}
					: { total: 0, correct: 0, sessions: 0 };
			} catch (e) {
				return { total: 0, correct: 0, sessions: 0 };
			}
		},
		writeStats(stats) {
			try {
				uni.setStorageSync("mb_practice_stats", stats);
			} catch (e) {}
		},
		recordSession() {
			const stats = this.readStats();
			stats.sessions += 1;
			this.writeStats(stats);
		},
		recordAnswer() {
			const stats = this.readStats();
			stats.total += 1;
			if (this.isCorrect) stats.correct += 1;
			this.writeStats(stats);
			this.recordStudyDate();
		},
		recordStudyDate() {
			try {
				const now = new Date();
				const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
				const dates = uni.getStorageSync("mb_study_dates");
				const list = Array.isArray(dates) ? dates : [];
				if (!list.includes(key)) {
					list.push(key);
					uni.setStorageSync("mb_study_dates", list);
				}
			} catch (e) {}
		},
		// 按当前音组绘制对应谱号（低音组 bass / 小字一组及以上 treble）
		// 谱面改为把参数打包发给 renderjs（视图层有 DOM + VexFlow 才能画）。
		// App 端逻辑层（v8）没有 document，直接画会静默失败。
		drawStaff() {
			// 多音题画一行多个音；单音题保持原字段（renderjs 按 notes 是否 ≥2 分流）
			const list =
				this.currentNotes && this.currentNotes.length > 1
					? this.currentNotes
					: [this.currentNote];
			const first = list[0] || this.currentNote;
			if (!first) return;
			const notes = list.filter(Boolean).map((n) => {
				// 临时变音记号：调号已表示的音不再写（explicitAccidental === false），
				// 自定义/错题池直接给 accidental（"#"/"b"），降号音必须画 ♭ 而不是 ♯
				const accMark =
					n.accidental != null
						? n.accidental
						: n.explicitAccidental !== false &&
							  String(n.name).indexOf("#") !== -1
							? "#"
							: "";
				return {
					key: n.key,
					clef: n.clef || this.clef,
					accidental: accMark,
					shift: n.shift || null,
				};
			});
			this.staffSpec = {
				seq: (this._specSeq = (this._specSeq || 0) + 1),
				el: "practice-vex-staff",
				key: first.key,
				clef: first.clef || this.clef,
				accidental: notes[0] ? notes[0].accidental : "",
				keySignature: this.keySignature || "",
				shift: first.shift || null,
				name: first.name,
				octave: first.octave,
				wide: false,
				notes: notes.length > 1 ? notes : null,
			};
			// App 端首帧前的赋值可能不触发 renderjs 的 change 监听，挂载后再换一次引用
			this.$nextTick(() => {
				if (this.staffSpec) this.staffSpec = Object.assign({}, this.staffSpec);
			});
		},
	},
};
