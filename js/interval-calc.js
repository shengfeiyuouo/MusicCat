// 音程计算器：选两个音（音名 + 八度组），算音程类型 / 音程数 / 半音数
// 纯函数可独立测试，页面逻辑不碰 DOM / 音频。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { groupPitchLabel } from "./notation.js";

const LETTER_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LETTER_INDEX = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const CN_DIGIT = "零一二三四五六七八九";

// 解析音名：既认项目规范的「前缀」写法（#F / bB），也容错后缀（F# / Bb）。
// 返回音名首字母与升降值，字母非法时回退到 C，保证绝不产生 NaN。
function parsePitch(value) {
	const s = String(value == null ? "" : value).trim();
	let alter = 0;
	let body = s;
	let m = s.match(/^([#b])\s*([A-Ga-g])/);
	if (m) {
		alter = m[1] === "#" ? 1 : -1;
		body = m[2];
	} else {
		m = s.match(/^([A-Ga-g])\s*([#b])/);
		if (m) {
			alter = m[2] === "#" ? 1 : -1;
			body = m[1];
		}
	}
	const letter = body.charAt(0).toUpperCase();
	return { letter: LETTER_INDEX[letter] != null ? letter : "C", alter };
}

// 质量名称：常用值走表，越界值按「倍增/倍减 / N重增/N重减」拼，避免出现「增3」「增-1」。
function qualityOf(diff, perfect) {
	if (diff === 0) return perfect ? "纯" : "大";
	if (!perfect) {
		if (diff === -1) return "小";
		if (diff === -2) return "减";
	}
	const n = Math.abs(diff);
	const word = diff > 0 ? "增" : "减";
	if (n === 1) return word;
	if (n === 2) return `倍${word}`;
	return `${CN_DIGIT[n] || n}重${word}`;
}

function cnNumber(n) {
	if (n < 10) return CN_DIGIT[n];
	const tens = Math.floor(n / 10);
	const ones = n % 10;
	return (tens === 1 ? "十" : CN_DIGIT[tens] + "十") + (ones ? CN_DIGIT[ones] : "");
}

function degreeOf(generic) {
	if (generic >= 1 && generic <= 15) return DEGREE_NAMES[generic - 1];
	if (generic > 15) return `${cnNumber(generic)}度`;
	return `${generic}度`;
}

const DEGREE_NAMES = [
	"一度",
	"二度",
	"三度",
	"四度",
	"五度",
	"六度",
	"七度",
	"八度",
	"九度",
	"十度",
	"十一度",
	"十二度",
	"十三度",
	"十四度",
	"十五度",
];

export const NOTE_OPTIONS = [
	{ id: "C", label: "C (Do)" },
	{ id: "D", label: "D (Re)" },
	{ id: "E", label: "E (Mi)" },
	{ id: "F", label: "F (Fa)" },
	{ id: "G", label: "G (Sol)" },
	{ id: "A", label: "A (La)" },
	{ id: "B", label: "B (Si)" },
];

// 八度组：大字一组(1) ~ 小字五组(8)。标签保持简短，避免在选择框里被截断；
// 中央 C 的说明放在介绍文案里。
export const OCTAVE_OPTIONS = [
	{ id: 1, label: "大字一组" },
	{ id: 2, label: "大字组" },
	{ id: 3, label: "小字组" },
	{ id: 4, label: "小字一组" },
	{ id: 5, label: "小字二组" },
	{ id: 6, label: "小字三组" },
	{ id: 7, label: "小字四组" },
	{ id: 8, label: "小字五组" },
];

export function midiOf(letter, octave) {
	const p = parsePitch(letter);
	const oct = Number(octave);
	const safeOct = Number.isFinite(oct) ? oct : 4;
	return (safeOct + 1) * 12 + LETTER_SEMI[p.letter] + p.alter;
}

/** 计算音程：返回 null 表示无法计算 */
export function calcInterval(a, b) {
	if (!a || !b) return null;
	const pa = parsePitch(a.letter);
	const pb = parsePitch(b.letter);
	const oa = Number(a.octave);
	const ob = Number(b.octave);
	if (!Number.isFinite(oa) || !Number.isFinite(ob)) return null;
	// 度数只看字母（音名）在音阶中的序号，与升降号无关
	const g1 = oa * 7 + LETTER_INDEX[pa.letter];
	const g2 = ob * 7 + LETTER_INDEX[pb.letter];
	const generic = Math.abs(g2 - g1) + 1;
	const midiA = (oa + 1) * 12 + LETTER_SEMI[pa.letter] + pa.alter;
	const midiB = (ob + 1) * 12 + LETTER_SEMI[pb.letter] + pb.alter;
	const semis = Math.abs(midiB - midiA);
	// 该度数「天然」应占的半音数：大三度=4、纯五度=7 …
	const expected = [0, 2, 4, 5, 7, 9, 11][(generic - 1) % 7] + 12 * Math.floor((generic - 1) / 7);
	const diff = semis - expected;
	const mod7 = generic % 7;
	// 同度/四度/五度/八度（及复音程）为纯系；二/三/六/七度为大小系
	const perfect = mod7 === 1 || mod7 === 4 || mod7 === 5;
	const quality = qualityOf(diff, perfect);
	const degree = degreeOf(generic);
	return {
		type: quality + degree,
		degree,
		semitones: semis,
		generic,
		direction: midiB === midiA ? "同音" : midiB > midiA ? "上行" : "下行",
		fromLabel: groupLabel(a),
		toLabel: groupLabel(b),
		fromMidi: midiA,
		toMidi: midiB,
	};
}

function groupLabel(note) {
	// 音组记法（小字一组 c¹ / 大字组 C / 大字二组 A²），与练习页答案写法一致
	return groupPitchLabel(note.letter, note.octave);
}

export const EXAMPLES = [
	{ name: "大三度", from: { letter: "C", octave: 4 }, to: { letter: "E", octave: 4 } },
	{ name: "纯五度", from: { letter: "C", octave: 4 }, to: { letter: "G", octave: 4 } },
	{ name: "纯八度", from: { letter: "C", octave: 4 }, to: { letter: "C", octave: 5 } },
	{ name: "小二度", from: { letter: "E", octave: 4 }, to: { letter: "F", octave: 4 } },
	{ name: "大六度", from: { letter: "C", octave: 4 }, to: { letter: "A", octave: 4 } },
	{ name: "小七度", from: { letter: "A", octave: 3 }, to: { letter: "G", octave: 4 } },
];

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,			noteOptions: NOTE_OPTIONS,
			octaveOptions: OCTAVE_OPTIONS,
			// 八度选择器的显示数组（uni picker 只认字符串数组）
			octaveLabels: OCTAVE_OPTIONS.map((o) => o.label),
			noteLabels: NOTE_OPTIONS.map((o) => o.label),
			first: { letter: "C", octave: 4 },
			second: { letter: "G", octave: 4 },
			result: null,
			examples: EXAMPLES,
		};
	},
	methods: {
		vibrate(ms = 8) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate)
					navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		goBack() {
			this.vibrate();
			uni.navigateBack({
				fail: () => {
					uni.reLaunch({ url: "/pages/index/index" });
				},
			});
		},
		onPickNote(which, e) {
			const idx = Number((e.detail && e.detail.value) || 0);
			const opt = NOTE_OPTIONS[idx];
			if (!opt) return;
			if (which === "first") this.first = { ...this.first, letter: opt.id };
			else this.second = { ...this.second, letter: opt.id };
			this.vibrate(8);
			this.result = null;
		},
		onPickOctave(which, e) {
			const idx = Number((e.detail && e.detail.value) || 0);
			const opt = OCTAVE_OPTIONS[idx];
			if (!opt) return;
			if (which === "first") this.first = { ...this.first, octave: opt.id };
			else this.second = { ...this.second, octave: opt.id };
			this.vibrate(8);
			this.result = null;
		},
		swap() {
			this.vibrate(10);
			const a = { ...this.first };
			this.first = { ...this.second };
			this.second = a;
			this.result = null;
		},
		calc() {
			this.vibrate(12);
			this.result = calcInterval(this.first, this.second);
		},
		applyExample(ex) {
			this.vibrate(8);
			this.first = { ...ex.from };
			this.second = { ...ex.to };
			this.result = calcInterval(this.first, this.second);
		},
		// 示例的音名标签（小字一组 c¹ / 大字组 C），与练习页音组写法一致
		exLabel(ex) {
			return (
				groupPitchLabel(ex.from.letter, ex.from.octave) +
				" → " +
				groupPitchLabel(ex.to.letter, ex.to.octave)
			);
		},
	},
	computed: {
		firstNoteIndex() {
			const idx = this.noteOptions.findIndex((o) => o.id === this.first.letter);
			return idx < 0 ? 0 : idx;
		},
		secondNoteIndex() {
			const idx = this.noteOptions.findIndex((o) => o.id === this.second.letter);
			return idx < 0 ? 0 : idx;
		},
		firstOctaveIndex() {
			const idx = this.octaveOptions.findIndex((o) => o.id === this.first.octave);
			return idx < 0 ? 0 : idx;
		},
		secondOctaveIndex() {
			const idx = this.octaveOptions.findIndex((o) => o.id === this.second.octave);
			return idx < 0 ? 0 : idx;
		},
		firstLetterLabel() {
			return this.noteLabels[this.firstNoteIndex];
		},
		secondLetterLabel() {
			return this.noteLabels[this.secondNoteIndex];
		},
		firstOctaveLabel() {
			return this.octaveLabels[this.firstOctaveIndex] || "";
		},
		secondOctaveLabel() {
			return this.octaveLabels[this.secondOctaveIndex] || "";
		},
	},
};
