// ============================================================
// 谱面绘制的两个通用小工具（单音练习 / 简版练习页共用）
// 只接收调用方传进来的 VexFlow 对象，不自己 import VexFlow，避免重复打包。
// ============================================================

/**
 * 八度记号（8va / 15ma / 8vb / 15mb）贴着音符绘制。
 * VexFlow 自带的 Annotation 属于"左侧修饰"上下文，会被排到谱面最左边，
 * 单音练习只有一个音时标注离音符太远反而看不懂，所以改成手动定位。
 * @param ctx    VexFlow 绘图上下文
 * @param stave  Stave 实例
 * @param note   StaveNote 实例
 * @param shift  { id, label, delta } 八度记号描述
 */
export function drawOctaveShift(ctx, stave, note, shift) {
	if (!shift || shift.id === "none" || !shift.label) return;
	const isAbove = shift.delta > 0;
	const noteY = note.getYs()[0];
	// 音符可能高出/低于五线，标注要跟着音符走，而不是固定在谱线之外
	const anchorY = isAbove
		? Math.min(stave.getYForLine(0), noteY)
		: Math.max(stave.getYForLine(4), noteY);
	const y = isAbove ? anchorY - 20 : anchorY + 26;
	// setXShift 不体现在 getAbsoluteX 上，取音符头左边界才能对准音符
	const nhX = note.getNoteHeadBeginX ? note.getNoteHeadBeginX() : note.getAbsoluteX();
	const x = nhX + 6 - (shift.label.length * 6.2) / 2;
	ctx.setFont("Arial", 11, "normal");
	ctx.fillText(shift.label, x, y);
}

/**
 * 画完按真实内容包围盒回填画布尺寸。
 * 包围盒里包含了谱号出头、符干、加线、八度文字，所以不管音符多高多低
 * 都不会被裁掉，比事先手算留白可靠得多。
 * @param renderer VexFlow Renderer
 * @param ctx      renderer.getContext()
 * @param el       承载画布的容器
 * @param contentW 画布宽度
 * @param minH     画布最小高度（避免谱面很矮时卡片被压扁）
 * @param margin   内容四周留白
 * @param fixed    固定画布 { h }：给定则用恒定 viewBox，谱线不随题目漂移
 */
export function fitCanvas(renderer, ctx, el, contentW, minH = 150, margin = 8, fixed = null) {
	const svg = el.querySelector("svg");
	// 固定模式：每题共用同一 viewBox，五线谱位置恒定，只有音符本身随音高上下移动
	if (fixed && fixed.h > 0) {
		renderer.resize(contentW, fixed.h);
		ctx.setViewBox(0, 0, contentW, fixed.h);
		// 极端音高若越界只告警，不改变几何——宁可提示也不让谱线再跳
		try {
			const b = svg && svg.getBBox ? svg.getBBox() : null;
			// 越界检测保留为静默判断（发布版不输出调试日志）
			if (b && (b.y < -2 || b.y + b.height > fixed.h + 2)) {
				/* 极端音高越界，画布几何保持不变 */
			}
		} catch (e) {}
		return;
	}
	let box = null;
	try {
		box = svg && svg.getBBox ? svg.getBBox() : null;
	} catch (e) {
		box = null;
	}
	// 拿不到包围盒（极老 WebView）就保留首次给的宽松画布，不至于白屏
	if (!box || !isFinite(box.height) || box.height <= 0) return;
	const finalH = Math.max(minH, box.height + margin * 2);
	renderer.resize(contentW, finalH);
	// viewBox 与视口同尺寸 → 1:1 不缩放，只做上下平移把内容居中
	ctx.setViewBox(0, box.y - (finalH - box.height) / 2, contentW, finalH);
}

/**
 * 等谱面容器真正挂到 DOM 上（App 端首帧时序与 H5 不同，onLoad/nextTick 时可能还没渲染）。
 * 轮询最多 timeout 毫秒，找到就返回元素，超时返回 null。
 */
export function waitForElement(id, timeout = 1500) {
	return new Promise((resolve) => {
		if (typeof document === "undefined") return resolve(null);
		const start = Date.now();
		const tick = () => {
			const el = document.getElementById(id);
			if (el) return resolve(el);
			if (Date.now() - start > timeout) return resolve(null);
			setTimeout(tick, 50);
		};
		tick();
	});
}
