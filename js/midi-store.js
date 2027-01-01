// ============================================================
// MIDI 本地配置与已知设备（离线持久化，uni storage）
// - 全局设置：自动连接 / 音符显示（MIDI设备管理页的开关）
// - 已知设备：连接过的键盘，供「我的设备」列表与自动重连
// 所有读写都做异常兜底，H5 / 无 uni 环境下也不抛错。
// ============================================================

const PREF_KEY = "mb_midi_prefs_v1";
const DEVICE_KEY = "mb_midi_devices_v1";
const MAX_KNOWN = 8;

export const DEFAULT_MIDI_PREFS = {
	autoConnect: true,
	showNote: true,
};

function readRaw(key) {
	try {
		if (typeof uni === "undefined" || typeof uni.getStorageSync !== "function") return null;
		return uni.getStorageSync(key);
	} catch (e) {
		return null;
	}
}

function writeRaw(key, value) {
	try {
		if (typeof uni === "undefined" || typeof uni.setStorageSync !== "function") return;
		uni.setStorageSync(key, value);
	} catch (e) {}
}

function toRssi(v) {
	const n = Number(v);
	return v != null && isFinite(n) ? Math.round(n) : null;
}

// ---------- 全局设置 ----------

export function loadMidiPrefs() {
	const raw = readRaw(PREF_KEY);
	const s = raw && typeof raw === "object" ? raw : {};
	const d = DEFAULT_MIDI_PREFS;
	return {
		autoConnect: typeof s.autoConnect === "boolean" ? s.autoConnect : d.autoConnect,
		showNote: typeof s.showNote === "boolean" ? s.showNote : d.showNote,
	};
}

/** 只改传入的字段并落盘，返回合并后的完整设置 */
export function patchMidiPrefs(patch) {
	const next = Object.assign(loadMidiPrefs(), patch || {});
	writeRaw(PREF_KEY, next);
	return next;
}

// ---------- 已知设备 ----------

function normalizeDevice(d) {
	if (!d || typeof d !== "object" || !d.deviceId) return null;
	return {
		deviceId: String(d.deviceId),
		name: String(d.name || "MIDI 设备"),
		rssi: toRssi(d.rssi),
		lastAt: Number(d.lastAt) || 0,
	};
}

export function listKnownDevices() {
	const raw = readRaw(DEVICE_KEY);
	if (!Array.isArray(raw)) return [];
	const list = [];
	raw.forEach((d) => {
		const n = normalizeDevice(d);
		if (n && !list.some((x) => x.deviceId === n.deviceId)) list.push(n);
	});
	list.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
	return list.slice(0, MAX_KNOWN);
}

function saveKnown(list) {
	writeRaw(DEVICE_KEY, list.slice(0, MAX_KNOWN));
}

/** 连接成功或扫到已知设备时写入/更新，返回更新后的列表 */
export function rememberMidiDevice(dev) {
	if (!dev || !dev.deviceId) return listKnownDevices();
	const list = listKnownDevices();
	const old = list.find((d) => d.deviceId === dev.deviceId);
	const next = list.filter((d) => d.deviceId !== dev.deviceId);
	next.unshift({
		deviceId: String(dev.deviceId),
		name: String(dev.name || (old && old.name) || "MIDI 设备"),
		rssi: toRssi(dev.rssi) != null ? toRssi(dev.rssi) : old ? old.rssi : null,
		lastAt: Date.now(),
	});
	saveKnown(next);
	return listKnownDevices();
}

/** 扫描到已知设备的信号强度时只更新 rssi，不改变连接顺序 */
export function updateKnownRssi(deviceId, rssi) {
	if (!deviceId || toRssi(rssi) == null) return listKnownDevices();
	const list = listKnownDevices();
	const hit = list.find((d) => d.deviceId === deviceId);
	if (!hit) return list;
	hit.rssi = toRssi(rssi);
	saveKnown(list);
	return list;
}

export function forgetMidiDevice(deviceId) {
	if (!deviceId) return listKnownDevices();
	saveKnown(listKnownDevices().filter((d) => d.deviceId !== deviceId));
	return listKnownDevices();
}

/** 最近一次连接过的设备（自动连接用） */
export function lastKnownDevice() {
	return listKnownDevices()[0] || null;
}
