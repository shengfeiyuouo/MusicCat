// ============================================================
// 节奏训练 · 页面逻辑（逻辑层）
//
// 分工：
//   逻辑层（本文件）—— 选关、模式、速度、HUD、结算、存档
//   视图层（rhythm-engine.js，renderjs）—— 画谱、发声、滚动、判定
// 两边只通过一条纯 JSON 指令通道往来；判定结果由引擎回传（onEngine）。
// ============================================================
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import {
	METERS,
	METER_BY_ID,
	PATTERNS,
	LEVELS,
	parsePattern,
	beatPoints,
	gradeOf,
	JUDGE_LABEL,
} from "./rhythm-data.js";
import { loadAppSettings } from "./app-settings.js";
import { rewardRhythm } from "./exp.js";

const BEST_KEY = "mb_rhythm_best";
const SET_KEY = "mb_rhythm_settings";
const BPM_MIN = 40;
const BPM_MAX = 200;
const PASS_ACC = 60; // 上一关达到这个准确率才解锁下一关

const MODES = [
	{ id: "follow", name: "跟打", desc: "先听一遍示范，再跟着打" },
	{ id: "sight", name: "视奏", desc: "不给示范，看谱直接打" },
	{ id: "ear", name: "盲听", desc: "只听声音，凭记忆打" },
];

const TEMPOS = [
	{ max: 56, name: "甚缓板" },
	{ max: 66, name: "广板" },
	{ max: 76, name: "柔板" },
	{ max: 108, name: "行板" },
	{ max: 120, name: "中板" },
	{ max: 156, name: "快板" },
	{ max: 200, name: "急板" },
];

// 路径节点坐标：x 单位 vw（左右交替），y 单位 %（按节点总数均分）
// 关卡数不固定（每个拍号 10 关 + 末端宝箱），路径区最小高度 = 节点数 × NODE_STEP_VW，
// 超出屏幕高度时由外层 scroll-view 滚动
const NODE_X = [30, 70];
const NODE_R = 8.5; // 节点半径（vw）
const NODE_STEP_VW = 20; // 相邻节点的纵向间距（vw）
const SVG_U = 3.75; // 1vw = 3.75 个 SVG 单位（viewBox 宽 375）
const SVG_VH = 337.5; // viewBox 高：y 的 100% 折叠到 337.5（配合 preserveAspectRatio=none 纵向自适应）

/**
 * 第 i 个节点的坐标（n 为节点总数）：左右交替，纵向按节点总数均分。
 * 注意：必须是普通函数，不能写成 computed —— Vue 2 的计算属性 getter 不接收参数，
 * 写成 computed 会永远返回第一次无参调用的缓存值，坐标全变成 NaN。
 */
function nodePos(i, n) {
	return { x: NODE_X[i % NODE_X.length], y: (100 * (i + 0.5)) / n };
}

// 模板里不能直接写 <svg>（App 端会被编译器丢掉），统一走字符串 + v-html
const svg = (inner) =>
	`<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 32 32" fill="none">${inner}</svg>`;

const RH_ICONS = {
	chev: svg(
		`<path d="M9 12.5L16 19.5L23 12.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
	),
	check: svg(
		`<path d="M7.5 16.8L13.6 22.8L24.5 10.2" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`
	),
	lock: svg(
		`<rect x="8" y="14.5" width="16" height="11.5" rx="3" stroke="currentColor" stroke-width="2.4"/><path d="M11.5 14.5V11.2a4.5 4.5 0 019 0v3.3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`
	),
	star: svg(
		`<path d="M16 4.6l3.3 7 7.5.9-5.5 5.2 1.5 7.4L16 21.6 9.2 25.1l1.5-7.4-5.5-5.2 7.5-.9z" fill="currentColor"/>`
	),
	note: svg(
		`<path d="M13.5 22.6a4.6 3.4 0 11-9.2 0 4.6 3.4 0 019.2 0z" fill="currentColor"/><path d="M12.6 22.4V6.2l10.4 3.4v4.4L12.6 10.6" fill="currentColor"/>`
	),
};

// 粒子：灵动岛展开 / 关卡弹窗弹出时的一次性爆散（纯 CSS 动画，值是确定的）
function makeParticles(group, n, seed, colors) {
	const out = [];
	let s = seed;
	const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
	for (let i = 0; i < n; i++) {
		let dx;
		let dy;
		if (group === "l") {
			dx = -(6 + rnd() * 22);
			dy = (rnd() - 0.5) * 28;
		} else if (group === "r") {
			dx = 6 + rnd() * 22;
			dy = (rnd() - 0.5) * 28;
		} else if (group === "pop") {
			dx = (rnd() - 0.5) * 52;
			dy = -(5 + rnd() * 18);
		} else if (group === "medal") {
			const a = rnd() * Math.PI * 2;
			const r = 13 + rnd() * 15;
			dx = Math.cos(a) * r;
			dy = Math.sin(a) * r;
		} else {
			dx = (rnd() - 0.5) * 76;
			dy = 4 + rnd() * 18;
		}
		out.push({
			style: {
				"--dx": dx.toFixed(1) + "vw",
				"--dy": dy.toFixed(1) + "vw",
				"--sz": (1.6 + rnd() * 2.2).toFixed(2) + "vw",
				"--dl": (rnd() * 0.14).toFixed(2) + "s",
				"--c": colors[i % colors.length],
			},
		});
	}
	return out;
}

const ISLAND_COLORS = ["var(--main-color)", "var(--carrot)", "var(--auxiliary-color2)"];
const POP_COLORS = ["#ffffff", "var(--carrot)", "#ffffff", "var(--auxiliary-color2)"];

const PARTICLES = {
	l: makeParticles("l", 12, 7, ISLAND_COLORS),
	r: makeParticles("r", 12, 19, ISLAND_COLORS),
	b: makeParticles("b", 14, 31, ISLAND_COLORS),
	pop: makeParticles("pop", 14, 53, POP_COLORS),
	medal: makeParticles("medal", 16, 71, ISLAND_COLORS),
};

const clampBpm = (v) => Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(v)));

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,
			icons: RH_ICONS,
			particles: PARTICLES,
			meters: METERS,
			modes: MODES,
			meterIdx: 0,
			lv: 1,
			mode: "follow",
			bpm: 80,
			metronome: true,
			offsetMs: 0,
			islandOpen: false,
			popOpen: false,
			resStep: 0,
			stage: "idle", // idle | run
			phase: "idle", // idle | demo | gap | countin | play
			hud: { accuracy: 100, combo: 0 },
			result: null,
			best: {},
			galleryOpen: false,
			// 发给 renderjs 的指令（纯 JSON，带 seq）
			cmd: { seq: 0, action: "noop" },
		};
	},
	computed: {
		meter() {
			return this.meters[this.meterIdx] || this.meters[0];
		},
		levelsOfMeter() {
			return LEVELS.filter((l) => l.meterId === this.meter.id);
		},
		level() {
			return (
				this.levelsOfMeter.find((l) => l.lv === this.lv) ||
				this.levelsOfMeter[0]
			);
		},
		tempoName() {
			return (TEMPOS.find((t) => this.bpm <= t.max) || TEMPOS[TEMPOS.length - 1]).name;
		},
		modeName() {
			const m = this.modes.find((x) => x.id === this.mode);
			return m ? m.name : "";
		},
		/** 路径节点总数：关卡 + 末端宝箱 */
		nodeCount() {
			return this.levelsOfMeter.length + 1;
		},
		/** 路径区最小高度：节点越多越长，超出屏幕就滚动 */
		pathMinHeight() {
			return this.nodeCount * NODE_STEP_VW + "vw";
		},
		/** 路径节点：关卡节点 + 末端宝箱节点 */
		pathNodes() {
			const list = this.levelsOfMeter;
			const n = this.nodeCount;
			const nodes = list.map((l, i) => {
				const pos = nodePos(i, n);
				const b = this.bestOf(l);
				const unlocked = this.isUnlocked(l);
				return {
					key: l.id,
					lv: l.lv,
					chest: false,
					title: l.title,
					sub: b ? `${b.grade} · ${b.accuracy}%` : unlocked ? "未挑战" : "未解锁",
					grade: b ? b.grade : "",
					state: !unlocked ? "locked" : b ? "done" : "cur",
					side: pos.x > 50 ? "right" : "left",
					cx: pos.x,
					cy: pos.y,
					style: {
						left: pos.x - NODE_R + "vw",
						top: "calc(" + pos.y + "% - " + NODE_R + "vw)",
					},
				};
			});
			// 宝箱：本拍号全部关卡都打过才点亮
			const left = list.filter((l) => !this.bestOf(l)).length;
			const pos = nodePos(list.length, n);
			nodes.push({
				key: "chest",
				lv: -1,
				chest: true,
				title: left ? "通关宝箱" : "本拍号通关",
				sub: left ? `还差 ${left} 关` : "全部通过",
				grade: "",
				state: left ? "locked" : "done",
				side: pos.x > 50 ? "right" : "left",
				cx: pos.x,
				cy: pos.y,
				style: {
					left: pos.x - NODE_R + "vw",
					top: "calc(" + pos.y + "% - " + NODE_R + "vw)",
				},
			});
			return nodes;
		},
		/** 节点之间的虚线连接：已通过的段落用主题色 */
		pathSvg() {
			const nodes = this.pathNodes;
			const px = (n) => n.cx * SVG_U;
			const py = (n) => (n.cy / 100) * SVG_VH;
			const seg = (a, b) => {
				const d = (py(b) - py(a)) / 2;
				return `<path vector-effect="non-scaling-stroke" d="M${px(a)} ${py(a)}C${px(a)} ${py(a) + d} ${px(b)} ${py(b) - d} ${px(b)} ${py(b)}"/>`;
			};
			let base = "";
			let done = "";
			for (let i = 0; i < nodes.length - 1; i++) {
				const d = seg(nodes[i], nodes[i + 1]);
				base += d;
				if (nodes[i].state === "done") done += d;
			}
			return (
				`<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 375 ${SVG_VH}" preserveAspectRatio="none" fill="none">` +
				`<g stroke="var(--switch-off)">${base}</g>` +
				`<g stroke="var(--main-color)">${done}</g>` +
				`</svg>`
			);
		},
		/** 弹窗挂在当前节点正下方：top / 箭头 / 缩放原点都跟着节点走 */
		popNode() {
			return this.pathNodes.find((x) => x.lv === this.lv && !x.chest) || null;
		},
		/** 弹窗挂在节点下方；靠下的节点改挂上方，免得被屏幕底边切掉 */
		popAbove() {
			const n = this.popNode;
			return !!n && n.cy > 55;
		},
		popTop() {
			const n = this.popNode;
			const cy = n ? n.cy : 9;
			const gap = NODE_R + 3.4;
			return this.popAbove
				? "calc(" + cy + "% - " + gap + "vw)"
				: "calc(" + cy + "% + " + gap + "vw)";
		},
		popArrowLeft() {
			const n = this.popNode;
			return (n ? n.cx : 30) - 8 + "vw";
		},
		popOrigin() {
			const n = this.popNode;
			return (((n ? n.cx : 30) - 8) / 84) * 100 + "%";
		},
		ink() {
			// 谱面墨色跟随主题：日间深褐、深夜暖白、奶牛猫近黑
			if (this.themeMode === 1) return "#e9e4d6";
			if (this.themeMode === 2) return "#17161a";
			return "#3a362e";
		},
		beatDots() {
			return beatPoints(this.meter);
		},
		phaseText() {
			if (this.phase === "demo") return "听示范 · 先别打";
			if (this.phase === "gap") return "准备";
			if (this.phase === "countin") return "预备拍";
			if (this.phase === "play") return "开始！";
			return "";
		},
		galleryItems() {
			return this.meters.map((m, i) => ({ id: i, sym: m.sym, name: m.name, feel: m.feel }));
		},
		resultGrade() {
			return this.result ? gradeOf(this.result.accuracy) : null;
		},
		diagnosis() {
			const r = this.result;
			if (!r) return [];
			const tips = [];
			const hit = r.counts.perfect + r.counts.great + r.counts.good;
			if (r.accuracy >= 95 && r.extra === 0) tips.push("每个音都落在拍点上，保持这个手感。");
			if (r.avgDelta <= -12) tips.push(`整体抢拍 ${Math.abs(r.avgDelta)}ms：试着等听到拍点再落手。`);
			else if (r.avgDelta >= 12) tips.push(`整体拖拍 ${r.avgDelta}ms：把注意力放在拍点前一点点。`);
			else if (hit) tips.push("早晚没有系统性偏差，节奏感是准的。");
			if (r.sdDelta >= 45) tips.push(`忽早忽晚（波动 ±${r.sdDelta}ms）：先放慢速度，把拍子数稳。`);
			if (r.counts.miss > 0) tips.push(`漏了 ${r.counts.miss} 拍：漏拍多半是数丢了，先跟着节拍器唱一遍。`);
			if (r.extra > 0) tips.push(`多打了 ${r.extra} 次：休止符要真的停住，手别跟着惯性走。`);
			return tips;
		},
		/** 平均偏差拆成数值 + 单位，方便对齐排版 */
		biasText() {
			const r = this.result;
			if (!r) return { v: "0", u: "ms" };
			const v = Math.round(r.avgDelta);
			return { v: (v > 0 ? "+" : "") + v, u: "ms" };
		},
		/** 只留一句最要紧的话 */
		resTip() {
			return this.diagnosis[0] || "";
		},
		/** 标题：过了就只说评语，没过前面点明「差一点」 */
		resVerdict() {
			if (!this.result) return "";
			const g = this.resultGrade;
			return this.result.accuracy >= PASS_ACC ? g.text : "差一点 · " + g.text;
		},
		primaryLabel() {
			return this.canNext ? "下一关" : "再来一次";
		},
		canNext() {
			const next = this.levelsOfMeter.find((l) => l.lv === this.lv + 1);
			return !!next && this.isUnlocked(next);
		},
	},
	onLoad() {
		this.loadStore();
		this.pushSpec();
	},
	onReady() {
		// 视图层可能比逻辑层晚一拍，onReady 再发一次（幂等）
		this.pushSpec();
	},
	onShow() {
		this.pushSpec();
	},
		onHide() {
			if (this.stage === "run") this.stop();
			// 切后台时把没播完的结算动画直接补全，回来不会卡在半截
			if (this.result) {
				this.clearResTimers();
				this.resStep = 6;
			}
		},
		onUnload() {
			this.clearResTimers();
			this.sendCmd({ action: "close" });
		},
	watch: {
		meterIdx() {
			this.clampBpmToLevel();
			this.saveSettings();
			this.pushSpec();
		},
		lv() {
			this.clampBpmToLevel();
			this.saveSettings();
			this.pushSpec();
		},
		ink() {
			this.pushSpec();
		},
	},
	methods: {
		goBack() {
			this.vibrate();
			uni.navigateBack();
		},
		vibrate(ms = 10) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		/**
		 * 桥指令必须批量有序下发：同一个 tick 里连发两条（例如 load + start），
		 * 直接赋值会让前一条被后一条顶掉，引擎就会拿旧谱面开打。
		 * 这里攒到 nextTick 再一次性把整串交给视图层。
		 */
		sendCmd(cmd) {
			this._pending = (this._pending || []).concat([cmd]);
			if (this._flushing) return;
			this._flushing = true;
			this.$nextTick(() => {
				const list = this._pending || [];
				this._pending = [];
				this._flushing = false;
				if (!list.length) return;
				this.cmd = { seq: (this._seq = (this._seq || 0) + 1), list };
			});
		},

		// ---------- 谱面数据 ----------
		buildSpec() {
			const m = this.meter;
			const lv = this.level;
			if (!lv) return null;
			const parsed = parsePattern(m.id, { bars: lv.bars });
			return {
				meterId: m.id,
				sym: m.sym,
				num: m.num,
				den: m.den,
				group: m.group,
				beatTicks: parsed.beatTicks,
				totalTicks: parsed.totalTicks,
				bars: parsed.bars.map((b) => ({ ticks: b.ticks, events: b.events })),
				targets: parsed.targets,
				beats: beatPoints(m),
				pxPerTick: 2.2,
				scale: 1.4,
				ink: this.ink,
			};
		},
		pushSpec() {
			if (this.stage === "run") return;
			const spec = this.buildSpec();
			if (!spec) return;
			this.sendCmd({ action: "load", spec });
			this.pushIslandSym();
			if (this.popOpen) this.pushPreview();
		},
		/** HUD 上的大号拍号符号：由视图层按符号包围盒裁剪后画出来 */
		pushBadge() {
			this.sendCmd({
				action: "gallery",
				items: [{ id: "Badge", sym: this.meter.sym }],
				ink: this.ink,
			});
		},
		/** 灵动岛收起态上的拍号符号（岛是深色底，固定用白墨） */
		pushIslandSym() {
			this.sendCmd({
				action: "gallery",
				items: [{ id: "Island", sym: this.meter.sym }],
				ink: "#ffffff",
			});
		},
		/** 岛内 18 个拍号符号：展开时才画（元素可见后包围盒才量得到） */
		pushIslandMeters() {
			this.sendCmd({
				action: "gallery",
				items: this.meters.map((m, i) => ({ id: "m" + i, sym: m.sym })),
				ink: "#ffffff",
			});
		},
		/** 关卡弹窗里的迷你节奏谱（弹窗是主题绿底，固定用白墨） */
		pushPreview() {
			const lv = this.level;
			if (!lv) return;
			const parsed = parsePattern(this.meter.id, { bars: lv.bars });
			this.sendCmd({
				action: "previews",
				ink: "#ffffff",
				items: [
					{
						id: "Now",
						// 小节越多预览越窄，保证整条谱能放进弹窗
						pxPerTick: Math.max(1.1, 1.9 - (lv.bars.length - 1) * 0.35),
						spec: {
							meterId: this.meter.id,
							sym: this.meter.sym,
							num: this.meter.num,
							den: this.meter.den,
							group: this.meter.group,
							beatTicks: parsed.beatTicks,
							totalTicks: parsed.totalTicks,
							bars: parsed.bars.map((b) => ({ ticks: b.ticks, events: b.events })),
							targets: parsed.targets,
							beats: beatPoints(this.meter),
							ink: "#ffffff",
						},
					},
				],
			});
		},

		// ---------- 灵动岛 ----------
		toggleIsland() {
			if (this.islandOpen) this.closeIsland();
			else this.openIsland();
		},
		openIsland() {
			this.islandOpen = true;
			this.vibrate(8);
			this.$nextTick(() => this.pushIslandMeters());
		},
		closeIsland() {
			if (!this.islandOpen) return;
			this.islandOpen = false;
			this.vibrate(6);
		},
		/** 点路径节点：关卡节点 = 选关并弹窗，宝箱节点 = 提示 */
		tapNode(n) {
			if (n.chest) {
				uni.showToast({
					title: n.state === "done" ? "这个拍号已经通关" : "通过本拍号全部关卡后开启",
					icon: "none",
				});
				return;
			}
			if (this.stage === "run") return;
			const target = this.levelsOfMeter.find((l) => l.lv === n.lv);
			if (!target || !this.isUnlocked(target)) {
				uni.showToast({ title: "先通过上一关", icon: "none" });
				return;
			}
			this.lv = n.lv;
			this.openPop();
		},

		// ---------- 关卡弹窗 ----------
		openPop() {
			this.islandOpen = false;
			this.popOpen = true;
			this.vibrate(10);
			// 弹窗此刻才挂载，谱面等它出现再画
			this.$nextTick(() => this.pushPreview());
		},
		closePop() {
			if (!this.popOpen) return;
			this.popOpen = false;
			this.vibrate(6);
		},

		// ---------- 选关 ----------
		selectMeter(i) {
			if (this.stage === "run") return;
			this.meterIdx = i;
			this.lv = 1;
			this.popOpen = false;
			this.vibrate(8);
		},
		isUnlocked(level) {
			if (level.lv === 1) return true;
			const prev = this.levelsOfMeter.find((l) => l.lv === level.lv - 1);
			if (!prev) return true;
			const b = this.best[prev.id];
			return !!b && b.accuracy >= PASS_ACC;
		},
		bestOf(level) {
			return this.best[level.id] || null;
		},
		setMode(id) {
			this.mode = id;
			this.saveSettings();
			this.vibrate(8);
		},
		stepBpm(delta) {
			this.bpm = clampBpm(this.bpm + delta);
			this.saveSettings();
			this.vibrate(6);
		},
		clampBpmToLevel() {
			const lv = this.level;
			if (!lv) return;
			// 换关时把速度拉进这一关的建议区间，别一上来就太快
			if (this.bpm < lv.bpm[0] || this.bpm > lv.bpm[1]) {
				this.bpm = clampBpm(lv.bpm[0]);
			}
		},
		toggleMetronome() {
			this.metronome = !this.metronome;
			this.saveSettings();
			this.vibrate(8);
		},
		stepOffset(delta) {
			this.offsetMs = Math.max(-150, Math.min(150, this.offsetMs + delta));
			this.saveSettings();
		},

		// ---------- 流程 ----------
		start() {
			const spec = this.buildSpec();
			if (!spec) return;
			this.clearResTimers();
			this.result = null;
			this.islandOpen = false;
			this.popOpen = false;
			this.hud = { accuracy: 100, combo: 0 };
			this.stage = "run";
			this.phase = "gap";
			this.sendCmd({ action: "load", spec });
			// 舞台此刻才显示出来，符号包围盒要等元素可见才量得到
			this.$nextTick(() => this.pushBadge());
			// 全局设置：触控延迟补偿 + 听感延迟校准叠加到本页校准值上；
			// 判定灵敏度与缓冲大小直接交给引擎
			const gs = loadAppSettings();
			this.sendCmd({
				action: "start",
				mode: this.mode,
				bpm: this.bpm,
				offsetMs: this.offsetMs + gs.touchDelayMs + gs.audioLatencyMs,
				metronome: this.metronome,
				judgeScale: gs.judgeScale,
				latencyHint: gs.buffer,
			});
			this.setWakelock(true);
		},
		stop() {
			this.sendCmd({ action: "stop" });
			this.stage = "idle";
			this.phase = "idle";
			this.setWakelock(false);
			this.pushSpec();
		},
		/** renderjs 回传：phase / judge / finish */
		onEngine(payload) {
			if (!payload || !payload.type) return;
			if (payload.type === "phase") {
				this.phase = payload.phase;
				if (payload.phase === "play") this.vibrate(18);
			} else if (payload.type === "judge") {
				this.hud = { accuracy: payload.accuracy, combo: payload.combo };
				this.vibrate(payload.judge === "perfect" ? 10 : 6);
			} else if (payload.type === "finish") {
				this.onFinish(payload.summary);
			}
		},
		onFinish(summary) {
			this.stage = "idle";
			this.phase = "idle";
			this.setWakelock(false);
			const id = this.level.id;
			const meterId = this.meter.id;
			const old = this.best[id];
			let best = this.best;
			if (!old || summary.accuracy > old.accuracy) {
				best = Object.assign({}, this.best, {
					[id]: {
						accuracy: summary.accuracy,
						grade: gradeOf(summary.accuracy).g,
						bpm: this.bpm,
					},
				});
				this.best = best;
				this.saveBest();
			}
			// 经验：通过本关（>= PASS_ACC）才结算；本拍号全部关卡通过时额外给一次宝箱奖励
			let expReward = null;
			try {
				const passed = summary.accuracy >= PASS_ACC;
				const allCleared =
					passed &&
					this.levelsOfMeter.every((l) => {
						const b = best[l.id];
						return !!b && b.accuracy >= PASS_ACC;
					});
				expReward = rewardRhythm(id, meterId, {
					passed,
					allCleared,
					title: this.level.title,
					meterName: this.meter.name,
				});
			} catch (e) {}
			this.result = Object.assign({}, summary, {
				expGained: expReward ? expReward.gained : 0,
				expLevelUp: expReward && expReward.levelUp ? expReward.levelUp.to : 0,
				expMeterBonus: !!(expReward && expReward.meterBonus),
			});
			this.playResult();
		},
		/** 结算分 6 拍逐个蹦出来，每一拍同时震动一下 */
		playResult() {
			this.clearResTimers();
			this.resStep = 0;
			const beats = [
				[140, 1, 26], // 勋章
				[430, 2, 12], // 评语
				[640, 3, 16], // 准确率
				[840, 4, 16], // 最大连击
				[1040, 5, 16], // 平均偏差
				[1240, 6, 10], // 建议 + 按钮
			];
			this._resTimers = beats.map(([delay, step, ms]) =>
				setTimeout(() => {
					if (!this.result) return;
					this.resStep = step;
					this.vibrate(ms);
				}, delay)
			);
		},
		clearResTimers() {
			(this._resTimers || []).forEach((t) => clearTimeout(t));
			this._resTimers = [];
		},
		primaryAction() {
			if (this.canNext) this.nextLevel();
			else this.retry();
		},
		retry() {
			this.clearResTimers();
			this.result = null;
			this.start();
		},
		nextLevel() {
			const next = this.levelsOfMeter.find((l) => l.lv === this.lv + 1);
			if (!next) return;
			this.clearResTimers();
			this.result = null;
			this.lv = next.lv;
			this.$nextTick(() => this.start());
		},
		closeResult() {
			this.clearResTimers();
			this.result = null;
			this.pushSpec();
		},
		openGallery() {
			this.galleryOpen = true;
			this.$nextTick(() => {
				this.sendCmd({
					action: "gallery",
					items: this.galleryItems.map((g) => ({ id: g.id, sym: g.sym })),
					ink: this.ink,
				});
			});
		},
		closeGallery() {
			this.galleryOpen = false;
		},

		// ---------- 存档 ----------
		loadStore() {
			try {
				const s = uni.getStorageSync(SET_KEY);
				if (s && typeof s === "object") {
					if (typeof s.meterIdx === "number" && this.meters[s.meterIdx]) this.meterIdx = s.meterIdx;
					if (s.lv >= 1) this.lv = s.lv;
					if (MODES.some((m) => m.id === s.mode)) this.mode = s.mode;
					if (typeof s.bpm === "number") this.bpm = clampBpm(s.bpm);
					if (typeof s.metronome === "boolean") this.metronome = s.metronome;
					if (typeof s.offsetMs === "number") this.offsetMs = s.offsetMs;
				}
			} catch (e) {}
			try {
				const b = uni.getStorageSync(BEST_KEY);
				if (b && typeof b === "object") this.best = b;
			} catch (e) {}
			// 存档里的关卡可能已不存在或没解锁，退回第一关
			if (!this.levelsOfMeter.some((l) => l.lv === this.lv)) this.lv = 1;
			if (!this.isUnlocked(this.level)) this.lv = 1;
		},
		saveSettings() {
			try {
				uni.setStorageSync(SET_KEY, {
					meterIdx: this.meterIdx,
					lv: this.lv,
					mode: this.mode,
					bpm: this.bpm,
					metronome: this.metronome,
					offsetMs: this.offsetMs,
				});
			} catch (e) {}
		},
		saveBest() {
			try {
				uni.setStorageSync(BEST_KEY, this.best);
			} catch (e) {}
		},
		setWakelock(on) {
			try {
				if (typeof plus !== "undefined" && plus.device && plus.device.setWakelock) {
					plus.device.setWakelock(on);
				}
			} catch (e) {}
		},
		judgeLabel(j) {
			return JUDGE_LABEL[j] || "";
		},
	},
};
