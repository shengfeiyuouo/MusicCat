// 全局设置（设置页「通知与提醒 / 音频输出 / 判定与校准」共用）
// 存在 uni storage 的 mb_app_settings 里；提醒的「今天已提醒过」记在 mb_remind_log。

const KEY = "mb_app_settings";
const REMIND_KEY = "mb_remind_log";

export const DEFAULT_SETTINGS = {
	// ---- 通知与提醒 ----
	practiceReminder: false,
	practiceTime: "20:00",
	checkinReminder: false,
	checkinTime: "09:00",
	dnd: false,
	dndStart: "23:00",
	dndEnd: "08:00",
	// ---- 音频输出 ----
	// 缓冲大小 → AudioContext 的 latencyHint：interactive 低延迟 / balanced 均衡 / playback 稳定
	buffer: "interactive",
	// 听感延迟校准（毫秒）：正数 = 实际听到的比预期晚，判定时刻往前挪
	audioLatencyMs: 0,
	// ---- 判定与校准 ----
	// 触控延迟补偿（毫秒）：触屏上报慢的话往正方向调
	touchDelayMs: 0,
	// 判定灵敏度：判定窗口缩放，<1 更严格，>1 更宽松
	judgeScale: 1,
};

export const BUFFER_OPTIONS = [
	{ value: "interactive", label: "低延迟" },
	{ value: "balanced", label: "均衡" },
	{ value: "playback", label: "稳定" },
];

export const JUDGE_OPTIONS = [
	{ value: 0.8, label: "严格" },
	{ value: 1, label: "标准" },
	{ value: 1.25, label: "宽松" },
];

const num = (v, def, min, max) => {
	const n = Number(v);
	if (!Number.isFinite(n)) return def;
	return Math.max(min, Math.min(max, n));
};
const bool = (v, def) => (typeof v === "boolean" ? v : def);
const hhmm = (v, def) => {
	if (typeof v !== "string" || !/^\d{2}:\d{2}$/.test(v)) return def;
	const [h, m] = v.split(":").map(Number);
	return h >= 0 && h <= 23 && m >= 0 && m <= 59 ? v : def;
};

/** 读设置：缺失或非法的字段回落到默认值 */
export function loadAppSettings() {
	let s = {};
	try {
		const raw = uni.getStorageSync(KEY);
		if (raw && typeof raw === "object") s = raw;
	} catch (e) {}
	const d = DEFAULT_SETTINGS;
	return {
		practiceReminder: bool(s.practiceReminder, d.practiceReminder),
		practiceTime: hhmm(s.practiceTime, d.practiceTime),
		checkinReminder: bool(s.checkinReminder, d.checkinReminder),
		checkinTime: hhmm(s.checkinTime, d.checkinTime),
		dnd: bool(s.dnd, d.dnd),
		dndStart: hhmm(s.dndStart, d.dndStart),
		dndEnd: hhmm(s.dndEnd, d.dndEnd),
		buffer: BUFFER_OPTIONS.some((o) => o.value === s.buffer) ? s.buffer : d.buffer,
		audioLatencyMs: num(s.audioLatencyMs, d.audioLatencyMs, -200, 200),
		touchDelayMs: num(s.touchDelayMs, d.touchDelayMs, -150, 150),
		judgeScale: JUDGE_OPTIONS.some((o) => o.value === s.judgeScale) ? s.judgeScale : d.judgeScale,
	};
}

export function saveAppSettings(s) {
	try {
		uni.setStorageSync(KEY, s);
	} catch (e) {}
}

/** 只改某几个字段并落盘，返回合并后的完整设置 */
export function patchAppSettings(patch) {
	const next = Object.assign(loadAppSettings(), patch);
	saveAppSettings(next);
	return next;
}

// ------------------------------------------------------------
// 提醒：App 启动 / 回到前台时检查一次，每天每种提醒只弹一次
// ------------------------------------------------------------
function toMin(str) {
	const m = /^(\d{2}):(\d{2})$/.exec(str || "");
	return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
}

function dayKey(d) {
	const p = (n) => (n < 10 ? "0" + n : "" + n);
	return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

/** 当前是否落在免打扰时段（跨零点也算） */
export function inDnd(s, d) {
	if (!s.dnd) return false;
	const now = d.getHours() * 60 + d.getMinutes();
	const a = toMin(s.dndStart);
	const b = toMin(s.dndEnd);
	if (a < 0 || b < 0) return false;
	return a <= b ? now >= a && now < b : now >= a || now < b;
}

/** 到点该提醒的条目（未到点 / 免打扰中返回空数组） */
export function dueReminders(s, d) {
	if (inDnd(s, d)) return [];
	const now = d.getHours() * 60 + d.getMinutes();
	const list = [];
	if (s.practiceReminder && now >= toMin(s.practiceTime)) {
		list.push({ key: "practice", title: "练习提醒", content: "今天还没练琴，来弹两分钟吧。" });
	}
	if (s.checkinReminder && now >= toMin(s.checkinTime)) {
		list.push({ key: "checkin", title: "打卡提醒", content: "别忘了今天的打卡。" });
	}
	return list;
}

function readLog() {
	try {
		const raw = uni.getStorageSync(REMIND_KEY);
		if (raw && typeof raw === "object") return raw;
	} catch (e) {}
	return {};
}

function markShown(keys, d) {
	const log = readLog();
	log.day = dayKey(d);
	log.keys = keys;
	try {
		uni.setStorageSync(REMIND_KEY, log);
	} catch (e) {}
}

/**
 * 检查并弹出到点的提醒；每天每种只弹一次。
 * @returns {boolean} 是否弹了提醒
 */
export function maybeRemind() {
	try {
		const now = new Date();
		const s = loadAppSettings();
		const due = dueReminders(s, now);
		if (!due.length) return false;
		const log = readLog();
		const shown = log.day === dayKey(now) && Array.isArray(log.keys) ? log.keys : [];
		const todo = due.filter((r) => !shown.includes(r.key));
		if (!todo.length) return false;
		const first = todo[0];
		markShown(
			shown.concat(todo.map((r) => r.key)),
			now,
		);
		uni.showModal({
			title: first.title,
			content: first.content,
			showCancel: todo.length > 1,
			cancelText: "稍后",
			confirmText: "去练习",
			success: (res) => {
				if (res.confirm) {
					try {
						uni.reLaunch({ url: "/pages/index/index" });
					} catch (e) {}
				}
			},
		});
		return true;
	} catch (e) {
		return false;
	}
}
