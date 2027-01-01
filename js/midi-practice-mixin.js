// ============================================================
// 练习页共享的蓝牙 MIDI 能力（单音练习 / 听音训练）
// ------------------------------------------------------------
// 连接是全局唯一的（midiInput 单例），但每个页面各自订阅音符与状态：
//  - 进入前台才订阅，onHide / onUnload 退订，避免后台页继续作答或双份发声
//  - 外接键盘 Note On 直接映射成琴键，走页面已有的 pressKey 作答链路
//  - 页面右上「设备 | MIDI」分段切换：设备=屏幕钢琴，MIDI=外接键盘面板
//  - MIDI 面板：未连接显示空状态与「MIDI设备管理」入口，已连接显示
//    设备卡片（调试/断开）与「请在 MIDI 键盘上弹奏对应音符」提示
// 页面需自行提供：whiteKeys / blackKeys、pressKey(key)、sendSound(cmd)、vibrate(ms)
// ============================================================

import { midiInput } from "./midi.js";
import { loadMidiPrefs } from "./midi-store.js";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function midiNoteName(note) {
	const n = Number(note);
	if (!isFinite(n)) return "";
	return NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 1);
}

export const midiPracticeMixin = {
	data() {
		return {
			// 全局连接状态（进入页面时用 midiInput.getStatus() 恢复）
			midi: {
				connected: false,
				connecting: false,
				name: "",
				uuid: "",
				lastNote: "",
				heldNote: "",
			},
			// false=设备（屏幕钢琴）模式；true=MIDI（外接键盘）模式
			midiMode: false,
			// 全局设置「音符显示」
			midiNoteShow: true,
		};
	},
	methods: {
		// ---------- 订阅 ----------
		initMidiBridge() {
			// 幂等：退掉旧订阅再建，防止 onShow 多次触发叠加
			this.unbindMidiBridge();
			this._midiActive = true;
			this.refreshMidiPrefs();
			this._midiUnsubEvent = midiInput.subscribeEvent((e) => this.onMidiEvent(e));
			this._midiUnsubState = midiInput.subscribeState((s) => this.onMidiState(s));
			this.onMidiState(midiInput.getStatus());
		},
		unbindMidiBridge() {
			this._midiActive = false;
			if (this._midiUnsubEvent) {
				this._midiUnsubEvent();
				this._midiUnsubEvent = null;
			}
			if (this._midiUnsubState) {
				this._midiUnsubState();
				this._midiUnsubState = null;
			}
		},
		refreshMidiPrefs() {
			this.midiNoteShow = loadMidiPrefs().showNote;
		},
		onMidiState(state) {
			if (!state) return;
			if (state.error) {
				uni.showToast({ title: state.error, icon: "none" });
			}
			if (state.connected) {
				this.midi.connected = true;
				this.midi.connecting = false;
				this.midi.name = state.name || "MIDI 设备";
				this.midi.uuid = state.deviceId || this.midi.uuid;
			} else {
				this.midi.connected = false;
				this.midi.connecting = false;
				this.midi.name = "";
				this.midi.uuid = "";
				this.midi.lastNote = "";
				this.midi.heldNote = "";
			}
		},
		// 外接键盘音符 → 琴键作答
		onMidiEvent(e) {
			if (!e || !this._midiActive) return;
			if (e.type === "noteon") {
				const note = Number(e.note);
				const name = midiNoteName(note);
				this.midi.lastNote = name;
				this.midi.heldNote = name;
				const key = this.midiKeyOf(note);
				if (!key) return; // 超出 88 键范围的音忽略
				// noteoff 到达前先按住高亮；pressKey 会处理作答与发声
				if (typeof this.highlightMidiKey === "function") this.highlightMidiKey(key);
				this.pressKey(key);
			} else if (e.type === "noteoff") {
				if (this.midi.heldNote === midiNoteName(e.note)) this.midi.heldNote = "";
				// 松键止音：让琴声跟随真实按键，而不是固定时长
				this.sendSound({ action: "release", midi: Number(e.note) });
			}
		},
		// MIDI 音高号 → 页面键盘上的琴键对象（复用 88 键数组）
		midiKeyOf(note) {
			const all = (this.whiteKeys || []).concat(this.blackKeys || []);
			return all.find((k) => k.midi === note) || null;
		},

		// ---------- MIDI 模式与设备操作 ----------
		setMidiMode(on) {
			const next = !!on;
			if (this.midiMode === next) return;
			if (typeof this.vibrate === "function") this.vibrate();
			this.midiMode = next;
			this.refreshMidiPrefs();
		},
		openMidiManager() {
			if (typeof this.vibrate === "function") this.vibrate();
			uni.navigateTo({ url: "/pages/midi/devices" });
		},
		openMidiDebug() {
			if (!this.midi.connected) {
				uni.showToast({ title: "请先连接 MIDI 设备", icon: "none" });
				return;
			}
			if (typeof this.vibrate === "function") this.vibrate();
			uni.navigateTo({ url: "/pages/midi/debug" });
		},
		disconnectMidi() {
			if (typeof this.vibrate === "function") this.vibrate();
			midiInput.disconnect();
			uni.showToast({ title: "已断开 MIDI 设备", icon: "none" });
		},

		// 供旧调用兼容的别名（新界面用 setMidiMode）
		onDevice() {
			this.setMidiMode(false);
		},
		onMidi() {
			this.setMidiMode(true);
		},
	},
};
