// 单音练习 · 音符组选择页
import { themeMixin } from "./theme.js";
import {
	bestNotationForNote,
	bestNotationForMelody,
	diatonicStep,
	clefLabel as clefName,
	pitchLabel,
} from "./notation.js";
import APP_SVGS from "./app-svgs.js";

// ============ 乐理模型 ============
// 音组（Helmholtz 记法）与科学音高记法(SPN)八度的对应：
//   大字二组 A2/B2 → SPN A0/B0 (oct 0)
//   大字一组 C1–B1 → oct 1 ；大字组 C–B → oct 2
//   小字组 c–b → oct 3 ；小字一组 c¹–b¹ → oct 4（中央 C 所在组）
//   小字二组 → 5 ；小字三组 → 6 ；小字四组 → 7 ；小字五组 → 8
//
// 记谱交给 `js/notation.js` 的智能引擎按【真实音高】决定，不再手工映射八度：
//   octave : 真实八度（SPN），用于钢琴键盘定位、发声频率、判题
//   clef   : 由引擎按"加线最少"选出（低音区 bass / 中央 C 以上 treble）
//   shift  : 八度记号（none/8va/8vb/15ma/15mb），只在加线 >=4 时才启用
// 每个音在谱面上的 key 由 真实音高 - 记号位移 得到，画出来永远落在加线 <=3 条的范围内。
// 早期把整组忽悠到 oct4 的 `staffOctave` 方案已废弃（那会让高音组和低音组画出同一个音）。

const WHITE = ["C", "D", "E", "F", "G", "A", "B"];
// 选项里的音名同样用规范写法：升降号在字母之前（#C、bD），不是 C#/Bb
const ALL_NAMES = ["C", "D", "E", "F", "G", "A", "B", "#C", "#D", "#F", "#G", "#A"];

// 白键集合：oct0 只有 A/B，oct1~7 为完整七音，oct8 只有 C。
function whiteOctave(octave) {
	if (octave === 0) return WHITE.slice(-2); // A、B
	if (octave === 8) return ["C"];
	return WHITE.slice();
}

function whiteNotes(octaves) {
	const list = [];
	octaves.forEach((octave) => {
		whiteOctave(octave).forEach((name) => list.push({ name, octave }));
	});
	return list;
}

// 标准 88 键钢琴：A0 → C8（MIDI 21..108）。
// 52 个白键 + 36 个黑键，黑键按升号体系命名（88 键上只有升号键）。
const PIANO_PC = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function pianoNotes(fromMidi = 21, toMidi = 108) {
	const list = [];
	for (let midi = fromMidi; midi <= toMidi; midi++) {
		list.push({
			name: PIANO_PC[midi % 12],
			octave: Math.floor(midi / 12) - 1,
		});
	}
	return list;
}

function pickNotes(octave, names) {
	return names.map((name) => ({ name, octave }));
}

// ============ 键盘组件上方的钢琴条：只画 7 个完整音组，点按直达 ============
// 每白键 10 单位、一组 7 个白键 = 70 单位，整条 7 组 = 490 单位，
// SVG 用 preserveAspectRatio="none" 拉到屏幕宽度，坐标与像素无关。
// 最左的大字二组 A2/B2 与最右的小字五组 c5 一共只有 3 个键，
// 不为它们单独占位（移动端横向位置紧张）。
export const PIANO_GROUPS = 7;
export const KEY_WHITE = 10; // 白键宽（单位）
export const GROUP_UNITS = KEY_WHITE * 7; // 一组 70 单位
export const PIANO_FROM = 24; // C1（大字一组起点）
export const PIANO_TO = 107; // B7（小字四组终点）
const KEY_BLACK = 6; // 黑键宽（单位）
const BLACK_PCS = [1, 3, 6, 8, 10];

export const PIANO = (() => {
	const whites = [];
	const blacks = [];
	const byMidi = {};
	const lines = []; // 音组分界线：6 条内部边界（首尾就是条的两端，不用画）
	let whiteIndex = 0;
	for (let midi = PIANO_FROM; midi <= PIANO_TO; midi++) {
		const isBlack = BLACK_PCS.indexOf(midi % 12) !== -1;
		if (isBlack) {
			// 黑键骑在左右两个白键的分界上
			const key = { midi, x: whiteIndex * KEY_WHITE - KEY_BLACK / 2, w: KEY_BLACK };
			blacks.push(key);
			byMidi[midi] = key;
		} else {
			const key = { midi, x: whiteIndex * KEY_WHITE, w: KEY_WHITE };
			whites.push(key);
			byMidi[midi] = key;
			whiteIndex += 1;
		}
	}
	// 7 个音组之间 6 条红线，正好等分整条
	for (let g = 1; g < PIANO_GROUPS; g++) lines.push(g * GROUP_UNITS);
	return {
		whites,
		blacks,
		byMidi,
		lines,
		width: PIANO_GROUPS * GROUP_UNITS,
		groups: PIANO_GROUPS,
	};
})();

/** 点按位置（单位制）→ 第几组（0 = 大字一组 … 6 = 小字四组） */
export function pianoGroupAtUnit(unit) {
	const u = Math.max(0, Math.min(PIANO.width - 0.001, unit));
	return Math.min(PIANO_GROUPS - 1, Math.max(0, Math.floor(u / GROUP_UNITS)));
}

// ============ 调号练习用的小工具 ============
// 内部判题/键盘定位只认升号体系，降号写法（bB/bE/bA/bD）要换算成等音升号。
// 键名同样遵循"记号在前"：bB → A#。
const FLAT_TO_SHARP = { bB: "A#", bE: "D#", bA: "G#", bD: "C#", bG: "F#", bC: "B" };

// 按"音阶字母表 + 起始八度"铺开七个音，跨过 B 自动升八度。
// letters 用规范写法（G 大调写 F#、降 B 大调写 bB），据此同时得到：
//   display → 规范写法（答案文字里显示 #F / bB）
//   name    → 内部升号音名（判题/键盘定位）
function scaleNotes(letters, startOctave) {
	const LI = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
	let octave = startOctave;
	let prev = -1;
	return letters.map((raw) => {
		const text = String(raw);
		// 变音记号在字母之前：#F / bB
		const acc = text.charAt(0) === "#" || text.charAt(0) === "b" ? text.charAt(0) : "";
		const letter = text.replace(/^[#b]/, "").toUpperCase();
		const li = LI[letter];
		if (prev >= 0 && li <= prev) octave += 1;
		prev = li;
		const display = `${acc}${letter}`;
		// 内部 name 必须用【后缀升号】体系（F# / A#）：键盘 id 是 `k_Fs5`、
		// 判题比对 key.name、toMidi 也按 SEMITONE["F#"] 取半音，
		// 写成前缀 "#F" 会全部失配（还会把 F# 算成 F）。
		const name =
			acc === "b" ? FLAT_TO_SHARP[display] || letter : acc === "#" ? `${letter}#` : letter;
		return { name, display, octave };
	});
}

// ============ 三个难度 ============
// 初级：常用音区 + 音区练习 + 分组练习（原中级列表）
// 中级：调号练习（不同调 = 不同升降号，谱面画调号，音本身不再写临时升降号）
// 高级：全音区（88 键里的 52 个白键；不再机械地给每个音加升号）
export const LEVEL_SECTIONS = [
	// 初级：原中级列表，名称/音域/数量与截图一致
	[
		{
			title: "常用音区",
			groups: [
				{
					id: "mid-common",
					name: "常用音区",
					range: "C-b3",
					count: 35,
					notes: whiteNotes([2, 3, 4, 5, 6]),
					clef: "treble",
				},
			],
		},
		{
			title: "音区练习",
			groups: [
				{
					id: "mid-low",
					name: "低音区",
					range: "A2-B2",
					count: 16,
					notes: whiteNotes([0, 1, 2]),
					clef: "bass",
				},
				{
					id: "mid-middle",
					name: "中音区",
					range: "c-b2",
					count: 21,
					notes: whiteNotes([3, 4, 5]),
					clef: "treble",
				},
				{
					id: "mid-high",
					name: "高音区",
					range: "c3-c5",
					count: 15,
					notes: whiteNotes([6, 7, 8]),
					clef: "treble",
				},
			],
		},
		{
			title: "分组练习",
			groups: [
				{
					id: "mid-ledger-low",
					name: "下加线",
					range: "A2-d1",
					count: 15,
					notes: [
						...whiteNotes([0, 1]),
						...pickNotes(2, ["C", "D", "E", "F"]),
						...pickNotes(3, ["c", "d"]),
					],
					clef: "bass",
				},
				{
					id: "mid-line",
					name: "中间线",
					range: "G-f2",
					count: 18,
					notes: [
						...pickNotes(2, ["G", "B"]),
						...whiteNotes([3, 4]),
						...pickNotes(5, ["C", "D"]),
					],
					clef: "treble",
				},
				{
					id: "mid-ledger-high",
					name: "上加线",
					range: "b-c5",
					count: 19,
					// 上加线 = 高音谱表上方：从最上一条线 F5 一路到 C8，
					// 正好 19 个白键，与截图数量一致。
					// （旧版把首个音写成 b/B3，会混进一个低音谱的矮音符，与"上加线"完全不符）
					notes: [
						...pickNotes(5, ["F", "G", "A", "B"]),
						...whiteNotes([6, 7]),
						...pickNotes(8, ["C"]),
					],
					clef: "treble",
				},
			],
		},
	],

	// 中级：不同调的练习。每组 = 一个调，谱面画该调号，组内 7 个音即该调音阶。
	[
		{
			title: "无升降号",
			groups: [
				{
					id: "key-c",
					name: "C大调",
					range: "无升降号",
					count: 7,
					keySig: "C",
					scale: ["C", "D", "E", "F", "G", "A", "B"],
					octave: 4,
				},
			],
		},
		{
			title: "升号调",
			groups: [
				{
					id: "key-g",
					name: "G大调",
					range: "1个升号",
					count: 7,
					keySig: "G",
					scale: ["G", "A", "B", "C", "D", "E", "#F"],
					octave: 4,
				},
				{
					id: "key-d",
					name: "D大调",
					range: "2个升号",
					count: 7,
					keySig: "D",
					scale: ["D", "E", "#F", "G", "A", "B", "#C"],
					octave: 4,
				},
				{
					id: "key-a",
					name: "A大调",
					range: "3个升号",
					count: 7,
					keySig: "A",
					scale: ["A", "B", "#C", "D", "E", "#F", "#G"],
					octave: 4,
				},
			],
		},
		{
			title: "降号调",
			groups: [
				{
					id: "key-f",
					name: "F大调",
					range: "1个降号",
					count: 7,
					keySig: "F",
					scale: ["F", "G", "A", "bB", "C", "D", "E"],
					octave: 4,
				},
				{
					id: "key-bb",
					name: "降B大调",
					range: "2个降号",
					count: 7,
					keySig: "Bb",
					scale: ["bB", "C", "D", "bE", "F", "G", "A"],
					octave: 4,
				},
			],
		},
	],
	// 高级：全音区 = 完整 88 键（A0–C8，52 白键 + 36 黑键）
	[
		{
			title: "全音区",
			groups: [
				{
					id: "high-full",
					name: "全音区",
					range: "A2-c5",
					count: 88,
					notes: pianoNotes(21, 108),
					clef: "treble",
				},
			],
		},
	],
];

const ALL_GROUPS = LEVEL_SECTIONS.reduce(
	(all, sections) => all.concat(...sections.map((s) => s.groups)),
	[],
);

// 分组数据里小字组习惯写成小写 c/d/b（与截图一致），但键盘 id、判题、发声
// 全部按大写音名匹配，因此进池前统一规范成大写，避免"弹对了却判错"。
function canonicalName(name) {
	const text = String(name || "C");
	const letter = text.replace("#", "").toUpperCase();
	return text.indexOf("#") !== -1 ? `${letter}#` : letter;
}

// 按音组 + 难度生成练习音符池与候选项，供练习页使用。
// 关键：每个音符按【真实音高】独立计算谱号、谱面 key、八度记号。
//   pool.name    = 实际音名（判题/键盘用；降号音已换算成等音升号）
//   pool.display = 乐理写法（答案文字显示，降号调显示 Bb/Eb）
//   pool.octave  = 真实八度（键盘定位 / 发声 / 判题）
//   pool.key     = VexFlow 谱面 key（已按八度记号位移；调号练习中不含临时升降号）
//   pool.clef    = 该音应使用的谱号
//   pool.shift   = 八度记号（none/8va/8vb）
//   pool.explicitAccidental = 是否需要在谱面上另画临时升降号（调号练习为 false）
export function buildPool(groupId, level) {
	const group = ALL_GROUPS.find((g) => g.id === groupId);
	if (!group) return null;

	// ---- 调号练习：整组 = 某个调的音阶，谱面画调号，音本身不再写临时升降号 ----
	// 乐理上升降号由调号决定（不同调不同），且只在谱表内那一处生效，
	// 不是"把每个音都往上加一个升号"的固定属性。
	if (group.keySig) {
		const scale = scaleNotes(group.scale, group.octave ?? 4);
		const keyPool = scale.map((n) => {
			// 谱面位置必须按【理论字母】算：F 大调的 bB 画在 B 线（调号把 B 降了），
			// 绝不能按等音 A# 画到 A 的位置，那是另一个音级。
			// 注意变音记号在字母之前，因此去掉的是前缀而不是后缀。
			const written = String(n.display).replace(/^[#b]/, "");
			const nota = bestNotationForNote(written, n.octave);
			return {
				name: n.name, // 实际音名（判题/键盘：降号音用等音升号，如 Bb→A#）
				display: n.display, // 乐理写法（答案与选项文字）
				octave: n.octave,
				key: nota.key, // 谱面位置：自然音字母，升降由调号表达
				clef: nota.clef,
				shift: nota.octaveShift,
				ledger: nota.ledger,
				explicitAccidental: false, // 调号已表示升降，不再写临时记号
			};
		});
		return {
			groupName: group.name,
			clef: "treble",
			clefLabel: clefName("treble"),
			octave: scale[0] ? scale[0].octave : 4,
			pool: keyPool,
			keySignature: group.keySig,
			// 选项也用本调的理论写法：F 大调里给 Bb 而不是等音的 A#，
			// 否则选项里会同时出现 Bb 与 A#（同一个键），变成双正确答案
			choices: scale.map((n) => n.display),
		};
	}

	const notes = group.notes.map((n) => {
		const item = typeof n === "string" ? { name: n, octave: group.octave ?? 4 } : { ...n };
		return { name: canonicalName(item.name), octave: Number(item.octave) };
	});

	// 记谱策略分两类（对应需求的"单音 / 整组"两种场景）：
	// 1) 单八度以内的音组（初级各音组）：整组统一谱号 + 统一八度记号。
	//    否则同一组里 C6 不加记号、B6 加 8va，两个音节拍上下关系会被画反，
	//    学生看着"高音反而更低"，比加线更伤识谱直觉。
	// 2) 跨多个八度的音区练习（常用音区/低音区/全音区…）：逐音自适应。
	//    这类组本身就横跨高低音谱，谱号必然要换，逐音判断才不会被加线压垮。
	const steps = notes.map((n) => diatonicStep(n.name, n.octave));
	const span = steps.length ? Math.max(...steps) - Math.min(...steps) : 0;
	const melody = span <= 7 ? bestNotationForMelody(notes) : null;

	const pool = notes.map((n, i) => {
		const nota = melody ? melody.notes[i] : bestNotationForNote(n.name, n.octave);
		return {
			name: n.name,
			display: pitchLabel(n.name), // 规范写法：#C / bB / C
			octave: n.octave, // 真实八度（键盘/发声/判题）
			key: nota.key, // 谱面 key（可能已位移）
			clef: melody ? melody.clef : nota.clef, // 该音谱号（整组统一时取组谱号）
			shift: melody ? melody.octaveShift : nota.octaveShift, // 八度记号对象
			ledger: nota.ledger,
			explicitAccidental: String(n.name).indexOf("#") !== -1, // 有升号才画临时记号
		};
	});

	// 组默认谱号：整组统一时直接用它，否则取组内多数（用于选择页展示/兜底）
	let groupClef = melody ? melody.clef : "treble";
	if (!melody) {
		const clefVotes = pool.reduce((acc, p) => {
			acc[p.clef] = (acc[p.clef] || 0) + 1;
			return acc;
		}, {});
		// 必须先补 0：某谱号一票都没有时是 undefined，
		// `27 > undefined` 恒为 false，会把纯低音组误判成高音谱号
		const bassVotes = clefVotes.bass || 0;
		const trebleVotes = clefVotes.treble || 0;
		groupClef = bassVotes > trebleVotes ? "bass" : "treble";
	}

	// 候选项跟音池里真实出现的音名走：有升号才给 12 个音名，纯白键组只给 7 个
	const hasAccidental = pool.some((p) => String(p.name).indexOf("#") !== -1);
	return {
		groupName: group.name,
		clef: groupClef,
		clefLabel: clefName(groupClef),
		octave: notes[0] ? notes[0].octave : 4,
		pool,
		keySignature: null,
		choices: hasAccidental ? ALL_NAMES : WHITE.slice(),
	};
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			difficulties: ["初级", "中级", "高级"],
			svgs: APP_SVGS,
			difficulty: 0,
			// 难度分段：轻量拖拽高亮（跟手 + 吸附，不做复杂动画）
			levelDragging: false,
			levelDragIndex: 0,
			levelDragX: 0,
		};
	},
	mounted() {
		this.$nextTick(() => this.measureLevelTabs());
	},
	computed: {
		// 难度切换即换分组列表，和参考截图一致
		sections() {
			return LEVEL_SECTIONS[this.difficulty] || [];
		},
		levelBarStyle() {
			return {
				transform: `translateX(${this.levelDragX}px) scale(${
					this.levelDragging ? 1.06 : 1
				})`,
			};
		},
	},
	methods: {
		measureLevelTabs() {
			// App 端逻辑层无 DOM，分段控件几何按布局解析计算：
			// 控件占满内容区（页面左右边距 5.14vw），内衬 0.8vw，三项等分、间隙 0.8vw
			// → 每项宽 (100 - 2×5.14 - 2×0.8 - 2×0.8)/3 = 28.84vw，步距 29.64vw
			let step = 0;
			try {
				const w = uni.getSystemInfoSync().windowWidth || 375;
				const gap = (w * 0.8) / 100;
				const tabW = (w * (100 - 2 * 5.14 - 2 * 0.8 - 2 * 0.8)) / 100 / 3;
				step = tabW + gap;
			} catch (e) {}
			// H5 端用 DOM 实测校准一次（量得到就用实测值）
			try {
				if (typeof document !== "undefined") {
					const tabs = document.querySelectorAll(".difficulty-tab");
					if (tabs.length >= 2 && tabs[1].offsetLeft > tabs[0].offsetLeft) {
						step = tabs[1].offsetLeft - tabs[0].offsetLeft;
					}
				}
			} catch (e) {}
			if (step > 0) this._levelStep = step;
			this.levelDragX = this.difficulty * (this._levelStep || 0);
		},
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
		setDifficulty(index) {
			if (index === this.difficulty) return;
			this.difficulty = index;
			this.levelDragIndex = index;
			this.levelDragX = index * (this._levelStep || 0);
			this.vibrate(10);
		},
		// 难度分段拖拽：高亮条跟手，跨项轻震动，松手吸附到最近一项
		onLevelDragStart(e) {
			if (!e.touches || !e.touches.length) return;
			this.measureLevelTabs();
			this._levelStartX = e.touches[0].clientX;
			this._levelStartXPos = this.difficulty * this._levelStep;
			this.levelDragIndex = this.difficulty;
			this.levelDragging = true;
			this._levelMoved = false;
		},
		onLevelDragMove(e) {
			if (!this.levelDragging || !e.touches || !e.touches.length) return;
			const dx = e.touches[0].clientX - this._levelStartX;
			if (Math.abs(dx) > 2) this._levelMoved = true;
			const step = this._levelStep || 1;
			const max = step * (this.difficulties.length - 1);
			// 限制在首末两项内，高亮条不越出分段控件
			const x = Math.max(0, Math.min(max, this._levelStartXPos + dx));
			this.levelDragX = x;
			const index = Math.max(
				0,
				Math.min(this.difficulties.length - 1, Math.round(x / step)),
			);
			if (index !== this.levelDragIndex) {
				this.levelDragIndex = index;
				this.vibrate(6);
			}
		},
		onLevelDragEnd() {
			if (!this.levelDragging) return;
			this.levelDragging = false;
			this.levelDragX = this.levelDragIndex * (this._levelStep || 0);
			// 拖拽结束后浏览器可能补一个 click，短时间内吞掉即可，
			// 不用布尔量，否则没有补 click 时会误吞下一次真实点击
			this._levelSuppressUntil = this._levelMoved ? Date.now() + 350 : 0;
			this.difficulty = this.levelDragIndex;
		},
		onLevelTap(index) {
			if (Date.now() < (this._levelSuppressUntil || 0)) return;
			this.setDifficulty(index);
		},
		// 点钢琴条：换算成琴键 → 落到包含它的分组（区间重叠时取音域最窄的）
		openGroup(group) {
			this.vibrate();
			uni.navigateTo({
				url: `/pages/note-practice/note-practice?group=${group.id}&level=${this.difficulty}`,
				fail: () => {
					uni.showToast({ title: "跳转失败，请重新运行项目", icon: "none" });
				},
			});
		},
	},
};
