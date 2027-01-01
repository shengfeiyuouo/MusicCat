// ============================================================
// 谱面绘制（renderjs 侧专用）
// uni-app App 端的逻辑层跑在独立 v8 引擎里，没有 document/window，
// VexFlow 完全无法工作；renderjs 运行在视图层 webview 中才有 DOM。
// 本模块只应被 .vue 里的 <script lang="renderjs"> 导入。
// ============================================================
import * as VexFlow from "./vexflow.js";
import { drawOctaveShift, fitCanvas } from "./staff-draw.js";

/**
 * 把一道题画进指定的谱面容器。
 * @param {Object} spec 逻辑层传来的纯数据（要过桥，不能带函数/实例）：
 *   el            谱面容器 id
 *   key           VexFlow 音高（如 "c/4"、"a/2"）
 *   clef          谱号（treble/bass）
 *   accidental    临时变音记号（"#" / "b" / ""，逻辑层已按调号算好）
 *   keySignature  调号（调号练习谱头用，如 "G"）
 *   shift         八度记号 { id, label, delta }
 *   name/octave   兜底估算用
 *   notes         多音练习：[{ key, accidental, shift }]，≥2 个时横向排开（优先生效）
 *   wide          单音练习（568 宽）为 true，练习页（324 宽）为 false
 */
export function drawStaffTo(spec, retries = 6) {
	if (typeof document === "undefined") return;
	const host = document.getElementById(spec.el);
	// 视图层可能比逻辑层晚一拍才挂出容器，轮询几次
	if (!host) {
		if (retries > 0) setTimeout(() => drawStaffTo(spec, retries - 1), 80);
		return;
	}

	const { Renderer, Stave, StaveNote, GhostNote, Voice, Formatter, Accidental } =
		VexFlow;
	const clef = spec.clef || "treble";
	const wide = !!spec.wide;
	const staveWidth = wide ? 568 : 324;
	const staveLeft = wide ? 16 : 8;
	const contentW = staveWidth + staveLeft + (wide ? 12 : 8);
	// 谱线锚点与画布高度恒定：换题时只让音符上下移动，五线谱本身不动。
	// 全音域实测内容落在 y=20~210（相对锚点），上方 70 / 画布 230 各留 20px 余量，
	// 可容纳最多 5 条加线(55px) + 八度标注(20px) + 低音符干。
	const staveY = 70;
	const FIXED_H = 230;
	const guessH = FIXED_H;

	// 容器是持久复用的，每道题先清空旧谱
	host.innerHTML = "";
	const renderer = new Renderer(host, Renderer.Backends.SVG);
	renderer.resize(contentW, guessH);
	const ctx = renderer.getContext();

	const stave = new Stave(staveLeft, staveY, staveWidth).addClef(clef);
	// 调号练习：谱头画调号，音本身不再写临时升降号
	if (spec.keySignature) stave.addKeySignature(spec.keySignature);
	stave.setContext(ctx).draw();

	// 多音练习：一行 2~3 个音从谱头自然排开（逻辑层已按音高升序给出）。
	// 时值统一四分音符，N 个音 = N 拍，Voice 拍数严格成立。
	const multiNotes =
		Array.isArray(spec.notes) && spec.notes.length > 1 ? spec.notes : null;
	if (multiNotes) {
		const built = multiNotes.map((n) => {
			const sn = new StaveNote({
				keys: [n.key],
				duration: "q",
				clef, // 关键：音符必须带谱号，否则低音谱会按高音谱错位
			});
			sn.setStyle({ fillStyle: "#000000", strokeStyle: "#000000" });
			if (n.accidental) sn.addModifier(new Accidental(n.accidental), 0);
			return sn;
		});
		const voice = new Voice({
			num_beats: built.length,
			beat_value: 4,
			numBeats: built.length,
			beatValue: 4,
		}).addTickables(built);
		new Formatter().joinVoices([voice]).format([voice], staveWidth - 70);
		voice.draw(ctx, stave);
		// 每个音的 8va/8vb 标注贴着各自的音符画
		built.forEach((sn, i) => drawOctaveShift(ctx, stave, sn, multiNotes[i].shift));
	} else {
		const note = new StaveNote({
			keys: [spec.key],
			duration: "q",
			clef: clef, // 关键：音符必须带谱号，否则低音谱会按高音谱错位
		});
		note.setStyle({ fillStyle: "#000000", strokeStyle: "#000000" });
		if (spec.accidental) note.addModifier(new Accidental(spec.accidental), 0);
		// 视觉居中：用一个不可见 GhostNote 占位 tick 把音符推到谱面中部。
		// 绝不能用 setXShift —— 它只平移音符头，临时升号会留在谱头旁。
		const ghost = new GhostNote({ duration: "q" });
		const voice = new Voice({
			num_beats: 2,
			beat_value: 4,
			numBeats: 2,
			beatValue: 4,
		}).addTickables([ghost, note]);
		new Formatter().joinVoices([voice]).format([voice], wide ? 500 : 250);
		voice.draw(ctx, stave);

		// 八度记号（8va/8vb）画在音符正上方/正下方
		drawOctaveShift(ctx, stave, note, spec.shift);
	}
	// 固定画布：谱线位置在题目之间保持一致
	fitCanvas(renderer, ctx, host, contentW, wide ? 200 : 150, 8, { h: FIXED_H });
	const svgEl = host.querySelector("svg");
	if (!svgEl) return;
	// 拿不到包围盒时补一个 viewBox，保证按宽度等比缩放
	if (!svgEl.getAttribute("viewBox")) {
		svgEl.setAttribute("viewBox", `0 0 ${contentW} ${guessH}`);
	}
	// 内联样式不依赖外部 CSS 能否命中 v-html 内部
	svgEl.setAttribute("width", "100%");
	svgEl.setAttribute("height", "auto");
	svgEl.setAttribute(
		"style",
		"width:100%;height:auto;display:block;background:transparent",
	);
}

// ============================================================
// 音符字典「乐谱示例」：一排音符/休止符 + 可选连线/连弓/三连音
// spec: { el, clef, notes:[{key,dur,dots,acc,art}|{rest}], beam:[i,j],
//         slur:[i,j], tie:[i,j], tuplet:{from,to} }
// 所有增强项（beam/slur/tie/tuplet/Articulation）都 try/catch：
// 某一项失败不影响整份示例。
// ============================================================
const DUR_BEATS = { w: 4, h: 2, q: 1, "8": 0.5, "16": 0.25 };

export function drawExampleTo(spec, retries = 6) {
	if (typeof document === "undefined") return;
	const host = document.getElementById(spec.el);
	if (!host) {
		if (retries > 0) setTimeout(() => drawExampleTo(spec, retries - 1), 80);
		return;
	}
	const VF = VexFlow;
	const {
		Renderer,
		Stave,
		StaveNote,
		Voice,
		Formatter,
		Accidental,
		Articulation,
	} = VF;
	const clef = spec.clef || "treble";
	const staveWidth = 288;
	const staveLeft = 14;
	const contentW = staveWidth + staveLeft + 16;
	const guessH = 150;
	const staveY = 44;

	host.innerHTML = "";
	const renderer = new Renderer(host, Renderer.Backends.SVG);
	renderer.resize(contentW, guessH);
	const ctx = renderer.getContext();
	const stave = new Stave(staveLeft, staveY, staveWidth).addClef(clef);
	stave.setContext(ctx).draw();

	const notes = [];
	(spec.notes || []).forEach((n) => {
		const dur = n.rest || n.dur || "q";
		const note = new StaveNote({
			keys: [n.key || "c/5"],
			duration: dur,
			clef,
		});
		note.setStyle({ fillStyle: "#1a1a1a", strokeStyle: "#1a1a1a" });
		try {
			if (n.acc) note.addModifier(new Accidental(n.acc), 0);
		} catch (e) {}
		try {
			if (n.dots) {
				const Dot = VF.Dot;
				for (let i = 0; i < n.dots; i++) note.addModifier(new Dot(), 0);
			}
		} catch (e) {
			try {
				if (n.dots) note.addDotToAll();
			} catch (e2) {}
		}
		try {
			if (n.art) note.addModifier(new Articulation(n.art), 0);
		} catch (e) {}
		notes.push(note);
	});

	if (!notes.length) return;
	// 时值汇总当拍数；不严丝合缝也照画（示例以识图为主）
	let beats = 0;
	(spec.notes || []).forEach((n) => {
		const dur = (n.rest || n.dur || "q").replace("r", "");
		beats += DUR_BEATS[dur] || 1;
	});
	beats = Math.max(1, beats);
	const voice = new Voice({ num_beats: beats, beat_value: 4 }).setMode(
		Voice.Mode.SOFT,
	);
	voice.addTickables(notes);
	new Formatter().joinVoices([voice]).format([voice], staveWidth - 60);
	voice.draw(ctx, stave);

	// 连弓 / 同音连线
	try {
		if (spec.slur && VF.Curve) {
			const curve = new VF.Curve(notes[spec.slur[0]], notes[spec.slur[1]]);
			curve.setContext(ctx).draw();
		}
	} catch (e) {}
	try {
		if (spec.tie && VF.StaveTie) {
			new VF.StaveTie({
				first_note: notes[spec.tie[0]],
				last_note: notes[spec.tie[1]],
			})
				.setContext(ctx)
				.draw();
		}
	} catch (e) {}
	// 符杠
	try {
		if (spec.beam && VF.Beam) {
			const beam = new VF.Beam(notes.slice(spec.beam[0], spec.beam[1] + 1));
			beam.setContext(ctx).draw();
		}
	} catch (e) {}
	// 三连音括号
	try {
		if (spec.tuplet && VF.Tuplet) {
			const group = notes.slice(spec.tuplet.from, spec.tuplet.to + 1);
			const tuplet = new VF.Tuplet(group, { num_notes: 3, notes_occupied: 2 });
			tuplet.setContext(ctx).draw();
		}
	} catch (e) {}

	fitCanvas(renderer, ctx, host, contentW, 120);
	const svgEl = host.querySelector("svg");
	if (!svgEl) return;
	if (!svgEl.getAttribute("viewBox")) {
		svgEl.setAttribute("viewBox", `0 0 ${contentW} ${guessH}`);
	}
	svgEl.setAttribute("width", "100%");
	svgEl.setAttribute("height", "auto");
	svgEl.setAttribute(
		"style",
		"width:100%;height:auto;display:block;background:transparent",
	);
}

// ============================================================
// 空白五线谱：整张 A4（760×1075 @96dpi）或迷你缩略图
// spec: { el, kind: plain|treble|bass|alto|piano, w?, h?, rows? }
// 布局按画布宽高等比推算——列表缩略图与预览用同一套渲染器，
// 缩略图传 w/h/rows 画 3~4 行迷你谱，预览不传走默认整张 A4。
// ============================================================
export function drawPaperTo(spec, retries = 6) {
	if (typeof document === "undefined") return;
	const host = document.getElementById(spec.el);
	if (!host) {
		if (retries > 0) setTimeout(() => drawPaperTo(spec, retries - 1), 80);
		return;
	}
	const { Renderer, Stave, StaveConnector } = VexFlow;
	const kind = spec.kind || "plain";
	const W = spec.w || 760;
	const H = spec.h || 1075;
	const marginLeft = Math.max(20, W * 0.076);
	const staffW = W - marginLeft * 2;
	const marginTop = W * 0.065;
	const usableH = H - marginTop * 2;

	host.innerHTML = "";
	const renderer = new Renderer(host, Renderer.Backends.SVG);
	renderer.resize(W, H);
	const ctx = renderer.getContext();

	if (kind === "piano") {
		// 大谱表：高低音双谱表 + 花括线
		const rows = spec.rows || 6;
		const groupGap = usableH / rows;
		const innerGap = groupGap * 0.42;
		for (let i = 0; i < rows; i++) {
			const y = marginTop + i * groupGap;
			const top = new Stave(marginLeft, y, staffW).addClef("treble");
			const bottom = new Stave(marginLeft, y + innerGap, staffW).addClef("bass");
			try {
				// 空白谱纸：去掉行尾小节线，只留左侧系统线（由连接器画）
				top.setEndBarType(VexFlow.Barline.type.NONE);
				bottom.setEndBarType(VexFlow.Barline.type.NONE);
			} catch (e) {}
			top.setContext(ctx).draw();
			bottom.setContext(ctx).draw();
			try {
				new StaveConnector(top, bottom).setType("brace").setContext(ctx).draw();
				new StaveConnector(top, bottom)
					.setType("singleLeft")
					.setContext(ctx)
					.draw();
			} catch (e) {}
		}
	} else {
		const clef =
			kind === "treble"
				? "treble"
				: kind === "bass"
					? "bass"
					: kind === "alto"
						? "alto"
						: null;
		const rows = spec.rows || 12;
		const gap = usableH / rows;
		for (let i = 0; i < rows; i++) {
			const stave = new Stave(marginLeft, marginTop + i * gap, staffW);
			if (clef) stave.addClef(clef);
			try {
				// 空白谱纸：不画起止小节线，通开放线更接近真实谱纸
				stave.setBegBarType(VexFlow.Barline.type.NONE);
				stave.setEndBarType(VexFlow.Barline.type.NONE);
			} catch (e) {}
			stave.setContext(ctx).draw();
		}
	}

	const svgEl = host.querySelector("svg");
	if (!svgEl) return;
	svgEl.setAttribute("viewBox", `0 0 ${W} ${H}`);
	svgEl.setAttribute("width", "100%");
	svgEl.setAttribute("height", "auto");
	svgEl.setAttribute(
		"style",
		"width:100%;height:auto;display:block;background:#ffffff",
	);
}
