// 单音练习配置（练习 Tab 单音练习卡片的齿轮进入）
// 练习模式（默认/数量/限时/组合）+ 通用设置；存 mb_single_config，
// note-practice 的 group 模式读取同一份配置决定题量/限时/开关。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";

export const SINGLE_CONFIG_KEY = "mb_single_config";

export const PRACTICE_MODES = [
	{
		id: "default",
		name: "默认模式",
		desc: "练习对应音组或音区数量的音符，完成后结束练习",
	},
	{
		id: "count",
		name: "数量练习",
		desc: "练习指定数量的音符，完成后结束练习",
	},
	{
		id: "timed",
		name: "限时练习",
		desc: "在指定时间内尽可能多地完成练习",
	},
	{
		id: "combined",
		name: "组合练习",
		desc: "同时设置数量和时间限制，任一条达成即结束",
	},
];

export const SINGLE_TOGGLES = [
	{ key: "shuffle", name: "随机顺序", desc: "音符将以随机顺序出现" },
	{ key: "showName", name: "显示音符名称", desc: "练习时显示音符的名称" },
	{ key: "sound", name: "播放声音", desc: "弹奏时播放对应音符的声音" },
	{ key: "autoScroll", name: "自动滚动", desc: "钢琴自动滚动到音符所在分组" },
	{ key: "colorMark", name: "音符颜色标记", desc: "练习时标记已练习音符的颜色" },
	{ key: "multi", name: "多音练习", desc: "每次显示多个音符进行练习" },
];

// 模式卡片小图标（页面本地，仅此处使用；viewBox 48 与全局图标规格一致）
const G = (inner) =>
	`<svg width="100%" height="100%" style="width:100%;height:100%;display:block" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">` +
	inner +
	`</svg>`;
export const MODE_ICONS = {
	// 默认模式：声波竖线
	default: G(
		`<path d="M24 3.99976V43.9998" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M34 11.9998V35.9998" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M4 17.9998V29.9998" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M44 17.9998V29.9998" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M14 11.9998V35.9998" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`,
	),
	// 数量练习：叠层双框
	count: G(
		`<path d="M13 12.4316V7.8125C13 6.2592 14.2592 5 15.8125 5H40.1875C41.7408 5 43 6.2592 43 7.8125V32.1875C43 33.7408 41.7408 35 40.1875 35H35.5163" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.1875 13H7.8125C6.2592 13 5 14.2592 5 15.8125V40.1875C5 41.7408 6.2592 43 7.8125 43H32.1875C33.7408 43 35 41.7408 35 40.1875V15.8125C35 14.2592 33.7408 13 32.1875 13Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>`,
	),
	// 限时练习：闹钟
	timed: G(
		`<path d="M23.9998 44.3332C34.1251 44.3332 42.3332 36.1251 42.3332 25.9999C42.3332 15.8747 34.1251 7.66656 23.9998 7.66656C13.8746 7.66656 5.6665 15.8747 5.6665 25.9999C5.6665 36.1251 13.8746 44.3332 23.9998 44.3332Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M23.7594 15.3536L23.7582 26.3624L31.5305 34.1347" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9.00001L11 4.00001" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M44 9.00001L37 4.00001" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
	),
	// 组合练习：链环
	combined: G(
		`<path d="M31 21L35 18L44 24V34L34 40L24 34V13L13 7L4 13V24L13 30L17 27" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
	),
};

export function defaultSingleConfig() {
	return {
		mode: "default",
		count: 20,
		timeLimit: 180, // 秒
		settings: {
			shuffle: true,
			showName: false,
			sound: true,
			autoScroll: false,
			colorMark: false,
			multi: false,
		},
	};
}

export function loadSingleConfig() {
	try {
		const saved = uni.getStorageSync(SINGLE_CONFIG_KEY);
		const base = defaultSingleConfig();
		if (!saved || typeof saved !== "object") return base;
		const out = { ...base, ...saved, settings: { ...base.settings, ...(saved.settings || {}) } };
		if (!PRACTICE_MODES.some((m) => m.id === out.mode)) out.mode = base.mode;
		out.count = Math.max(5, Math.min(100, Number(out.count) || base.count));
		out.timeLimit = Math.max(30, Math.min(1800, Number(out.timeLimit) || base.timeLimit));
		return out;
	} catch (e) {
		return defaultSingleConfig();
	}
}

export function saveSingleConfig(cfg) {
	try {
		uni.setStorageSync(SINGLE_CONFIG_KEY, cfg);
	} catch (e) {}
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		const cfg = loadSingleConfig();
		return {
			svgs: APP_SVGS,			config: cfg,
			modes: PRACTICE_MODES,
			modeIcons: MODE_ICONS,
			toggles: SINGLE_TOGGLES,
		};
	},
	computed: {
		timeMinutes: {
			get() {
				return Math.round(this.config.timeLimit / 60);
			},
			set(v) {
				this.config = { ...this.config, timeLimit: Math.max(1, v) * 60 };
			},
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
			saveSingleConfig(this.config);
		},
		chooseMode(mode) {
			if (mode === this.config.mode) return;
			this.config = { ...this.config, mode };
			this.persist();
			this.vibrate(10);
		},
		toggleSetting(item) {
			const settings = { ...this.config.settings };
			settings[item.key] = !settings[item.key];
			this.config = { ...this.config, settings };
			this.persist();
			this.vibrate(10);
		},
		stepCount(delta) {
			const next = Math.max(5, Math.min(100, this.config.count + delta));
			if (next === this.config.count) return;
			this.config = { ...this.config, count: next };
			this.persist();
			this.vibrate(6);
		},
		stepTime(delta) {
			const next = Math.max(1, Math.min(30, Math.round(this.config.timeLimit / 60) + delta));
			if (next * 60 === this.config.timeLimit) return;
			this.config = { ...this.config, timeLimit: next * 60 };
			this.persist();
			this.vibrate(6);
		},
		timeText() {
			const m = Math.floor(this.config.timeLimit / 60);
			const s = this.config.timeLimit % 60;
			return `${m}分${s ? s + "秒" : ""}`;
		},
		startPractice() {
			this.vibrate(12);
			this.persist();
			uni.navigateTo({
				url: "/pages/note-groups/note-groups",
				fail: () => {
					uni.showToast({ title: "打开失败，请重新运行项目", icon: "none" });
				},
			});
		},
	},
};
