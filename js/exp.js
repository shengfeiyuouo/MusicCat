// 经验与等级：全 App 共用的一套成长体系（纯本地存储，离线可用）。
//
// 等级规则：100 经验为一级，之后每一级所需经验比上一级多 100：
//   Lv.1 → Lv.2：100 经验
//   Lv.2 → Lv.3：200 经验
//   Lv.3 → Lv.4：300 经验 ……
// 即 Lv.n 升 Lv.(n+1) 需要 100 × n 经验（Lv.n 内进度 0 ~ 100n）。
//
// 经验来源：
//   - 每日登录打卡（连续第 7 天起每 7 天有额外奖励）
//   - App 使用时长（每满 1 分钟 +1，每日上限 30）
//   - 通关节奏训练（每关首次 20、重复 5 且每日最多 5 次、单个拍号全部通关 50）
//   - 阅读基本乐理课程（每课首次 8、板块全部学完 40、全书学完 100）
//   - 阅读文档文章（每篇首次 5）

const EXP_KEY = "mb_exp_v1";
// 经验获得记录最多保留条数（新的在前）
const LOG_MAX = 80;

export const EXP_RULES = {
	loginBase: 10,
	loginStreakEvery: 7,
	loginStreakBonus: 10,
	usageSecPerExp: 60,
	usageDailyCap: 30,
	rhythmFirstClear: 20,
	rhythmRepeatClear: 5,
	rhythmRepeatDailyCap: 5,
	rhythmMeterBonus: 50,
	theoryChapter: 8,
	theoryModuleBonus: 40,
	theoryAllBonus: 100,
	articleFirst: 5,
};

// 等级称号（按等级段切换）
const TITLES = [
	{ min: 1, max: 2, title: "初识音符" },
	{ min: 3, max: 5, title: "节奏学徒" },
	{ min: 6, max: 9, title: "自律达人" },
	{ min: 10, max: 14, title: "乐理达人" },
	{ min: 15, max: 19, title: "音乐学霸" },
	{ min: 20, max: 999999, title: "音乐大师" },
];

function pad2(n) {
	return n < 10 ? "0" + n : "" + n;
}

export function dateKey(d) {
	const x = d || new Date();
	return x.getFullYear() + "-" + pad2(x.getMonth() + 1) + "-" + pad2(x.getDate());
}

function asObj(v) {
	return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}

function asNum(v) {
	const n = Number(v);
	return isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function blankState() {
	return {
		version: 1,
		total: 0,
		login: { lastDate: "", streak: 0 },
		day: { date: "", usageSec: 0, usageExp: 0, rhythmRepeat: 0 },
		log: [],
		done: {
			rhythmLevels: {},
			rhythmMeters: {},
			theoryChapters: {},
			theoryModules: {},
			theoryAll: false,
			articles: {},
		},
	};
}

const DONE_MAPS = [
	"rhythmLevels",
	"rhythmMeters",
	"theoryChapters",
	"theoryModules",
	"articles",
];

function normalize(raw) {
	const base = blankState();
	if (!raw || typeof raw !== "object") return base;
	base.total = asNum(raw.total);
	const login = asObj(raw.login);
	base.login.lastDate = typeof login.lastDate === "string" ? login.lastDate : "";
	base.login.streak = asNum(login.streak);
	const day = asObj(raw.day);
	base.day.date = typeof day.date === "string" ? day.date : "";
	base.day.usageSec = asNum(day.usageSec);
	base.day.usageExp = Math.min(asNum(day.usageExp), EXP_RULES.usageDailyCap);
	base.day.rhythmRepeat = Math.min(asNum(day.rhythmRepeat), EXP_RULES.rhythmRepeatDailyCap);
	const done = asObj(raw.done);
	DONE_MAPS.forEach((k) => {
		base.done[k] = Object.assign({}, asObj(done[k]));
	});
	base.done.theoryAll = !!done.theoryAll;
	// 经验记录：容错读取，坏的条目丢掉，最多保留 LOG_MAX 条
	const log = Array.isArray(raw.log) ? raw.log : [];
	base.log = [];
	for (let i = 0; i < log.length && base.log.length < LOG_MAX; i++) {
		const e = log[i];
		if (!e || typeof e !== "object") continue;
		const amount = asNum(e.amount);
		if (!amount) continue;
		base.log.push({
			t: asNum(e.t),
			amount,
			src: typeof e.src === "string" && e.src ? e.src : "other",
			label: typeof e.label === "string" && e.label ? e.label : "获得经验",
			mergeKey: typeof e.mergeKey === "string" ? e.mergeKey : "",
		});
	}
	return base;
}

// 写入经验记录：新的在前；带 mergeKey 的（如使用时长）同一天合并成一条累计
function pushLogs(state, entries) {
	const list = Array.isArray(state.log) ? state.log : [];
	const now = Date.now();
	const today = dateKey(new Date(now));
	(entries || []).forEach((e) => {
		const amount = asNum(e && e.amount);
		if (!amount) return;
		const src = (e && e.src) || "other";
		const label = (e && e.label) || "获得经验";
		const mk = (e && e.mergeKey) || "";
		if (mk) {
			for (let i = 0; i < list.length; i++) {
				const old = list[i];
				if (
					old &&
					old.mergeKey === mk &&
					dateKey(new Date(old.t || 0)) === today
				) {
					old.amount = asNum(old.amount) + amount;
					old.t = now;
					old.label = label;
					return;
				}
			}
		}
		list.unshift({ t: now, amount, src, label, mergeKey: mk });
	});
	if (list.length > LOG_MAX) list.length = LOG_MAX;
	state.log = list;
}

function loadState() {
	try {
		return normalize(uni.getStorageSync(EXP_KEY));
	} catch (e) {
		return blankState();
	}
}

function saveState(s) {
	try {
		uni.setStorageSync(EXP_KEY, s);
	} catch (e) {}
}

// 跨天：使用时长、重复通关次数每天清零；累计经验与已得奖励保留
function ensureDay(s, today) {
	const key = today || dateKey();
	if (s.day.date !== key) {
		s.day = { date: key, usageSec: 0, usageExp: 0, rhythmRepeat: 0 };
	}
}

export function titleOfLevel(level) {
	const n = Math.max(1, Math.floor(Number(level) || 1));
	for (let i = 0; i < TITLES.length; i++) {
		const t = TITLES[i];
		if (n >= t.min && n <= t.max) return t.title;
	}
	return TITLES[TITLES.length - 1].title;
}

export function levelNeed(level) {
	return 100 * Math.max(1, Math.floor(Number(level) || 1));
}

// 根据累计经验算等级、当前等级内进度与距下一级还差多少
export function levelInfo(total) {
	const t = asNum(total);
	let level = 1;
	let start = 0;
	let need = 100;
	let guard = 0;
	while (t >= start + need && guard < 100000) {
		start += need;
		level += 1;
		need = 100 * level;
		guard += 1;
	}
	const inLevel = t - start;
	return {
		level,
		title: titleOfLevel(level),
		levelStart: start,
		levelEnd: start + need,
		inLevel,
		need,
		remain: Math.max(0, need - inLevel),
		percent: Math.max(0, Math.min(100, Math.round((inLevel / need) * 1000) / 10)),
	};
}

function zeroResult(state, extra) {
	const info = levelInfo(state.total);
	return Object.assign(
		{
			gained: 0,
			total: state.total,
			level: info.level,
			title: info.title,
			levelUp: null,
		},
		extra || {},
	);
}

// 统一加经验：返回本次增加、升级信息；logs 为写入经验记录的分项
function grant(state, amount, logs) {
	const add = asNum(amount);
	if (!add) return zeroResult(state);
	const before = levelInfo(state.total).level;
	state.total = asNum(state.total) + add;
	const after = levelInfo(state.total);
	pushLogs(
		state,
		logs && logs.length
			? logs
			: [{ amount: add, src: "other", label: "获得经验" }],
	);
	return {
		gained: add,
		total: state.total,
		level: after.level,
		title: after.title,
		levelUp:
			after.level > before
				? { from: before, to: after.level, title: after.title }
				: null,
	};
}

// 我的页 / 顶栏展示用：当前等级、等级内经验、进度、连续打卡等
export function getExpSummary() {
	const s = loadState();
	const today = dateKey();
	ensureDay(s, today);
	const info = levelInfo(s.total);
	return {
		total: s.total,
		level: info.level,
		title: info.title,
		levelStart: info.levelStart,
		levelEnd: info.levelEnd,
		inLevel: info.inLevel,
		need: info.need,
		remain: info.remain,
		percent: info.percent,
		streak: s.login.streak || 0,
		loginDone: s.login.lastDate === today,
		usageSec: s.day.usageSec,
		usageExp: s.day.usageExp,
	};
}

// 每日登录打卡：每天首次调用发经验，连续打卡累计天数（断签从 1 重新算）
export function rewardLogin(now) {
	const stamp = now == null ? Date.now() : now;
	const d = new Date(stamp);
	const today = dateKey(d);
	const yKey = dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
	const s = loadState();
	ensureDay(s, today);
	if (s.login.lastDate === today) {
		return zeroResult(s, {
			reason: "login",
			already: true,
			streak: s.login.streak,
			bonus: 0,
		});
	}
	const streak = s.login.lastDate === yKey ? asNum(s.login.streak) + 1 : 1;
	s.login.lastDate = today;
	s.login.streak = streak;
	let amount = EXP_RULES.loginBase;
	let bonus = 0;
	if (streak % EXP_RULES.loginStreakEvery === 0) {
		bonus = EXP_RULES.loginStreakBonus;
		amount += bonus;
	}
	const label =
		bonus > 0 ? "每日打卡 · 连续" + streak + "天" : "每日打卡";
	const res = grant(s, amount, [{ amount, src: "login", label }]);
	saveState(s);
	return Object.assign(res, {
		reason: "login",
		already: false,
		streak,
		bonus,
	});
}

// App 使用时长：seconds 为本段前台停留秒数；每满 60 秒 +1 经验，每天最多 30 点
export function tickUsage(seconds) {
	const sec = Math.max(0, Math.floor(Number(seconds) || 0));
	if (!sec) {
		const s0 = loadState();
		return zeroResult(s0, { reason: "usage" });
	}
	const s = loadState();
	ensureDay(s, dateKey());
	s.day.usageSec += sec;
	const reached = Math.min(
		EXP_RULES.usageDailyCap,
		Math.floor(s.day.usageSec / EXP_RULES.usageSecPerExp),
	);
	const add = Math.max(0, reached - s.day.usageExp);
	let res;
	if (add > 0) {
		s.day.usageExp = reached;
		res = grant(s, add, [
			{
				amount: add,
				src: "usage",
				label: "使用时长",
				mergeKey: "usage",
			},
		]);
	} else {
		res = zeroResult(s);
	}
	saveState(s);
	return Object.assign(res, {
		reason: "usage",
		usageSec: s.day.usageSec,
		usageExp: s.day.usageExp,
	});
}

// 节奏训练：通过一关才结算。
// 每关首次通关 20；已通关关卡重复练习 5（每天最多计 5 次）；
// 某拍号全部关卡通过（宝箱点亮）首次额外 50。
export function rewardRhythm(levelId, meterId, opts) {
	const o = opts || {};
	const s = loadState();
	ensureDay(s, dateKey());
	const items = [];
	let firstClear = false;
	let repeat = false;
	let meterBonus = false;
	if (!o.passed || !levelId) {
		return zeroResult(s, {
			reason: "rhythm",
			items,
			firstClear,
			repeat,
			meterBonus,
		});
	}
	let amount = 0;
	if (!s.done.rhythmLevels[levelId]) {
		s.done.rhythmLevels[levelId] = 1;
		amount += EXP_RULES.rhythmFirstClear;
		firstClear = true;
		items.push({ type: "first", exp: EXP_RULES.rhythmFirstClear });
	} else if (s.day.rhythmRepeat < EXP_RULES.rhythmRepeatDailyCap) {
		s.day.rhythmRepeat += 1;
		amount += EXP_RULES.rhythmRepeatClear;
		repeat = true;
		items.push({ type: "repeat", exp: EXP_RULES.rhythmRepeatClear });
	}
	if (o.allCleared && meterId && !s.done.rhythmMeters[meterId]) {
		s.done.rhythmMeters[meterId] = 1;
		amount += EXP_RULES.rhythmMeterBonus;
		meterBonus = true;
		items.push({ type: "meter", exp: EXP_RULES.rhythmMeterBonus });
	}
	// 经验记录分项：与上面累计的经验一一对应
	const logs = [];
	const lvName = o.title ? " · " + o.title : "";
	if (firstClear) {
		logs.push({
			amount: EXP_RULES.rhythmFirstClear,
			src: "rhythm",
			label: "节奏训练首次通关" + lvName,
		});
	} else if (repeat) {
		logs.push({
			amount: EXP_RULES.rhythmRepeatClear,
			src: "rhythm",
			label: "节奏训练重复通关" + lvName,
		});
	}
	if (meterBonus) {
		logs.push({
			amount: EXP_RULES.rhythmMeterBonus,
			src: "rhythm",
			label:
				"拍号全部通关" + (o.meterName ? " · " + o.meterName : ""),
		});
	}
	const res = amount ? grant(s, amount, logs) : zeroResult(s);
	saveState(s);
	return Object.assign(res, {
		reason: "rhythm",
		items,
		firstClear,
		repeat,
		meterBonus,
		repeatLeft: Math.max(0, EXP_RULES.rhythmRepeatDailyCap - s.day.rhythmRepeat),
	});
}

// 基本乐理：每课首次阅读 8；该板块课程全部学完 40；全书 175 课学完 100
export function rewardTheoryChapter(opts) {
	const o = opts || {};
	const chapterNo = Number(o.chapterNo);
	const s = loadState();
	ensureDay(s, dateKey());
	const items = [];
	let chapterFirst = false;
	let moduleDone = false;
	let allDone = false;
	if (!chapterNo || chapterNo < 0) {
		return zeroResult(s, {
			reason: "theory",
			items,
			chapterFirst,
			moduleDone,
			allDone,
		});
	}
	let amount = 0;
	if (!s.done.theoryChapters[chapterNo]) {
		s.done.theoryChapters[chapterNo] = 1;
		amount += EXP_RULES.theoryChapter;
		chapterFirst = true;
		items.push({ type: "chapter", exp: EXP_RULES.theoryChapter });
	}
	const mi = o.moduleIndex == null ? null : Number(o.moduleIndex);
	if (
		mi != null &&
		o.moduleTotal > 0 &&
		o.moduleDone >= o.moduleTotal &&
		!s.done.theoryModules[mi]
	) {
		s.done.theoryModules[mi] = 1;
		amount += EXP_RULES.theoryModuleBonus;
		moduleDone = true;
		items.push({ type: "module", exp: EXP_RULES.theoryModuleBonus, moduleIndex: mi });
	}
	if (o.allTotal > 0 && o.allDone >= o.allTotal && !s.done.theoryAll) {
		s.done.theoryAll = true;
		amount += EXP_RULES.theoryAllBonus;
		allDone = true;
		items.push({ type: "all", exp: EXP_RULES.theoryAllBonus });
	}
	// 经验记录分项：本课 / 板块 / 全书奖励各记一条
	const logs = [];
	if (chapterFirst) {
		logs.push({
			amount: EXP_RULES.theoryChapter,
			src: "theory",
			label: "阅读课程" + (o.title ? " · " + o.title : ""),
		});
	}
	if (moduleDone) {
		logs.push({
			amount: EXP_RULES.theoryModuleBonus,
			src: "theory",
			label:
				"乐理板块学完" +
				(o.moduleTitle ? " · " + o.moduleTitle : ""),
		});
	}
	if (allDone) {
		logs.push({
			amount: EXP_RULES.theoryAllBonus,
			src: "theory",
			label: "基本乐理全书学完",
		});
	}
	const res = amount ? grant(s, amount, logs) : zeroResult(s);
	saveState(s);
	return Object.assign(res, {
		reason: "theory",
		items,
		chapterFirst,
		moduleDone,
		allDone,
	});
}

// 阅读文档文章（使用文档 / 更新记录）：每篇首次 5
const ARTICLE_NAMES = { doc_guide: "使用文档", doc_update: "更新记录" };
export function rewardArticle(articleId, title) {
	const id = String(articleId || "");
	const s = loadState();
	ensureDay(s, dateKey());
	const items = [];
	if (!id || s.done.articles[id]) {
		return zeroResult(s, { reason: "article", items, articleId: id });
	}
	s.done.articles[id] = 1;
	const name = title || ARTICLE_NAMES[id] || id;
	const res = grant(s, EXP_RULES.articleFirst, [
		{
			amount: EXP_RULES.articleFirst,
			src: "article",
			label: "阅读文章 · " + name,
		},
	]);
	items.push({ type: "article", exp: EXP_RULES.articleFirst, articleId: id });
	saveState(s);
	return Object.assign(res, {
		reason: "article",
		items,
		articleId: id,
	});
}

// 经验获得记录（新的在前），供「我的」页点经验条弹层展示
export function getExpLog(limit) {
	const s = loadState();
	const list = Array.isArray(s.log) ? s.log : [];
	const n =
		limit == null ? LOG_MAX : Math.max(0, Math.floor(Number(limit) || 0));
	return list.slice(0, n).map((e) => Object.assign({}, e));
}
