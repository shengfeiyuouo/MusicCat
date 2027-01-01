// ============================================================
// 自定义练习 / 错题本 / 练习结果 的公共数据层
// ------------------------------------------------------------
// 这里只放纯数据与本地存储读写，不碰 DOM / VexFlow，方便单测。
//
// 关键约定（与既有练习页保持一致）：
//   name     内部判题音名，一律用【后缀升号】体系（F# / A#），键盘与 toMidi 都认这个
//   display  乐理写法，变音记号在字母之前（#F / bB），答案文字与错题本列表用它
//   octave   真实八度（SPN），键盘定位、发声、判题都用它
//   key      谱面位置（VexFlow key），降号音必须按理论字母写（bB → b 线）
//   accidental 需要额外画的临时记号（"#" / "b" / ""），调号已表达的不重复画
// ============================================================
import { bestNotationForNote, pitchLabel, LEDGER_PLAIN_MAX } from "./notation.js";

export const CUSTOM_KEY = "mb_custom_config";
export const WRONG_KEY = "mb_wrong_notes";
export const QUEUE_KEY = "mb_wrong_queue";
export const REVIEW_KEY = "mb_wrong_review";
export const RESULT_KEY = "mb_last_result";
export const RECORD_KEY = "mb_result_records";

// ---------- 可选项 ----------
export const STAFFS = [
	{ id: "treble", label: "高音谱表", clef: "treble" },
	{ id: "bass", label: "低音谱表", clef: "bass" },
	{ id: "grand", label: "大谱表", clef: "auto" },
];

export const AREAS = [
	{ id: "low", label: "大字组 - 小字组", from: 2, to: 3 },
	{ id: "small", label: "小字组 - 小字二组", from: 3, to: 5 },
	{ id: "mid", label: "小字一组 - 小字三组", from: 4, to: 6 },
	{ id: "full", label: "大字二组 - 小字五组", from: 0, to: 8 },
];

export const KEYSIGS = [
	{ id: "C", label: "C大调", tag: "无升降号" },
	{ id: "G", label: "G大调", tag: "1个升号" },
	{ id: "D", label: "D大调", tag: "2个升号" },
	{ id: "A", label: "A大调", tag: "3个升号" },
	{ id: "F", label: "F大调", tag: "1个降号" },
	{ id: "Bb", label: "降B大调", tag: "2个降号" },
];

export const ACCIDENTALS = [
	{ id: "none", label: "无升降" },
	{ id: "sharp", label: "升号" },
	{ id: "flat", label: "降号" },
];

// 调号里每个字母被升降的规则（只在谱表内生效，跟着调走）
const KEY_ALTER = {
	C: {},
	G: { F: "#" },
	D: { F: "#", C: "#" },
	A: { F: "#", C: "#", G: "#" },
	F: { B: "b" },
	Bb: { B: "b", E: "b" },
};

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const LETTER_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 12 个半音的内部音名（判题/键盘只认升号体系）
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
// 黑键的两种拼写：升号写法 / 降号写法。字母是"理论字母"，决定画在线上还是间里。
const SHARP_EXTRA = [
	{ letter: "C", acc: "#" },
	{ letter: "D", acc: "#" },
	{ letter: "F", acc: "#" },
	{ letter: "G", acc: "#" },
	{ letter: "A", acc: "#" },
];
const FLAT_EXTRA = [
	{ letter: "D", acc: "b" },
	{ letter: "E", acc: "b" },
	{ letter: "G", acc: "b" },
	{ letter: "A", acc: "b" },
	{ letter: "B", acc: "b" },
];

// ---------- 默认配置（与参考素材一致） ----------
export const DEFAULT_SETTINGS = {
	shuffle: true, // 随机顺序
	showName: true, // 显示音符名称
	sound: true, // 播放声音
	autoScroll: false, // 自动滚动
	colorMark: false, // 音符颜色标记
	multi: false, // 多音练习：开后一题显示 2~3 个音，依次弹出集齐判题
};

export function defaultConfig() {
	return {
		staff: "treble",
		area: "small",
		keySig: "C",
		accidental: "none",
		count: 30,
		settings: { ...DEFAULT_SETTINGS },
	};
}

/** 补齐字段，防止旧版本残缺配置把页面跑崩 */
export function normalizeConfig(input) {
	const base = defaultConfig();
	const cfg = input && typeof input === "object" ? input : {};
	const out = {
		...base,
		...cfg,
		settings: { ...base.settings, ...(cfg.settings && typeof cfg.settings === "object" ? cfg.settings : {}) },
	};
	if (!STAFFS.some((s) => s.id === out.staff)) out.staff = base.staff;
	if (!AREAS.some((a) => a.id === out.area)) out.area = base.area;
	if (!KEYSIGS.some((k) => k.id === out.keySig)) out.keySig = base.keySig;
	if (!ACCIDENTALS.some((a) => a.id === out.accidental)) out.accidental = base.accidental;
	out.count = Math.max(5, Math.min(100, Number(out.count) || base.count));
	return out;
}

export function loadCustomConfig() {
	try {
		const raw = uni.getStorageSync(CUSTOM_KEY);
		return normalizeConfig(raw);
	} catch (e) {
		return defaultConfig();
	}
}

export function saveCustomConfig(cfg) {
	try {
		uni.setStorageSync(CUSTOM_KEY, normalizeConfig(cfg));
	} catch (e) {}
}

export function configSummary(cfg) {
	const c = normalizeConfig(cfg);
	const staff = STAFFS.find((s) => s.id === c.staff);
	const area = AREAS.find((a) => a.id === c.area);
	const key = KEYSIGS.find((k) => k.id === c.keySig);
	return {
		staff: staff ? staff.label : "",
		area: area ? area.label : "",
		keySig: key ? key.label : "",
		accidental: (ACCIDENTALS.find((a) => a.id === c.accidental) || ACCIDENTALS[0]).label,
	};
}

// ---------- 音池构造 ----------
function octaveLetters(oct) {
	if (oct === 0) return ["A", "B"];
	if (oct === 8) return ["C"];
	return LETTERS;
}

/**
 * 造一个音池项。
 * @param {string} letter 理论字母（决定谱面位置）
 * @param {string} acc    拼写用的变音记号 ""/"#"/"b"
 * @param {number} octave 真实八度
 * @param {string} keyId  调号 id
 * @param {string} staff  treble/bass/grand
 */
function makeNote(letter, acc, octave, keyId, staff) {
	const sigAcc = (KEY_ALTER[keyId] || {})[letter] || "";
	// 调号已经把这个字母升/降了，再画一个相反的升降号在乐理上是"还原再变化"，
	// 需要叠两个记号，谱面既挤又容易读错，这里直接跳过这个拼写。
	if (sigAcc && sigAcc !== acc) return null;

	const sign = acc === "#" ? 1 : acc === "b" ? -1 : 0;
	const midi = (Number(octave) + 1) * 12 + LETTER_SEMI[letter] + sign;
	// 88 键之外没有可弹的键：大字二组的 A 以下、小字五组 C 以上直接不生成，
	// 否则会出现"题目画出来却按不到"的死题。
	if (midi < 21 || midi > 108) return null;
	const name = SHARP_NAMES[((midi % 12) + 12) % 12];
	const display = acc ? `${acc}${letter}` : letter;
	// 谱面位置：升号音带 # 交给引擎，降号音按理论字母写（bB 落在 B 线）
	const notationName = acc === "b" ? letter : `${letter}${acc}`;
	const nota = bestNotationForNote(
		notationName,
		octave,
		staff === "grand" ? {} : { clef: staff },
	);
	// 指定谱表时，如果这个音在所选谱号下要画 6 条以上加线（8va/8vb 也救不回来），
	// 说明它根本不属于这张谱表，直接不收进池子——总比画出一串读不懂的加线好。
	if (staff !== "grand" && nota.ledger > LEDGER_PLAIN_MAX) return null;
	// 调号已经把升降写清楚了，就不再重复画临时记号
	const explicit = acc && acc !== sigAcc ? acc : "";

	return {
		name,
		display: pitchLabel(display),
		octave: Number(octave),
		midi,
		key: nota.key,
		clef: nota.clef,
		shift: nota.octaveShift,
		ledger: nota.ledger,
		explicitAccidental: !!explicit,
		accidental: explicit,
	};
}

/**
 * 按「谱表 + 音符区域 + 调号 + 变音记号」生成练习音池。
 * 调号音阶始终在池里；变音记号决定是否补充黑键、以及黑键用升号还是降号拼写。
 */
export function buildCustomPool(config) {
	const cfg = normalizeConfig(config);
	const area = AREAS.find((a) => a.id === cfg.area) || AREAS[1];
	const staff = cfg.staff;
	const pool = [];
	const seen = {};

	const push = (item) => {
		if (!item) return;
		const id = `${item.name}_${item.octave}`;
		if (seen[id]) return;
		seen[id] = true;
		pool.push(item);
	};

	for (let oct = area.from; oct <= area.to; oct++) {
		octaveLetters(oct).forEach((letter) => {
			const sig = (KEY_ALTER[cfg.keySig] || {})[letter] || "";
			push(makeNote(letter, sig, oct, cfg.keySig, staff));
		});
		if (cfg.accidental !== "none") {
			const extras = cfg.accidental === "sharp" ? SHARP_EXTRA : FLAT_EXTRA;
			extras.forEach((x) => push(makeNote(x.letter, x.acc, oct, cfg.keySig, staff)));
		}
	}

	// 顺序练习时按音高从低到高走，听起来像音阶
	pool.sort((a, b) => a.midi - b.midi);

	const staffDef = STAFFS.find((s) => s.id === staff) || STAFFS[0];
	const areaDef = AREAS.find((a) => a.id === cfg.area) || AREAS[1];
	return {
		groupName: "自定义练习",
		clef: staffDef.clef === "auto" ? "treble" : staffDef.clef,
		clefLabel: staffDef.clef === "auto" ? "大谱表" : staffDef.clef === "bass" ? "低音谱号" : "高音谱号",
		octave: areaDef.from,
		pool,
		// 调号只在非 C 大调时画到谱头
		keySignature: cfg.keySig === "C" ? null : cfg.keySig,
		choices: [],
		staffLabel: staffDef.label,
		areaLabel: areaDef.label,
	};
}

/** 错题记录 → 可直接练习的音池（谱号按真实音高自动选，保证画得下） */
export function buildWrongPool(records) {
	const pool = [];
	const seen = {};
	(Array.isArray(records) ? records : []).forEach((rec) => {
		const display = rec.display || pitchLabel(rec.name);
		const acc = /^[#b]/.test(display) ? display.charAt(0) : "";
		const letter = display.replace(/^[#b]/, "").toUpperCase();
		if (!letter || LETTER_SEMI[letter] == null) return;
		const item = makeNote(letter, acc, Number(rec.octave), "C", "grand");
		if (!item) return;
		const id = `${item.name}_${item.octave}`;
		if (seen[id]) return;
		seen[id] = true;
		pool.push(item);
	});
	pool.sort((a, b) => a.midi - b.midi);
	return {
		groupName: "错题本练习",
		clef: "treble",
		clefLabel: "高音谱号",
		octave: pool.length ? pool[0].octave : 4,
		pool,
		keySignature: null,
		choices: [],
	};
}

// ---------- 错题本存储 ----------
export function loadWrongNotes() {
	try {
		const raw = uni.getStorageSync(WRONG_KEY);
		if (!Array.isArray(raw)) return [];
		return raw
			.filter((w) => w && w.name)
			.map((w) => ({
				key: w.key || `${w.name}_${w.octave}`,
				name: w.name,
				display: w.display || pitchLabel(w.name),
				octave: Number(w.octave),
				wrongCount: Number(w.wrongCount) || 1,
				firstWrong: Number(w.firstWrong) || 0,
				lastWrong: Number(w.lastWrong) || 0,
				picked: w.picked || "",
			}))
			.sort((a, b) => b.lastWrong - a.lastWrong);
	} catch (e) {
		return [];
	}
}

export function saveWrongNotes(list) {
	try {
		uni.setStorageSync(WRONG_KEY, Array.isArray(list) ? list : []);
	} catch (e) {}
}

/** 答错时把"正确答案"记进错题本（同一个音累加次数） */
export function recordWrongNote(note, pickedLabel) {
	if (!note || !note.name) return;
	const list = loadWrongNotes();
	const display = note.display || pitchLabel(note.name);
	const key = `${note.name}_${note.octave}`;
	const now = Date.now();
	const found = list.find((w) => w.key === key);
	if (found) {
		found.wrongCount += 1;
		found.lastWrong = now;
		if (pickedLabel) found.picked = pickedLabel;
	} else {
		list.push({
			key,
			name: note.name,
			display,
			octave: Number(note.octave),
			wrongCount: 1,
			firstWrong: now,
			lastWrong: now,
			picked: pickedLabel || "",
		});
	}
	saveWrongNotes(list);
}

export function removeWrongNote(key) {
	const list = loadWrongNotes().filter((w) => w.key !== key);
	saveWrongNotes(list);
	return list;
}

export function clearWrongNotes() {
	saveWrongNotes([]);
}

/** 错题本顶部三个数字：总错题数 / 本周新增 / 正确率 */
export function wrongBookStats(list) {
	const notes = Array.isArray(list) ? list : [];
	const weekAgo = Date.now() - 7 * 86400000;
	const total = notes.reduce((sum, w) => sum + (Number(w.wrongCount) || 0), 0);
	const fresh = notes.filter((w) => (Number(w.firstWrong) || 0) >= weekAgo).length;
	let accuracy = 0;
	try {
		const raw = uni.getStorageSync("mb_practice_stats");
		if (raw && Number(raw.total) > 0) {
			accuracy = Math.round((Number(raw.correct) / Number(raw.total)) * 100);
		}
	} catch (e) {}
	return { total, fresh, accuracy, notes: notes.length };
}

/** 错题本标签：无升降 / 升号 / 降号 */
export function accidentalLabel(record) {
	const display = record && record.display ? record.display : "";
	if (display.charAt(0) === "#") return "升号";
	if (display.charAt(0) === "b") return "降号";
	return "无升降";
}

export function formatDate(ts) {
	const d = ts ? new Date(Number(ts)) : new Date();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${d.getFullYear()}-${m}-${day}`;
}

// ---------- 练习队列 / 复习选择 ----------
export function saveWrongQueue(queue) {
	try {
		uni.setStorageSync(QUEUE_KEY, {
			notes: Array.isArray(queue.notes) ? queue.notes : [],
			reps: Math.max(1, Number(queue.reps) || 1),
			settings: { ...DEFAULT_SETTINGS, ...(queue.settings || {}) },
		});
	} catch (e) {}
}

export function loadWrongQueue() {
	try {
		const raw = uni.getStorageSync(QUEUE_KEY);
		if (!raw || typeof raw !== "object") return null;
		return {
			notes: Array.isArray(raw.notes) ? raw.notes : [],
			reps: Math.max(1, Number(raw.reps) || 1),
			settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
		};
	} catch (e) {
		return null;
	}
}

export function saveReviewNotes(keys) {
	try {
		uni.setStorageSync(REVIEW_KEY, Array.isArray(keys) ? keys : []);
	} catch (e) {}
}

export function loadReviewNotes() {
	try {
		const raw = uni.getStorageSync(REVIEW_KEY);
		return Array.isArray(raw) ? raw : [];
	} catch (e) {
		return [];
	}
}

// ---------- 练习结果 ----------
/** 星级：95% 以上 5 星，之后每降 10% 少一星（最低 1 星） */
export function starsOf(accuracy) {
	const acc = Math.max(0, Math.min(100, Number(accuracy) || 0));
	if (acc >= 95) return 5;
	if (acc >= 85) return 4;
	if (acc >= 70) return 3;
	if (acc >= 50) return 2;
	return 1;
}

/** 得分：每答对一题 5 分，星级奖励 10 分/星 */
export function pointsOf(correct, stars) {
	return Math.max(0, Number(correct) || 0) * 5 + (Number(stars) || 0) * 10;
}

export function saveResult(result) {
	try {
		uni.setStorageSync(RESULT_KEY, result);
	} catch (e) {}
	// 本机成绩表：只留最近 20 次，按用时排序就是"本机排行榜"
	try {
		const raw = uni.getStorageSync(RECORD_KEY);
		const list = Array.isArray(raw) ? raw : [];
		list.push({
			time: Number(result.elapsed) || 0,
			accuracy: Number(result.accuracy) || 0,
			count: Number(result.total) || 0,
			date: Number(result.timestamp) || Date.now(),
			title: result.title || "单音练习",
		});
		uni.setStorageSync(RECORD_KEY, list.slice(-20));
	} catch (e) {}
}

export function loadResult() {
	try {
		const raw = uni.getStorageSync(RESULT_KEY);
		return raw && typeof raw === "object" ? raw : null;
	} catch (e) {
		return null;
	}
}

export function loadRecords() {
	try {
		const raw = uni.getStorageSync(RECORD_KEY);
		if (!Array.isArray(raw)) return [];
		return raw
			.filter((r) => r && typeof r === "object")
			.map((r) => ({
				time: Number(r.time) || 0,
				accuracy: Number(r.accuracy) || 0,
				count: Number(r.count) || 0,
				date: Number(r.date) || 0,
				title: r.title || "单音练习",
			}))
			.sort((a, b) => a.time - b.time);
	} catch (e) {
		return [];
	}
}

export function formatSeconds(value) {
	const v = Math.max(0, Number(value) || 0);
	return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
}
