// 听音训练：播放音符（1~3 个）→ 用户在钢琴上作答 → 判题
// 发声走 renderjs（视图层）桥，与两个练习页完全同链路；
// 钢琴键盘复用 note-practice 的结构与交互。
import { themeMixin } from "./theme.js";
import { midiPracticeMixin } from "./midi-practice-mixin.js";
import { groupPitchLabel, pitchLabel } from "./notation.js";
import { PIANO, GROUP_UNITS } from "./note-groups.js";
import { SAMPLE_NAMES } from "./piano-sound.js";
import { readSampleB64 } from "./sample-transfer.js";
import { saveResult, starsOf, pointsOf, recordWrongNote } from "./practice-config.js";
import { loadListenConfig } from "./listen-config.js";
import APP_SVGS from "./app-svgs.js";

// ---------- 键盘几何（与 note-practice.js 保持一致） ----------
const WHITE_NAMES = ["C", "D", "E", "F", "G", "A", "B"];
const SEMITONE = {
	C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5,
	"F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11,
};
const KEY_W = 100 / 7;
const BLACK_W = (100 / 7) * 0.6;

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
			left: white.length * KEY_W,
		});
	};
	addWhite("A", 0);
	addWhite("B", 0);
	for (let oct = 1; oct <= 7; oct++) WHITE_NAMES.forEach((n) => addWhite(n, oct));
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

// ---------- 音池 ----------
const REF_MIDI = { A4: 69, C4: 60, G4: 67 };
const WHITE_PC = [0, 2, 4, 5, 7, 9, 11];
const BLACK_PC = [1, 3, 6, 8, 10];
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const PIANO_FROM = 24; // C1，与 note-groups 一致
const PIANO_GROUPS = 7;

function buildListenPool(cfg) {
	let from;
	let to;
	if (cfg.range === "single") {
		const oct = Math.floor((REF_MIDI[cfg.reference] - 12) / 12);
		from = (oct + 1) * 12;
		to = from + 11;
	} else {
		from = 36; // C2
		to = 83; // B6
	}
	const pcs =
		cfg.noteSel === "white" ? WHITE_PC : cfg.noteSel === "black" ? BLACK_PC : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
	const list = [];
	for (let m = from; m <= to; m++) {
		const pc = m % 12;
		if (pcs.indexOf(pc) < 0) continue;
		list.push({
			name: SHARP_NAMES[pc],
			octave: Math.floor(m / 12) - 1,
			midi: m,
		});
	}
	return list;
}

const PLAY_SVG =
	`<svg width="100%" height="100%" style="width:100%;height:100%;display:block" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">` +
	`<path d="M20 14 L10 14 C8.3 14 7 15.3 7 17 L7 31 C7 32.7 8.3 34 10 34 L20 34 L31 42 L31 6 L20 14 Z" fill="currentColor"/>` +
	`<path d="M36 15 C39.5 18.5 39.5 29.5 36 33 M39 10.5 C44.5 16 44.5 32 39 37.5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>` +
	`</svg>`;

export const pageOptions = {
	mixins: [themeMixin, midiPracticeMixin],
	data() {
		return {
			svgs: APP_SVGS,
			playSvg: PLAY_SVG,
			// 发声指令（纯数据，经桥传给 renderjs 播放）
			soundCmd: { seq: 0 },
			config: loadListenConfig(),
			voices: 1,
			whiteKeys: KEYS.white,
			blackKeys: KEYS.black,
			stripWhites: Object.freeze(PIANO.whites),
			stripBlacks: Object.freeze(PIANO.blacks),
			stripLines: Object.freeze(PIANO.lines),
			stripWidth: PIANO.width,
			groupIndex: 0,
			pianoScrollLeft: 0,
			pool: [],
			questionCount: 20,
			questionIndex: 0,
			correctCount: 0,
			answers: [],
			// 当前题目标音（1~3 个，升序）
			targets: [],
			// 用户按下的键（多音题：集齐 N 个自动判题）
			pickedIds: [],
			pickedMidis: [],
			submitted: false,
			isCorrect: false,
			playing: false,
			elapsed: 0,
			timerId: null,
			labelMode: 0,
		};
	},
	computed: {
		// 钢琴条整幅 svg（与练习页同款：白键/黑键/红色组界/蓝色遮罩）
		stripSvg() {
			const w = this.stripWidth;
			let out = `<svg class="piano-svg" width="100%" height="100%" style="width:100%;height:100%;display:block" viewBox="0 0 ${w} 100" preserveAspectRatio="none">`;
			this.stripWhites.forEach((k) => {
				out += `<rect x="${k.x}" y="0" width="${k.w}" height="100" fill="#ffffff" stroke="#d8d1c1" stroke-width="0.5" vector-effect="non-scaling-stroke"/>`;
			});
			this.stripBlacks.forEach((k) => {
				out += `<rect x="${k.x}" y="0" width="${k.w}" height="62" fill="#2b2a26"/>`;
			});
			this.stripLines.forEach((x) => {
				out += `<line x1="${x}" y1="0" x2="${x}" y2="100" stroke="#d4453f" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
			});
			out += `<rect x="${this.groupIndex * GROUP_UNITS}" y="0" width="${GROUP_UNITS}" height="100" fill="#3d6fd6" opacity="0.3"/>`;
			out += `<rect x="${this.groupIndex * GROUP_UNITS}" y="0.6" width="${GROUP_UNITS}" height="98.8" fill="none" stroke="#3d6fd6" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
			return out + `</svg>`;
		},
		accuracy() {
			return this.questionIndex
				? Math.round((this.correctCount / this.questionIndex) * 100)
				: 0;
		},
		progressText() {
			// 与单音练习页同口径：显示"当前是第几题"。
			// 原写法是 questionIndex + (submitted ? 1 : 0)，开局会显示 0/20，
			// 答完第一题又直接跳到 2/20，1/20 从来不出现。
			const done = Math.min(this.questionIndex + 1, this.questionCount);
			return `${done}/${this.questionCount}题`;
		},
		timeText() {
			const m = Math.floor(this.elapsed / 60);
			const s = this.elapsed % 60;
			return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
		},
		// 正确答案的文字（音组记法，多音用 + 连接）
		answerLabel() {
			return this.targets
				.map((t) => groupPitchLabel(t.name, t.octave))
				.join(" + ");
		},
		bubbleText() {
			if (!this.submitted) return "";
			return this.isCorrect ? "正确" : `正确答案 ${this.answerLabel}`;
		},
		bubbleKind() {
			if (!this.submitted) return "";
			return this.isCorrect ? "ok" : "bad";
		},
		// 允许重复听关掉时：答完这题就不能再听了
		playDisabled() {
			return !this.config.replay && this.submitted;
		},
		playLabel() {
			if (this.playing) return "播放中…";
			if (this.submitted) return "再听一次";
			return "播放";
		},
		// 多音题的已选提示
		pickedText() {
			if (this.voices <= 1) return "";
			return `已按 ${this.pickedMidis.length}/${this.voices}`;
		},
	},
	onLoad() {
		// 接管全局 MIDI 音符：从首页带过来的已连接键盘能直接弹奏作答
		this.initMidiBridge();
		this.config = loadListenConfig();
		this.voices = this.config.voices;
		this.questionCount = this.config.count;
		this.initSound();
		this.pool = buildListenPool(this.config);
		if (!this.pool.length) {
			uni.showToast({ title: "当前设置没有可选音符", icon: "none" });
			setTimeout(() => uni.navigateBack(), 800);
			return;
		}
		// 初始键盘停在实际用到的第一个八度（单音区就是那个八度）
		const first = this.pool[Math.floor(this.pool.length / 2)];
		this.groupIndex = Math.max(
			0,
			Math.min(PIANO_GROUPS - 1, Math.floor((first.midi - PIANO_FROM) / 12)),
		);
		this.newQuestion(false);
		this.startTimer();
	},
	onReady() {
		this.$nextTick(() => {
			this.scrollToGroup(this.groupIndex);
		});
		// App 端首帧前的 change 未必触发，重发一次声音初始化（幂等）
		this.initSound();
	},
	onShow() {
		this.initMidiBridge();
	},
	onHide() {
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
		startTimer() {
			this.stopTimer();
			this.timerId = setInterval(() => {
				this.elapsed += 1;
			}, 1000);
		},
		stopTimer() {
			if (this.timerId) {
				clearInterval(this.timerId);
				this.timerId = null;
			}
			if (this._autoNextTimer) {
				clearTimeout(this._autoNextTimer);
				this._autoNextTimer = null;
			}
			if (this._playTimers) {
				this._playTimers.forEach((t) => clearTimeout(t));
				this._playTimers = null;
			}
			if (this._keyFlashTimer) {
				clearTimeout(this._keyFlashTimer);
				this._keyFlashTimer = null;
			}
		},
		// ---------- 发声（经 renderjs） ----------
		initSound() {
			let base = "";
			try {
				if (typeof plus !== "undefined" && plus.io && plus.io.convertLocalFileSystemURL) {
					base = plus.io.convertLocalFileSystemURL("_www/static/audio/piano/");
				}
			} catch (e) {}
			this.sendSound({ action: "init", base });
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
		playTone(midi, volume = 0.7) {
			this.sendSound({ action: "play", midi, volume });
		},
		closeAudio() {
			this.sendSound({ action: "close" });
		},
		// 播放本题：多音按间隔（间隔 / 速率 = 实际间距）依次播出
		playQuestion() {
			if (this.playDisabled) return;
			if (this._playTimers) this._playTimers.forEach((t) => clearTimeout(t));
			this._playTimers = [];
			const gapMs = (this.config.gap * 1000) / (this.config.rate || 1);
			this.targets.forEach((t, i) => {
				const delay = i * Math.max(120, gapMs);
				if (delay <= 0) {
					this.playTone(t.midi);
				} else {
					this._playTimers.push(setTimeout(() => this.playTone(t.midi), delay));
				}
			});
			const total = this.targets.length * Math.max(120, gapMs) + 600;
			this.playing = true;
			this._playTimers.push(
				setTimeout(() => {
					this.playing = false;
				}, total),
			);
		},
		// ---------- 钢琴几何（同 note-practice） ----------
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
		whiteIndexOfC(octave) {
			const i = KEYS.white.findIndex((k) => k.name === "C" && k.octave === octave);
			return i < 0 ? 0 : i;
		},
		maxPianoScroll() {
			return Math.max(0, KEYS.white.length * this.keyWidthPx() - this.viewportWidth());
		},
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
		scrollToGroup(index) {
			const group = Math.max(0, Math.min(PIANO_GROUPS - 1, index));
			this.groupIndex = group;
			this.setPianoScroll(this.whiteIndexOfC(group + 1) * this.keyWidthPx());
		},
		keyLabel(key) {
			return groupPitchLabel(key.name, key.octave);
		},
		onStripTap(e) {
			const point = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
			const clientX = point && point.clientX != null ? point.clientX : point && point.pageX;
			if (clientX == null) return;
			const unit = (clientX / this.viewportWidth()) * 490;
			const group = Math.max(0, Math.min(PIANO_GROUPS - 1, Math.floor(unit / 70)));
			this.vibrate(8);
			this.scrollToGroup(group);
		},
		onPianoScroll(e) {
			const left = e && e.detail ? e.detail.scrollLeft : null;
			if (left == null) return;
			const keyW = this.keyWidthPx();
			if (!keyW) return;
			const offset = this.whiteIndexOfC(1);
			const group = Math.round((Number(left) / keyW - offset) / 7);
			this.groupIndex = Math.max(0, Math.min(PIANO_GROUPS - 1, group));
		},
		// ---------- 出题与作答 ----------
		pickTargets() {
			const n = this.voices;
			const picks = [];
			let guard = 0;
			while (picks.length < n && guard < 60) {
				guard += 1;
				const note = this.pool[Math.floor(Math.random() * this.pool.length)];
				if (picks.some((p) => p.midi === note.midi)) continue;
				// 避免与上一题完全相同
				if (
					guard < 40 &&
					this.targets.length === n &&
					picks.length === 0 &&
					note.midi === this.targets[0].midi &&
					this.pool.length > n
				) {
					continue;
				}
				picks.push(note);
			}
			picks.sort((a, b) => a.midi - b.midi);
			return picks;
		},
		newQuestion(autoPlay) {
			this.targets = this.pickTargets();
			this.pickedIds = [];
			this.pickedMidis = [];
			this.submitted = false;
			this.isCorrect = false;
			if (autoPlay) this.playQuestion();
		},
		nextQuestion() {
			if (this._autoNextTimer) {
				clearTimeout(this._autoNextTimer);
				this._autoNextTimer = null;
			}
			if (this.questionIndex >= this.questionCount) {
				this.finishSession();
				return;
			}
			this.newQuestion(true);
		},
		onKeyTouchStart(key, e) {
			const t = e.touches && e.touches[0];
			this._touch = { key, x: t ? t.clientX : 0, y: t ? t.clientY : 0, moved: false };
		},
		onKeyTouchMove(e) {
			const t = e.touches && e.touches[0];
			if (!t || !this._touch) return;
			if (Math.abs(t.clientX - this._touch.x) > 12 || Math.abs(t.clientY - this._touch.y) > 12) {
				this._touch.moved = true;
			}
		},
		onKeyTouchEnd(key, e) {
			const start = this._touch;
			this._touch = null;
			if (!start || start.key.id !== key.id || start.moved) return;
			this.pressKey(key);
		},
		onKeyClick(key) {
			if (Date.now() - (this._lastTouch || 0) < 700) return;
			this.pressKey(key);
		},
		pressKey(key) {
			this._lastTouch = Date.now();
			this.vibrate(12);
			this.playTone(key.midi);
			if (this.submitted) {
				// 已判题后再按琴键 = 手动进下一题（自动下一题关闭时的唯一推进入口）
				this.nextQuestion();
				return;
			}
			// 多音题：再按一次同一个键 = 取消选择
			const idx = this.pickedIds.indexOf(key.id);
			if (idx >= 0) {
				this.pickedIds.splice(idx, 1);
				this.pickedMidis.splice(idx, 1);
				return;
			}
			this.pickedIds = this.pickedIds.concat(key.id);
			this.pickedMidis = this.pickedMidis.concat(key.midi);
			if (this.voices <= 1 || this.pickedMidis.length >= this.voices) {
				this.judge();
			}
		},
		clearPicks() {
			if (this.submitted) return;
			this.vibrate(8);
			this.pickedIds = [];
			this.pickedMidis = [];
		},
		judge() {
			const targetSet = this.targets.map((t) => t.midi).join(",");
			const pickedSet = this.pickedMidis.slice().sort((a, b) => a - b).join(",");
			this.isCorrect = targetSet === pickedSet;
			this.submitted = true;
			this.questionIndex += 1;
			if (this.isCorrect) {
				this.correctCount += 1;
			} else {
				// 每个没按到的目标音都进错题本
				const picked = this.pickedMidis.slice();
				this.targets.forEach((t) => {
					if (picked.indexOf(t.midi) < 0) {
						recordWrongNote(
							{ name: t.name, display: pitchLabel(t.name), octave: t.octave },
							this.pickedText || "听音作答",
						);
					}
				});
			}
			this.answers.push({
				n: this.questionIndex,
				ok: this.isCorrect,
				answer: this.answerLabel,
				answerName: this.answerLabel,
				picked: this.pickedMidis
					.slice()
					.sort((a, b) => a - b)
					.map((m) => {
						const k = KEYS.white.concat(KEYS.black).find((kk) => kk.midi === m);
						return k ? groupPitchLabel(k.name, k.octave) : String(m);
					})
					.join(" + "),
				// 错题集预勾选靠 noteKey（与单音练习口径一致：取第一个漏掉的音）
				noteKey: (() => {
					const picked = this.pickedMidis;
					const miss =
						this.targets.find((t) => picked.indexOf(t.midi) < 0) || this.targets[0];
					return miss ? `${miss.name}_${miss.octave}` : "";
				})(),
				name: this.targets.map((t) => t.name).join("+"),
				display: this.answerLabel,
				octave: this.targets[0] ? this.targets[0].octave : 4,
			});
			// 累计统计 + 学习日（与练习页同口径）
			try {
				const raw = uni.getStorageSync("mb_practice_stats");
				const stats =
					raw && typeof raw === "object"
						? {
								total: Number(raw.total) || 0,
								correct: Number(raw.correct) || 0,
								sessions: Number(raw.sessions) || 0,
							}
						: { total: 0, correct: 0, sessions: 0 };
				stats.total += 1;
				if (this.isCorrect) stats.correct += 1;
				uni.setStorageSync("mb_practice_stats", stats);
				const now = new Date();
				const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
				const dates = uni.getStorageSync("mb_study_dates");
				const list = Array.isArray(dates) ? dates : [];
				if (!list.includes(dateKey)) {
					list.push(dateKey);
					uni.setStorageSync("mb_study_dates", list);
				}
			} catch (e) {}
			if (this.questionIndex >= this.questionCount) {
				this._autoNextTimer = setTimeout(() => {
					this._autoNextTimer = null;
					this.finishSession();
				}, 900);
			} else if (this.config.autoNext) {
				this._autoNextTimer = setTimeout(() => {
					this._autoNextTimer = null;
					this.nextQuestion();
				}, 1000);
			}
		},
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
			const voiceLabel = ["", "单音", "双音", "三音"][this.voices] || "听音";
			saveResult({
				mode: "listen",
				title: `听音训练 · ${voiceLabel}`,
				total,
				correct,
				wrong: total - correct,
				elapsed: this.elapsed,
				accuracy,
				stars,
				points: pointsOf(correct, stars),
				answers: this.answers.slice(),
				mistakes: this.answers.filter((a) => !a.ok),
				retryUrl: "/pages/listen-practice/listen-practice",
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
		// 键盘高亮样式判断
		isPicked(key) {
			return this.pickedIds.indexOf(key.id) >= 0;
		},
	},
};
