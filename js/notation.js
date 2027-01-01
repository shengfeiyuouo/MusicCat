// ============================================================
// 五线谱智能记谱引擎（纯函数，无 DOM / 无 VexFlow 依赖）
// ------------------------------------------------------------
// 目标：按真实音高决定"画在哪条线/间、用哪个谱号、加几条线、要不要 8va"，
// 让谱面符合钢琴识谱习惯，而不是把音符机械压到某个固定八度。
//
// 关键概念：
//   - 真实音高用科学音高记法 (SPN)：C4 = 中央 C，A4 = 440Hz。
//   - 五线谱垂直位置用 "diatonic step"：以 C0 为 0，每个自然音相邻 +1。
//        step = octave * 7 + letterIndex(C=0,D=1,E=2,F=3,G=4,A=5,B=6)
//     升降号不改变 step（只改音高，不改线/间），因此 C#4 与 C4 同 step。
//   - 具体谱号下，"多少条加线"由 step 与谱号参考线的相对距离决定。
// ============================================================

export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const LETTER_INDEX = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

// 半音偏移（升号），用于 MIDI 计算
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

// ---------- 音高基础换算 ----------

/** 取音名的字母部分（去掉升号） */
export function letterOf(name) {
	return (name || "C").replace("#", "").toUpperCase();
}

/** 是否升号音 */
export function isSharp(name) {
	return (name || "").indexOf("#") !== -1;
}

/** 音名+八度 → diatonic step（与谱号无关） */
export function diatonicStep(name, octave) {
	const li = LETTER_INDEX[letterOf(name)];
	return Number(octave) * 7 + li;
}

/** 音名+八度 → MIDI 音高编号 */
export function toMidi(name, octave) {
	const semi = SEMITONE[name] != null ? SEMITONE[name] : SEMITONE[letterOf(name)] || 0;
	return (Number(octave) + 1) * 12 + semi;
}

/** MIDI → 频率（A4=440） */
export function midiToFreq(midi) {
	return 440 * Math.pow(2, (midi - 69) / 12);
}

/** diatonic step → 音名+八度（不带升降号） */
export function stepToName(step) {
	const octave = Math.floor(step / 7);
	const li = ((step % 7) + 7) % 7;
	return { name: LETTERS[li], octave };
}

// ---------- 谱号与五线谱几何 ----------
// 每个谱号的五条线中，"最下一条线"和"最上一条线"的 diatonic step。
//   高音谱号(Treble)：最下一条线 = E4 (step 30)，最上 = F5 (step 38)
//   低音谱号(Bass)  ：最下一条线 = G2 (step 18)，最上 = A3 (step 26)
export const CLEF_GEO = {
	treble: { bottomLine: 30, topLine: 38, midLine: 34 },
	bass: { bottomLine: 18, topLine: 26, midLine: 22 },
};

/**
 * 计算某 step 在某谱号下需要的加线数量。
 * 五线谱内部（含上下第一条加线内）为 0；每向外 2 个 step 增一条加线。
 * 加线只出现在"线"位置（step 与谱线同奇偶），间隔位置（间）不需要额外加线。
 */
export function ledgerCount(step, clef) {
	const geo = CLEF_GEO[clef] || CLEF_GEO.treble;
	const { bottomLine, topLine } = geo;
	if (step < bottomLine) {
		// 下方：distance=1 是谱表正下方"间"（无加线）；distance=2 是第 1 条加线
		const distance = bottomLine - step;
		return Math.max(0, Math.floor(distance / 2));
	}
	if (step > topLine) {
		const distance = step - topLine;
		return Math.max(0, Math.floor(distance / 2));
	}
	return 0;
}

/**
 * 某 step 在某谱号下的"线/间位置类型"（用于视觉，不影响音高判断）：
 * 0 = 在线上，1 = 在间里。五线谱内 step 与 bottomLine 同奇偶即在线上。
 */
export function isOnLine(step, clef) {
	const geo = CLEF_GEO[clef] || CLEF_GEO.treble;
	return (step - geo.bottomLine) % 2 === 0;
}

// ---------- 八度记号 ----------
// 8va  : 实际音高比谱面高一个八度 → 谱面按低八度记，标注 8va
// 8vb  : 实际音高比谱面低一个八度 → 谱面按高八度记，标注 8vb
// 只用"升八度/降八度"这一档：15ma/15mb 在钢琴谱里极少见，且会把两个八度压进
// 同一个谱面位置，学生容易读错，因此不再使用（用户明确要求）。
export const OCTAVE_SHIFTS = [
	{ id: "none", label: "", delta: 0, cost: 0 }, // 无八度记号
	{ id: "8va", label: "8va", delta: 1, cost: 6 }, // 谱面下移 1 个八度
	{ id: "8vb", label: "8vb", delta: -1, cost: 6 },
];

// 加线容忍度：0~5 条加线都属于钢琴谱的正常写法（中央 C 两侧各两个八度全靠加线），
// 直接用原谱表记，绝不加八度记号。只有 6 条以上、真的"写不下"时才启用 8va/8vb。
// 这条线决定了 8va 只出现在钢琴最左端（A0-B0）与最右端（D7 以上）：
//   小字三组 C6-B6 最多 5 条 → 不用 8va；小字四组 C7-B7 要 8 条 → 必须用。
export const LEDGER_PLAIN_MAX = 5;

/**
 * 对"真实 step"尝试某个八度记号，返回谱面实际绘制 step。
 * delta>0 表示标注 8va（谱面比真实低一个八度）。
 */
function shiftedStep(realStep, shift) {
	return realStep - shift.delta * 7;
}

// ---------- 选谱号：无八度记号时，两谱号中加线最少者 ----------
// 平手时按音区偏好：中央 C 及以上偏 treble，以下偏 bass。
// 返回 { clef, ledger }
function bestClefPlain(realStep, midi) {
	const t = ledgerCount(realStep, "treble");
	const b = ledgerCount(realStep, "bass");
	if (t < b) return { clef: "treble", ledger: t };
	if (b < t) return { clef: "bass", ledger: b };
	// 平手
	return midi >= 60 ? { clef: "treble", ledger: t } : { clef: "bass", ledger: b };
}

// 在给定八度记号集合里，找某 step 的最优谱号
function bestWithShifts(realStep, midi, shifts) {
	let best = null;
	["treble", "bass"].forEach((clef) => {
		shifts.forEach((shift) => {
			const drawStep = shiftedStep(realStep, shift);
			const led = ledgerCount(drawStep, clef);
			if (!best || led < best.ledger) {
				best = { clef, shift, drawStep, ledger: led };
			}
		});
	});
	// 同加线时保留先出现的（treble / 小 delta 靠前），可接受
	return best;
}

// ---------- 单音最优化（分层决策，贴合真实记谱习惯） ----------
/**
 * 决策顺序：
 *   1. 两谱号都不加八度记号，取加线最少者。
 *   2. 加线 0~5 条（LEDGER_PLAIN_MAX）：直接采用，**不加八度记号**。
 *      钢琴谱本来就是这样写的，滥用 8va 反而让学生读不出音高。
 *   3. 加线 >=6 条：试 8va / 8vb，只要能把加线减少就采用（取最少的那组）。
 * 只有钢琴最左端 A0-B0 与最右端 D7-C8 会走到第 3 步。
 * 无论怎么移，drawStep + shift.delta*7 必须等于真实 step（音高一致）。
 */
export function bestNotationForNote(name, octave, opts = {}) {
	const realStep = diatonicStep(name, octave);
	const midi = toMidi(name, octave);

	// 自定义练习可以指定谱表（高音谱表 / 低音谱表）。
	// 指定后不再自动换谱号，只在加线过多时考虑 8va/8vb，保证按用户选的谱表来写。
	const forced = opts && (opts.clef === "treble" || opts.clef === "bass") ? opts.clef : null;

	let chosen = null;
	if (forced) {
		chosen = {
			clef: forced,
			shift: OCTAVE_SHIFTS[0],
			drawStep: realStep,
			ledger: ledgerCount(realStep, forced),
		};
		if (chosen.ledger > LEDGER_PLAIN_MAX) {
			// 逐档试该谱号下的 8va / 8vb，只取能把加线减少的那一档
			let bestForced = null;
			[OCTAVE_SHIFTS[1], OCTAVE_SHIFTS[2]].forEach((shift) => {
				const led = ledgerCount(shiftedStep(realStep, shift), forced);
				if (!bestForced || led < bestForced.ledger) {
					bestForced = { clef: forced, shift, drawStep: shiftedStep(realStep, shift), ledger: led };
				}
			});
			if (bestForced && bestForced.ledger < chosen.ledger) chosen = bestForced;
		}
	} else {
		const plain = bestClefPlain(realStep, midi);
		chosen = { clef: plain.clef, shift: OCTAVE_SHIFTS[0], drawStep: realStep, ledger: plain.ledger };

		if (chosen.ledger > LEDGER_PLAIN_MAX) {
			const one = bestWithShifts(realStep, midi, [OCTAVE_SHIFTS[1], OCTAVE_SHIFTS[2]]);
			// 只有八度记号确实减少了加线才用它，否则宁可老实写加线
			if (one && one.ledger < chosen.ledger) chosen = one;
		}
	}

	// 生成 VexFlow key：谱面八度 = 真实八度 - shift.delta
	const drawOctave = Number(octave) - chosen.shift.delta;
	const letter = letterOf(name);
	const vexName = isSharp(name) ? letter.toLowerCase() + "#" : letter.toLowerCase();
	const key = `${vexName}/${drawOctave}`;

	return {
		name,
		octave: Number(octave),
		realStep,
		clef: chosen.clef,
		octaveShift: chosen.shift,
		drawStep: chosen.drawStep,
		drawOctave,
		ledger: chosen.ledger,
		key,
	};
}

// ---------- 旋律最优化（整段统一谱号） ----------
/**
 * 为一段旋律（音符数组）选择整体谱号 + 统一的八度记号。
 * 策略：先固定一个八度记号候选，再在该候选下比较两种谱号的总加线成本，
 * 选总成本最低的组合。这样避免逐音切换谱号导致的跳动。
 * notes: [{ name, octave }]
 */
export function bestNotationForMelody(notes, opts = {}) {
	if (!notes || !notes.length) return null;
	const steps = notes.map((n) => diatonicStep(n.name, n.octave));
	const midis = notes.map((n) => toMidi(n.name, n.octave));
	const avgMidi = midis.reduce((a, b) => a + b, 0) / midis.length;

	// 辅助：给定谱号 + 八度记号，统计总加线、最大单音加线
	const evalCombo = (clef, shift) => {
		let totalLedger = 0;
		let maxLedger = 0;
		steps.forEach((rs) => {
			const led = ledgerCount(shiftedStep(rs, shift), clef);
			totalLedger += led;
			if (led > maxLedger) maxLedger = led;
		});
		return { clef, shift, totalLedger, maxLedger };
	};

	// 分层决策（与单音一致）：
	//   1. 不加八度记号，比较两谱号总加线（平手按 avgMidi 偏好）
	//   2. 若最大单音加线 <= LEDGER_PLAIN_MAX(5)，直接采用，不加八度记号
	//   3. 否则试 8va / 8vb，只有能把最大加线减少才用
	const plainCombo = () => {
		const t = evalCombo("treble", OCTAVE_SHIFTS[0]);
		const b = evalCombo("bass", OCTAVE_SHIFTS[0]);
		if (t.totalLedger < b.totalLedger) return t;
		if (b.totalLedger < t.totalLedger) return b;
		return avgMidi >= 60 ? t : b;
	};

	let best = plainCombo();
	if (best.maxLedger > LEDGER_PLAIN_MAX) {
		const oneT = evalCombo("treble", OCTAVE_SHIFTS[1]);
		const oneB = evalCombo("bass", OCTAVE_SHIFTS[2]);
		const one = oneT.maxLedger <= oneB.maxLedger ? oneT : oneB;
		if (one.maxLedger < best.maxLedger) best = one;
	}
	best.score = best.totalLedger * 10;

	// 统一套用所选谱号 + 八度记号
	const notesOut = notes.map((n) => {
		const rs = diatonicStep(n.name, n.octave);
		const ds = shiftedStep(rs, best.shift);
		const letter = letterOf(n.name);
		const vexName = isSharp(n.name) ? letter.toLowerCase() + "#" : letter.toLowerCase();
		const drawOctave = Number(n.octave) - best.shift.delta;
		return {
			name: n.name,
			octave: Number(n.octave),
			realStep: rs,
			drawStep: ds,
			drawOctave,
			ledger: ledgerCount(ds, best.clef),
			key: `${vexName}/${drawOctave}`,
		};
	});

	return {
		clef: best.clef,
		octaveShift: best.shift,
		totalLedger: best.totalLedger,
		score: best.score,
		notes: notesOut,
	};
}

/** 谱号中文名 */
export function clefLabel(clef) {
	return clef === "bass" ? "低音谱号" : "高音谱号";
}

// ---------- 音名显示：变音记号必须写在音名之前 ----------
// 乐理与和声学的通行写法是「记号 + 音级」，即 #C（升 C）、bB（降 B），
// 而不是 C#/Bb 这种把记号甩到字母后面的写法。
// 内部运算统一用升号体系（88 键只有升号键），显示时再转成规范写法。
const ENHARMONIC = {
	"#C": "bD",
	"#D": "bE",
	"#F": "bG",
	"#G": "bA",
	"#A": "bB",
	bD: "#C",
	bE: "#D",
	bG: "#F",
	bA: "#G",
	bB: "#A",
};

/** 内部音名 → 规范写法（#C / bB / C） */
export function pitchLabel(name) {
	const text = String(name == null ? "C" : name);
	const head = text.charAt(0);
	if (head === "#" || head === "b") return text; // 已是规范写法
	if (text.indexOf("#") !== -1) return `#${text.replace(/#/g, "").toUpperCase()}`;
	return text.toUpperCase();
}

/** 等音写法（#C ↔ bD），无等音时返回空串 */
export function enharmonicOf(name) {
	return ENHARMONIC[pitchLabel(name)] || "";
}

/** 完整音名：规范写法 + 八度，如 #C2、bB4 */
export function pitchFullLabel(name, octave) {
	const base = pitchLabel(name);
	return octave == null ? base : `${base}${octave}`;
}

// ---------- 八度：中文音组（Helmholtz）记法 ----------
// 识谱课教的是「音组」，不是 SPN 编号。中央 C 是【小字一组 c¹】，不是 C4。
// SPN 八度 → 音组：
//   oct 0 → 大字二组（A₂ B₂，只有这两个音）
//   oct 1 → 大字一组（C₁–B₁）
//   oct 2 → 大字组  （C–B，不写数字）
//   oct 3 → 小字组  （c–b，不写数字）
//   oct 4 → 小字一组（c¹–b¹，中央 C 所在组）
//   oct 5 → 小字二组 … oct 8 → 小字五组
// 大写字母配大字组、小写字母配小字组，这样 大字一组 C1 与 小字一组 c1 才不撞车。
const CN_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八"];
// 音组号写成上标（c¹ / A² / C¹），和乐理课本里的小字一组写法一致
const SUP_DIGITS = {
	0: "⁰",
	1: "¹",
	2: "²",
	3: "³",
	4: "⁴",
	5: "⁵",
	6: "⁶",
	7: "⁷",
	8: "⁸",
	9: "⁹",
};

/** 数字 → 上标数字（"12" → "¹²"），用于音组号 */
export function superscript(value) {
	return String(value == null ? "" : value).replace(
		/[0-9]/g,
		(d) => SUP_DIGITS[d] || d,
	);
}

export function octaveGroup(octave) {
	const oct = Number(octave);
	if (!Number.isFinite(oct)) return { name: "", number: "", lower: false };
	if (oct <= 2) {
		if (oct === 0) return { name: "大字二组", number: "2", lower: false };
		if (oct === 1) return { name: "大字一组", number: "1", lower: false };
		return { name: "大字组", number: "", lower: false };
	}
	if (oct === 3) return { name: "小字组", number: "", lower: true };
	const cn = CN_NUM[oct - 3] || String(oct - 3);
	return { name: `小字${cn}组`, number: String(oct - 3), lower: true };
}

/** 按中文音组记法标注：小字一组 #C → #c¹；大字二组 A → A²；小字组 C → c */
export function groupPitchLabel(name, octave) {
	const base = pitchLabel(name);
	const info = octaveGroup(octave);
	if (!info.name) return base;
	const raw = /^[#b]/.test(base) ? base.charAt(0) : "";
	// 降号在音组记法里必须用 ♭：ASCII 的 b 挨着小写字母会读成 "bb1 / bg1"（像重降），
	// 而 ♭b1、♭g1 一眼就能分清"降号 + 音名 + 组号"。
	const acc = raw === "b" ? "♭" : raw;
	const letter = base.replace(/^[#b]/, "");
	const shown = info.lower ? letter.toLowerCase() : letter.toUpperCase();
	return `${acc}${shown}${superscript(info.number)}`;
}

/** 答案完整标注：音组写法 + 中文音组名 + 等音，如 #c¹（小字一组，等音 ♭d¹） */
export function groupAnswerLabel(name, octave) {
	const main = groupPitchLabel(name, octave);
	const info = octaveGroup(octave);
	const alt = enharmonicOf(name);
	const detail = info.name
		? `${info.name}${alt ? `，等音 ${groupPitchLabel(alt, octave)}` : ""}`
		: alt
			? `等音 ${groupPitchLabel(alt, octave)}`
			: "";
	return detail ? `${main}（${detail}）` : main;
}

/** 从 VexFlow key（如 c/4、a#/1）取八度 */
export function octaveFromKey(key) {
	const m = String(key == null ? "" : key).match(/\/\s*(\d+)\s*$/);
	return m ? Number(m[1]) : null;
}

// ---------- 画布垂直布局 ----------
// VexFlow 中：一个 step = 半个线距(line gap)。五线整体高度 = 4 个 line gap = 8 个 step。
// 设 lineGap = 10（VexFlow 默认 STAFF_LINE_SPACING 约 10px，且 Stave 默认间距一致）。
// 我们把"最下一条五线"的 y 记为 staffBottomY，则：
//   - 下方每条加线再往下 lineGap
//   - 音符在间里则再多半个 lineGap
// 返回为了让内容（五线 + 上下加线 + 八度标注留白）完整显示所需的
// { above, below, total, lineGap } —— above/below 是相对五线区域的像素需求。
export function verticalExtent(notation, lineGap = 10) {
	const { clef, drawStep, octaveShift } = notation;
	const geo = CLEF_GEO[clef] || CLEF_GEO.treble;
	const ledger = ledgerCount(drawStep, clef);
	const below = drawStep < geo.bottomLine;
	const above = drawStep > geo.topLine;
	// 五线区域高度
	const staffHeight = 4 * lineGap;
	// 加线向外延伸的像素（每条 ledger 一个 lineGap；音符若在"间"再多半格）
	const stepToNextLine = (() => {
		if (below || above) {
			// 距离最近谱线的 step 数
			const near = below ? geo.bottomLine : geo.topLine;
			const d = Math.abs(drawStep - near);
			// 偶数 = 在加线线上，奇数 = 在间里
			return d % 2 === 1 ? 0.5 : 0;
		}
		return 0;
	})();
	const outer = ledger * lineGap + stepToNextLine * lineGap;
	// 八度标注占位（8va 上方 / 8vb 下方 约 18px）
	const annSpace =
		octaveShift && octaveShift.delta !== 0 ? 20 : 0;
	const annAbove = octaveShift && octaveShift.delta > 0 ? annSpace : 0;
	const annBelow = octaveShift && octaveShift.delta < 0 ? annSpace : 0;
	return {
		staffHeight,
		above: (above ? outer : 0) + annAbove,
		below: (below ? outer : 0) + annBelow,
		lineGap,
	};
}
