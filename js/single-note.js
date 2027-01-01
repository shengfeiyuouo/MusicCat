import { buildPool } from "./note-groups.js";
import {
	bestNotationForNote,
	pitchLabel,
	groupAnswerLabel,
	octaveFromKey,
	toMidi,
} from "./notation.js";
import { themeMixin } from "./theme.js";
// App 端采样搬运：逻辑层 plus.io 读 mp3 转 base64，经桥给 renderjs 解码
import { SAMPLE_NAMES } from "./piano-sound.js";
import { readSampleB64 } from "./sample-transfer.js";
import APP_SVGS from "./app-svgs.js";

// 单音练习可选答案
// 选项文字统一用规范写法：变音记号在字母之前（#C / #D / …）
const PRACTICE_CHOICES = [
	["C", "D", "E", "F", "G", "A", "B"],
	["C", "D", "E", "F", "G", "A", "B"],
	["C", "D", "E", "F", "G", "A", "B", "#C", "#D", "#F", "#G", "#A"],
];

// 高音谱号练习音域（key 使用 VexFlow 的 "音名/八度" 写法）
const PRACTICE_POOLS = [
	[
		{ name: "E", key: "e/4" },
		{ name: "F", key: "f/4" },
		{ name: "G", key: "g/4" },
		{ name: "A", key: "a/4" },
		{ name: "B", key: "b/4" },
	],
	[
		{ name: "C", key: "c/4" },
		{ name: "D", key: "d/4" },
		{ name: "E", key: "e/4" },
		{ name: "F", key: "f/4" },
		{ name: "G", key: "g/4" },
		{ name: "A", key: "a/4" },
		{ name: "B", key: "b/4" },
		{ name: "C", key: "c/5" },
	],
	[
		{ name: "C", key: "c/4" },
		{ name: "D", key: "d/4" },
		{ name: "E", key: "e/4" },
		{ name: "F", key: "f/4" },
		{ name: "G", key: "g/4" },
		{ name: "A", key: "a/4" },
		{ name: "B", key: "b/4" },
		{ name: "C", key: "c/5" },
		{ name: "C#", key: "c#/4" },
		{ name: "D#", key: "d#/4" },
		{ name: "F#", key: "f#/4" },
		{ name: "G#", key: "g#/4" },
		{ name: "A#", key: "a#/4" },
	],
];

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			levels: ["基础", "进阶", "挑战"],
			svgs: APP_SVGS,
			// 谱面参数（纯数据，经桥传给 renderjs 在视图层用 VexFlow 画）
			staffSpec: null,
			// 发声指令（纯数据，经桥传给 renderjs 播放）
			soundCmd: { seq: 0 },
			practiceLevel: 0,
			currentNote: {
				name: "C",
				key: "c/4",
				clef: "treble",
				shift: { id: "none", label: "", delta: 0 },
			},
			clef: "treble",
			clefLabel: "高音谱号",
			octave: 4,
			groupName: "",
			customPool: null,
			customChoices: null,
			keySignature: null, // 调号练习时画在谱头
			answerOptions: ["C", "D", "E", "F"],
			selectedAnswer: "",
			submitted: false,
			isCorrect: false,
			correctCount: 0,
			totalCount: 0,
			settingsOpen: false,
			settings: {
				autoNext: false,
				haptics: true,
				showStats: true,
				// 提交后播放正确答案的琴声（与钢琴练习页共用同一套真钢琴采样）
				sound: true,
			},
			};
	},
	computed: {
		// 音名统一用规范写法：变音记号在字母之前（#C / bB）
		answerName() {
			return this.currentNote.display || pitchLabel(this.currentNote.name);
		},
		// 完整标注用【中文音组】记法：中央 C 是小字一组 c1，不是 C4
		answerLabel() {
			const note = this.currentNote;
			const oct = note.octave != null ? note.octave : octaveFromKey(note.key);
			return groupAnswerLabel(this.answerName, oct);
		},
		// 当前题真实音高的 MIDI：采样钢琴按它取最近采样变调
		answerMidi() {
			const note = this.currentNote;
			const oct = note.octave != null ? note.octave : octaveFromKey(note.key);
			return toMidi(note.name, oct);
		},
		accuracy() {
			return this.totalCount
				? Math.round((this.correctCount / this.totalCount) * 100)
				: 0;
		},
	},
	created() {
		this.newQuestion();
	},
	onReady() {
		// App 端 renderjs 的 change 监听对"首帧前就绪的初始值"未必触发：
		// 挂载后重画一次谱 + 重发一次声音初始化（两者都幂等）
		this.$nextTick(() => this.drawStaff());
		this.initSound();
	},
	onLoad(options) {
		this.loadSettings();
		// 声音走 renderjs（视图层 webview）：App 逻辑层没有 AudioContext，
		// 采样路径在逻辑层用 plus.io 转好绝对路径传过去
		this.initSound();
		if (options && options.openSettings === "1") {
			this.settingsOpen = true;
		}
		if (options && options.group) {
			const level = Math.min(
				Math.max(Number(options.level) || 0, 0),
				2,
			);
			const built = buildPool(options.group, level);
			if (built) {
				this.groupName = built.groupName;
				this.keySignature = built.keySignature || null;
				this.clef = built.clef || "treble";
				this.clefLabel = built.clefLabel || "高音谱号";
				this.octave = built.octave;
				this.customPool = built.pool;
				this.customChoices = built.choices;
				this.practiceLevel = level;
				this.newQuestion();
			}
		} else if (options && options.level !== undefined) {
			const level = Number(options.level);
			if (level >= 0 && level < this.levels.length && level !== this.practiceLevel) {
				this.practiceLevel = level;
				this.newQuestion();
			}
		}
		this.recordSession();
	},
	mounted() {
		this.$nextTick(() => {
			this.drawStaff();
		});
	},
	beforeUnmount() {
		clearTimeout(this._autoNextTimer);
		this.closeAudio();
	},
	methods: {
		// ---------- 发声（全部经 renderjs 在视图层执行） ----------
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
		// 发声：优先真钢琴采样，renderjs 侧自行回退 Audio 元素 → 正弦波
		playTone(midi) {
			this.sendSound({ action: "play", midi, volume: 0.62 });
		},
		closeAudio() {
			this.sendSound({ action: "close" });
		},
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
		// 设置面板
		toggleSettings() {
			this.vibrate(8);
			this.settingsOpen = !this.settingsOpen;
		},
		toggleSetting(key) {
			this.settings[key] = !this.settings[key];
			this.settings = { ...this.settings };
			this.vibrate(10);
			try {
				uni.setStorageSync("mb_single_note_settings", this.settings);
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
		// 累计练习数据，供「练习中心」读取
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
		// 记录今天为学习日，供「我的」页学习记录使用
		recordStudyDate() {
			try {
				const now = new Date();
				const month = String(now.getMonth() + 1).padStart(2, "0");
				const day = String(now.getDate()).padStart(2, "0");
				const key = `${now.getFullYear()}-${month}-${day}`;
				const dates = uni.getStorageSync("mb_study_dates");
				const list = Array.isArray(dates) ? dates : [];
				if (!list.includes(key)) {
					list.push(key);
					uni.setStorageSync("mb_study_dates", list);
				}
			} catch (e) {}
		},
		newQuestion() {
			const pool = this.customPool || PRACTICE_POOLS[this.practiceLevel];
			const choices = this.customChoices || PRACTICE_CHOICES[this.practiceLevel];
			const note = pool[Math.floor(Math.random() * pool.length)];
			// 选项文字用乐理写法（降号调显示 Bb），判题仍用实际音名
			const answerText = note.display || note.name;
			const others = choices.filter((name) => name !== answerText);
			const distractors = others
				.sort(() => Math.random() - 0.5)
				.slice(0, 3);
			const options = [answerText, ...distractors].sort(
				() => Math.random() - 0.5,
			);

			// 若来自音组（buildPool）已带 clef/shift；默认题库则按音高智能记谱兜底
			let nota = note;
			if (!nota.clef) {
				const oct = nota.octave != null ? nota.octave : this.octave;
				// 从 key（如 c/4）解析真实八度
				const m = String(nota.key || "").match(/\/(\d+)$/);
				const realOct = oct != null ? oct : m ? Number(m[1]) : 4;
				const nn = nota.name.replace(/#/g, "");
				const built = bestNotationForNote(nn, realOct);
				nota = {
					name: nota.name,
					display: pitchLabel(nota.name),
					octave: realOct,
					key: built.key, // 已含升号（如 c#/4）
					clef: built.clef,
					shift: built.octaveShift,
					ledger: built.ledger,
					explicitAccidental: String(nota.name).indexOf("#") !== -1,
				};
			}
			this.currentNote = { ...nota };
			if (nota.clef) {
				this.clef = nota.clef;
				this.clefLabel = nota.clef === "bass" ? "低音谱号" : "高音谱号";
			}
			this.answerOptions = options;
			this.selectedAnswer = "";
			this.submitted = false;
			this.isCorrect = false;
		},
		selectOption(name) {
			if (this.submitted) return;
			this.selectedAnswer = name;
		},
		submitAnswer() {
			if (this.submitted) return;
			if (!this.selectedAnswer) {
				uni.showToast({ title: "先选一个答案", icon: "none" });
				return;
			}
		this.submitted = true;
		// 选项文字是乐理写法（Bb），与 answerName 比对，不能拿判题音名 A# 比
		this.isCorrect = this.selectedAnswer === this.answerName;
		// 答对答错都放一遍正确音高：识谱的目的是看到音符就能"听见"它
		if (this.settings.sound) this.playTone(this.answerMidi);
			this.totalCount += 1;
			if (this.isCorrect) this.correctCount += 1;
			this.recordAnswer();
			clearTimeout(this._autoNextTimer);
			if (this.settings.autoNext) {
				this._autoNextTimer = setTimeout(() => this.nextQuestion(), 900);
			}
		},
		nextQuestion() {
			clearTimeout(this._autoNextTimer);
			this.newQuestion();
			this.$nextTick(() => this.drawStaff());
		},
		setLevel(index) {
			if (index === this.practiceLevel && !this.customPool) return;
			clearTimeout(this._autoNextTimer);
			this.practiceLevel = index;
			// 手动切换难度时退出音组自定义模式，使用默认题库（高音谱号）
			this.customPool = null;
			this.customChoices = null;
			this.keySignature = null;
			this.groupName = "";
			this.clef = "treble";
			this.clefLabel = "高音谱号";
			this.octave = 4;
			this.correctCount = 0;
			this.totalCount = 0;
			this.newQuestion();
			this.$nextTick(() => this.drawStaff());
			this.vibrate();
		},
		// 谱面改为把参数打包发给 renderjs（视图层有 DOM + VexFlow 才能画）
		drawStaff() {
			const n = this.currentNote;
			if (!n) return;
			// 调号已经表示了升降的音不再另画临时记号
			const accMark =
				n.explicitAccidental !== false &&
				String(n.name).indexOf("#") !== -1
					? "#"
					: "";
			this.staffSpec = {
				seq: (this._specSeq = (this._specSeq || 0) + 1),
				el: "vex-staff",
				key: n.key,
				clef: n.clef || this.clef,
				accidental: accMark,
				keySignature: this.keySignature || "",
				shift: n.shift || null,
				name: n.name,
				octave: n.octave,
				wide: true,
			};
			// App 端首帧前的赋值可能不触发 renderjs 的 change 监听，挂载后再换一次引用
			this.$nextTick(() => {
				if (this.staffSpec) this.staffSpec = Object.assign({}, this.staffSpec);
			});
		},
	},
};
