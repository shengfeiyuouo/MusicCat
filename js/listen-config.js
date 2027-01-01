// 听音练习设置（练习 Tab「听音训练」卡片进入）
// 配置存 mb_listen_config，练习页（listen-practice）读同一份生成音池。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";

export const LISTEN_CONFIG_KEY = "mb_listen_config";

export const REFERENCES = [
	{ id: "A4", label: "A4", tag: "标准音", midi: 69 },
	{ id: "C4", label: "C4", tag: "中央C", midi: 60 },
	{ id: "G4", label: "G4", tag: "高音Sol", midi: 67 },
];

export const VOICE_MODES = [
	{ id: 1, label: "单音" },
	{ id: 2, label: "双音" },
	{ id: 3, label: "三音" },
];

export const NOTE_SELS = [
	{ id: "white", label: "白键" },
	{ id: "black", label: "黑键" },
	{ id: "all", label: "全部" },
];

export const RANGES = [
	{ id: "single", name: "单音区", tag: "需要一个八度", desc: "适合入门练习" },
	{ id: "full", name: "全音域", tag: "跨越多个八度", desc: "提升听音能力" },
];

export function defaultListenConfig() {
	return {
		reference: "A4",
		voices: 1,
		noteSel: "white",
		range: "single",
		rate: 1, // 播放速率 0.5~2（整段播放速度倍率）
		gap: 1, // 音符之间间隔（秒）
		autoNext: true, // 自动播放下一音符
		replay: true, // 允许重复听
		count: 20, // 练习数量（题）
	};
}

export function loadListenConfig() {
	try {
		const saved = uni.getStorageSync(LISTEN_CONFIG_KEY);
		const base = defaultListenConfig();
		if (!saved || typeof saved !== "object") return base;
		const out = { ...base, ...saved };
		if (!REFERENCES.some((r) => r.id === out.reference)) out.reference = base.reference;
		out.voices = [1, 2, 3].indexOf(Number(out.voices)) >= 0 ? Number(out.voices) : 1;
		if (!NOTE_SELS.some((n) => n.id === out.noteSel)) out.noteSel = base.noteSel;
		if (!RANGES.some((r) => r.id === out.range)) out.range = base.range;
		out.rate = Math.max(0.5, Math.min(2, Number(out.rate) || 1));
		out.gap = Math.max(0, Math.min(2, Number(out.gap)));
		out.count = Math.max(10, Math.min(50, Number(out.count) || 20));
		out.autoNext = out.autoNext !== false;
		out.replay = out.replay !== false;
		return out;
	} catch (e) {
		return defaultListenConfig();
	}
}

export function saveListenConfig(cfg) {
	try {
		uni.setStorageSync(LISTEN_CONFIG_KEY, cfg);
	} catch (e) {}
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,			config: loadListenConfig(),
			references: REFERENCES,
			voiceModes: VOICE_MODES,
			noteSels: NOTE_SELS,
			ranges: RANGES,
		};
	},
	computed: {
		// 键盘预览：三个八度（C3-B5），高亮当前音域
		pianoPreviewSvg() {
			let out = `<svg width="100%" height="100%" style="width:100%;height:100%;display:block" viewBox="0 0 210 52" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">`;
			const hi = this.config.range === "single" ? "70 70" : "0 210";
			out += `<rect x="${hi.split(" ")[0]}" y="0" width="${hi.split(" ")[1]}" height="40" fill="#7ba05b" opacity="0.14"/>`;
			for (let i = 0; i < 21; i++) {
				const x = i * 10;
				const letters = ["C", "D", "E", "F", "G", "A", "B"];
				out += `<rect x="${x}" y="0" width="10" height="40" fill="#ffffff" stroke="#d8d1c1" stroke-width="0.6"/>`;
				out += `<text x="${x + 5}" y="36.6" text-anchor="middle" font-size="3.4" fill="#a39b87">${letters[i % 7]}</text>`;
			}
			const blacks = [];
			for (let o = 0; o < 3; o++) [0, 1, 3, 4, 5].forEach((k) => blacks.push(o * 7 + k));
			blacks.forEach((wi) => {
				const x = wi * 10 + 7;
				out += `<rect x="${x}" y="0" width="6" height="25" rx="1" fill="#2b2a26"/>`;
			});
			// 三个八度组的标注线
			[[0, 70, "低八度"], [70, 70, "中央C"], [140, 70, "高八度"]].forEach(([x, w, t]) => {
				out += `<line x1="${x}" y1="42" x2="${x + w}" y2="42" stroke="#c9c2b2" stroke-width="0.8"/>`;
				out += `<text x="${x + w / 2}" y="50.5" text-anchor="middle" font-size="4.6" fill="#8c8678">${t}</text>`;
			});
			return out + `</svg>`;
		},
		rateLabels() {
			return ["0.5倍", "1倍", "1.5倍", "2倍"];
		},
		gapLabels() {
			return ["无", "0.5秒", "1秒", "1.5秒", "2秒"];
		},
		countLabels() {
			return ["10题", "20题", "30题", "40题", "50题"];
		},
	},
	methods: {
		vibrate(ms = 8) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate)
					navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		goBack() {
			this.vibrate();
			uni.navigateBack();
		},
		persist() {
			saveListenConfig(this.config);
		},
		setReference(id) {
			if (id === this.config.reference) return;
			this.config = { ...this.config, reference: id };
			this.persist();
			this.vibrate(10);
		},
		setVoices(id) {
			if (id === this.config.voices) return;
			this.config = { ...this.config, voices: id };
			this.persist();
			this.vibrate(10);
		},
		setNoteSel(id) {
			if (id === this.config.noteSel) return;
			this.config = { ...this.config, noteSel: id };
			this.persist();
			this.vibrate(10);
		},
		setRange(id) {
			if (id === this.config.range) return;
			this.config = { ...this.config, range: id };
			this.persist();
			this.vibrate(10);
		},
		onRate(e) {
			this.config = { ...this.config, rate: Number(e.detail.value) || 1 };
			this.persist();
		},
		onGap(e) {
			this.config = { ...this.config, gap: Number(e.detail.value) || 0 };
			this.persist();
		},
		onCount(e) {
			this.config = { ...this.config, count: Number(e.detail.value) || 20 };
			this.persist();
		},
		toggle(key) {
			this.config = { ...this.config, [key]: !this.config[key] };
			this.persist();
			this.vibrate(10);
		},
		startPractice() {
			this.vibrate(12);
			this.persist();
			uni.navigateTo({
				url: "/pages/listen-practice/listen-practice",
				fail: () => {
					uni.showToast({ title: "打开失败，请重新运行项目", icon: "none" });
				},
			});
		},
	},
};
