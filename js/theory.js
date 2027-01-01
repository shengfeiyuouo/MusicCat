// 基本乐理：工具箱「基本乐理」入口
// 内容来自 js/theory-data.js（《三分钟音乐社·基础乐理第二季》讲义 175 课整理）。
// 本文件只负责页面状态：章节列表 / 搜索 / 阅读模式 / 已读进度，不碰 DOM 与音频。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { THEORY_MODULES } from "./theory-data.js";
import { rewardTheoryChapter } from "./exp.js";

const READ_KEY = "mb_theory_read";
const LAST_KEY = "mb_theory_last";
// 阅读偏好：字号倍数 / 字色色相 / 自动滚动速度（横屏不持久化，每次进页默认竖屏）
const PREF_KEY = "mb_theory_read_prefs";
const CN_NUM = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

// 字号倍数范围与默认值：1 = 讲义默认字号
const FS_MIN = 0.8;
const FS_MAX = 1.8;
const FS_DEF = 1;
// 自动滚动不是匀速拖着人跑，而是「滑一下、顿一下」：
// 每档给出一次滑多少像素、滑多久、之后停多久（毫秒）。停顿留给眼睛读刚露出来的那几行。
// 慢 ≈ 一行一停；中 ≈ 两行一停；快 ≈ 三行一停但仍有停顿。
const SCROLL_MODES = [
	{ step: 24, glide: 380, rest: 2600, speed: 26 },
	{ step: 40, glide: 420, rest: 1500, speed: 58 },
	{ step: 64, glide: 460, rest: 700, speed: 112 },
];
const SP_STEPS = SCROLL_MODES.map((m) => m.speed);
const SP_MIN = SP_STEPS[0];
const SP_MAX = SP_STEPS[2];
const SP_DEF = SP_STEPS[1];
// 老版本存过 18/38/78，升级后映射到新档位，避免用户偏好突然变味
function normalizeSpeed(v) {
	if (typeof v !== "number" || !isFinite(v)) return SP_DEF;
	// 老存档的三个精确值先认出来，否则 78 落在新区间里会被当成「中」
	if (v === 18) return SP_STEPS[0];
	if (v === 38) return SP_STEPS[1];
	if (v === 78) return SP_STEPS[2];
	if (v >= SP_MIN && v <= SP_MAX) return v;
	return v < SP_STEPS[0] ? SP_STEPS[0] : v > SP_STEPS[2] ? SP_STEPS[2] : v;
}
function modeFromSpeed(v) {
	let best = 1;
	let gap = Infinity;
	SP_STEPS.forEach((s, i) => {
		const d = Math.abs((v || SP_DEF) - s);
		if (d < gap) {
			gap = d;
			best = i;
		}
	});
	return best;
}

// 悬浮圆直径（px，固定像素保证触控目标不随屏幕缩放）
const FAB = 56;
const SUB = 50;
const GAP = 20; // 主圆与子圆之间的空隙
const EDGE = 12; // 贴边留白
const SPREAD = 50; // 扇面相邻两圆的夹角（度）：R=73 时弦长 61.7，圆径 50，留 11.7 间隙

// 本页专用图标：只加不改 app-svgs.js，避免影响其他页面。
// 颜色一律 currentColor，跟随所在容器的 color（三套主题自动适配）。
const TH_SVGS = {
	// 查看原图：放大镜 + 加号
	th_zoom: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><circle cx="21" cy="21" r="12.5" stroke="currentColor" stroke-width="3.4"/><path d="M30.5 30.5L40 40" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M21 15.5V26.5M15.5 21H26.5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>`,
	// 返回目录：三横线 + 小圆点
	th_list: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M18 14H40M18 24H40M18 34H40" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><circle cx="10" cy="14" r="2.6" fill="currentColor"/><circle cx="10" cy="24" r="2.6" fill="currentColor"/><circle cx="10" cy="34" r="2.6" fill="currentColor"/></svg>`,
	// 已学完成：对勾
	th_check: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M11 25.5L20 34L37 15" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 悬浮圆：加号，展开时旋转 45° 变叉
	th_plus: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M24 11V37M11 24H37" stroke="currentColor" stroke-width="3.8" stroke-linecap="round"/></svg>`,
	// 横屏：横放的手机 + 旋转箭头
	th_land: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="5.5" y="16.5" width="27" height="15" rx="4" stroke="currentColor" stroke-width="3.2"/><path d="M37.5 13.2c2.9 2.6 4.7 6.4 4.7 10.6s-1.8 8-4.7 10.6" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M34.6 9.4l3.5 3.7-4.1 3.1" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 样式：Aa
	th_style: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M4.5 35L12.5 13L20.5 35" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.6 27.6h9.8" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="33.5" cy="28.5" r="5.6" stroke="currentColor" stroke-width="3.2"/><path d="M39.1 22.8V35" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>`,
	// 自动滚动：向下箭头 + 底线
	th_auto: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M24 8V30" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M14.5 21.5L24 31l9.5-9.5" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 40h26" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>`,
	// 暂停
	th_pause: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M17.5 12.5v23M30.5 12.5v23" stroke="currentColor" stroke-width="4.6" stroke-linecap="round"/></svg>`,
	// 恢复默认：环形箭头
	th_reset: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M38.5 24.5a14.5 14.5 0 1 1-4.4-10.4" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M36.4 7.4v7.6h-7.6" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 关闭：叉
	th_close: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M13 13L35 35M35 13L13 35" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg>`,
};

// 打平成一维：每课带上所属板块，搜索与上一课/下一课都基于它
// 正文段落从 items 里抽出来单独存一份，搜索与字数统计都用它（items 里还有截图项）
const FLAT = [];
THEORY_MODULES.forEach((m, mi) => {
	m.chapters.forEach((c) => {
		c.mi = mi;
		c.mName = m.name;
		c.q = c.items.filter((it) => it.k === "p").map((it) => it.v);
		c.figCount = c.items.filter((it) => it.k === "i").length;
		FLAT.push(c);
	});
});
const INDEX_OF = {};
FLAT.forEach((c, i) => (INDEX_OF[c.n] = i));

function loadRead() {
	const map = {};
	try {
		const v = uni.getStorageSync(READ_KEY);
		if (Array.isArray(v)) v.forEach((n) => (map[Number(n)] = 1));
	} catch (e) {}
	return map;
}

// 搜索命中段：正文很长，只截关键词两侧，命不中标题时才用它
function makeSnippet(paras, kw) {
	for (let i = 0; i < paras.length; i++) {
		const at = paras[i].indexOf(kw);
		if (at < 0) continue;
		const from = Math.max(0, at - 16);
		const to = Math.min(paras[i].length, at + kw.length + 20);
		return (from > 0 ? "…" : "") + paras[i].slice(from, to) + (to < paras[i].length ? "…" : "");
	}
	return "";
}

// 把命中的关键词切成 [前, 命中, 后] 三段，模板据此高亮；命不中返回 null
function splitKeyword(s, kw) {
	if (!s || !kw) return null;
	const at = s.indexOf(kw);
	if (at < 0) return null;
	return [s.slice(0, at), kw, s.slice(at + kw.length)];
}

// 全站要点图总数（头图「张图」统计用）
const TOTAL_FIGS = FLAT.reduce((a, c) => a + (c.figCount || 0), 0);

// 读取阅读偏好；任何一项坏掉都退回默认值，不影响阅读
function loadPrefs() {
	const d = { fs: FS_DEF, hue: -1, speed: SP_DEF, speedMode: 1 };
	try {
		const v = uni.getStorageSync(PREF_KEY);
		if (v && typeof v === "object") {
			if (typeof v.fs === "number" && v.fs >= FS_MIN && v.fs <= FS_MAX) d.fs = v.fs;
			if (typeof v.hue === "number" && v.hue >= -1 && v.hue <= 360) d.hue = v.hue;
			if (typeof v.speed === "number") {
				d.speed = normalizeSpeed(v.speed);
				d.speedMode = modeFromSpeed(d.speed);
			}
		}
	} catch (e) {}
	return d;
}

// 字色：色相环给的是「色相」，明度/饱和度按主题定死，保证任何色相下都读得清
// （日间深字、深夜浅字；饱和度压低，长时间读不刺眼）
function inkFromHue(hue, dark) {
	if (hue < 0) return "";
	return dark ? `hsl(${Math.round(hue)}, 30%, 80%)` : `hsl(${Math.round(hue)}, 34%, 27%)`;
}

// 色相环（SVG 扇形拼出来，不用 conic-gradient —— 老 WebView 不认）。
// 0° 在正上方、顺时针增加；环本身用高饱和色，落到正文上的颜色由 inkFromHue 压暗。
// 模板里不能直接写 <svg>，所以整圈拼成字符串交给 v-html。
const WHEEL_RO = 48;
const WHEEL_RI = 30;
const WHEEL_MID = (WHEEL_RO + WHEEL_RI) / 2;

function buildWheelSvg(steps) {
	const pt = (r, deg) => {
		const rad = (deg * Math.PI) / 180;
		return [50 + r * Math.sin(rad), 50 - r * Math.cos(rad)];
	};
	let out = "";
	for (let i = 0; i < steps; i++) {
		const a0 = (i * 360) / steps;
		const a1 = ((i + 1) * 360) / steps;
		const h = (a0 + a1) / 2;
		const p0 = pt(WHEEL_RO, a0);
		const p1 = pt(WHEEL_RO, a1);
		const p2 = pt(WHEEL_RI, a1);
		const p3 = pt(WHEEL_RI, a0);
		const c = `hsl(${h.toFixed(1)},86%,56%)`;
		// 同色描边把相邻扇形的抗锯齿缝盖住
		out +=
			`<path d="M${p0[0].toFixed(2)} ${p0[1].toFixed(2)}` +
			`A${WHEEL_RO} ${WHEEL_RO} 0 0 1 ${p1[0].toFixed(2)} ${p1[1].toFixed(2)}` +
			`L${p2[0].toFixed(2)} ${p2[1].toFixed(2)}` +
			`A${WHEEL_RI} ${WHEEL_RI} 0 0 0 ${p3[0].toFixed(2)} ${p3[1].toFixed(2)}Z" ` +
			`fill="${c}" stroke="${c}" stroke-width="0.6"/>`;
	}
	return (
		`<svg style="width:100%;height:100%;display:block" width="100%" height="100%" ` +
		`viewBox="0 0 100 100" fill="none">${out}</svg>`
	);
}

const WHEEL_SVG = buildWheelSvg(72);

// 主圆贴的是哪个角：横竖屏切换后按同一个角重新摆放，
// 而不是把竖屏的旧坐标硬夹进横屏（那样右下角会正好落在屏幕中间）。
function cornerOf(fab, win) {
	const cx = fab.x + FAB / 2;
	const cy = fab.y + FAB / 2;
	return {
		h: cx > win.w / 2 ? "right" : "left",
		v: cy > win.h / 2 ? "bottom" : "top",
	};
}

// 三个子圆的说明文案与图标
const SUBS = [
	{ k: "land", label: "横屏" },
	{ k: "style", label: "样式" },
	{ k: "auto", label: "滚动" },
];

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: Object.assign({}, APP_SVGS, TH_SVGS),
			modules: THEORY_MODULES,
			cnNum: CN_NUM,
			totalFigs: TOTAL_FIGS,
			// 搜索框聚焦态：只用来给外框加描边，不影响搜索逻辑
			searchFocus: false,
			// list = 章节目录，read = 阅读
			mode: "list",
			// 当前展开的板块（一次只展开一个，175 课全展开太长）
			openId: "m1",
			keyword: "",
			readMap: {},
			cur: null,
			// 阅读区滚动位置：切换章节时用两次赋值把它压回顶部
			readScroll: 0,
			// 目录滚动位置：回到目录时恢复
			listScroll: 0,
			lastNo: 0,
			totalChapters: FLAT.length,
			// 共享元素图片查看器：{ show, index, anchor, radius }
			figViewer: { show: false, index: 0, anchor: null, radius: 0 },

			// ---------- 阅读辅助：悬浮圆 ----------
			// 窗口尺寸（px）：横竖屏切换后由 onWindowResize 更新；bar = 顶栏底边
			win: { w: 375, h: 667, top: 0, bottom: 0, bar: 76 },
			// 主圆左上角（px）。ready=false 时先不渲染，避免首帧闪在左上角
			fab: { x: 0, y: 0, ready: false },
			// 主圆贴的角：横竖屏切换后按同一个角重新摆放
			corner: { h: "right", v: "bottom" },
			fabOpen: false,
			// 拖拽中：拉开一点距离、吃掉点击，避免拖完手一松就展开
			fabDrag: false,
			// 阅读区正在滚动：悬浮圆退到半透明，停下来再回来
			fabIdle: false,
			land: false,
			// 样式面板（"" = 关）
			panel: "",
			fs: FS_DEF,
			hue: -1,
			// 色相环：整圈 SVG 字符串 + 面板挂载计数（renderjs 靠它触发绑定）
			wheelSvg: WHEEL_SVG,
			wheelCmd: 0,
			// 自动滚动：档位（0 慢 / 1 中 / 2 快）与对应的名义速度
			speedMode: 1,
			speed: SP_DEF,
			// 自动滚动指令：seq 递增，renderjs 侧幂等
			autoOn: false,
			autoCmd: { seq: 0, on: false, speed: SP_DEF, mode: 1, step: SCROLL_MODES[1].step, glide: SCROLL_MODES[1].glide, rest: SCROLL_MODES[1].rest },
		};
	},
	computed: {
		readTotal() {
			let n = 0;
			FLAT.forEach((c) => {
				if (this.readMap[c.n]) n += 1;
			});
			return n;
		},
		readPercent() {
			return this.totalChapters ? Math.round((this.readTotal / this.totalChapters) * 100) : 0;
		},
		// 完整句式版（"继续第 6 课 · 标题"）：保留给测试脚本与无障碍文案，界面上改用下面两行
		continueTitle() {
			const c = this.findByNo(this.lastNo);
			return c ? "继续第 " + c.n + " 课 · " + c.t : "从第 1 课开始";
		},
		results() {
			const kw = (this.keyword || "").trim();
			if (!kw) return [];
			const out = [];
			for (let i = 0; i < FLAT.length; i++) {
				const c = FLAT[i];
				const hitTitle = c.t.indexOf(kw) >= 0;
				const snip = hitTitle ? "" : makeSnippet(c.q, kw);
				if (!hitTitle && !snip) continue;
				out.push({
					n: c.n,
					t: c.t,
					mName: c.mName,
					extra: c.x,
					read: !!this.readMap[c.n],
					snippet: snip,
					// 展示派生：关键词高亮用，原字段一律保留
					tParts: splitKeyword(c.t, kw),
					parts: splitKeyword(snip, kw),
				});
				if (out.length >= 60) break;
			}
			return out;
		},
		// 命中总数（results 最多给 60 条，这里给真实总数，结果行上方显示）
		resultCount() {
			const kw = (this.keyword || "").trim();
			if (!kw) return 0;
			let n = 0;
			for (let i = 0; i < FLAT.length; i++) {
				const c = FLAT[i];
				if (c.t.indexOf(kw) >= 0 || makeSnippet(c.q, kw)) n += 1;
			}
			return n;
		},
		// 继续学习按钮的小标题：带课号，主文案只放课名
		continueLabel() {
			const c = this.findByNo(this.lastNo);
			return c ? "继续学习 · 第 " + c.n + " 课" : "开始学习 · 第 1 课";
		},
		// 继续学习按钮的主文案：只放课名，课号由小标题承担，避免一行里出现两次「继续」
		continueMain() {
			const c = this.findByNo(this.lastNo) || FLAT[0];
			return c ? c.t : "";
		},
		// 底部导航上显示相邻课标题，没有相邻课时为 null
		prevLesson() {
			if (!this.cur) return null;
			const i = INDEX_OF[this.cur.n] - 1;
			return i >= 0 ? FLAT[i] : null;
		},
		nextLesson() {
			if (!this.cur) return null;
			const i = INDEX_OF[this.cur.n] + 1;
			return i < FLAT.length ? FLAT[i] : null;
		},
		// 阅读流：正文段落与要点截图按原书页内顺序交错
		items() {
			return this.cur && this.cur.items ? this.cur.items : [];
		},
		// 点图放大用的图片列表（顺序与页内要点图一致，查看器左右滑靠它切换）
		figUrls() {
			return this.items.filter((it) => it.k === "i").map((it) => it.s);
		},
		readMeta() {
			if (!this.cur) return "";
			const chars = this.cur.q.reduce((a, p) => a + p.length, 0);
			const mins = Math.max(1, Math.round(chars / 320));
			const parts = [this.cur.mName, "P" + this.cur.p];
			if (this.cur.figCount) parts.push(this.cur.figCount + " 张要点图");
			parts.push("约 " + mins + " 分钟");
			return parts.join(" · ");
		},
		hasPrev() {
			return !!this.cur && INDEX_OF[this.cur.n] > 0;
		},
		hasNext() {
			return !!this.cur && INDEX_OF[this.cur.n] < FLAT.length - 1;
		},

		// ---------- 阅读辅助 ----------
		// 阅读区注入的 CSS 变量：字号倍数 + 字色。--th-fs 缺省 1，--th-ink 缺省走主题标题色
		readVars() {
			const parts = ["--th-fs:" + this.fs];
			const ink = inkFromHue(this.hue, this.themeMode === 1);
			if (ink) parts.push("--th-ink:" + ink);
			return parts.join(";");
		},
		// 字号滑块显示的百分比
		fsPercent() {
			return Math.round(this.fs * 100) + "%";
		},
		// 色相环当前取到的正文色（面板中心「文」字预览用；空串 = 走主题标题色）
		hueInk() {
			return inkFromHue(this.hue, this.themeMode === 1);
		},
		// 色相环上的把手位置：按色相换算成环上的百分比坐标（0° 在正上方）
		wheelHandleStyle() {
			const h = this.hue < 0 ? 0 : this.hue;
			const rad = (h * Math.PI) / 180;
			return {
				left: (50 + WHEEL_MID * Math.sin(rad)).toFixed(2) + "%",
				top: (50 - WHEEL_MID * Math.cos(rad)).toFixed(2) + "%",
			};
		},
		// 速度档位直接由状态决定，不再拿速度值猜
		speedLevel() {
			return this.speedMode;
		},
		// 主圆位置
		fabStyle() {
			return {
				left: this.fab.x + "px",
				top: this.fab.y + "px",
				opacity: this.fab.ready ? (this.fabIdle && !this.fabOpen ? 0.4 : 1) : 0,
			};
		},
		// 三个子圆：从主圆圆心向外冒出去。
		// 摆位顺序：优先扇形（最好看）→ 换角度 → 放不下就退成一条直线。
		// 逐个夹紧是最后兜底，不能当主路径 —— 它会把相邻两圆挤到一起。
		subList() {
			const w = this.win.w;
			const h = this.win.h;
			const cx = this.fab.x + FAB / 2;
			const cy = this.fab.y + FAB / 2;
			const R = FAB / 2 + GAP + SUB / 2; // 第一个圆离主圆圆心的距离
			const PITCH = SUB + 12; // 直线排列时相邻两圆的圆心距
			const minX = EDGE + SUB / 2;
			const maxX = w - EDGE - SUB / 2;
			const minY = this.win.bar + EDGE + SUB / 2;
			const maxY = h - this.win.bottom - EDGE - SUB / 2;
			const inScreen = (x, y) => x >= minX && x <= maxX && y >= minY && y <= maxY;
			// 扇形：base 是中间那个圆的方向角
			const fan = (base) =>
				[-1, 0, 1].map((i) => {
					const rad = ((base + i * SPREAD) * Math.PI) / 180;
					return [cx + Math.cos(rad) * R, cy + Math.sin(rad) * R];
				});
			// 直线：从主圆出发朝 (ux,uy) 方向依次排开
			const line = (ux, uy) => [0, 1, 2].map((i) => [cx + ux * (R + i * PITCH), cy + uy * (R + i * PITCH)]);
			const allIn = (pts) => pts.every((p) => inScreen(p[0], p[1]));

			// 主方向：朝屏幕内侧斜着打开（靠右下就往左上，靠左下就往右上……）
			const up = cy > h * 0.5 ? -1 : 1;
			const left = cx > w * 0.5 ? -1 : 1;
			const prefer = up < 0 ? (left < 0 ? -125 : -55) : left < 0 ? 125 : 55;

			let pts = null;
			// 1) 扇形：理想角 → 8° 一档往两侧找
			for (let step = 0; !pts && step <= 22; step++) {
				for (const d of step ? [step * 8, -step * 8] : [0]) {
					const c = fan(prefer + d);
					if (allIn(c)) {
						pts = c;
						break;
					}
				}
			}
			// 2) 直线：先竖直（更顺手），再水平
			if (!pts) {
				for (const d of [
					[0, up],
					[left, 0],
					[0, -up],
					[-left, 0],
				]) {
					const c = line(d[0], d[1]);
					if (allIn(c)) {
						pts = c;
						break;
					}
				}
			}
			// 3) 兜底：实在放不下（极窄屏）才逐个夹紧
			const clamp = pts ? (p) => p : (p) => [Math.max(minX, Math.min(maxX, p[0])), Math.max(minY, Math.min(maxY, p[1]))];

			return SUBS.map((s, i) => {
				const p = clamp(pts ? pts[i] : fan(prefer)[i]);
				// 绿色 = 正在生效的开关（横屏 / 自动滚动）。「样式」只是打开面板，
				// 改过字号字色不代表它一直处于选中态，否则用户会以为面板还开着。
				const on = s.k === "land" ? this.land : s.k === "auto" ? this.autoOn : false;
				return {
					k: s.k,
					label: s.label,
					icon: s.k === "land" ? "th_land" : s.k === "style" ? "th_style" : this.autoOn ? "th_pause" : "th_auto",
					dx: Math.round(p[0] - cx),
					dy: Math.round(p[1] - cy),
					on,
					// 错峰：离主圆近的先冒出来
					delay: i * 45,
				};
			});
		},
	},
	onLoad(options) {
		this.readMap = loadRead();
		try {
			const last = uni.getStorageSync(LAST_KEY);
			if (last) this.lastNo = Number(last) || 0;
		} catch (e) {}
		const p = loadPrefs();
		this.fs = p.fs;
		this.hue = p.hue;
		this.speed = p.speed;
		this.speedMode = p.speedMode;
		const n = options && Number(options.n);
		if (n && INDEX_OF[n] != null) this.openChapter(FLAT[INDEX_OF[n]]);
	},
	onReady() {
		this.measureWin();
	},
	mounted() {
		try {
			uni.onWindowResize(this.onWinResize);
		} catch (e) {}
	},
	beforeUnmount() {
		try {
			uni.offWindowResize(this.onWinResize);
		} catch (e) {}
		this.clearTimers();
		this.stopAuto("");
	},
	onUnload() {
		// 离开页面必须把屏幕方向还回去，否则后面所有页面都歪着
		this.lockOrientation("portrait-primary");
		this.clearTimers();
		this.stopAuto("");
	},
	methods: {
		clearTimers() {
			clearTimeout(this._idleTimer);
			clearTimeout(this._hueTimer);
			clearTimeout(this._landT1);
			clearTimeout(this._landT2);
			clearTimeout(this._landT3);
		},
		vibrate(ms = 8) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		findByNo(n) {
			return INDEX_OF[n] != null ? FLAT[INDEX_OF[n]] : null;
		},
		pad(n) {
			return n < 10 ? "0" + n : String(n);
		},
		isOpen(m) {
			return this.openId === m.id;
		},
		toggle(m) {
			this.vibrate();
			this.openId = this.openId === m.id ? "" : m.id;
		},
		readCountOf(m) {
			let n = 0;
			m.chapters.forEach((c) => {
				if (this.readMap[c.n]) n += 1;
			});
			return n;
		},
		isRead(n) {
			return !!this.readMap[n];
		},
		// 短、无句读、单行且含中文的一行（"上节习题答案""音程与音数的关系"）按小标题排版，
		// 让长正文里能分出层次；成段正文一律不动。全库 2389 段里命中 88 段，逐条核对都是小标题。
		isHead(it) {
			if (!it || it.k !== "p") return false;
			const v = it.v || "";
			if (!v || v.length > 10 || v.indexOf("\n") > -1) return false;
			if (!/[\u4e00-\u9fa5]{2,}/.test(v)) return false;
			return !/[，。；：、？！,.;:?!（）()【】]/.test(v);
		},
		// 打开某一课：自动记已读并把进度存下来
		openChapter(c) {
			if (!c) return;
			this.vibrate();
			const top = this._readTop || 0;
			this.readScroll = top;
			this.cur = c;
			this.mode = "read";
			this.lastNo = c.n;
			// 换课：收掉面板与扇面，自动滚动也要停（内容换了，位置没有意义）
			this.panel = "";
			this.fabOpen = false;
			this.stopAuto("");
			const firstRead = !this.readMap[c.n];
			if (firstRead) {
				this.readMap = Object.assign({}, this.readMap, { [c.n]: 1 });
			}
			this.persistRead();
			// 经验：每课首次阅读给经验；板块全部学完 / 全书学完再给通关奖励
			if (firstRead) this.rewardTheoryExp(c);
			this.$nextTick(() => {
				this.readScroll = 0;
			});
		},
		// 基本乐理经验结算：本课首次 +8，本板块全部学完 +40，全书 175 课学完 +100
		rewardTheoryExp(c) {
			try {
				const mod = THEORY_MODULES[c.mi];
				let moduleDone = 0;
				if (mod) {
					mod.chapters.forEach((ch) => {
						if (this.readMap[ch.n]) moduleDone += 1;
					});
				}
				let allDone = 0;
				for (let i = 0; i < FLAT.length; i++) {
					if (this.readMap[FLAT[i].n]) allDone += 1;
				}
				rewardTheoryChapter({
					chapterNo: c.n,
					title: c.t,
					moduleIndex: c.mi,
					moduleTitle: mod ? mod.name : "",
					moduleDone,
					moduleTotal: mod ? mod.chapters.length : 0,
					allDone,
					allTotal: FLAT.length,
				});
			} catch (e) {}
		},
		persistRead() {
			const arr = Object.keys(this.readMap)
				.map(Number)
				.filter((n) => n > 0)
				.sort((a, b) => a - b);
			try {
				uni.setStorageSync(READ_KEY, arr);
				uni.setStorageSync(LAST_KEY, this.lastNo || 0);
			} catch (e) {}
		},
		openByNo(n) {
			this.openChapter(this.findByNo(Number(n)));
		},
		resume() {
			const c = this.findByNo(this.lastNo) || FLAT[0];
			this.openChapter(c);
		},
		goAdjacent(dir) {
			const i = INDEX_OF[this.cur.n] + dir;
			if (i < 0 || i >= FLAT.length) return;
			this.openChapter(FLAT[i]);
		},
		onReadScroll(e) {
			this._readTop = e.detail.scrollTop;
			// 阅读区一动，悬浮圆就退到半透明，停下来再浮出来，别挡正文
			// （自动滚动中不退：这时候读者正需要它来暂停）
			if (this.autoOn) return;
			if (!this.fabIdle) this.fabIdle = true;
			clearTimeout(this._idleTimer);
			this._idleTimer = setTimeout(() => {
				this.fabIdle = false;
			}, 900);
		},
		// 目录滚动位置：看完一课回到目录时回到原处，不用重新翻 175 课
		onListScroll(e) {
			this._listTop = e.detail.scrollTop;
		},
		clearKeyword() {
			this.keyword = "";
		},
		// 量第 idx 张要点图的缩略图矩形（用于共享元素展开/回缩的原位锚点）
		measureFigAnchor(idx, done) {
			try {
				uni.createSelectorQuery()
					.in(this)
					.selectAll(".th-fig-img")
					.boundingClientRect((rects) => {
						const r = rects && rects[idx];
						if (!r || !r.width || !r.height) return done && done(null);
						done && done({ left: r.left, top: r.top, width: r.width, height: r.height });
					})
					.exec();
			} catch (e) {
				done && done(null);
			}
		},
		// 点要点图 → 从缩略图原位展开成完整画面（关闭时缩回原位）
		previewFig(i) {
			const items = this.items || [];
			const it = items[i];
			if (!it || it.k !== "i" || !it.s) return;
			const urls = this.figUrls;
			if (!urls.length) return;
			let figIdx = 0;
			for (let k = 0; k < i; k++) {
				if (items[k] && items[k].k === "i") figIdx++;
			}
			this.vibrate(5);
			this.measureFigAnchor(figIdx, (rect) => {
				if (!rect) return;
				const win = (uni.getSystemInfoSync && uni.getSystemInfoSync()) || {};
				const ww = win.windowWidth || 375;
				this.figViewer = {
					show: true,
					index: figIdx,
					anchor: rect,
					radius: Math.min(16, ww * 0.018),
				};
			});
		},
		// 查看器内左右滑到第 idx 张：更新锚点，关闭时回到那张图的缩略图位置
		onFigViewerChange(idx) {
			const n = Number(idx) || 0;
			this.figViewer = Object.assign({}, this.figViewer, { index: n });
			this.measureFigAnchor(n, (rect) => {
				if (!rect || !this.figViewer.show) return;
				this.figViewer = Object.assign({}, this.figViewer, { anchor: rect });
			});
		},
		onFigViewerClosed() {
			this.figViewer = { show: false, index: 0, anchor: null, radius: 0 };
		},
		// 顶栏返回：阅读态先回目录，目录态才退出页面
		goBack() {
			this.vibrate();
			if (this.mode === "read") {
				const top = this._listTop || 0;
				this.mode = "list";
				this.cur = null;
				this.panel = "";
				this.fabOpen = false;
				this.stopAuto("");
				// 目录是重新挂载的：先给 0 挂载，再在下一帧把离开前的位置交给它
				// （scroll-top 只有在挂载后发生变化才会真正滚动）
				this.listScroll = 0;
				this.$nextTick(() => {
					this.listScroll = top;
				});
				return;
			}
			uni.navigateBack({
				fail: () => {
					uni.reLaunch({ url: "/pages/index/index" });
				},
			});
		},

		// ================= 阅读辅助：悬浮圆 =================
		// 量窗口尺寸与安全区：悬浮圆的位置、扇面方向都靠它。
		// ow/oh：旋转事件直接带的新尺寸（拿得到就用它，比再查一次系统信息准）
		measureWin(ow, oh) {
			let w = 375;
			let h = 667;
			let top = 0;
			let bottom = 0;
			let bar = 0;
			try {
				const info = uni.getSystemInfoSync();
				w = info.windowWidth || w;
				h = info.windowHeight || h;
				if (info.safeArea) {
					top = Math.max(0, info.safeArea.top || 0);
					bottom = Math.max(0, h - (info.safeArea.bottom || h));
				} else {
					top = info.statusBarHeight || 0;
				}
				bar = info.statusBarHeight || 0;
			} catch (e) {}
			if (ow > 0 && oh > 0) {
				w = ow;
				h = oh;
			}
			// 顶栏底边：与 css 里 .practice-topbar 的算式保持一致
			// （顶栏 = max(上内边距, 状态栏) + 标题行 + 下内边距），悬浮圆不能压在返回键上。
			// 手机横屏走 css 里的 @media (orientation:landscape) and (max-height:520px) 分支，
			// 这里的算式必须跟着换，否则算出来的上边界比实际顶栏低一截。
			const land = h < w && h <= 520;
			const u = land ? 5.2 : w >= 900 ? 6.4 : w >= 560 ? 5.6 : w / 100;
			const padTop = land ? u * 2.4 : u * 10.28;
			const padBottom = land ? u * 1.6 : u * 2.804;
			bar = Math.max(padTop, bar) + u * 4.5333 * 1.35 + padBottom + 2;

			// 横竖屏翻了：记住旋转前贴的是哪个角，量完按同一个角重新摆
			const prev = this.win;
			const rotated = !!prev && prev.w > 0 && prev.h > 0 && prev.w > prev.h !== w > h;
			if (!this.fab.ready) this.corner = { h: "right", v: "bottom" };
			else if (rotated) this.corner = cornerOf(this.fab, prev);

			this.win = { w, h, top, bottom, bar };
			if (!this.fab.ready || rotated) this.placeAtCorner();
			else this.clampFab();
		},
		// 按记住的角把主圆摆到屏幕上：右下角是默认位（右手拇指够得到）
		placeAtCorner() {
			const w = this.win.w;
			const h = this.win.h;
			const land = w > h;
			// 竖屏底部留出一截给正文末尾的按钮；横屏很矮，再留 96 就顶到屏幕中间了
			const lift = land ? 20 : 96;
			const x = this.corner.h === "right" ? w - EDGE - FAB : EDGE;
			const y = this.corner.v === "bottom" ? h - this.win.bottom - EDGE - FAB - lift : this.win.bar + EDGE;
			this.fab = {
				x: Math.max(EDGE, Math.min(w - EDGE - FAB, x)),
				y: Math.max(this.win.bar + EDGE, Math.min(h - this.win.bottom - EDGE - FAB, y)),
				ready: true,
			};
		},
		onWinResize(res) {
			const size = res && res.size;
			this.measureWin(size && size.windowWidth, size && size.windowHeight);
		},
		// 屏幕转了方向或尺寸变了：把主圆夹回可视范围内
		clampFab() {
			const w = this.win.w;
			const h = this.win.h;
			const minY = this.win.bar + EDGE;
			this.fab = {
				x: Math.max(EDGE, Math.min(w - EDGE - FAB, this.fab.x)),
				y: Math.max(minY, Math.min(h - this.win.bottom - EDGE - FAB, this.fab.y)),
				ready: true,
			};
		},
		// 拖动主圆：逻辑层拿不到 DOM，但触摸坐标是有的，位移直接算
		onFabTouchStart(e) {
			const t = e.touches && e.touches[0];
			if (!t) return;
			this._fabFrom = { x: t.clientX, y: t.clientY, ox: this.fab.x, oy: this.fab.y, moved: false };
		},
		onFabTouchMove(e) {
			const t = e.touches && e.touches[0];
			const f = this._fabFrom;
			if (!t || !f) return;
			const dx = t.clientX - f.x;
			const dy = t.clientY - f.y;
			if (!f.moved && Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
			f.moved = true;
			this.fabDrag = true;
			this.fab = {
				x: Math.max(EDGE, Math.min(this.win.w - EDGE - FAB, f.ox + dx)),
				y: Math.max(this.win.bar + EDGE, Math.min(this.win.h - this.win.bottom - EDGE - FAB, f.oy + dy)),
				ready: true,
			};
		},
		onFabTouchEnd() {
			const f = this._fabFrom;
			this._fabFrom = null;
			this.fabDrag = false;
			// 拖过就只算拖动，松手不再触发展开
			if (f && f.moved) {
				// 记住拖到了哪个角：之后横竖屏切换要跟着它走
				this.corner = cornerOf(this.fab, this.win);
				return;
			}
			this.toggleFab();
		},
		// 鼠标点击（H5 / 平板外接鼠标）：与 touchend 去重，避免一次点击展开又收起
		onFabClick() {
			const now = Date.now();
			if (now - (this._fabTapAt || 0) < 400) return;
			this._fabTapAt = now;
			this.toggleFab();
		},
		toggleFab() {
			this._fabTapAt = Date.now();
			this.vibrate();
			this.fabOpen = !this.fabOpen;
		},
		closeFab() {
			if (this.fabOpen) this.fabOpen = false;
		},
		// 三个子圆之一
		pickSub(k) {
			this.vibrate();
			this.fabOpen = false;
			if (k === "land") this.toggleLand();
			else if (k === "style") this.togglePanel();
			else if (k === "auto") this.toggleAuto();
		},
		togglePanel() {
			const opening = this.panel !== "style";
			this.panel = opening ? "style" : "";
			// 面板遮罩比滚动条高一层：开面板前先停自动滚动，
			// 否则速度条/暂停键被遮罩盖住，看着像按钮失灵。
			if (opening && this.autoOn) this.stopAuto("");
			// 面板是抽屉动画挂上来的：计数 +1 让 renderjs 重新去绑色相环的触摸
			if (this.panel) this.wheelCmd += 1;
		},
		closePanel() {
			this.panel = "";
		},

		// ================= 横屏 =================
		// App 走 plus.screen（同步生效）；H5 走 screen.orientation（异步，且多半被浏览器拒绝）。
		// onFail 只给异步那条路用：浏览器拒绝时把状态退回去，别让图标一直亮着骗人。
		lockOrientation(mode, onFail) {
			try {
				if (typeof plus !== "undefined" && plus.screen && plus.screen.lockOrientation) {
					plus.screen.lockOrientation(mode);
					return true;
				}
			} catch (e) {}
			try {
				if (typeof screen !== "undefined" && screen.orientation && screen.orientation.lock) {
					const p = screen.orientation.lock(mode.indexOf("landscape") > -1 ? "landscape" : "portrait");
					if (p && p.catch) p.catch(() => onFail && onFail());
					return true;
				}
			} catch (e) {}
			return false;
		},
		toggleLand() {
			const next = !this.land;
			const ok = this.lockOrientation(next ? "landscape-primary" : "portrait-primary", () => {
				this.land = !next;
				uni.showToast({ title: "浏览器不允许横屏，请用 App 打开", icon: "none" });
			});
			if (!ok) {
				uni.showToast({ title: "当前环境不支持横屏", icon: "none" });
				return;
			}
			this.land = next;
			// 旋转后窗口尺寸才变：不同机型 webview 回调的快慢不一样，
			// 连量三次，最后一次才是最终尺寸；量到横竖屏翻转就会按角重摆主圆
			clearTimeout(this._landT1);
			clearTimeout(this._landT2);
			clearTimeout(this._landT3);
			this._landT1 = setTimeout(() => this.measureWin(), 260);
			this._landT2 = setTimeout(() => this.measureWin(), 620);
			this._landT3 = setTimeout(() => this.measureWin(), 1100);
		},

		// ================= 样式：字号 / 字色 =================
		// 滑块拖动中就要出效果，所以 changing 与 change 走同一个入口
		onFs(e) {
			const v = Number(e.detail.value);
			if (!(v >= FS_MIN && v <= FS_MAX)) return;
			this.fs = Math.round(v * 100) / 100;
		},
		// 快捷 ±：给不想拖滑块的人
		stepFs(dir) {
			this.vibrate(6);
			this.fs = Math.round(Math.max(FS_MIN, Math.min(FS_MAX, this.fs + dir * 0.05)) * 100) / 100;
			this.persistPrefs();
		},
		// 色相环回传：视图层算好角度，这里只负责落值
		setHue(v) {
			const h = Math.round(Number(v));
			if (!(h >= 0 && h <= 360)) return;
			this.hue = h % 360;
			// 拖动中每帧都回传，落盘做防抖
			clearTimeout(this._hueTimer);
			this._hueTimer = setTimeout(() => this.persistPrefs(), 350);
		},
		resetStyle() {
			this.vibrate();
			this.fs = FS_DEF;
			this.hue = -1;
			this.persistPrefs();
		},
		persistPrefs() {
			try {
				uni.setStorageSync(PREF_KEY, { fs: this.fs, hue: this.hue, speed: this.speed });
			} catch (e) {}
		},

		// ================= 自动滚动 =================
		// 把档位展开成视图层能直接用的参数，避免两边各存一份常量
		scrollCmd(on) {
			const m = SCROLL_MODES[this.speedMode] || SCROLL_MODES[1];
			return {
				on: !!on,
				mode: this.speedMode,
				speed: m.speed,
				step: m.step,
				glide: m.glide,
				rest: m.rest,
			};
		},
		toggleAuto() {
			if (this.autoOn) this.stopAuto("");
			else this.startAuto();
		},
		startAuto() {
			if (this.autoOn) return;
			this.autoOn = true;
			this._autoSeq = (this._autoSeq || 0) + 1;
			this.autoCmd = Object.assign({ seq: this._autoSeq }, this.scrollCmd(true));
		},
		// reason: "end" 到底 / "touch" 手指碰到内容 / "short" 内容太短 / "fail" 环境不支持 / "" 主动停
		stopAuto(reason) {
			if (!this.autoOn) return;
			this.autoOn = false;
			this._autoSeq = (this._autoSeq || 0) + 1;
			this.autoCmd = Object.assign({ seq: this._autoSeq }, this.scrollCmd(false));
			if (reason === "end") uni.showToast({ title: "已滚到本课末尾", icon: "none" });
			else if (reason === "short") uni.showToast({ title: "本课内容较短，无需滚动", icon: "none" });
			else if (reason === "fail") uni.showToast({ title: "当前环境不支持自动滚动", icon: "none" });
		},
		// renderjs 侧滚动中改速度：整条指令重发，视图层立刻按新节奏走一段
		setSpeed(level) {
			this.vibrate(6);
			const l = Math.max(0, Math.min(SCROLL_MODES.length - 1, Number(level) || 0));
			this.speedMode = l;
			this.speed = SCROLL_MODES[l].speed;
			if (this.autoOn) {
				this._autoSeq = (this._autoSeq || 0) + 1;
				this.autoCmd = Object.assign({ seq: this._autoSeq }, this.scrollCmd(true));
			}
			this.persistPrefs();
		},
	},
};

export default pageOptions;
