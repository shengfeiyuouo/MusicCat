// ============================================================
// 节奏训练 · 数据层（逻辑层与 renderjs 共用，纯数据 + 纯函数）
//
// 时值基准：1 tick = 1/48 个四分音符。
// 这样八分三连音(16)、十六分三连音(8)、附点三十二分(9) 全是整数，
// 任何拍号的小节总 tick 都能精确校验，不会出现"差一点点"的漂移。
//
// 节奏型记法（每小节一串，空格分隔）：
//   w h q e s t      全 / 二分 / 四分 / 八分 / 十六分 / 三十二分
//   d 前缀 = 附点    dq 附点四分、de 附点八分、ds 附点十六分
//   r 后缀 = 休止    qr 四分休止、er 八分休止、sr 十六分休止
//   3e / 3s / 3q     三连音（八分 / 十六分 / 四分），连续 3 个自动成组
//   ~ 后缀 = 连音线  该音与下一个音相连，下一个音不再重新击打
// ============================================================

export const TICK_PER_QUARTER = 48;

// 基础时值 → tick
export const BASE_TICKS = { t: 6, s: 12, e: 24, q: 48, h: 96, w: 192 };
// 三连音成员 → tick（3 个占 2 个同级的时值）
export const TUPLET_TICKS = { "3e": 16, "3s": 8, "3q": 32 };
// VexFlow 时值名
export const VEX_DURATION = { t: "32", s: "16", e: "8", q: "4", h: "2", w: "1" };

/**
 * 拍号表。
 * num/den 决定小节总 tick；group 是律动分组（单位=分母），决定重音与预备拍提示；
 * sym 是画进谱面的拍号符号：数字拍号直接写 "7/8"，普通拍号写 "C"，二二拍写 "C|"。
 */
export const METERS = [
	{ id: "2/4", num: 2, den: 4, group: [2], sym: "2/4", name: "二拍子", feel: "强 弱" },
	{ id: "3/4", num: 3, den: 4, group: [3], sym: "3/4", name: "三拍子", feel: "强 弱 弱" },
	{ id: "4/4", num: 4, den: 4, group: [4], sym: "4/4", name: "四拍子", feel: "强 弱 次强 弱" },
	{ id: "C", num: 4, den: 4, group: [4], sym: "C", name: "普通拍号 C", feel: "同 4/4，写作 C", alias: "4/4" },
	{ id: "2/2", num: 2, den: 2, group: [2], sym: "2/2", name: "二二拍", feel: "强 弱" },
	{ id: "C|", num: 2, den: 2, group: [2], sym: "C|", name: "二二拍 C|", feel: "同 2/2，写作 C|", alias: "2/2" },
	{ id: "3/2", num: 3, den: 2, group: [3], sym: "3/2", name: "三二拍", feel: "强 弱 弱" },
	{ id: "4/2", num: 4, den: 2, group: [4], sym: "4/2", name: "四二拍", feel: "强 弱 次强 弱" },
	{ id: "5/4", num: 5, den: 4, group: [3, 2], sym: "5/4", name: "五拍子", feel: "3 + 2" },
	{ id: "6/4", num: 6, den: 4, group: [3, 3], sym: "6/4", name: "六拍子", feel: "3 + 3" },
	{ id: "7/4", num: 7, den: 4, group: [4, 3], sym: "7/4", name: "七拍子", feel: "4 + 3" },
	{ id: "3/8", num: 3, den: 8, group: [3], sym: "3/8", name: "三八拍", feel: "强 弱 弱" },
	{ id: "5/8", num: 5, den: 8, group: [3, 2], sym: "5/8", name: "五八拍", feel: "3 + 2" },
	{ id: "6/8", num: 6, den: 8, group: [3, 3], sym: "6/8", name: "六八拍", feel: "3 + 3" },
	{ id: "7/8", num: 7, den: 8, group: [2, 2, 3], sym: "7/8", name: "七八拍", feel: "2 + 2 + 3" },
	{ id: "9/8", num: 9, den: 8, group: [3, 3, 3], sym: "9/8", name: "九八拍", feel: "3 + 3 + 3" },
	{ id: "11/8", num: 11, den: 8, group: [3, 3, 3, 2], sym: "11/8", name: "十一八拍", feel: "3 + 3 + 3 + 2" },
	{ id: "12/8", num: 12, den: 8, group: [3, 3, 3, 3], sym: "12/8", name: "十二八拍", feel: "3 + 3 + 3 + 3" },
];

export const METER_BY_ID = METERS.reduce((m, x) => ((m[x.id] = x), m), {});

/** 一拍的 tick 数：分母 4 → 48，分母 8 → 24，分母 2 → 96 */
export function beatTicks(den) {
	return Math.round((TICK_PER_QUARTER * 4) / den);
}

/** 小节总 tick */
export function barTicks(meter) {
	return meter.num * beatTicks(meter.den);
}

/** 拍点列表：[{index, tick, strong}]，strong = 该拍是否落在分组首拍 */
export function beatPoints(meter) {
	const unit = beatTicks(meter.den);
	const heads = new Set();
	let acc = 0;
	meter.group.forEach((g) => {
		heads.add(acc);
		acc += g;
	});
	const list = [];
	for (let i = 0; i < meter.num; i++) {
		list.push({ index: i, tick: i * unit, strong: heads.has(i) });
	}
	return list;
}

// ------------------------------------------------------------
// 节奏型库：每个拍号 10 关（1 入门 / 2 进阶 / 3 挑战，4~10 见下方 EXTRA_PATTERNS、MORE_PATTERNS）
// bars 的每一项是一个小节；bpm 是这一关的建议速度区间
// ------------------------------------------------------------
export const PATTERNS = {
	"2/4": [
		{ lv: 1, title: "走拍", bars: ["q q"], bpm: [66, 92], tip: "两拍都要一样重，别把第二拍弹轻了。" },
		{ lv: 2, title: "八分入门", bars: ["q e e", "e e q"], bpm: [66, 88], tip: "八分音符要均匀，落在两拍正中间。" },
		{ lv: 3, title: "十六分跑动", bars: ["e e s s s s", "e s s s s e"], bpm: [56, 76], tip: "十六分别抢拍，数清四个音再落手。" },
	],
	"3/4": [
		{ lv: 1, title: "圆舞", bars: ["q q q"], bpm: [72, 100], tip: "第一拍略重，后两拍放松。" },
		{ lv: 2, title: "八分流动", bars: ["q e e q", "e e e e qr"], bpm: [66, 92], tip: "休止符要真的停住，别用击打去填。" },
		{ lv: 3, title: "十六分切分", bars: ["e e e e s s s s", "q s s s s qr"], bpm: [56, 76], tip: "一小节里换了两种密度，稳住拍子。" },
	],
	"4/4": [
		{ lv: 1, title: "四拍走", bars: ["q q q q"], bpm: [76, 104], tip: "四拍等长，像走路一样自然。" },
		{ lv: 2, title: "连音线", bars: ["q q e e q", "h~ q q"], bpm: [66, 92], tip: "连音线后面的音不击打，心里默数过去。" },
		{ lv: 3, title: "三连音", bars: ["3e 3e 3e e e q q", "s s e e s s e e qr"], bpm: [56, 78], tip: "三连音和十六分是两种密度，别混。" },
	],
	"2/2": [
		{ lv: 1, title: "二分走", bars: ["h h"], bpm: [56, 80], tip: "两拍都很长，数满时值再落手。" },
		{ lv: 2, title: "四分填充", bars: ["h q q", "q q h"], bpm: [56, 76], tip: "长音后的短音别提前。" },
		{ lv: 3, title: "八分穿过", bars: ["h e e e e", "e e e e h"], bpm: [52, 70], tip: "跨拍连着四个八分，保持速度不变。" },
	],
	"3/2": [
		{ lv: 1, title: "三拍长音", bars: ["h h h"], bpm: [52, 72], tip: "慢而稳，别越数越快。" },
		{ lv: 2, title: "四分细分", bars: ["h q q h", "q q q q h"], bpm: [52, 70], tip: "长音里的四分要匀。" },
		{ lv: 3, title: "八分穿行", bars: ["h e e e e h", "q q e e e e h"], bpm: [48, 64], tip: "慢拍子最容易拖拍，盯住节拍器。" },
	],
	"4/2": [
		{ lv: 1, title: "四拍长音", bars: ["h h h h"], bpm: [46, 62], tip: "四个二分音，时值要一样长。" },
		{ lv: 2, title: "全音符", bars: ["w h h", "h q q h h"], bpm: [46, 62], tip: "全音符要数满四拍再击下一个。" },
		{ lv: 3, title: "密度切换", bars: ["w q q q q", "h e e e e h h"], bpm: [44, 58], tip: "从最慢到最快无缝切换。" },
	],
	"5/4": [
		{ lv: 1, title: "五拍走", bars: ["q q q q q"], bpm: [66, 92], tip: "3 + 2 的分组，第四拍是新的重音。" },
		{ lv: 2, title: "分组呼吸", bars: ["q q q e e q", "e e e e q q q"], bpm: [60, 84], tip: "心里默数 1-2-3｜1-2。" },
		{ lv: 3, title: "十六分分组", bars: ["q s s s s q e e q", "s s s s e e q q q"], bpm: [54, 72], tip: "分组变了也别丢拍子。" },
	],
	"6/4": [
		{ lv: 1, title: "六拍走", bars: ["q q q q q q"], bpm: [60, 84], tip: "3 + 3，第四拍是第二个重音。" },
		{ lv: 2, title: "八分点缀", bars: ["q q q e e q q", "e e e e q q q q"], bpm: [56, 78], tip: "前半小节与后半小节的密度不同。" },
		{ lv: 3, title: "十六分穿梭", bars: ["q e e s s s s q q q", "s s s s e e q q q q"], bpm: [52, 68], tip: "十六分不要抢，重音落在第 1、4 拍。" },
	],
	"7/4": [
		{ lv: 1, title: "七拍走", bars: ["q q q q q q q"], bpm: [60, 80], tip: "4 + 3，第五拍开始是新的小节感。" },
		{ lv: 2, title: "分组", bars: ["q q q q e e q q", "e e e e q q q q q"], bpm: [56, 74], tip: "数清 1-2-3-4｜1-2-3。" },
		{ lv: 3, title: "十六分分组", bars: ["q q s s s s q q q q", "s s s s e e e e q q q q"], bpm: [50, 66], tip: "七拍最容易数丢，先把分组念熟。" },
	],
	"3/8": [
		{ lv: 1, title: "三八走", bars: ["e e e"], bpm: [72, 100], tip: "小节很短，第一拍要清楚。" },
		{ lv: 2, title: "附点", bars: ["q e", "e s s e"], bpm: [66, 92], tip: "附点八分占一拍半，后面的八分别早。" },
		{ lv: 3, title: "十六分", bars: ["s s s s s s", "e s s s s"], bpm: [58, 80], tip: "一小节只有三拍，十六分要非常匀。" },
	],
	"5/8": [
		{ lv: 1, title: "五八走", bars: ["e e e e e"], bpm: [66, 92], tip: "3 + 2，第四个八分是重音。" },
		{ lv: 2, title: "四分带入", bars: ["q e e e", "e e e s s s s"], bpm: [62, 84], tip: "四分音符占两拍，位置要准。" },
		{ lv: 3, title: "十六分分组", bars: ["s s s s s s e e", "e s s s s e e"], bpm: [54, 72], tip: "分组首拍别弱下去。" },
	],
	"6/8": [
		{ lv: 1, title: "六八走", bars: ["e e e e e e"], bpm: [66, 92], tip: "两个大拍，每拍三个八分。" },
		{ lv: 2, title: "摇摆", bars: ["q e e e e", "dq e e e"], bpm: [60, 84], tip: "长-短-短的摇摆感来自时值，不是力度。" },
		{ lv: 3, title: "十六分摇摆", bars: ["s s e e s s e e", "s s s s e e e e"], bpm: [52, 70], tip: "一小节两个大拍，重音在 1 和 4。" },
	],
	"7/8": [
		{ lv: 1, title: "七八走", bars: ["e e e e e e e"], bpm: [60, 84], tip: "2 + 2 + 3，先把分组数出来。" },
		{ lv: 2, title: "四分分组", bars: ["e e q e e e", "e e e e q e"], bpm: [58, 80], tip: "四分音符落在哪个分组要清楚。" },
		{ lv: 3, title: "十六分分组", bars: ["s s s s e e e e e", "e e s s s s e e e"], bpm: [50, 68], tip: "2+2+3 的重音在第 1、3、5 个八分。" },
	],
	"9/8": [
		{ lv: 1, title: "九八走", bars: ["e e e e e e e e e"], bpm: [58, 80], tip: "三个大拍，每拍三个八分。" },
		{ lv: 2, title: "附点分组", bars: ["q e q e q e", "e e e q e q e"], bpm: [54, 74], tip: "附点八分与四分交替，位置别滑。" },
		{ lv: 3, title: "十六分分组", bars: ["s s e e s s e e s s e e", "s s s s e e e e q e"], bpm: [48, 64], tip: "九拍里换三种密度，先慢后快。" },
	],
	"11/8": [
		{ lv: 1, title: "十一八走", bars: ["e e e e e e e e e e e"], bpm: [54, 72], tip: "3 + 3 + 3 + 2，最后一组只有两个。" },
		{ lv: 2, title: "四分分组", bars: ["q e q e q e e e", "e e e e e e e e q e"], bpm: [52, 68], tip: "分组一多就容易数丢，用重音记住它。" },
		{ lv: 3, title: "十六分分组", bars: ["s s s s e e e e e e q e", "e e s s s s e e s s s s e e e"], bpm: [46, 60], tip: "十一八拍是耐力题，速度先放慢。" },
	],
	"12/8": [
		{ lv: 1, title: "十二八走", bars: ["e e e e e e e e e e e e"], bpm: [54, 72], tip: "四个大拍，每拍三个八分。" },
		{ lv: 2, title: "四分分组", bars: ["q e q e q e q e", "e e e e e e q e q e"], bpm: [50, 66], tip: "四分音符是每个大拍的第一下。" },
		{ lv: 3, title: "十六分穿梭", bars: ["s s e e s s e e s s e e s s e e", "e e s s s s e e s s s s e e e e"], bpm: [44, 58], tip: "十二八拍是律动题，重音在 1、4、7、10。" },
	],
};

// C 与 C| 复用 4/4、2/2 的节奏型（符号不同，训练内容相同）
PATTERNS["C"] = PATTERNS["4/4"];
PATTERNS["C|"] = PATTERNS["2/2"];

// ------------------------------------------------------------
// 关卡 4 / 5：4 = 附点与切分，5 = 三连音与密度切换
// 与上面 3 关同样按 1 tick = 1/48 四分音符写，小节必须刚好填满
// ------------------------------------------------------------
const EXTRA_PATTERNS = {
	"2/4": [
		{ lv: 4, title: "附点切分", bars: ["dq e", "e dq"], bpm: [60, 84], tip: "附点的长-短来自时值差，别把短音拖到第二拍上。" },
		{ lv: 5, title: "三连音", bars: ["3e 3e 3e q", "e s s e s s"], bpm: [54, 76], tip: "一拍里三个音，心里数的是三而不是一二三。" },
	],
	"3/4": [
		{ lv: 4, title: "附点圆舞", bars: ["dq e q", "q dq e"], bpm: [66, 90], tip: "附点吃掉一拍半，第三拍别提前。" },
		{ lv: 5, title: "三连音圆舞", bars: ["3e 3e 3e q q", "e s s e s s q"], bpm: [56, 78], tip: "三连音落在第一拍上，重音别丢。" },
	],
	"4/4": [
		{ lv: 4, title: "附点切分", bars: ["dq e q q", "q e e dq e"], bpm: [64, 88], tip: "切分是把重音从拍点挪开，心里拍子不能松。" },
		{ lv: 5, title: "三连音连打", bars: ["3e 3e 3e 3e 3e 3e q q", "3e 3e 3e 3e 3e 3e e e q"], bpm: [56, 76], tip: "连续两组三连音，别越打越快。" },
	],
	"2/2": [
		{ lv: 4, title: "附点二分", bars: ["h dq e", "dq e h"], bpm: [52, 72], tip: "每拍都很长，附点要数满再落手。" },
		{ lv: 5, title: "四分三连音", bars: ["3q 3q 3q h", "3q 3q 3q q q"], bpm: [48, 66], tip: "一拍里放三个四分三连音，慢而匀。" },
	],
	"3/2": [
		{ lv: 4, title: "附点长音", bars: ["h dq e h", "h h dq e"], bpm: [48, 66], tip: "慢速下的附点最容易拖，跟着节拍器数。" },
		{ lv: 5, title: "三连音", bars: ["3q 3q 3q h h", "h 3q 3q 3q h"], bpm: [46, 62], tip: "长音中间的三连音要保持均匀。" },
	],
	"4/2": [
		{ lv: 4, title: "附点穿梭", bars: ["h h dq e h", "w dq e h"], bpm: [44, 60], tip: "全音符数满四拍，之后才进附点。" },
		{ lv: 5, title: "三连音", bars: ["w 3q 3q 3q h", "h 3q 3q 3q h h"], bpm: [42, 58], tip: "最慢的拍子配三连音，考验耐心。" },
	],
	"5/4": [
		{ lv: 4, title: "附点分组", bars: ["dq e q q q", "q q dq e q"], bpm: [58, 80], tip: "附点落在 3+2 的哪一组里，要清楚。" },
		{ lv: 5, title: "三连音分组", bars: ["3e 3e 3e 3e 3e 3e q q q", "q q s s s s q q"], bpm: [50, 70], tip: "五拍里的三连音，分组不能变。" },
	],
	"6/4": [
		{ lv: 4, title: "附点摇摆", bars: ["dq e dq e dq e", "dq e q dq e e e"], bpm: [52, 74], tip: "三组附点正好走完六拍。" },
		{ lv: 5, title: "三连音", bars: ["3e 3e 3e 3e 3e 3e 3e 3e 3e q q q", "q q q q 3e 3e 3e 3e 3e 3e"], bpm: [48, 66], tip: "九组三连音跨六个四分音，重音在 1 和 4。" },
	],
	"7/4": [
		{ lv: 4, title: "附点分组", bars: ["dq e q dq e q q", "q q dq e q dq e"], bpm: [52, 72], tip: "4+3 的分界在第五拍，附点别把它糊掉。" },
		{ lv: 5, title: "三连音分组", bars: ["3e 3e 3e 3e 3e 3e q q q q q", "q q q q q 3e 3e 3e 3e 3e 3e"], bpm: [46, 64], tip: "七拍本身就难，加上三连音更考分组。" },
	],
	"3/8": [
		{ lv: 4, title: "附点", bars: ["e s s e", "dq"], bpm: [62, 86], tip: "一小节三拍，附点四分正好填满，别多加一下。" },
		{ lv: 5, title: "三连音", bars: ["3e 3e 3e e", "e 3e 3e 3e"], bpm: [56, 78], tip: "三个三连音加一个八分，正好一小节。" },
	],
	"5/8": [
		{ lv: 4, title: "附点", bars: ["dq e e", "e e dq"], bpm: [60, 82], tip: "3+2 里，附点把「三」那一组拉长。" },
		{ lv: 5, title: "三连音", bars: ["3e 3e 3e q e", "e e e 3e 3e 3e"], bpm: [52, 72], tip: "三连音和单个八分交替，分组别乱。" },
	],
	"6/8": [
		{ lv: 4, title: "附点摇摆", bars: ["dq q e", "e e q e e"], bpm: [58, 80], tip: "切分落在第二个大拍上，重心别移。" },
		{ lv: 5, title: "三连音", bars: ["3e 3e 3e 3e 3e 3e 3e 3e 3e", "3e 3e 3e e e e e"], bpm: [50, 70], tip: "六八拍的三连音是八分三连音，不是大拍三连音。" },
	],
	"7/8": [
		{ lv: 4, title: "附点分组", bars: ["q e q e e", "dq e e e e"], bpm: [52, 72], tip: "2+2+3 的最后一组要多一拍。" },
		{ lv: 5, title: "三连音分组", bars: ["3e 3e 3e 3e 3e 3e 3e 3e 3e e", "e 3e 3e 3e 3e 3e 3e 3e 3e 3e"], bpm: [46, 66], tip: "九组三连音之后只剩一个八分，收住。" },
	],
	"9/8": [
		{ lv: 4, title: "附点分组", bars: ["dq q e e e e", "e e e dq q e"], bpm: [52, 70], tip: "三个大拍，附点只占其中一个。" },
		{ lv: 5, title: "三连音分组", bars: ["3e 3e 3e 3e 3e 3e 3e 3e 3e dq", "dq 3e 3e 3e 3e 3e 3e 3e 3e 3e"], bpm: [44, 64], tip: "三连音走完再落到附点，别抢。" },
	],
	"11/8": [
		{ lv: 4, title: "附点分组", bars: ["dq e dq e q e", "q e dq e dq e"], bpm: [48, 66], tip: "十一拍先按 3+3+3+2 数熟，再放附点。" },
		{ lv: 5, title: "三连音分组", bars: ["3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e q e", "q e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e"], bpm: [42, 58], tip: "十二组三连音加一组附点，耐力关。" },
	],
	"12/8": [
		{ lv: 4, title: "附点分组", bars: ["dq q e dq e e e", "dq dq q e e e e"], bpm: [48, 66], tip: "四个大拍里，附点与四分交错。" },
		{ lv: 5, title: "三连音", bars: ["3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e 3e", "3e 3e 3e 3e 3e 3e 3e 3e 3e dq q e"], bpm: [42, 58], tip: "十八组三连音，先把速度降下来。" },
	],
};

Object.keys(EXTRA_PATTERNS).forEach((k) => {
	if (PATTERNS[k]) PATTERNS[k] = PATTERNS[k].concat(EXTRA_PATTERNS[k]);
});
// concat 会换掉数组引用，别名要重新指回去
PATTERNS["C"] = PATTERNS["4/4"];
PATTERNS["C|"] = PATTERNS["2/2"];

// ------------------------------------------------------------
// 关卡 6 ~ 10：6 休止留白 / 7 连音线 / 8 附点八分 / 9 切分综合 / 10 综合大考
// 与上面同样按 1 tick = 1/48 四分音符写，小节必须刚好填满；
// 连音线只在同一小节内生效（画谱时只连同小节的相邻音），不要把小节最后一个音连出去
// ------------------------------------------------------------
const MORE_PATTERNS = {
	"2/4": [
		{ lv: 6, title: "休止留白", bars: ["qr e e", "e e qr"], bpm: [60, 84], tip: "休止的那一拍要真的空出来，手别跟着惯性落下去。" },
		{ lv: 7, title: "连音线", bars: ["q~ e e", "e e~ q"], bpm: [60, 84], tip: "连音线后面的音不击打，心里默数过去。" },
		{ lv: 8, title: "附点八分", bars: ["de s e e", "e e de s"], bpm: [48, 68], tip: "长-短（附点八分 + 十六分）要干脆，短音别拖长。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e", "e e~ q"], bpm: [52, 72], tip: "重音被连音线挪到了拍子中间，心里拍子不能松。" },
		{ lv: 10, title: "综合大考", bars: ["e er e e", "de s e e", "3e 3e 3e q"], bpm: [50, 70], tip: "休止、附点、三连音连着来，换型时别丢拍子。" },
	],
	"3/4": [
		{ lv: 6, title: "休止留白", bars: ["q qr e e", "qr e e q"], bpm: [62, 86], tip: "圆舞曲里空一拍最考验定力，别抢。" },
		{ lv: 7, title: "连音线", bars: ["q~ e e q", "q q~ e e"], bpm: [60, 84], tip: "长音连过去之后，后半拍不再击打。" },
		{ lv: 8, title: "附点八分", bars: ["de s q q", "q de s q"], bpm: [48, 68], tip: "附点八分占一拍半，后面的十六分正好补上。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e q", "q e e~ e e"], bpm: [52, 72], tip: "切分把重音挪到第二拍上，第三拍要稳住。" },
		{ lv: 10, title: "综合大考", bars: ["q e er q", "de s q e e", "3e 3e 3e e e q"], bpm: [50, 70], tip: "三种密度连着换，先把每一小节单独数熟。" },
	],
	"4/4": [
		{ lv: 6, title: "休止留白", bars: ["q qr e e q", "e er q qr q"], bpm: [62, 86], tip: "四拍里空两拍，休止时别用击打去填。" },
		{ lv: 7, title: "连音跨拍", bars: ["q~ e e q q", "q q e e~ q"], bpm: [60, 84], tip: "连音线跨过拍点时，心里照样数拍。" },
		{ lv: 8, title: "附点八分", bars: ["de s de s q q", "q q de s de s"], bpm: [48, 68], tip: "两组附点八分连着走，长短差要一样。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e q q", "q e e~ e e~ e e"], bpm: [52, 72], tip: "连续切分最容易越打越快，盯住节拍器。" },
		{ lv: 10, title: "综合大考", bars: ["q e er e e qr", "de s 3e 3e 3e e e q", "e e~ e e s s s s qr"], bpm: [48, 68], tip: "休止、附点、三连音、十六分全在这一关。" },
	],
	"2/2": [
		{ lv: 6, title: "休止留白", bars: ["h qr qr", "qr qr h", "qr e e h"], bpm: [50, 70], tip: "长音之后的休止要数满，别提前落手。" },
		{ lv: 7, title: "连音线", bars: ["h~ q q", "q q~ h"], bpm: [50, 70], tip: "二分音符连出去，后两拍都归它。" },
		{ lv: 8, title: "附点八分", bars: ["de s e e h", "h de s e e"], bpm: [44, 62], tip: "慢拍里的附点八分更要准，短音别提前。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e h", "h e e~ e e"], bpm: [46, 64], tip: "切分落在长音前后，重音位置要清楚。" },
		{ lv: 10, title: "综合大考", bars: ["h qr er er", "de s e e h", "3q 3q 3q q q"], bpm: [42, 60], tip: "休止、附点、四分三连音，慢而稳。" },
	],
	"3/2": [
		{ lv: 6, title: "休止留白", bars: ["h qr q h", "qr h qr h"], bpm: [46, 64], tip: "三拍长音里空一拍，数拍不能断。" },
		{ lv: 7, title: "连音线", bars: ["h~ q q h", "h h~ q q"], bpm: [46, 64], tip: "连音线后的四分音符不击打。" },
		{ lv: 8, title: "附点八分", bars: ["h de s e e h", "dq e h q q"], bpm: [42, 58], tip: "慢速附点最容易拖，跟着节拍器数。" },
		{ lv: 9, title: "切分综合", bars: ["q q~ q q h", "h q q~ q q"], bpm: [42, 58], tip: "切分点在长音之前，别把长音提前。" },
		{ lv: 10, title: "综合大考", bars: ["h qr q h", "dq e h q q", "3q 3q 3q h h"], bpm: [40, 56], tip: "最慢的拍子配三连音，考验耐心。" },
	],
	"4/2": [
		{ lv: 6, title: "休止留白", bars: ["h h qr qr qr qr", "w qr qr qr qr", "h e e e e h h"], bpm: [42, 58], tip: "全音符之后连续休止，数满四拍再动。" },
		{ lv: 7, title: "连音线", bars: ["h~ h h h", "h h~ h h"], bpm: [42, 58], tip: "长音连长音，时值加起来要数对。" },
		{ lv: 8, title: "附点八分", bars: ["h h de s e e h", "dq e h h dq e"], bpm: [40, 54], tip: "附点夹在长音之间，别抢也别拖。" },
		{ lv: 9, title: "切分综合", bars: ["q q~ q q h h", "h h q q~ q q"], bpm: [40, 54], tip: "四分切分走完再进长音，重音别丢。" },
		{ lv: 10, title: "综合大考", bars: ["h qr qr h h", "w de s e e h", "3q 3q 3q h 3q 3q 3q h"], bpm: [40, 52], tip: "全音符、附点、三连音连着来，慢而匀。" },
	],
	"5/4": [
		{ lv: 6, title: "休止留白", bars: ["q qr q e e qr", "qr e e q q q"], bpm: [58, 80], tip: "3 + 2 的分组不能因为休止而数丢。" },
		{ lv: 7, title: "连音线", bars: ["q~ e e q q q", "q q q e e~ q"], bpm: [56, 78], tip: "连音线跨过 3+2 的分界，心里照样分组。" },
		{ lv: 8, title: "附点八分", bars: ["de s de s q q q", "q q q de s de s"], bpm: [48, 66], tip: "两组附点八分正好占前两拍。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e q q q", "q q e e~ e e q"], bpm: [50, 68], tip: "切分落在第四拍前后，分组不能变。" },
		{ lv: 10, title: "综合大考", bars: ["q er q e e e qr", "de s 3e 3e 3e 3e 3e 3e q q", "e e~ e e s s s s q q"], bpm: [46, 64], tip: "五拍里换四种密度，先慢后快。" },
	],
	"6/4": [
		{ lv: 6, title: "休止留白", bars: ["q q qr q qr qr", "qr e e q q qr qr"], bpm: [54, 74], tip: "3 + 3 里空拍别数丢，重音还在第 1、4 拍。" },
		{ lv: 7, title: "连音线", bars: ["q~ e e q q q q", "q q q e e~ q q"], bpm: [52, 72], tip: "连音线后的音不击打，后半小节照常数。" },
		{ lv: 8, title: "附点八分", bars: ["de s de s q q q q", "q q de s de s q q"], bpm: [46, 64], tip: "附点八分走两拍，后面四拍保持均匀。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e q q q q", "q q q e e~ e e e e"], bpm: [48, 66], tip: "切分叠在 3+3 的分界上，别把分组打乱。" },
		{ lv: 10, title: "综合大考", bars: ["q er q qr q e e e", "de s q q 3e 3e 3e 3e 3e 3e q", "e e~ e e s s s s q q q"], bpm: [44, 62], tip: "六拍的综合题，先把每个小节单独数熟。" },
	],
	"7/4": [
		{ lv: 6, title: "休止留白", bars: ["q q qr qr q qr q", "qr e e q qr q q q"], bpm: [52, 72], tip: "4 + 3 的分界在第五拍，休止时更要数清。" },
		{ lv: 7, title: "连音线", bars: ["q~ e e q q q q q", "q q q q e e~ q q"], bpm: [50, 70], tip: "连音线跨过分组边界，重音不能丢。" },
		{ lv: 8, title: "附点八分", bars: ["de s de s q q q q q", "q q q q de s de s q"], bpm: [44, 62], tip: "附点八分落在前两拍，后面五拍稳住。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e q q q q q", "q q q q e e~ e e e e"], bpm: [46, 64], tip: "七拍加切分最容易数丢，先念分组。" },
		{ lv: 10, title: "综合大考", bars: ["q er q qr q q e e e", "de s q q 3e 3e 3e 3e 3e 3e q q", "e e~ e e s s s s q q q q"], bpm: [42, 60], tip: "七拍的综合题，速度先放慢。" },
	],
	"3/8": [
		{ lv: 6, title: "休止留白", bars: ["er e e", "e e er"], bpm: [64, 88], tip: "小节很短，休止的那一下要干脆。" },
		{ lv: 7, title: "连音线", bars: ["e~ e e", "e e~ e"], bpm: [62, 86], tip: "连音线把两个八分连成一个长音。" },
		{ lv: 8, title: "附点八分", bars: ["de s e", "e de s"], bpm: [50, 70], tip: "附点八分 + 十六分正好占两拍。" },
		{ lv: 9, title: "切分综合", bars: ["s s~ s s s s", "s s s s~ s s"], bpm: [48, 68], tip: "全是十六分，连音线处别多打一下。" },
		{ lv: 10, title: "综合大考", bars: ["er e s s", "de s e", "3e 3e 3e e"], bpm: [50, 70], tip: "三拍里换三种密度，稳住第一拍。" },
	],
	"5/8": [
		{ lv: 6, title: "休止留白", bars: ["er e e er e", "e er e e er"], bpm: [60, 82], tip: "3 + 2 里的休止别把分组数断。" },
		{ lv: 7, title: "连音线", bars: ["e~ e e e e", "e e e~ e e"], bpm: [58, 80], tip: "连音线后的音不击打，心里默数。" },
		{ lv: 8, title: "附点八分", bars: ["de s e e e", "e e de s e"], bpm: [48, 68], tip: "附点八分把「三」那一组拉长，短音别拖。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e e", "s s~ s s e e e"], bpm: [48, 66], tip: "十六分切分后再回到八分，密度别混。" },
		{ lv: 10, title: "综合大考", bars: ["er e s s e e", "de s e 3e 3e 3e", "e e~ e s s e"], bpm: [46, 64], tip: "五八拍的综合题，分组首拍别弱下去。" },
	],
	"6/8": [
		{ lv: 6, title: "休止留白", bars: ["er e e er e e", "e er e e e er"], bpm: [60, 82], tip: "两个大拍里各空一下，重音仍在 1 和 4。" },
		{ lv: 7, title: "连音线", bars: ["e~ e e e e e", "e e e e~ e e"], bpm: [58, 80], tip: "连音线把大拍的前两个八分连起来。" },
		{ lv: 8, title: "附点八分", bars: ["de s e de s e", "e de s e de s"], bpm: [48, 66], tip: "附点八分 + 十六分正好是一个大拍。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e e e", "e s s e e~ e e"], bpm: [46, 64], tip: "切分落在第二个大拍上，重心别移。" },
		{ lv: 10, title: "综合大考", bars: ["er e e s s e e", "de s e e 3e 3e 3e", "e e~ e e~ e e"], bpm: [44, 62], tip: "六八拍的综合题，摇摆感别丢。" },
	],
	"7/8": [
		{ lv: 6, title: "休止留白", bars: ["er e e er e e e", "e e er e e er e"], bpm: [56, 76], tip: "2 + 2 + 3 里空拍，分组不能乱。" },
		{ lv: 7, title: "连音线", bars: ["e~ e e e e e e", "e e e e~ e e e"], bpm: [54, 74], tip: "连音线跨过分组边界时，数拍不能断。" },
		{ lv: 8, title: "附点八分", bars: ["de s e de s e e", "e e de s e de s"], bpm: [46, 64], tip: "附点八分落在前两组，最后一组多一拍。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e e e e", "e s s e e~ e e e"], bpm: [46, 62], tip: "切分叠在分组上，重音在第 1、3、5 个八分。" },
		{ lv: 10, title: "综合大考", bars: ["er e s s e e e e", "de s e e 3e 3e 3e e", "e e~ e e s s s s e"], bpm: [42, 58], tip: "七八拍的综合题，先把分组念熟。" },
	],
	"9/8": [
		{ lv: 6, title: "休止留白", bars: ["er e e er e e er e e", "e er e e e er e e e"], bpm: [52, 72], tip: "三个大拍各空一下，重音别丢。" },
		{ lv: 7, title: "连音线", bars: ["e~ e e e e e e e e", "e e e e~ e e e e e"], bpm: [50, 70], tip: "连音线后的八分不击打，心里默数。" },
		{ lv: 8, title: "附点八分", bars: ["de s e de s e de s e", "e de s e de s e de s"], bpm: [44, 62], tip: "三组附点八分正好走完九拍。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e e e e e e", "e e e e~ e e e e~ e"], bpm: [44, 62], tip: "连续切分时别越打越快。" },
		{ lv: 10, title: "综合大考", bars: ["er e e s s e e e e e", "de s e e 3e 3e 3e e e e", "e e~ e e s s s s e e e"], bpm: [42, 58], tip: "九拍的综合题，先慢后快。" },
	],
	"11/8": [
		{ lv: 6, title: "休止留白", bars: ["er e e er e e er e e er e", "e er e e e er e e e er e"], bpm: [48, 68], tip: "3 + 3 + 3 + 2 里空拍，最后一组只有两个。" },
		{ lv: 7, title: "连音线", bars: ["e~ e e e e e e e e e e", "e e e e e~ e e e e e e"], bpm: [48, 66], tip: "连音线跨过分组边界，重音不能丢。" },
		{ lv: 8, title: "附点八分", bars: ["de s e de s e de s e e e", "e e de s e de s e de s e"], bpm: [42, 58], tip: "三组附点八分走完九拍，剩下两拍稳住。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e e e e e e e e", "e e e e e~ e e e e~ e e"], bpm: [42, 58], tip: "十一拍加切分，用重音记住分组。" },
		{ lv: 10, title: "综合大考", bars: ["er e e s s e e e e e e e", "de s e e 3e 3e 3e e e e e e", "e e~ e e s s s s e e e e e"], bpm: [40, 54], tip: "十一八拍的综合题，是耐力关。" },
	],
	"12/8": [
		{ lv: 6, title: "休止留白", bars: ["er e e er e e er e e er e e", "e er e e e er e e e er e e"], bpm: [48, 68], tip: "四个大拍各空一下，重音在 1、4、7、10。" },
		{ lv: 7, title: "连音线", bars: ["e~ e e e e e e e e e e e", "e e e e e~ e e e e e~ e e"], bpm: [46, 64], tip: "连音线后的八分不击打，数拍不能断。" },
		{ lv: 8, title: "附点八分", bars: ["de s e de s e de s e de s e", "e de s e de s e de s e de s"], bpm: [42, 58], tip: "四组附点八分正好走完十二拍。" },
		{ lv: 9, title: "切分综合", bars: ["e e~ e e e e~ e e e e e e", "e e e e e e~ e e e e e e"], bpm: [42, 58], tip: "切分落在第二个大拍上，别越打越快。" },
		{ lv: 10, title: "综合大考", bars: ["er e e s s e e e e e e e e", "de s e e 3e 3e 3e e e e e e e", "e e~ e e s s s s e e e e e e"], bpm: [40, 54], tip: "十二八拍的综合题，先把速度降下来。" },
	],
};

Object.keys(MORE_PATTERNS).forEach((k) => {
	if (PATTERNS[k]) PATTERNS[k] = PATTERNS[k].concat(MORE_PATTERNS[k]);
});
// concat 会换掉数组引用，别名要重新指回去
PATTERNS["C"] = PATTERNS["4/4"];
PATTERNS["C|"] = PATTERNS["2/2"];

// ------------------------------------------------------------
// 解析
// ------------------------------------------------------------

/** 单个 token → { ticks, rest, tuplet, base, dots, tie } */
export function parseToken(tok) {
	const tie = tok.endsWith("~");
	const body0 = tie ? tok.slice(0, -1) : tok;
	const rest = body0.endsWith("r");
	const body = rest ? body0.slice(0, -1) : body0;
	if (TUPLET_TICKS[body]) {
		return { tok, ticks: TUPLET_TICKS[body], rest, tuplet: body, base: body[1], dots: 0, tie };
	}
	let dots = 0;
	while (body[dots] === "d") dots++;
	const base = body.slice(dots);
	const baseTicks = BASE_TICKS[base];
	if (!baseTicks) throw new Error("未知时值记号：" + tok);
	let ticks = baseTicks;
	for (let i = 0; i < dots; i++) ticks = ticks + ticks / 2;
	return { tok, ticks, rest, tuplet: null, base, dots, tie };
}

/**
 * 解析一条节奏型。
 * @returns {{
 *   meter, bars: Array<{tokens, events}>, events: Array, targets: Array,
 *   totalTicks: number, beatTicks: number
 * }}
 * events[i] = { index, bar, tok, tick, ticks, rest, tuplet, tie, tiedFrom, target }
 *   tick 为全曲累计 tick（从 0 起）；tiedFrom=true 表示它是上一个音连过来的，不击打
 * targets[i] = { index, tick, bar }  —— 需要玩家击打的音符
 */
export function parsePattern(meterId, pattern) {
	const meter = METER_BY_ID[meterId];
	if (!meter) throw new Error("未知拍号：" + meterId);
	const unit = beatTicks(meter.den);
	const need = meter.num * unit;
	const bars = [];
	const events = [];
	let tick = 0;
	let prevNote = null;
	pattern.bars.forEach((str, bi) => {
		const tokens = str.trim().split(/\s+/).filter(Boolean);
		const barEvents = [];
		let sum = 0;
		tokens.forEach((tok) => {
			const t = parseToken(tok);
			const tiedFrom = !t.rest && !!prevNote && prevNote.tie && !prevNote.rest;
			const ev = {
				index: events.length,
				bar: bi,
				tok,
				tick,
				ticks: t.ticks,
				rest: t.rest,
				tuplet: t.tuplet,
				base: t.base,
				dots: t.dots,
				tie: t.tie,
				tiedFrom,
				target: !t.rest && !tiedFrom,
			};
			events.push(ev);
			barEvents.push(ev);
			sum += t.ticks;
			tick += t.ticks;
			prevNote = t.rest ? null : ev;
		});
		if (sum !== need) {
			throw new Error(
				`拍号 ${meterId} 第 ${bi + 1} 小节时值不符：需要 ${need} tick，实际 ${sum}（${str}）`,
			);
		}
		bars.push({ tokens, events: barEvents, ticks: sum });
	});
	const targets = events.filter((e) => e.target).map((e) => ({ index: e.index, tick: e.tick, bar: e.bar }));
	return { meter, bars, events, targets, totalTicks: tick, beatTicks: unit };
}

/** 关卡列表：每个拍号 10 关 */
export function buildLevels() {
	const list = [];
	METERS.forEach((m) => {
		const pats = PATTERNS[m.id] || [];
		pats.forEach((p) => {
			list.push({
				id: `${m.id}#${p.lv}`,
				meterId: m.id,
				meter: m,
				lv: p.lv,
				title: p.title,
				bars: p.bars,
				bpm: p.bpm,
				tip: p.tip,
			});
		});
	});
	return list;
}

export const LEVELS = buildLevels();

/** 判定档位（毫秒）。窗口不随速度变：速度越快，同样的窗口自然越难 */
export const JUDGE = {
	perfect: 40,
	great: 80,
	good: 130,
	// 超过这个范围才认为是"空拍"（无目标的多余击打）
	ghost: 220,
};

export const JUDGE_LABEL = {
	perfect: "完美",
	great: "很准",
	good: "还行",
	miss: "漏拍",
	extra: "多打",
};

/** 分数：满分 100，命中按档位给分，多打每次扣 4 分 */
export function scoreOf(judge) {
	return judge === "perfect" ? 100 : judge === "great" ? 72 : judge === "good" ? 40 : 0;
}

export function gradeOf(accuracy) {
	if (accuracy >= 95) return { g: "S", text: "稳如节拍器" };
	if (accuracy >= 85) return { g: "A", text: "很稳" };
	if (accuracy >= 70) return { g: "B", text: "基本在拍上" };
	if (accuracy >= 50) return { g: "C", text: "还需要数拍子" };
	return { g: "D", text: "先把速度放慢" };
}
