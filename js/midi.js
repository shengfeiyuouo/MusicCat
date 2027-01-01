// ============================================================
// MIDI 输入内核（BLE-MIDI / Web MIDI）
// 只在逻辑层做：扫描设备、连接、订阅字节流、解析成音符事件。
// 解析出的 noteon/noteoff 通过回调交给页面，页面再走 change: 把
// {midi, freq, volume} 传给 renderjs 的 PianoBridge.play() 发声。
//
// 连接状态与音符事件是全 App 共享的：首页、单音练习、听音训练可同时订阅。
// 页面不直接碰蓝牙 API，避免多处订阅同一设备导致事件丢失或重复。
// 单例持有唯一一条 BLE 连接；谁都不许在页面卸载时 closeAdapter，
// 只有 App 真正退出才释放——否则从首页跳到练习页会把刚连的键盘断掉。
//
// BLE-MIDI 规范（MMA RP-052 / Apple）：
//   Service UUID: 03B80E5A-EDE8-4B33-A751-6CE34EC4C700
//   Characteristic UUID: 7772E5DB-3868-4112-A1A9-F2669D106BF3 (notify)
//   报文: [header(10xxxxxx,含13位时间戳高6位), tsLow(1xxxxxx), status, data1, data2...]
//   支持 running status（后续消息省略 status 字节）
// ============================================================

import {
	rememberMidiDevice,
	updateKnownRssi,
	loadMidiPrefs,
	lastKnownDevice,
} from "./midi-store.js";

export const MIDI_SERVICE_UUID = "03B80E5A-EDE8-4B33-A751-6CE34EC4C700";
export const MIDI_CHAR_UUID = "7772E5DB-3868-4112-A1A9-F2669D106BF3";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const MAX_LOG = 120;

function noteName(note) {
	const n = Number(note);
	if (!isFinite(n)) return "";
	return NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 1);
}

function pad2(n) {
	return n < 10 ? "0" + n : "" + n;
}

function clockText(d) {
	return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
}

// ---------- 字节流解析（纯函数，可独立测试） ----------

function isStatusByte(b) {
	return (b & 0x80) !== 0;
}

// 解析一个 BLE-MIDI 报文，同时返回丢弃字节数（调试页「丢失消息数」）与设备时间戳。
// running status：同一包内若后续字节最高位为 0，沿用上一个 status。
export function parseMidiPacketEx(buffer) {
	const out = { events: [], dropped: 0, timestamp: null };
	if (!buffer) return out;
	const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
	const events = out.events;
	if (!bytes.length) return out;

	// byte0 = header(10xxxxxx) + 时间戳高 6 位；byte1 = 时间戳低 7 位(1xxxxxx)
	let i = 0;
	const header = bytes[i++];
	if ((header & 0x80) === 0) {
		out.dropped = 1; // 非法头，丢弃整包
		return out;
	}
	// 跳过时间戳低位（若存在且最高位为 1）
	if (i < bytes.length && (bytes[i] & 0x80)) {
		out.timestamp = ((header & 0x3f) << 7) | (bytes[i] & 0x7f);
		i++;
	}
	if (i >= bytes.length) {
		out.dropped = 1;
		return out;
	}

	let running = 0;
	while (i < bytes.length) {
		// 先看当前字节是否 status，但不提前消费：
		// running status 下，非 status 字节是数据（note 号），直接交给下面的消息分支处理。
		if (isStatusByte(bytes[i])) {
			const b = bytes[i++];
			// 系统实时消息(0xF8-0xFF)是单字节，不重置 running status
			if (b >= 0xf8 && b <= 0xff) {
				events.push({ type: "realtime", status: b });
				continue;
			}
			running = b;
			if (b === 0xf0) {
				// SysEx：跳到 0xF7 结束，本项目不处理
				let closed = false;
				while (i < bytes.length) {
					if (bytes[i] === 0xf7) {
						closed = true;
						i++;
						break;
					}
					i++;
				}
				if (!closed) out.dropped++;
				running = 0;
				continue;
			}
		}
		const status = running;
		if (!status) {
			out.dropped++;
			i++; // 无有效 status 的游离字节，丢弃
			continue;
		}
		const kind = status & 0xf0;
		const ch = status & 0x0f;
		if (kind === 0x80 || kind === 0x90) {
			// Note Off / Note On 固定 2 个数据字节（note, velocity）。
			// 不能靠「下一位是否 status」判断 velocity 存不存在——running status 下
			// 下一条的 note 字节(<0x80)会被误当成本条 velocity。按规范固定读满 2 字节。
			// Note On velocity=0 等同 Note Off。
			if (i + 1 >= bytes.length) {
				out.dropped++;
				break;
			}
			const note = bytes[i++] & 0x7f;
			const vel = bytes[i++] & 0x7f;
			const on = kind === 0x90 && vel > 0;
			events.push({
				type: on ? "noteon" : "noteoff",
				note,
				velocity: vel,
				channel: ch,
			});
		} else if (kind === 0xb0) {
			// Control Change：固定 2 个数据字节，调试日志需要展示
			if (i + 1 >= bytes.length) {
				out.dropped++;
				break;
			}
			const controller = bytes[i++] & 0x7f;
			const value = bytes[i++] & 0x7f;
			events.push({ type: "cc", controller, value, channel: ch });
		} else if (kind === 0xe0) {
			// Pitch Bend：固定 2 个数据字节
			if (i + 1 >= bytes.length) {
				out.dropped++;
				break;
			}
			i += 2;
		} else if (kind === 0xc0 || kind === 0xd0) {
			// Program Change / Channel Aftertouch：固定 1 个数据字节
			if (i >= bytes.length) {
				out.dropped++;
				break;
			}
			i++;
		} else {
			// 其他未知状态：跳过一个数据字节，避免死循环
			if (i < bytes.length) i++;
			out.dropped++;
		}
	}
	return out;
}

// 兼容旧调用：只要事件数组
export function parseMidiPacket(buffer) {
	return parseMidiPacketEx(buffer).events;
}

// Web MIDI 给的是原始 MIDI 报文，没有 BLE 的 2 字节时间戳头。
// 这里按标准 MIDI 消息长度解析；running status 与 BLE 版保持一致。
export function parseRawMidiEx(data) {
	const out = { events: [], dropped: 0, timestamp: null };
	if (!data) return out;
	const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
	const events = out.events;
	if (!bytes.length) return out;
	let i = 0;
	let running = 0;
	while (i < bytes.length) {
		const b = bytes[i];
		if (b & 0x80) {
			i++;
			if (b >= 0xf8 && b <= 0xff) {
				events.push({ type: "realtime", status: b });
				continue;
			}
			if (b === 0xf0) {
				let closed = false;
				while (i < bytes.length) {
					if (bytes[i] === 0xf7) {
						closed = true;
						i++;
						break;
					}
					i++;
				}
				if (!closed) out.dropped++;
				running = 0;
				continue;
			}
			running = b;
		}
		if (!running) {
			out.dropped++;
			i++;
			continue;
		}
		const kind = running & 0xf0;
		const ch = running & 0x0f;
		if (kind === 0x80 || kind === 0x90) {
			if (i + 1 >= bytes.length) {
				out.dropped++;
				break;
			}
			const note = bytes[i++] & 0x7f;
			const vel = bytes[i++] & 0x7f;
			const on = kind === 0x90 && vel > 0;
			events.push({ type: on ? "noteon" : "noteoff", note, velocity: vel, channel: ch });
		} else if (kind === 0xb0) {
			if (i + 1 >= bytes.length) {
				out.dropped++;
				break;
			}
			const controller = bytes[i++] & 0x7f;
			const value = bytes[i++] & 0x7f;
			events.push({ type: "cc", controller, value, channel: ch });
		} else if (kind === 0xe0) {
			if (i + 1 >= bytes.length) {
				out.dropped++;
				break;
			}
			i += 2;
		} else if (kind === 0xc0 || kind === 0xd0) {
			if (i >= bytes.length) {
				out.dropped++;
				break;
			}
			i++;
		} else {
			if (i < bytes.length) i++;
			out.dropped++;
		}
	}
	return out;
}

export function parseRawMidi(data) {
	return parseRawMidiEx(data).events;
}

// MIDI 音高号 → 频率（A4=69 → 440Hz）
export function midiToFreq(note) {
	return 440 * Math.pow(2, (note - 69) / 12);
}

// ---------- 蓝牙地址转字节（uni BLE API 用） ----------

function uuidToBytes(uuid) {
	const hex = String(uuid || "").replace(/-/g, "");
	const out = [];
	for (let i = 0; i < hex.length; i += 2) {
		out.push(parseInt(hex.slice(i, i + 2), 16));
	}
	return new Uint8Array(out).buffer;
}

// Android 12+ 蓝牙扫描/连接是危险权限，不能只靠 manifest 声明。
// 已授权时 plus.android.requestPermissions 会直接成功；H5/iOS 直接跳过。
function requestBlePermission() {
	if (typeof plus === "undefined" || !plus.android || !plus.android.requestPermissions) {
		return Promise.resolve(true);
	}
	const permissions = [
		"android.permission.ACCESS_FINE_LOCATION",
		"android.permission.BLUETOOTH_SCAN",
		"android.permission.BLUETOOTH_CONNECT",
		"android.permission.BLUETOOTH_ADVERTISE",
	];
	return new Promise((resolve) => {
		try {
			plus.android.requestPermissions(
				permissions,
				() => resolve(true),
				() => resolve(false),
			);
		} catch (e) {
			resolve(false);
		}
	});
}

// ---------- MidiInput 类 ----------

export class MidiInput {
	constructor() {
		this.devices = [];
		this.connectedId = "";
		this.connectedName = "";
		// 单个回调：保留给首页旧代码兼容，新页面统一走订阅集合
		this.onEvent = null; // (event) => void
		this.onState = null; // ({connected, name, deviceId}) => void
		this._eventSubs = new Set(); // 多页面订阅音符
		this._stateSubs = new Set(); // 多页面订阅连接状态
		this._lastState = { connected: false, name: "", deviceId: "" };
		this._foundHandler = null;
		this._notifyHandler = null;
		this._scanTimer = null;
		this._adapterHandler = null;
		this._connectionHandler = null;
		this._running = false;
		// 调试页统计与消息日志（接收帧到达时更新，页面只读）
		this._stats = { received: 0, dropped: 0, latencyMs: null, lastAt: 0 };
		this._log = [];
		this._autoAttemptAt = 0;
		this._autoConnecting = false;
		// 连接尝试编号：断开 / 新连接时递增，用于让过期的异步回调失效
		this._connectSeq = 0;
	}

	// ===== 全局订阅：首页与练习页可同时监听同一条 MIDI 连接 =====
	// 返回退订函数，页面 onHide/onUnload 必须调用，避免对已销毁页面写数据。
	subscribeEvent(fn) {
		if (typeof fn !== "function") return () => {};
		this._eventSubs.add(fn);
		return () => this._eventSubs.delete(fn);
	}
	subscribeState(fn) {
		if (typeof fn !== "function") return () => {};
		this._stateSubs.add(fn);
		if (fn !== this.onState) {
			try {
				fn(Object.assign({}, this._lastState));
			} catch (e) {}
		}
		return () => this._stateSubs.delete(fn);
	}
	// 新页面进入时可读当前连接状态，立刻显示"已连接 XX"，不必等下一次事件
	getStatus() {
		return Object.assign({}, this._lastState);
	}
	// 统一派发：先同步 lastState，再通知单回调（首页）+ 所有订阅者（练习页）
	_emitState(state) {
		const s = state || {};
		this._lastState = {
			connected: !!s.connected,
			name: s.name || "",
			deviceId: s.deviceId || "",
			error: s.error || "",
			detail: s.detail,
		};
		if (this.onState) {
			try {
				this.onState(s);
			} catch (e) {}
		}
		this._stateSubs.forEach((fn) => {
			try {
				fn(s);
			} catch (e) {}
		});
	}
	_emitEvent(event) {
		if (this.onEvent) {
			try {
				this.onEvent(event);
			} catch (e) {}
		}
		this._eventSubs.forEach((fn) => {
			try {
				fn(event);
			} catch (e) {}
		});
	}

	// ===== 调试页数据：统计 / 日志 =====
	_pushLog(events) {
		if (!events || !events.length) return;
		const time = clockText(new Date());
		events.forEach((ev) => {
			let text = "";
			if (ev.type === "noteon") {
				text = `Note On: ${noteName(ev.note)} (${ev.note}), Velocity: ${ev.velocity}`;
			} else if (ev.type === "noteoff") {
				text = `Note Off: ${noteName(ev.note)} (${ev.note})`;
			} else if (ev.type === "cc") {
				text = `Control Change: CC ${ev.controller} = ${ev.value}`;
			} else if (ev.type === "realtime") {
				text = `Realtime: 0x${Number(ev.status).toString(16).toUpperCase()}`;
			}
			if (text) this._log.push({ time, text });
		});
		if (this._log.length > MAX_LOG) this._log.splice(0, this._log.length - MAX_LOG);
	}
	_recordPacket(packet, handleMs) {
		if (!packet) return;
		const events = packet.events || [];
		this._stats.received += events.length;
		this._stats.dropped += packet.dropped || 0;
		this._stats.lastAt = Date.now();
		if (typeof handleMs === "number" && isFinite(handleMs)) {
			this._stats.latencyMs = Math.max(0, Math.round(handleMs * 10) / 10);
		}
		this._pushLog(events);
		return events;
	}
	getStats() {
		return {
			received: this._stats.received,
			dropped: this._stats.dropped,
			latencyMs: this._stats.latencyMs,
			lastAt: this._stats.lastAt,
			connected: !!this._lastState.connected,
			name: this._lastState.name || "",
			deviceId: this._lastState.deviceId || "",
		};
	}
	resetStats() {
		this._stats = { received: 0, dropped: 0, latencyMs: null, lastAt: 0 };
	}
	clearLog() {
		this._log = [];
	}
	getLog() {
		return this._log.slice();
	}
	requestLatencyTest() {
		this._stats.latencyMs = null;
	}

	// 自动连接上次使用的设备：只在设置打开且当前未连接时尝试，失败静默
	autoConnect() {
		const prefs = loadMidiPrefs();
		if (!prefs.autoConnect) return Promise.resolve(false);
		if (this._lastState.connected || this.connectedId) return Promise.resolve(true);
		if (this._autoConnecting || !this.isBleAvailable()) return Promise.resolve(false);
		const last = lastKnownDevice();
		if (!last || !last.deviceId) return Promise.resolve(false);
		const now = Date.now();
		if (now - this._autoAttemptAt < 10000) return Promise.resolve(false);
		this._autoAttemptAt = now;
		this._autoConnecting = true;
		return this.connect(last.deviceId, last.name)
			.then(() => {
				this._autoConnecting = false;
				return true;
			})
			.catch(() => {
				this._autoConnecting = false;
				return false;
			});
	}

	// 蓝牙是否可用（App 端）
	isBleAvailable() {
		return typeof uni !== "undefined" && typeof uni.openBluetoothAdapter === "function";
	}

	// H5 是否支持 Web MIDI
	isWebMidiAvailable() {
		return (
			typeof navigator !== "undefined" && typeof navigator.requestMIDIAccess === "function"
		);
	}

	// 初始化蓝牙适配器（返回 Promise）
	initBle() {
		if (!this.isBleAvailable()) return Promise.reject(new Error("当前环境不支持蓝牙"));
		if (this._running) return Promise.resolve();
		return requestBlePermission().then((granted) => {
			if (!granted) throw new Error("蓝牙权限未授权");
			return new Promise((resolve, reject) => {
				uni.openBluetoothAdapter({
					success: () => {
						this._running = true;
						if (!this._adapterHandler && typeof uni.onBluetoothAdapterStateChange === "function") {
							this._adapterHandler = (res) => {
							if (res && res.available === false) {
								this._running = false;
								this._emitState({ connected: false, name: "", deviceId: "" });
							}
							};
							uni.onBluetoothAdapterStateChange(this._adapterHandler);
						}
						resolve();
					},
					fail: (err) => reject(err),
				});
			});
		});
	}

	// 扫描 BLE-MIDI 设备。onFound(devices) 持续回调；durationMs 后自动停止。
	scan(durationMs = 8000, onFound) {
		return this.initBle().then(
			() =>
				new Promise((resolve) => {
					this.stopScan();
					this.devices = [];
					if (typeof onFound === "function") onFound([]);
					this._foundHandler = (res) => {
						const list = (res && res.devices) || [];
						list.forEach((d) => {
							// 宽松策略：先收下所有设备，连接时再校验 MIDI 服务。
							// 很多键盘广播里不带 service UUID，按名字过滤会漏设备。
							const name = d.name || d.localName || "";
							if (!d.deviceId) return;
							const hit = this.devices.find((x) => x.deviceId === d.deviceId);
							if (hit) {
								hit.rssi = d.RSSI;
								if (!hit.name && name) hit.name = name;
								updateKnownRssi(d.deviceId, d.RSSI);
								return;
							}
							this.devices.push({
								deviceId: d.deviceId,
								name: name || "未命名设备",
								rssi: d.RSSI,
							});
							updateKnownRssi(d.deviceId, d.RSSI);
						});
						if (typeof onFound === "function") onFound(this.devices.slice());
					};
					if (typeof uni.onBluetoothDeviceFound === "function") {
						uni.onBluetoothDeviceFound(this._foundHandler);
					}
					uni.startBluetoothDevicesDiscovery({
						allowDuplicatesKey: false,
						success: () => {},
						fail: () => {
							if (typeof onFound === "function") onFound([]);
						},
					});
					this._scanTimer = setTimeout(() => {
						this.stopScan();
						resolve(this.devices.slice());
					}, durationMs);
				})
		);
	}

	stopScan() {
		if (this._scanTimer) {
			clearTimeout(this._scanTimer);
			this._scanTimer = null;
		}
		if (!this.isBleAvailable()) return;
		try {
			uni.stopBluetoothDevicesDiscovery({});
		} catch (e) {}
		if (this._foundHandler) {
			try {
				uni.offBluetoothDeviceFound(this._foundHandler);
			} catch (e) {}
			this._foundHandler = null;
		}
	}

	// 连接设备并订阅 MIDI 特征
	connect(deviceId, name) {
		if (!deviceId) return Promise.reject(new Error("no deviceId"));
		const attempt = ++this._connectSeq;
		const isStale = () => attempt !== this._connectSeq || this.connectedId !== deviceId;
		const failAndClose = (err, reject) => {
			if (attempt === this._connectSeq) {
				try {
					uni.closeBLEConnection({ deviceId });
				} catch (e) {}
			}
			reject(err);
		};
		return new Promise((resolve, reject) => {
			uni.createBLEConnection({
				deviceId,
				success: () => {
					if (attempt !== this._connectSeq) {
						try {
							uni.closeBLEConnection({ deviceId });
						} catch (e) {}
						reject(new Error("连接已取消"));
						return;
					}
					this.connectedId = deviceId;
					this.connectedName = name || "";
					// 等 GATT 服务发现稳定后再取服务，部分机型需要延迟
					setTimeout(() => {
						// 等待期间已断开或切换了设备：放弃这次过期回调
						if (isStale()) {
							reject(new Error("连接已取消"));
							return;
						}
						uni.getBLEDeviceServices({
							deviceId,
							success: (sres) => {
								if (isStale()) {
									reject(new Error("连接已取消"));
									return;
								}
								const services = (sres && sres.services) || [];
								const svc = services.find(
									(s) => String(s.uuid).toUpperCase().indexOf("03B80E5A") === 0
								);
								if (!svc) {
									failAndClose(new Error("设备不含 BLE-MIDI 服务"), reject);
									return;
								}
								uni.getBLEDeviceCharacteristics({
									deviceId,
									serviceId: svc.uuid,
									success: (cres) => {
										if (isStale()) {
											reject(new Error("连接已取消"));
											return;
										}
										const chars = (cres && cres.characteristics) || [];
										const ch = chars.find(
											(c) => String(c.uuid).toUpperCase().indexOf("7772E5DB") === 0
										);
										if (!ch) {
											failAndClose(new Error("未找到 MIDI 通知特征"), reject);
											return;
										}
										const props = ch.properties || {};
										if (!props.notify && !props.indicate) {
											failAndClose(new Error("MIDI 特征不支持通知"), reject);
											return;
										}
										this._serviceId = svc.uuid;
										this._charId = ch.uuid;
										this._ensureConnectionWatcher();
										this._subscribe(deviceId);
										const foundDev = this.devices.find((d) => d.deviceId === deviceId);
										rememberMidiDevice({
											deviceId,
											name: this.connectedName,
											rssi: foundDev ? foundDev.rssi : null,
										});
										this._emitState({
											connected: true,
											name: this.connectedName,
											deviceId,
										});
										resolve({ deviceId, name: this.connectedName });
									},
									fail: (err) => failAndClose(err, reject),
								});
							},
							fail: (err) => failAndClose(err, reject),
						});
					}, 320);
				},
				fail: (err) => reject(err),
			});
		});
	}

	_ensureConnectionWatcher() {
		if (this._connectionHandler || typeof uni.onBLEConnectionStateChange !== "function") return;
		this._connectionHandler = (res) => {
			if (!res || !this.connectedId || res.deviceId !== this.connectedId) return;
			if (res.connected === false) {
				this.connectedId = "";
				this.connectedName = "";
				this._emitState({ connected: false, name: "", deviceId: "" });
			}
		};
		uni.onBLEConnectionStateChange(this._connectionHandler);
	}

	_subscribe(deviceId) {
		if (this._notifyHandler) {
			try {
				uni.offBLECharacteristicValueChanged(this._notifyHandler);
			} catch (e) {}
		}
		this._notifyHandler = (res) => {
			const t0 =
				typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
			const packet = parseMidiPacketEx(res && res.value);
			const events = this._recordPacket(packet, null);
			events.forEach((e) => {
				this._emitEvent(e);
			});
			const t1 =
				typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
			this._stats.latencyMs = Math.max(0, Math.round((t1 - t0) * 10) / 10);
		};
		uni.onBLECharacteristicValueChanged(this._notifyHandler);
		uni.notifyBLECharacteristicValueChange({
			state: true,
			deviceId,
			serviceId: this._serviceId,
			characteristicId: this._charId,
			success: () => {},
			fail: (err) => {
				this._emitState({
					connected: true,
					name: this.connectedName,
					deviceId,
					error: "通知订阅失败",
					detail: err,
				});
			},
		});
	}

	// H5 Web MIDI：拿到 input 并订阅
	initWebMidi() {
		if (!this.isWebMidiAvailable()) return Promise.reject(new Error("Web MIDI 不可用"));
		return navigator.requestMIDIAccess().then((access) => {
			const inputs = Array.from(access.inputs.values());
			this.devices = inputs.map((input) => ({
				id: input.id,
				name: input.name || "MIDI 设备",
				_input: input,
			}));
			return this.devices;
		});
	}

	connectWeb(index) {
		const dev = this.devices[index];
		if (!dev || !dev._input) return false;
		// 切换 Web MIDI 设备时先解绑上一个设备的输入回调，避免两个设备同时触发
		this.devices.forEach((d) => {
			if (d && d._input && d !== dev) d._input.onmidimessage = null;
		});
		dev._input.onmidimessage = (e) => {
			const t0 =
				typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
			const packet = parseRawMidiEx(e.data);
			const events = this._recordPacket(packet, null);
			events.forEach((ev) => {
				this._emitEvent(ev);
			});
			const t1 =
				typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
			this._stats.latencyMs = Math.max(0, Math.round((t1 - t0) * 10) / 10);
		};
		this.connectedId = dev.id;
		this.connectedName = dev.name;
		rememberMidiDevice({ deviceId: dev.id, name: dev.name, rssi: null });
		this._emitState({ connected: true, name: dev.name, deviceId: dev.id });
		return true;
	}

	// 断开并清理所有监听（页面卸载必须调用，防泄漏）
	disconnect() {
		this._connectSeq += 1;
		this.stopScan();
		if (this._notifyHandler) {
			try {
				uni.offBLECharacteristicValueChanged(this._notifyHandler);
			} catch (e) {}
			this._notifyHandler = null;
		}
		if (this.connectedId && this.isBleAvailable()) {
			try {
				uni.closeBLEConnection({ deviceId: this.connectedId });
			} catch (e) {}
		}
		const dev = this.devices.find((d) => d._input);
		if (dev && dev._input) dev._input.onmidimessage = null;
		this.connectedId = "";
		this.connectedName = "";
		this._emitState({ connected: false, name: "", deviceId: "" });
	}

	closeAdapter() {
		this.disconnect();
		if (this._adapterHandler) {
			try {
				uni.offBluetoothAdapterStateChange(this._adapterHandler);
			} catch (e) {}
			this._adapterHandler = null;
		}
		if (this._connectionHandler) {
			try {
				uni.offBLEConnectionStateChange(this._connectionHandler);
			} catch (e) {}
			this._connectionHandler = null;
		}
		if (this._running && this.isBleAvailable()) {
			try {
				uni.closeBluetoothAdapter({});
			} catch (e) {}
			this._running = false;
		}
	}
}

// 单例：全局只需一份蓝牙状态
export const midiInput = new MidiInput();
