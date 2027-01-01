// 主题（日间 / 深夜 / 奶牛猫）共享逻辑
// 本地记一个三态开关 mb_theme_mode：0=日间 1=深夜 2=奶牛猫。
// 根节点的类：深夜挂 .theme-dark；奶牛猫挂 .theme-cow（独立第三极，白底黑斑）。
// css/index.css 里 .theme-cow 覆写整套配色变量（白底 / 黑斑 / 亮橙点缀）。

const THEME_KEY = "mb_theme_mode";
const LEGACY_KEY = "mb_theme_dark";

// 明暗切换过渡：只在主动切换的那一小段时间里挂 .theme-switching，
// 让 css/index.css 里的临时颜色过渡生效；结束即摘掉，平时不干扰任何既有反馈。
let _themeSwitchTimer = null;

export const THEME_LIGHT = 0;
export const THEME_DARK = 1;
export const THEME_COW = 2;

// 圆形扩散遮罩用的各主题页面底色，必须与 css/index.css 里的 --bgc1 保持一致
export const THEME_BG = { 0: "#f7f2e7", 1: "#0b0b09", 2: "#ffffff" };

// 圆形扩散时序（毫秒）。CSS 里 .theme-reveal 的 clip-path 过渡是 0.52s
export const REVEAL = {
	growDelay: 24, // 遮罩挂载到开始铺开的间隔，给浏览器一帧
	switchAt: 430, // 铺到约八成时切主题类，内容颜色用既有过渡收尾
	clearAt: 580, // 铺满后摘遮罩（遮罩与页面底色同色，看不出接缝）
};

/** 三态循环：日间 → 深夜 → 奶牛猫 → 日间 */
export function nextThemeMode(mode) {
	return (mode + 1) % 3;
}

/**
 * 从事件里取触点坐标（px，视口系），取不到返回 null。
 * 逻辑层拿不到 DOM，只能靠事件对象：touchend / touch / click 各平台字段不一样。
 */
export function pointOfEvent(e) {
	if (!e) return null;
	const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
	if (t && Number.isFinite(t.clientX) && Number.isFinite(t.clientY)) {
		return { x: t.clientX, y: t.clientY };
	}
	if (e.detail && Number.isFinite(e.detail.x) && Number.isFinite(e.detail.y)) {
		return { x: e.detail.x, y: e.detail.y };
	}
	if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
		return { x: e.clientX, y: e.clientY };
	}
	return null;
}

function normalizeMode(v) {
	return v === 1 || v === 2 ? v : 0;
}

// 读取本地主题模式（默认日间；兼容旧版二态开关 mb_theme_dark）
export function readThemeMode() {
	try {
		const raw = uni.getStorageSync(THEME_KEY);
		if (raw === 0 || raw === 1 || raw === 2) return raw;
		if (uni.getStorageSync(LEGACY_KEY) === 1) return THEME_DARK;
	} catch (e) {}
	return THEME_LIGHT;
}

// 同步到 <html>，让 body、滚动回弹区也吃到对应底色
// H5 与 App 的 vue 页面都在 webview 里，document 可用；小程序里静默跳过
export function applyDocumentTheme(mode, animate) {
	const dark = mode === THEME_DARK;
	const cow = mode === THEME_COW;
	try {
		if (typeof document !== "undefined" && document.documentElement) {
			const root = document.documentElement;
			if (animate) {
				root.classList.add("theme-switching");
				// 强制先算一次样式，让过渡属性进入 before-change style。
				// 否则同一帧内加类+换色，浏览器会直接跳变、不做过渡。
				const view = document.defaultView;
				if (view) view.getComputedStyle(root).backgroundColor;
				clearTimeout(_themeSwitchTimer);
				_themeSwitchTimer = setTimeout(() => {
					root.classList.remove("theme-switching");
				}, 360);
			}
			root.classList.toggle("theme-dark", dark);
			root.classList.toggle("theme-cow", cow);
			// index.html 的首屏脚本会内联铺底色，切回日间时要把它清掉。
			// 奶牛猫是亮色主题（白底），无需铺深色底。
			root.style.backgroundColor = dark ? "#0b0b09" : "";
		}
	} catch (e) {}
}

// 各页面共用：themeMode 数据 + 跟随页面显示同步 + 切换方法
export const themeMixin = {
	data() {
		return {
			themeMode: 0,
			// 圆形扩散遮罩：on = 是否挂载，go = 是否开始铺开（挂载后隔一帧再加，才有过渡）
			revealOn: false,
			revealGo: false,
			revealStyle: {},
		};
	},
	created() {
		// 首次渲染前就落类，避免日间配色闪一下
		this.themeMode = readThemeMode();
		applyDocumentTheme(this.themeMode);
	},
	onShow() {
		const mode = readThemeMode();
		if (mode !== this.themeMode) this.themeMode = mode;
		applyDocumentTheme(mode);
	},
	onUnload() {
		this.clearRevealTimers();
		this._revealing = false;
	},
	beforeUnmount() {
		// Vue 组件销毁路径（非页面 onUnload）也要收掉扩散定时器
		this.clearRevealTimers();
		this._revealing = false;
	},
	computed: {
		// 旧的二态布尔：仅深夜算「暗色」（奶牛猫是亮色主题）
		themeDark() {
			return this.themeMode === THEME_DARK;
		},
		// 是否奶牛猫态
		themeCow() {
			return this.themeMode === THEME_COW;
		},
		// 页面根节点类：深夜挂 theme-dark；奶牛猫是独立第三极，只挂 theme-cow
		themeClass() {
			if (this.themeMode === THEME_COW) return "theme-cow";
			if (this.themeMode === THEME_DARK) return "theme-dark";
			return "";
		},
	},
	methods: {
		setThemeMode(mode) {
			this.themeMode = normalizeMode(mode);
			try {
				uni.setStorageSync(THEME_KEY, this.themeMode);
				try {
					uni.removeStorageSync(LEGACY_KEY);
				} catch (e2) {}
			} catch (e) {}
			applyDocumentTheme(this.themeMode, true);
		},
		// 兼容遗留调用（明暗二态）
		setThemeDark(dark) {
			this.setThemeMode(dark ? THEME_DARK : THEME_LIGHT);
		},
		toggleTheme(e) {
			// click 与 touchend 可能先后触发，这里做一次去重，避免连切两次又回到原样
			const now = Date.now();
			if (now - (this._themeTapTime || 0) < 400) return;
			this._themeTapTime = now;
			// 扩散还没落定，不接受新的切换
			if (this._revealing) return;

			if (typeof this.vibrate === "function") this.vibrate();
			const next = nextThemeMode(this.themeMode);
			const point = pointOfEvent(e);
			// 页面没铺遮罩层、或拿不到触点：直接切，不拖节奏
			if (!this.revealLayer || !point) {
				this.setThemeMode(next);
				return;
			}
			this.startReveal(point, next);
		},
		/**
		 * 圆形扩散：新主题底色从触点铺开，铺满前不切主题类，内容全程保持原位。
		 * 铺到八成时切类，内容颜色走既有的 .theme-switching 过渡收尾。
		 */
		startReveal(point, next) {
			this.clearRevealTimers();
			this._revealing = true;
			this.revealGo = false;
			this.revealStyle = {
				backgroundColor: THEME_BG[next],
				"--rx": point.x + "px",
				"--ry": point.y + "px",
			};
			this.revealOn = true;
			this._revealTimers = [
				setTimeout(() => {
					this.revealGo = true;
				}, REVEAL.growDelay),
				setTimeout(() => {
					this.setThemeMode(next);
				}, REVEAL.switchAt),
				setTimeout(() => {
					this.revealOn = false;
					this.revealGo = false;
					this._revealing = false;
				}, REVEAL.clearAt),
			];
		},
		clearRevealTimers() {
			(this._revealTimers || []).forEach((t) => clearTimeout(t));
			this._revealTimers = [];
		},
	},
};
