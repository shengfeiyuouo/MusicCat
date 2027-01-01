// ============================================================
// MIDI 设备管理页（pages/midi/devices）
// - 「我的设备」：连接过的键盘（本地持久化），可连接/信息/忽略
// - 「其他设备」：蓝牙扫描到的设备，可连接，扫描自动停止
// - 全局设置：自动连接 / 音符显示，写入 js/midi-store.js
// ============================================================

import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { midiInput } from "./midi.js";
import {
	loadMidiPrefs,
	patchMidiPrefs,
	listKnownDevices,
	rememberMidiDevice,
	forgetMidiDevice,
} from "./midi-store.js";

const GUIDE_TEXT =
	"1. 打开 MIDI 键盘电源，并长按蓝牙键进入配对模式\n" +
	"2. 手机开启蓝牙，允许乐理猫使用蓝牙权限\n" +
	"3. 等待本页搜索到键盘，点击「连接」\n" +
	"4. 连接成功后，在练习页切到「MIDI」即可弹奏作答";

function timeText(ts) {
	if (!ts) return "—";
	try {
		const d = new Date(ts);
		const p = (n) => (n < 10 ? "0" + n : "" + n);
		return (
			d.getFullYear() +
			"-" +
			p(d.getMonth() + 1) +
			"-" +
			p(d.getDate()) +
			" " +
			p(d.getHours()) +
			":" +
			p(d.getMinutes())
		);
	} catch (e) {
		return "—";
	}
}

function rssiText(v) {
	return v == null || !isFinite(Number(v)) ? "未知" : Math.round(Number(v)) + " dBm";
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,
			prefs: { autoConnect: true, showNote: true },
			known: [],
			otherDevices: [],
			scanning: false,
			midi: {
				connected: false,
				name: "",
				deviceId: "",
				connectingId: "",
			},
		};
	},
	computed: {
		// 已连接设备排在最前，其余按最近连接排序
		sortedKnown() {
			const cid = this.midi.connected ? this.midi.deviceId : "";
			return this.known.slice().sort((a, b) => {
				const ac = a.deviceId === cid ? 1 : 0;
				const bc = b.deviceId === cid ? 1 : 0;
				if (ac !== bc) return bc - ac;
				return (b.lastAt || 0) - (a.lastAt || 0);
			});
		},
		otherList() {
			const ids = new Set(this.known.map((d) => d.deviceId));
			return this.otherDevices.filter((d) => !ids.has(d.deviceId));
		},
		scanStateText() {
			if (this.scanning) return "搜索中…";
			return "重新搜索";
		},
	},
	onLoad() {
		this.prefs = loadMidiPrefs();
		this.known = listKnownDevices();
		this._unsubState = midiInput.subscribeState((s) => this.applyState(s));
		this.applyState(midiInput.getStatus());
	},
	onShow() {
		this.prefs = loadMidiPrefs();
		this.known = listKnownDevices();
		this.applyState(midiInput.getStatus());
		this.startScan();
	},
	onHide() {
		this.stopScan();
	},
	onUnload() {
		this.stopScan();
		if (this._unsubState) {
			this._unsubState();
			this._unsubState = null;
		}
	},
	methods: {
		vibrate(ms = 10) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		goBack() {
			this.vibrate();
			uni.navigateBack({
				fail: () => uni.reLaunch({ url: "/pages/index/index" }),
			});
		},
		applyState(state) {
			if (!state) return;
			if (state.error) {
				uni.showToast({ title: state.error, icon: "none" });
			}
			this.midi.connected = !!state.connected;
			this.midi.name = state.name || "";
			this.midi.deviceId = state.deviceId || "";
			if (!state.connected) {
				this.midi.connectingId = "";
				return;
			}
			// 连接成功（含自动连接 / 其他页面连上）都写入「我的设备」
			// 已有记录时不重复写，避免每次状态广播都把「最近连接」刷新成当前时间
			if (!this.known.some((d) => d.deviceId === state.deviceId)) {
				const found = this.otherDevices.find((d) => d.deviceId === state.deviceId);
				const scanned = (midiInput.devices || []).find((d) => d.deviceId === state.deviceId);
				const rssi = found ? found.rssi : scanned ? scanned.rssi : null;
				rememberMidiDevice({
					deviceId: state.deviceId,
					name: state.name || "MIDI 设备",
					rssi,
				});
				this.known = listKnownDevices();
			}
			this.midi.connectingId = "";
		},
		// ----- 全局设置 -----
		togglePref(key) {
			this.vibrate();
			const patch = {};
			patch[key] = !this.prefs[key];
			this.prefs = patchMidiPrefs(patch);
		},
		showGuide() {
			this.vibrate();
			uni.showModal({
				title: "MIDI 键盘连接指南",
				content: GUIDE_TEXT,
				showCancel: false,
				confirmText: "知道了",
			});
		},
		// ----- 扫描 -----
		startScan() {
			if (this.scanning) return;
			if (!midiInput.isBleAvailable()) {
				if (midiInput.isWebMidiAvailable()) {
					this.scanWeb();
				} else {
					this.scanning = false;
					this.otherDevices = [];
					uni.showToast({ title: "当前环境不支持蓝牙 MIDI", icon: "none" });
				}
				return;
			}
			this.scanning = true;
			midiInput
				.scan(9000, (list) => {
					this.otherDevices = (list || []).slice();
					this.known = listKnownDevices();
				})
				.then((list) => {
					this.scanning = false;
					this.otherDevices = (list || []).slice();
					this.known = listKnownDevices();
				})
				.catch((err) => {
					this.scanning = false;
					uni.showToast({
						title: (err && (err.message || err.errMsg)) || "蓝牙扫描失败",
						icon: "none",
					});
				});
		},
		scanWeb() {
			this.scanning = true;
			midiInput
				.initWebMidi()
				.then((devices) => {
					this.otherDevices = (devices || []).map((d, i) => ({
						deviceId: d.id,
						name: d.name || "MIDI 设备",
						rssi: null,
						_web: true,
						_index: i,
					}));
					this.scanning = false;
				})
				.catch(() => {
					this.scanning = false;
				});
		},
		restartScan() {
			this.vibrate();
			this.stopScan();
			this.startScan();
		},
		stopScan() {
			midiInput.stopScan();
			this.scanning = false;
		},
		// ----- 设备操作 -----
		isConnected(dev) {
			return !!(this.midi.connected && dev && dev.deviceId === this.midi.deviceId);
		},
		isConnecting(dev) {
			return !!(dev && this.midi.connectingId === dev.deviceId);
		},
		connect(dev) {
			if (!dev || this.isConnected(dev) || this.midi.connectingId) return;
			this.vibrate();
			if (dev._web) {
				if (midiInput.connectWeb(dev._index)) {
					this.applyState(midiInput.getStatus());
					uni.showToast({ title: "已连接 " + dev.name, icon: "none" });
				} else {
					uni.showToast({ title: "连接失败", icon: "none" });
				}
				return;
			}
			this.midi.connectingId = dev.deviceId;
			uni.showLoading({ title: "正在连接" });
			midiInput
				.connect(dev.deviceId, dev.name)
				.then(() => {
					uni.hideLoading();
					this.midi.connectingId = "";
					this.stopScan();
					this.known = listKnownDevices();
					uni.showToast({ title: "已连接 " + dev.name, icon: "none" });
				})
				.catch((err) => {
					uni.hideLoading();
					this.midi.connectingId = "";
					uni.showToast({
						title: (err && (err.message || err.errMsg)) || "连接失败",
						icon: "none",
					});
				});
		},
		disconnect() {
			this.vibrate();
			midiInput.disconnect();
			this.midi.connected = false;
			this.midi.name = "";
			this.midi.deviceId = "";
			uni.showToast({ title: "已断开 MIDI 设备", icon: "none" });
		},
		onDebug() {
			if (!this.midi.connected) {
				uni.showToast({ title: "请先连接 MIDI 设备", icon: "none" });
				return;
			}
			this.vibrate();
			uni.navigateTo({ url: "/pages/midi/debug" });
		},
		onInfo(dev) {
			if (!dev) return;
			this.vibrate();
			const lines = [
				"设备：" + dev.name,
				"类型：MIDI 设备",
				"连接方式：Bluetooth",
				"信号强度：" + rssiText(dev.rssi),
				"最近连接：" + timeText(dev.lastAt),
			];
			uni.showModal({
				title: "设备信息",
				content: lines.join("\n"),
				showCancel: false,
				confirmText: "知道了",
			});
		},
		onIgnore(dev) {
			if (!dev) return;
			this.vibrate();
			uni.showModal({
				title: "忽略设备",
				content: "不再保留「" + dev.name + "」的连接记录？",
				confirmText: "忽略",
				success: (res) => {
					if (!res.confirm) return;
					this.known = forgetMidiDevice(dev.deviceId);
					uni.showToast({ title: "已忽略", icon: "none" });
				},
			});
		},
		rssiText,
		timeText,
	},
};
