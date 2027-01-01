// ============================================================
// 节奏训练 · 引擎（renderjs 侧专用）
//
// App 端逻辑层（v8）没有 document / AudioContext，谱面绘制和发声都必须放在
// 视图层。这里一肩挑三件事，而且共用同一个音频时钟：
//   1. 用 VexFlow 画出整条节奏谱（单线谱 + 打击乐谱号 + 拍号符号）
//   2. 用 Web Audio 排期发声（预备拍 / 节拍器 / 示范 / 击打）
//   3. 逐帧滚动谱面、判定击打、把结果回传逻辑层
//
// 判定用的"现在"= 音频时钟 + 性能时钟换算，比 setTimeout 稳得多。
// 本模块只应被 .vue 里的 <script lang="renderjs"> 导入。
// ============================================================
import * as VexFlow from "./vexflow.js";
import { VEX_DURATION, JUDGE, scoreOf } from "./rhythm-data.js";

const { Renderer, Stave, StaveNote, Voice, Formatter, Beam, Tuplet, Dot, StaveTie, Fraction } =
	VexFlow;

// 谱面几何（逻辑像素；实际渲染按 scale 放大，viewBox 保持逻辑尺寸）
const STAVE_Y = 30;
const CANVAS_H = 104;
const PAD_X = 30;
const HEAD_FIRST = 74; // 首小节：谱号 + 拍号占位
const HEAD_OTHER = 24;
const TAIL = 30;
const MARK_Y = 86; // 判定标记的纵向位置（逻辑像素，谱线在 60）

export class RhythmEngine {
	constructor() {
		this.ctx = null;
		this.owner = null;
		this.spec = null;
		this.ink = "#3a362e";
		// 谱面锚点：tick → x（按音符实际排版位置线性插值，滚动才不会和音符错位）
		this.anchors = [];
		this.marks = {};
		this.targets = [];
		this.state = "idle"; // idle | demo | countin | play | done
		this.raf = null;
		this.timers = [];
		this.master = null;
		this._unlockBound = false;
		this._padBound = false;
		this._a0 = 0;
		this._p0 = 0;
		this.offsetSec = 0;
		this.trackEl = null;
		this.judgeX = 0;
		// 本局判定窗口（毫秒）：由 JUDGE 乘以设置页的灵敏度系数得到
		this.win = { perfect: JUDGE.perfect, great: JUDGE.great, good: JUDGE.good, ghost: JUDGE.ghost };
		// 当前 AudioContext 用的 latencyHint，换档时要重建才生效
		this._hint = "";
	}

	// ------------------------------------------------------------
	// 基础设施
	// ------------------------------------------------------------
	ensureCtx(hint) {
		const Ctx =
			typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
		if (!Ctx) return null;
		// 不传 hint 的调用（如解锁）沿用当前档位，避免把正在用的 ctx 重建掉
		const want = hint || this._hint || "";
		// 缓冲档位变了：latencyHint 只能在创建时给，必须重建 AudioContext
		if (this.ctx && want !== this._hint) {
			try {
				this.ctx.close();
			} catch (e) {}
			this.ctx = null;
			this.master = null;
		}
		if (!this.ctx) {
			try {
				this.ctx = want ? new Ctx({ latencyHint: want }) : new Ctx();
			} catch (e) {
				this.ctx = new Ctx();
			}
			this._hint = want;
		}
		return this.ctx;
	}

	autoUnlock() {
		if (this._unlockBound || typeof document === "undefined") return;
		this._unlockBound = true;
		const handler = () => {
			const ctx = this.ensureCtx();
			if (ctx && ctx.state === "suspended") ctx.resume();
		};
		// 监听器挂在 document 上，不解绑的话每进一次页面就多留一份，
		// 离开页面后仍在后台对已销毁的引擎做 ensureCtx（会新建 AudioContext）。
		this._unlockHandler = handler;
		document.addEventListener("touchstart", handler, true);
		document.addEventListener("click", handler, true);
	}

	_unbindUnlock() {
		if (!this._unlockHandler || typeof document === "undefined") return;
		document.removeEventListener("touchstart", this._unlockHandler, true);
		document.removeEventListener("click", this._unlockHandler, true);
		this._unlockHandler = null;
		this._unlockBound = false;
	}

	/** 音频时钟读数：ctx.currentTime 粒度太粗，用 performance.now() 换算 */
	audioNow() {
		return this._a0 + (performance.now() - this._p0) / 1000;
	}

	emit(type, payload) {
		if (!this.owner) return;
		try {
			this.owner.callMethod("onEngine", Object.assign({ type }, payload || {}));
		} catch (e) {}
	}

	// ------------------------------------------------------------
	// 桥指令
	// ------------------------------------------------------------
	onCmd(cmd, oldVal, ownerInstance) {
		if (!cmd) return null;
		if (ownerInstance) this.owner = ownerInstance;
		// 逻辑层一次可能下发一串指令（load → start → 徽章），必须按顺序逐条执行
		const list = Array.isArray(cmd.list) ? cmd.list : [cmd];
		let startFailed = false;
		list.forEach((c) => {
			if (!c || !c.action) return;
			switch (c.action) {
				case "load":
					this.setSpec(c.spec);
					break;
				case "start":
					if (this.start(c) === false) startFailed = true;
					break;
				case "stop":
					this.stop();
					break;
				case "gallery":
					this.drawGallery(c.items, c.ink);
					break;
				case "previews":
					this.drawPreviews(c.items, c.ink);
					break;
				case "close":
					this.dispose();
					break;
			}
		});
		return { startFailed };
	}

	// ------------------------------------------------------------
	// 谱面绘制
	// ------------------------------------------------------------
	setSpec(spec) {
		this.spec = spec;
		this.ink = (spec && spec.ink) || this.ink;
		this.drawPhrase();
	}

	_el(id) {
		return typeof document === "undefined" ? null : document.getElementById(id);
	}

	/**
	 * 把一条节奏谱画进指定容器（纯绘制，不带判定标记）。
	 * opts.clef / opts.ts  是否画谱号与拍号（关卡预览都不画）
	 * opts.compact        紧凑排版
	 * opts.fit            宽度交给 CSS（预览用），否则按 scale 固定像素
	 */
	_drawScore(host, spec, opts = {}) {
		const ink = opts.ink || this.ink;
		const PX = opts.pxPerTick || spec.pxPerTick || 2.2;
		const K = opts.scale || spec.scale || 1.4;
		const padX = opts.compact ? 10 : PAD_X;
		const headFirst = opts.compact ? 16 : HEAD_FIRST;
		const headOther = opts.compact ? 14 : HEAD_OTHER;
		const tail = opts.compact ? 16 : TAIL;

		let x = padX;
		const layout = spec.bars.map((bar, bi) => {
			const head = bi === 0 ? headFirst : headOther;
			const w = head + bar.ticks * PX + tail;
			const item = { x, w, bar, bi };
			x += w;
			return item;
		});
		const totalW = Math.ceil(x + padX);

		const renderer = new Renderer(host, Renderer.Backends.SVG);
		renderer.resize(totalW, CANVAS_H);
		const ctx = renderer.getContext();
		const svg = host.querySelector("svg");
		if (svg) {
			svg.setAttribute("fill", ink);
			svg.setAttribute("stroke", ink);
			svg.setAttribute("viewBox", `0 0 ${totalW} ${CANVAS_H}`);
			svg.style.display = "block";
			if (opts.fit) {
				svg.style.width = "100%";
				svg.style.height = "auto";
			} else {
				svg.setAttribute("width", Math.ceil(totalW * K));
				svg.setAttribute("height", Math.ceil(CANVAS_H * K));
				svg.style.width = Math.ceil(totalW * K) + "px";
				svg.style.height = Math.ceil(CANVAS_H * K) + "px";
			}
		}

		const anchors = [];
		const noteX = {};
		let tickBase = 0;

		layout.forEach(({ x: sx, w, bar, bi }) => {
			const stave = new Stave(sx, STAVE_Y, w, {
				num_lines: 1,
				space_above_staff_ln: 3,
				space_below_staff_ln: 2,
				fill_style: ink,
				stroke_style: ink,
			});
			if (bi === 0) {
				if (opts.clef !== false) stave.addClef("percussion");
				if (opts.ts !== false) stave.addTimeSignature(spec.sym);
			}
			stave.setContext(ctx).draw();

			// 音符：单线谱上 f/5 正好落在线上；符干统一朝上，判定标记才好在下方
			const notes = bar.events.map((ev) => {
				const dur = VEX_DURATION[ev.base] || "4";
				const n = new StaveNote({
					keys: ["f/5"],
					duration: ev.rest ? dur + "r" : dur,
					clef: "percussion",
					auto_stem: false,
					stem_direction: 1,
				});
				for (let i = 0; i < (ev.dots || 0); i++) Dot.buildAndAttach([n], { all: true });
				n.setStyle({ fillStyle: ink, strokeStyle: ink });
				return n;
			});
			const voice = new Voice({ num_beats: spec.num, beat_value: spec.den }).setStrict(false);
			voice.addTickables(notes);

			// 三连音：连续同型 token 每 3 个成组
			const tuplets = [];
			let run = [];
			let runType = null;
			const flushRun = () => {
				while (run.length >= 3) {
					tuplets.push(new Tuplet(run.splice(0, 3), { num_notes: 3, notes_occupied: 2 }));
				}
				run = [];
				runType = null;
			};
			bar.events.forEach((ev, i) => {
				if (ev.tuplet) {
					if (runType && runType !== ev.tuplet) flushRun();
					runType = ev.tuplet;
					run.push(notes[i]);
				} else if (run.length) flushRun();
			});
			flushRun();

			// 连音线
			const ties = [];
			bar.events.forEach((ev, i) => {
				const next = bar.events[i + 1];
				if (ev.tie && next && !next.rest && !ev.rest) {
					ties.push(new StaveTie({ first_note: notes[i], last_note: notes[i + 1] }));
				}
			});

			// 符杠：x/8 拍按拍号分组连，否则用默认规则
			let beams = [];
			try {
				const cfg = { stem_direction: 1 };
				if (spec.den === 8 && spec.group && spec.group.length > 1) {
					cfg.groups = spec.group.map((g) => new Fraction(g, 8));
				}
				beams = Beam.generateBeams(notes, cfg);
			} catch (e) {
				try {
					beams = Beam.generateBeams(notes);
				} catch (e2) {
					beams = [];
				}
			}

			new Formatter().joinVoices([voice]).formatToStave([voice], stave);
			voice.draw(ctx, stave);
			[...beams, ...tuplets, ...ties].forEach((el) => {
				try {
					el.setStyle({ fillStyle: ink, strokeStyle: ink });
				} catch (e) {}
				el.setContext(ctx).draw();
			});

			// 记录每个事件的 x（判定标记与滚动锚点都用它）；ev.tick 已是全曲累计值
			bar.events.forEach((ev, i) => {
				const ax = notes[i].getAbsoluteX();
				noteX[ev.index] = ax;
				anchors.push({ tick: ev.tick, x: ax });
			});
			anchors.push({ tick: tickBase, x: stave.getNoteStartX() });
			anchors.push({ tick: tickBase + bar.ticks, x: stave.getNoteEndX() });
			tickBase += bar.ticks;
		});

		anchors.sort((a, b) => a.tick - b.tick);
		return { anchors, noteX, totalW, K };
	}

	/** 主谱带：画谱 + 判定标记 + 定位滚动 */
	drawPhrase(retries = 8) {
		const host = this._el("rhTrack");
		if (!host) {
			if (retries > 0) setTimeout(() => this.drawPhrase(retries - 1), 80);
			return;
		}
		const spec = this.spec;
		if (!spec) return;
		host.innerHTML = "";
		const { anchors, noteX, totalW, K } = this._drawScore(host, spec, {});
		this.anchors = anchors;
		this.noteX = noteX;
		this.scale = K;

		// 目标音符下方的判定标记（跟着谱面一起滚）
		this.targets = (spec.targets || []).map((t) => ({
			index: t.index,
			tick: t.tick,
			done: false,
			judge: null,
			delta: 0,
		}));
		this.marks = {};
		this.targets.forEach((t) => {
			const el = document.createElement("div");
			el.className = "rh-mark";
			// 逻辑坐标 × scale 才是真实像素
			el.style.left = Math.round(((noteX[t.index] || 0) + 3) * K) + "px";
			el.style.top = Math.round(MARK_Y * K) + "px";
			host.appendChild(el);
			this.marks[t.index] = el;
		});

		this.trackEl = host;
		this.trackW = Math.ceil(totalW * K);
		this._measureJudge();
		this._applyScroll(0);
	}

	/** 关卡卡片上的迷你谱：只有节奏本身，没有谱号和拍号 */
	drawPreviews(items, ink, retries = 8) {
		if (!items || !items.length) return;
		const first = this._el("rhp" + items[0].id);
		if (!first) {
			if (retries > 0) setTimeout(() => this.drawPreviews(items, ink, retries - 1), 80);
			return;
		}
		items.forEach((it) => {
			const cell = this._el("rhp" + it.id);
			if (!cell || !it.spec) return;
			cell.innerHTML = "";
			try {
				this._drawScore(cell, it.spec, {
					compact: true,
					fit: true,
					clef: false,
					ts: false,
					ink: ink || this.ink,
					pxPerTick: it.pxPerTick || 1.7,
					scale: 1,
				});
			} catch (e) {}
		});
	}

	_measureJudge() {
		const wrap = this._el("rhStage");
		const w = wrap ? wrap.clientWidth : 375;
		this.judgeX = Math.round(w * 0.3);
	}

	/** tick → 谱面 x：按锚点线性插值，两端按首尾斜率外推 */
	xAtTick(tick) {
		const a = this.anchors;
		if (!a.length) return 0;
		if (tick <= a[0].tick) {
			const s = a.length > 1 ? (a[1].x - a[0].x) / (a[1].tick - a[0].tick || 1) : 2;
			return a[0].x + (tick - a[0].tick) * s;
		}
		for (let i = 1; i < a.length; i++) {
			if (tick <= a[i].tick) {
				const span = a[i].tick - a[i - 1].tick || 1;
				return a[i - 1].x + ((tick - a[i - 1].tick) / span) * (a[i].x - a[i - 1].x);
			}
		}
		const n = a.length;
		const s = (a[n - 1].x - a[n - 2].x) / (a[n - 1].tick - a[n - 2].tick || 1);
		return a[n - 1].x + (tick - a[n - 1].tick) * s;
	}

	_applyScroll(tick) {
		if (!this.trackEl) return;
		const x = this.xAtTick(tick) * (this.scale || 1);
		this.trackEl.style.transform = `translate3d(${Math.round(this.judgeX - x)}px,0,0)`;
	}

	/** 拍号图鉴：把每种拍号符号画进各自的格子 */
	drawGallery(items, ink, retries = 8) {
		if (!items || !items.length) return;
		const first = this._el("rhg" + items[0].id);
		if (!first) {
			if (retries > 0) setTimeout(() => this.drawGallery(items, ink, retries - 1), 80);
			return;
		}
		const color = ink || this.ink;
		let needRetry = false;
		items.forEach((it) => {
			const cell = this._el("rhg" + it.id);
			if (!cell) return;
			cell.innerHTML = "";
			const renderer = new Renderer(cell, Renderer.Backends.SVG);
			renderer.resize(92, 110);
			const ctx = renderer.getContext();
			const stave = new Stave(8, 30, 76, {
				num_lines: 1,
				space_above_staff_ln: 3,
				space_below_staff_ln: 3,
				fill_style: color,
				stroke_style: color,
			});
			stave.addTimeSignature(it.sym);
			stave.setContext(ctx).draw();
			const svg = cell.querySelector("svg");
			if (!svg) return;
			svg.setAttribute("fill", color);
			svg.setAttribute("stroke", color);
			svg.removeAttribute("width");
			svg.removeAttribute("height");
			svg.style.display = "block";
			svg.style.width = "100%";
			svg.style.height = "100%";
			// 只要符号本身：谱线去掉，viewBox 按符号的实际包围盒裁剪
			const g = svg.querySelector(".vf-timesignature");
			let vb = null;
			try {
				const b = g && g.getBBox ? g.getBBox() : null;
				if (b && b.width > 1 && b.height > 1) {
					vb = [b.x - 3, b.y - 3, b.width + 6, b.height + 6];
				}
			} catch (e) {}
			if (!vb) {
				// 元素还藏在 display:none 里，量不到包围盒：稍后重画，别用兜底 viewBox 把符号裁掉
				needRetry = true;
				return;
			}
			svg.setAttribute("viewBox", vb.map((v) => Math.round(v * 10) / 10).join(" "));
			svg.querySelectorAll(".vf-stave, .vf-stavebarline").forEach((n) => n.remove());
		});
		if (needRetry && retries > 0) {
			setTimeout(() => this.drawGallery(items, ink, retries - 1), 80);
		}
	}

	// ------------------------------------------------------------
	// 发声
	// ------------------------------------------------------------
	_newMaster() {
		this._killMaster();
		const ctx = this.ctx;
		this.master = ctx.createGain();
		this.master.gain.setValueAtTime(1, ctx.currentTime);
		this.master.connect(ctx.destination);
	}

	_killMaster() {
		const m = this.master;
		this.master = null;
		if (!m) return;
		const ctx = this.ctx;
		if (ctx && ctx.state !== "closed") {
			try {
				const now = ctx.currentTime;
				m.gain.cancelScheduledValues(now);
				m.gain.setValueAtTime(m.gain.value || 1, now);
				m.gain.linearRampToValueAtTime(0, now + 0.015);
			} catch (e) {}
		}
		setTimeout(() => {
			try {
				m.disconnect();
			} catch (e) {}
		}, 40);
	}

	/** 节拍器"哒"：重音更高更响 */
	_click(at, strong, vol) {
		const ctx = this.ctx;
		const out = this.master || ctx.destination;
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		osc.type = "sine";
		osc.frequency.setValueAtTime(strong ? 1760 : 1175, at);
		const peak = (strong ? 0.55 : 0.34) * (vol == null ? 1 : vol);
		g.gain.setValueAtTime(0.0001, at);
		g.gain.exponentialRampToValueAtTime(peak, at + 0.002);
		g.gain.exponentialRampToValueAtTime(0.0001, at + (strong ? 0.09 : 0.06));
		osc.connect(g);
		g.connect(out);
		osc.start(at);
		osc.stop(at + 0.1);
	}

	/** 木鱼音色：示范与玩家击打共用，示范偏亮、玩家偏厚 */
	_block(at, kind) {
		const ctx = this.ctx;
		const out = this.master || ctx.destination;
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		const f = kind === "demo" ? 920 : 520;
		osc.type = "triangle";
		osc.frequency.setValueAtTime(f, at);
		osc.frequency.exponentialRampToValueAtTime(f * 0.62, at + 0.07);
		g.gain.setValueAtTime(0.0001, at);
		g.gain.exponentialRampToValueAtTime(kind === "demo" ? 0.5 : 0.7, at + 0.002);
		g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
		osc.connect(g);
		g.connect(out);
		osc.start(at);
		osc.stop(at + 0.14);
		// 一点噪声让它更像"敲"
		try {
			const len = Math.floor(ctx.sampleRate * 0.03);
			const buf = ctx.createBuffer(1, len, ctx.sampleRate);
			const data = buf.getChannelData(0);
			for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
			const src = ctx.createBufferSource();
			const ng = ctx.createGain();
			src.buffer = buf;
			ng.gain.setValueAtTime(kind === "demo" ? 0.18 : 0.28, at);
			src.connect(ng);
			ng.connect(out);
			src.start(at);
		} catch (e) {}
	}

	/** 玩家击打：立刻发声，不走排期 */
	tapSound() {
		const ctx = this.ensureCtx();
		if (!ctx) return;
		if (ctx.state === "suspended") ctx.resume();
		this._block(ctx.currentTime + 0.001, "tap");
	}

	// ------------------------------------------------------------
	// 流程
	// ------------------------------------------------------------
	start({ mode, bpm, offsetMs, metronome, judgeScale, latencyHint }) {
		const spec = this.spec;
		if (!spec) return false;
		// 先停掉上一轮、释放旧 ctx 上的排期，再按缓冲档位取 / 重建 AudioContext
		this.stop();
		const ctx = this.ensureCtx(latencyHint);
		if (!ctx) return false;
		if (ctx.state === "suspended") ctx.resume();

		const spt = 60 / bpm / 48; // 每 tick 秒数
		const beatSec = spec.beatTicks * spt;
		const phraseSec = spec.totalTicks * spt;
		const lead = 0.5;
		this.spt = spt;
		this.mode = mode;
		this.metronome = metronome !== false;
		// 判定灵敏度：设置页的系数缩放判定窗口（<1 更严格，>1 更宽松）
		const scale = Math.max(0.5, Math.min(2, Number(judgeScale) || 1));
		this.win = {
			perfect: JUDGE.perfect * scale,
			great: JUDGE.great * scale,
			good: JUDGE.good * scale,
			ghost: JUDGE.ghost * scale,
		};
		// 设备输出延迟 + 玩家校准值：玩家是"听到"才打，所以判定时刻要往前挪
		let lat = 0;
		try {
			lat = (ctx.outputLatency || ctx.baseLatency || 0) || 0;
		} catch (e) {}
		this.offsetSec = lat + (Number(offsetMs) || 0) / 1000;

		this._newMaster();
		this._a0 = ctx.currentTime;
		this._p0 = performance.now();

		let t = ctx.currentTime + lead;
		this.t0 = t;
		this.demoStart = mode === "sight" ? null : t;
		this.demoEnd = this.demoStart == null ? null : t + phraseSec;
		if (this.demoStart != null) t += phraseSec + 0.45;
		this.countStart = t;
		t += spec.num * beatSec; // 预备拍：整一小节
		this.playStart = t;
		this.playEnd = t + phraseSec;

		// 示范：把整条节奏型按目标音发出来
		if (this.demoStart != null) {
			this.targets.forEach((tg) => {
				this._block(this.demoStart + tg.tick * spt, "demo");
			});
			if (this.metronome) {
				for (let i = 0; i < spec.beats.length; i++) {
					const b = spec.beats[i];
					this._click(this.demoStart + b.tick * spt, b.strong, 0.55);
				}
			}
		}
		// 预备拍
		for (let i = 0; i < spec.num; i++) {
			this._click(this.countStart + i * beatSec, i === 0, 1);
		}
		// 演奏中的节拍器
		if (this.metronome) {
			for (let i = 0; i < spec.beats.length; i++) {
				const b = spec.beats[i];
				this._click(this.playStart + b.tick * spt, b.strong, 0.7);
			}
		}

		// 目标时间
		this.targets.forEach((tg) => {
			tg.time = this.playStart + tg.tick * spt;
			tg.done = false;
			tg.judge = null;
			tg.delta = 0;
			const m = this.marks[tg.index];
			if (m) m.className = "rh-mark";
		});
		this.combo = 0;
		this.maxCombo = 0;
		this.extra = 0;
		this.hitCount = 0;
		this.scoreSum = 0;
		this.deltas = [];
		this._lastBeat = -1;
		this.state = "idle";
		this._phase = "";
		this._measureJudge();
		this._applyScroll(this.demoStart != null ? 0 : -(spec.beatTicks * spec.num));
		this._loop();
		return true;
	}

	stop() {
		if (this.raf) {
			cancelAnimationFrame(this.raf);
			this.raf = null;
		}
		this.timers.forEach((id) => clearTimeout(id));
		this.timers = [];
		this._killMaster();
		if (this.state !== "idle") {
			this.state = "idle";
			this._setBeat(-1);
			this.emit("phase", { phase: "idle" });
		}
	}

	dispose() {
		this.stop();
		this._unbindPad();
		this._unbindUnlock();
		if (this.ctx) {
			try {
				this.ctx.close();
			} catch (e) {}
			this.ctx = null;
		}
	}

	_setBeat(idx) {
		if (typeof document === "undefined") return;
		const dots = document.querySelectorAll(".rh-beat");
		for (let i = 0; i < dots.length; i++) {
			if (i === idx) dots[i].classList.add("on");
			else dots[i].classList.remove("on");
		}
	}

	_loop() {
		this.raf = requestAnimationFrame(() => this._frame());
	}

	_frame() {
		if (this.state === "done" || !this.spec) return;
		const now = this.audioNow();
		const spec = this.spec;
		let tick;
		let phase;
		if (this.demoStart != null && now < this.demoEnd) {
			phase = "demo";
			tick = (now - this.demoStart) / this.spt;
		} else if (now < this.countStart) {
			// 示范结束 → 预备拍开始：把谱面平滑拉回起点，视觉上"倒带"
			phase = "gap";
			const pre = -spec.beatTicks * spec.num;
			if (this.demoEnd == null) {
				tick = pre;
			} else {
				const p = Math.max(0, Math.min(1, (now - this.demoEnd) / (this.countStart - this.demoEnd)));
				tick = spec.totalTicks + (pre - spec.totalTicks) * p;
			}
		} else if (now < this.playStart) {
			phase = "countin";
			tick = (now - this.countStart) / this.spt - spec.beatTicks * spec.num;
		} else if (now <= this.playEnd + 0.35) {
			phase = "play";
			tick = (now - this.playStart) / this.spt;
		} else {
			this._finish();
			return;
		}
		if (phase !== this._phase) {
			this._phase = phase;
			this.state = phase === "play" ? "play" : phase;
			this.emit("phase", { phase });
		}
		this._applyScroll(tick);

		// 拍点灯：示范与演奏都跟着走
		const base = phase === "demo" ? this.demoStart : phase === "play" ? this.playStart : null;
		if (base != null) {
			const bt = (now - base) / this.spt;
			let idx = -1;
			for (let i = 0; i < spec.beats.length; i++) {
				if (bt >= spec.beats[i].tick && bt < spec.beats[i].tick + spec.beatTicks) idx = i;
			}
			if (idx !== this._lastBeat) {
				this._lastBeat = idx;
				this._setBeat(idx);
			}
		} else if (this._lastBeat !== -1) {
			this._lastBeat = -1;
			this._setBeat(-1);
		}

		// 漏拍判定：过了判定窗口还没打
		if (phase === "play") {
			for (const tg of this.targets) {
				if (!tg.done && now - this.offsetSec > tg.time + this.win.good / 1000) {
					this._judge(tg, "miss", 0);
				}
			}
		}
		this._loop();
	}

	_judge(tg, judge, delta) {
		tg.done = true;
		tg.judge = judge;
		tg.delta = delta;
		const m = this.marks[tg.index];
		if (m) m.className = "rh-mark " + judge;
		if (judge === "miss") {
			this.combo = 0;
		} else {
			this.combo++;
			if (this.combo > this.maxCombo) this.maxCombo = this.combo;
			this.hitCount++;
			this.scoreSum += scoreOf(judge);
			this.deltas.push({ index: tg.index, delta: Math.round(delta * 1000), judge });
		}
		this.emit("judge", {
			index: tg.index,
			judge,
			delta: Math.round(delta * 1000),
			combo: this.combo,
			accuracy: this._accuracy(),
		});
	}

	_accuracy() {
		const n = this.targets.length || 1;
		const raw = (this.scoreSum / (n * 100)) * 100 - this.extra * 4;
		return Math.max(0, Math.min(100, Math.round(raw)));
	}

	/** 击打入口：逻辑层不参与，视图层直接监听更跟手 */
	onTap(ev) {
		if (ev && ev.cancelable) ev.preventDefault();
		this.tapSound();
		this._ripple();
		if (!this.spec || this.playStart == null) return;
		const now = this.audioNow() - this.offsetSec;
		// 预备拍阶段随便敲（跟拍热身），不判也不罚；
		// 判定按时间窗口而不是按阶段标志，避免"第一个音抢了一点点就被吞掉"
		if (now < this.playStart - this.win.ghost / 1000) return;
		if (now > this.playEnd + 0.3) return;
		let best = null;
		let bestAbs = Infinity;
		for (const tg of this.targets) {
			if (tg.done) continue;
			const d = now - tg.time;
			if (Math.abs(d) < bestAbs) {
				bestAbs = Math.abs(d);
				best = tg;
			}
		}
		if (!best || bestAbs > this.win.ghost / 1000) {
			// 空拍：附近没有该打的音
			this.extra++;
			this.combo = 0;
			this._float("多打", "extra");
			this.emit("judge", {
				index: -1,
				judge: "extra",
				delta: 0,
				combo: 0,
				accuracy: this._accuracy(),
			});
			return;
		}
		const delta = now - best.time;
		const abs = Math.abs(delta);
		const judge =
			abs <= this.win.perfect / 1000
				? "perfect"
				: abs <= this.win.great / 1000
					? "great"
					: abs <= this.win.good / 1000
						? "good"
						: "miss";
		this._judge(best, judge, delta);
		const ms = Math.round(delta * 1000);
		const label =
			judge === "miss"
				? "漏拍"
				: judge === "perfect"
					? "完美"
					: judge === "great"
						? "很准"
						: "还行";
		this._float(label, judge, ms);
	}

	_float(text, kind, ms) {
		const el = this._el("rhFloat");
		if (!el) return;
		const tip = ms == null || kind === "miss" ? "" : (ms < 0 ? "早 " : "晚 ") + Math.abs(ms) + "ms";
		el.className = "rh-float " + kind;
		el.innerHTML = `<text class="rh-float-main">${text}</text><text class="rh-float-sub">${tip}</text>`;
		// 重启入场动画
		void el.offsetWidth;
		el.classList.add("show");
	}

	_ripple() {
		const el = this._el("rhPad");
		if (!el) return;
		el.classList.remove("hit");
		void el.offsetWidth;
		el.classList.add("hit");
	}

	_finish() {
		// 收尾：把还没判定的目标全部记为漏拍
		this.targets.forEach((tg) => {
			if (!tg.done) this._judge(tg, "miss", 0);
		});
		this.state = "done";
		this._setBeat(-1);
		const n = this.targets.length || 1;
		const ds = this.deltas.map((d) => d.delta);
		const avg = ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : 0;
		const sd = ds.length
			? Math.sqrt(ds.reduce((a, b) => a + (b - avg) * (b - avg), 0) / ds.length)
			: 0;
		const counts = { perfect: 0, great: 0, good: 0, miss: 0 };
		this.targets.forEach((tg) => {
			counts[tg.judge] = (counts[tg.judge] || 0) + 1;
		});
		this.emit("finish", {
			summary: {
				targets: n,
				counts,
				extra: this.extra,
				accuracy: this._accuracy(),
				maxCombo: this.maxCombo,
				avgDelta: Math.round(avg),
				sdDelta: Math.round(sd),
				deltas: this.deltas,
			},
		});
		this.state = "idle";
		this._phase = "";
	}

	// ------------------------------------------------------------
	// 击打监听（视图层直接绑，绕开逻辑层桥的延迟）
	// ------------------------------------------------------------
	bindPad() {
		if (this._padBound || typeof document === "undefined") return;
		const pad = this._el("rhPad");
		if (!pad) {
			// 舞台是 v-show 隐藏的，元素其实一直在；真拿不到时最多重试 25 次（约 3 秒），
			// 原来是无上限重试，页面已卸载时会一直空转下去。
			this._padTries = (this._padTries || 0) + 1;
			if (this._padTries > 25) return;
			setTimeout(() => this.bindPad(), 120);
			return;
		}
		this._padBound = true;
		const h = (e) => this.onTap(e);
		const onKey = (e) => {
			if (e.code === "Space" || e.key === " ") {
				if (this.state === "play" || this.state === "countin" || this.state === "demo") {
					e.preventDefault();
					this.onTap(e);
				}
			}
		};
		// 窗口尺寸变化时重新量判定线
		const onResize = () => {
			this._measureJudge();
			this._applyScroll(0);
		};
		pad.addEventListener("touchstart", h, { passive: false });
		pad.addEventListener("mousedown", h);
		document.addEventListener("keydown", onKey);
		window.addEventListener("resize", onResize);
		// 留引用，dispose 时按引用解绑：document / window 级监听不会随页面销毁自动回收
		this._padEl = pad;
		this._padHandlers = { h, onKey, onResize };
	}

	_unbindPad() {
		const hs = this._padHandlers;
		if (!hs) return;
		try {
			if (this._padEl) {
				this._padEl.removeEventListener("touchstart", hs.h);
				this._padEl.removeEventListener("mousedown", hs.h);
			}
			if (typeof document !== "undefined") document.removeEventListener("keydown", hs.onKey);
			if (typeof window !== "undefined") window.removeEventListener("resize", hs.onResize);
		} catch (e) {}
		this._padHandlers = null;
		this._padEl = null;
		this._padBound = false;
	}
}
