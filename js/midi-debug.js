// ============================================================
// MIDI 调试页（pages/midi/debug）
// - 连接状态：当前连接设备与快捷刷新
// - 性能测试：处理延迟 / 接收消息数 / 丢失消息数 / 最后活动时间
// - MIDI 消息日志：实时显示 Note On/Off、Control Change 等消息
// 数据都来自 js/midi.js 的 MidiInput 统计与日志缓冲，不造假数据。
// ============================================================

import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { midiInput } from "./midi.js";

function pad2(n) {
	return n < 10 ? "0" + n : "" + n;
}

function clockText(ts) {
	if (!ts) return "--:--:--";
	try {
		const d = new Date(ts);
		return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
	} catch (e) {
		return "--:--:--";
	}
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,
			connected: false,
			deviceName: "",
			stats: { received: 0, dropped: 0, latencyMs: null, lastAt: 0 },
			logs: [],
		};
	},
	computed: {
		latencyText() {
			const v = this.stats.latencyMs;
			return v == null ? "-- ms" : v + " ms";
		},
		lastActiveText() {
			return this.stats.lastAt ? clockText(this.stats.lastAt) : "--:--:--";
		},
		stateText() {
			return this.connected ? "已连接 1 个设备" : "未连接设备";
		},
	},
	onLoad() {
		this._unsubEvent = midiInput.subscribeEvent(() => this.refresh());
		this._unsubState = midiInput.subscribeState(() => this.applyState());
		this.applyState();
		this.refresh();
		// 延迟在事件派发完成后才写入统计，轮询保证界面及时刷新
		this._timer = setInterval(() => this.refresh(), 500);
	},
	onShow() {
		this.applyState();
		this.refresh();
	},
	onUnload() {
		if (this._timer) {
			clearInterval(this._timer);
			this._timer = null;
		}
		if (this._unsubEvent) {
			this._unsubEvent();
			this._unsubEvent = null;
		}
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
		applyState() {
			const s = midiInput.getStatus();
			this.connected = !!s.connected;
			this.deviceName = s.name || "";
		},
		refresh() {
			const st = midiInput.getStats();
			this.stats = st;
			this.connected = !!st.connected;
			this.deviceName = st.name || "";
			this.logs = midiInput.getLog();
			if (this._waitingLatency && st.latencyMs != null) {
				this._waitingLatency = false;
				uni.showToast({ title: "当前延迟 " + st.latencyMs + " ms", icon: "none" });
			}
		},
		onRefresh() {
			this.vibrate();
			this.applyState();
			this.refresh();
			uni.showToast({ title: "已刷新", icon: "none" });
		},
		onTestLatency() {
			this.vibrate();
			if (!this.connected) {
				uni.showToast({ title: "请先连接 MIDI 设备", icon: "none" });
				return;
			}
			this._waitingLatency = true;
			midiInput.requestLatencyTest();
			this.refresh();
			uni.showToast({ title: "请在 MIDI 键盘上弹奏按键", icon: "none" });
		},
		onReset() {
			this.vibrate();
			midiInput.resetStats();
			this._waitingLatency = false;
			this.refresh();
			uni.showToast({ title: "已重置统计", icon: "none" });
		},
		onClearLog() {
			this.vibrate();
			midiInput.clearLog();
			this.logs = [];
		},
	},
};
