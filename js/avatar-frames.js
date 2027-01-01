// 头像挂件（个性装扮）：4 款自绘 SVG 挂件。
// 统一 200×200 视口、圆心 (100,100)、头像可见半径约 70（页面里头像按容器 72% 摆放），
// 所有装饰都落在头像外圈或边缘，不遮住头像主体。

const FRAME_KEY = "mb_avatar_frame";

const C = 100;

/** 极坐标：deg=0 在正上方，顺时针增加 */
function pt(deg, r) {
	const rad = ((deg - 90) * Math.PI) / 180;
	return {
		x: +(C + r * Math.cos(rad)).toFixed(2),
		y: +(C + r * Math.sin(rad)).toFixed(2),
	};
}

function svg(inner) {
	return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;display:block">${inner}</svg>`;
}

/** 一朵五瓣小花 */
function flower(deg, r, size, petal, center) {
	const p = pt(deg, r);
	let petals = "";
	for (let i = 0; i < 5; i++) {
		const a = (i * 72 * Math.PI) / 180;
		const cx = (Math.cos(a) * size * 0.62).toFixed(2);
		const cy = (Math.sin(a) * size * 0.62).toFixed(2);
		petals += `<circle cx="${cx}" cy="${cy}" r="${(size * 0.52).toFixed(2)}" fill="${petal}"/>`;
	}
	return `<g transform="translate(${p.x} ${p.y})">${petals}<circle r="${(size * 0.42).toFixed(2)}" fill="${center}"/></g>`;
}

/** 带描边的胖五瓣花（圣诞系挂件用） */
function puffFlower(deg, r, size, fill, stroke) {
	const p = pt(deg, r);
	let petals = "";
	for (let i = 0; i < 5; i++) {
		const a = ((i * 72 - 90) * Math.PI) / 180;
		const cx = (Math.cos(a) * size * 0.56).toFixed(2);
		const cy = (Math.sin(a) * size * 0.56).toFixed(2);
		petals += `<circle cx="${cx}" cy="${cy}" r="${(size * 0.5).toFixed(2)}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
	}
	return `<g transform="translate(${p.x} ${p.y})">${petals}<circle r="${(size * 0.46).toFixed(2)}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/></g>`;
}

/** 麋鹿头（圣诞挂件用）：以脸中心为 (0,0)，含对称鹿角 / 耳朵 / 脸 */
function reindeer() {
	const dark = "#6b4433";
	const brown = "#b0794f";
	const antler = (d) =>
		`<path d="${d}" fill="none" stroke="${dark}" stroke-width="7.2" stroke-linecap="round" stroke-linejoin="round"/>` +
		`<path d="${d}" fill="none" stroke="${brown}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
	return (
		// 鹿角：左右对称，主干 + 两个分叉（先画在脸后面）
		antler("M-6 -9 C -9 -17 -13 -22 -18 -28") +
		antler("M-11 -19 C -16 -21 -19 -18 -24 -20") +
		antler("M-15 -24 C -14 -29 -11 -32 -9 -36") +
		antler("M6 -9 C 9 -17 13 -22 18 -28") +
		antler("M11 -19 C 16 -21 19 -18 24 -20") +
		antler("M15 -24 C 14 -29 11 -32 9 -36") +
		// 耳朵
		`<ellipse cx="-17" cy="-3" rx="8.5" ry="5.4" fill="${brown}" stroke="${dark}" stroke-width="2.2" transform="rotate(-28 -17 -3)"/>` +
		`<ellipse cx="-17" cy="-3" rx="5" ry="2.8" fill="#fbe8cf" transform="rotate(-28 -17 -3)"/>` +
		`<ellipse cx="17" cy="-3" rx="8.5" ry="5.4" fill="${brown}" stroke="${dark}" stroke-width="2.2" transform="rotate(28 17 -3)"/>` +
		`<ellipse cx="17" cy="-3" rx="5" ry="2.8" fill="#fbe8cf" transform="rotate(28 17 -3)"/>` +
		// 脸
		`<ellipse cx="0" cy="3" rx="16" ry="14" fill="#f7c98f" stroke="${dark}" stroke-width="2.4"/>` +
		// 额头斑纹
		`<path d="M0 -11 C 5 -7 5 0 0 4 C -5 0 -5 -7 0 -11 Z" fill="${brown}"/>` +
		// 眼睛（带高光）+ 腮红
		`<circle cx="-6" cy="-2" r="2" fill="#4a3226"/>` +
		`<circle cx="6" cy="-2" r="2" fill="#4a3226"/>` +
		`<circle cx="-6.7" cy="-2.7" r="0.7" fill="#ffffff"/>` +
		`<circle cx="5.3" cy="-2.7" r="0.7" fill="#ffffff"/>` +
		`<circle cx="-11" cy="4" r="2.6" fill="#f4a6a0" opacity="0.6"/>` +
		`<circle cx="11" cy="4" r="2.6" fill="#f4a6a0" opacity="0.6"/>` +
		// 小鼻子 + 微笑
		`<ellipse cx="0" cy="2.6" rx="2" ry="1.4" fill="${dark}"/>` +
		`<path d="M0 4 V 5.6 M0 5.6 Q-2.6 8.4 -5 5.8 M0 5.6 Q2.6 8.4 5 5.8" fill="none" stroke="${dark}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`
	);
}

/** 圆弧路径（顺时针，从 startDeg 到 endDeg） */
function arc(startDeg, endDeg, r) {
	const a = pt(startDeg, r);
	const b = pt(endDeg, r);
	const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
	return `M ${a.x} ${a.y} A ${r} ${r} 0 ${large} 1 ${b.x} ${b.y}`;
}

/** 毛茸茸弧带：内缘贴环平滑，外缘是连续毛簇（二次曲线鼓包），用于小熊猫身体 */
function fluffyArc(startDeg, endDeg, rIn, rOut, bump, segs) {
	const step = (endDeg - startDeg) / segs;
	const p0 = pt(startDeg, rOut);
	let d = `M ${p0.x} ${p0.y}`;
	for (let i = 0; i < segs; i++) {
		const mid = startDeg + (i + 0.5) * step;
		const c = pt(mid, rOut + bump);
		const b = pt(startDeg + (i + 1) * step, rOut);
		d += ` Q ${c.x} ${c.y} ${b.x} ${b.y}`;
	}
	const inEnd = pt(endDeg, rIn);
	const inStart = pt(startDeg, rIn);
	const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
	d += ` L ${inEnd.x} ${inEnd.y} A ${rIn} ${rIn} 0 ${large} 0 ${inStart.x} ${inStart.y} Z`;
	return d;
}

// ---------- 1) 头顶小花 ----------
// 参考图：红色五瓣小花 + 白花心，细茎从头顶长出，基部两片粉红小叶
const frameSprout = svg(
	`<line x1="100" y1="26" x2="100" y2="34" stroke="#d9504a" stroke-width="2.6" stroke-linecap="round"/>` +
		`<path d="M98 33 C 93 28 86 29 84 33 C 88 37 94 37 98 34 Z" fill="#e8756f"/>` +
		`<path d="M102 33 C 107 28 114 29 116 33 C 112 37 106 37 102 34 Z" fill="#e8756f"/>` +
		flower(0, 86, 12, "#d9504a", "#ffffff"),
);

// ---------- 2) 黑猫探头 ----------
// 参考图：黑猫剪影趴在头像右上方，两只白色小眼；左上角一个折角记号，左右各两道短杠
// 剪影加一圈极淡暖白描边：浅色主题几乎看不出，深夜主题下能勾出轮廓不至于糊成黑块
const frameBlackCat = svg(
	`<g stroke="#f2ead8" stroke-opacity="0.42" stroke-width="1.2">` +
		// 左上折角
		`<path d="M20 46 L20 30 L36 30" fill="none" stroke="#f2ead8" stroke-opacity="0.42" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
		`<path d="M20 46 L20 30 L36 30" fill="none" stroke="#141414" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
		// 左右短杠
		`<rect x="12" y="101" width="12" height="4.8" rx="2.4" fill="#141414"/>` +
		`<rect x="12" y="111" width="12" height="4.8" rx="2.4" fill="#141414"/>` +
		`<rect x="176" y="101" width="12" height="4.8" rx="2.4" fill="#141414"/>` +
		`<rect x="176" y="111" width="12" height="4.8" rx="2.4" fill="#141414"/>` +
		// 尾巴（向右卷）：先描边再填黑
		`<path d="M160 50 C 176 58 186 50 180 41" fill="none" stroke="#f2ead8" stroke-opacity="0.42" stroke-width="8" stroke-linecap="round"/>` +
		`<path d="M160 50 C 176 58 186 50 180 41" fill="none" stroke="#141414" stroke-width="6" stroke-linecap="round"/>` +
		// 身体（斜趴在右上环边）
		`<ellipse cx="147" cy="44" rx="21" ry="12.5" fill="#141414" transform="rotate(35 147 44)"/>` +
		// 前爪搭在头像边
		`<ellipse cx="127" cy="49" rx="5" ry="4" fill="#141414"/>` +
		`<ellipse cx="139" cy="56" rx="5" ry="4" fill="#141414"/>` +
		// 头 + 耳朵（两只耳朵底边都落在头顶圆弧上，左右对称）
		`<circle cx="131" cy="39" r="11.5" fill="#141414"/>` +
		`<path d="M122.3 32.2 L128.6 28.2 L120.9 23 Z" fill="#141414" stroke="#141414" stroke-width="2" stroke-linejoin="round"/>` +
		`<path d="M133.4 28.2 L139.7 32.2 L141.1 23 Z" fill="#141414" stroke="#141414" stroke-width="2" stroke-linejoin="round"/>` +
		`</g>` +
		// 白色小眼睛
		`<circle cx="126.8" cy="38.2" r="1.9" fill="#ffffff"/>` +
		`<circle cx="135.2" cy="38.6" r="1.9" fill="#ffffff"/>`,
);

// ---------- 3) 圣诞麋鹿 ----------
// 参考图：红绿相间条纹环 + 棕色描边、黄色胖花与圆点，右下角趴着一只小麋鹿
const frameXmasDeer = (() => {
	const dark = "#6b4433";
	const red = "#e85a52";
	const green = "#3fae6f";
	let inner = "";
	// 红绿相间环带（12 段，每段 30°）
	for (let i = 0; i < 12; i++) {
		const s = i * 30 - 0.3;
		const e = i * 30 + 30 + 0.3;
		inner += `<path d="${arc(s, e, 77)}" fill="none" stroke="${i % 2 ? red : green}" stroke-width="12"/>`;
	}
	inner +=
		`<circle cx="100" cy="100" r="83.4" fill="none" stroke="${dark}" stroke-width="2.2"/>` +
		`<circle cx="100" cy="100" r="70.6" fill="none" stroke="${dark}" stroke-width="2.2"/>` +
		// 黄色胖花
		puffFlower(45, 77, 10.5, "#ffd86e", dark) +
		puffFlower(205, 77, 7.4, "#ffd86e", dark) +
		puffFlower(310, 77, 6.2, "#ffd86e", dark) +
		// 红 / 黄圆点
		(() => {
			const p1 = pt(352, 77);
			const p2 = pt(160, 77);
			const p3 = pt(250, 77);
			const p4 = pt(95, 77);
			return (
				`<circle cx="${p1.x}" cy="${p1.y}" r="4.2" fill="#f2555c" stroke="${dark}" stroke-width="2"/>` +
				`<circle cx="${p2.x}" cy="${p2.y}" r="4" fill="#f2555c" stroke="${dark}" stroke-width="2"/>` +
				`<circle cx="${p3.x}" cy="${p3.y}" r="3.6" fill="#ffd86e" stroke="${dark}" stroke-width="2"/>` +
				`<circle cx="${p4.x}" cy="${p4.y}" r="3.6" fill="#ffd86e" stroke="${dark}" stroke-width="2"/>`
			);
		})() +
		// 右下角麋鹿
		`<g transform="translate(148 144) rotate(-20) scale(1.05)">${reindeer()}</g>`;
	return svg(inner);
})();

// ---------- 4) 圣诞铃铛 ----------
// 参考图：红白相间条纹环 + 左侧圣诞树 + 右上铃铛冬青 + 底部小麋鹿
const frameXmasBell = (() => {
	const dark = "#6b4433";
	const red = "#e85a52";
	const white = "#fff7ee";
	let inner = "";
	// 红白相间环带
	for (let i = 0; i < 12; i++) {
		const s = i * 30 - 0.3;
		const e = i * 30 + 30 + 0.3;
		inner += `<path d="${arc(s, e, 77)}" fill="none" stroke="${i % 2 ? white : red}" stroke-width="12"/>`;
	}
	inner +=
		`<circle cx="100" cy="100" r="83.4" fill="none" stroke="${dark}" stroke-width="2.2"/>` +
		`<circle cx="100" cy="100" r="70.6" fill="none" stroke="${dark}" stroke-width="2.2"/>` +
		// 环上的黄色小花
		puffFlower(30, 77, 6.6, "#ffd86e", dark) +
		puffFlower(120, 77, 7.4, "#ffd86e", dark) +
		puffFlower(330, 77, 5.4, "#ffd86e", dark) +
		// 左侧圣诞树：顺着左侧环边向外微倾（顶部朝左上），底座压在环上
		`<g transform="translate(40 100) rotate(-12) scale(0.94)">` +
		`<rect x="-4.5" y="45" width="9" height="11" rx="2" fill="#a9714b" stroke="${dark}" stroke-width="2"/>` +
		`<path d="M0 -44 L-16 -12 L16 -12 Z" fill="#46b877" stroke="${dark}" stroke-width="2.2" stroke-linejoin="round"/>` +
		`<path d="M0 -24 L-22 12 L22 12 Z" fill="#3fae6f" stroke="${dark}" stroke-width="2.2" stroke-linejoin="round"/>` +
		`<path d="M0 0 L-27 42 L27 42 Z" fill="#359e62" stroke="${dark}" stroke-width="2.2" stroke-linejoin="round"/>` +
		`<circle cx="0" cy="-49" r="5" fill="#ffd86e" stroke="${dark}" stroke-width="1.8"/>` +
		`<circle cx="0" cy="-8" r="2.6" fill="#ffd86e"/>` +
		`<circle cx="-9" cy="28" r="2.4" fill="#ffd86e"/>` +
		`<circle cx="11" cy="25" r="2.4" fill="#ffd86e"/>` +
		`</g>` +
		// 右上铃铛 + 冬青：顺着右上环边向外倾（铃口朝内下）
		`<g transform="translate(142 40) rotate(16)">` +
		// 冬青叶
		`<path d="M-8 -6 C -24 -20 -38 -10 -30 2 C -22 0 -14 2 -8 8 Z" fill="#4caf72" stroke="${dark}" stroke-width="2.2" stroke-linejoin="round"/>` +
		`<path d="M8 -6 C 24 -20 38 -10 30 2 C 22 0 14 2 8 8 Z" fill="#4caf72" stroke="${dark}" stroke-width="2.2" stroke-linejoin="round"/>` +
		// 左铃铛
		`<g transform="translate(-14 12) rotate(-12)">` +
		`<path d="M-12 12 C -14 -2 -11 -14 0 -14 C 11 -14 14 -2 12 12 Z" fill="#f7cc63" stroke="${dark}" stroke-width="2.4" stroke-linejoin="round"/>` +
		`<path d="M-13 12 H13" stroke="${dark}" stroke-width="2.4" stroke-linecap="round"/>` +
		`<circle cx="0" cy="16" r="3.2" fill="#e0a94a" stroke="${dark}" stroke-width="1.8"/>` +
		`<path d="M-5 -8 C -3 -11 0 -12 3 -11" fill="none" stroke="#fde3a0" stroke-width="2" stroke-linecap="round"/>` +
		`</g>` +
		// 右铃铛
		`<g transform="translate(15 9) rotate(12)">` +
		`<path d="M-12 12 C -14 -2 -11 -14 0 -14 C 11 -14 14 -2 12 12 Z" fill="#f7cc63" stroke="${dark}" stroke-width="2.4" stroke-linejoin="round"/>` +
		`<path d="M-13 12 H13" stroke="${dark}" stroke-width="2.4" stroke-linecap="round"/>` +
		`<circle cx="0" cy="16" r="3.2" fill="#e0a94a" stroke="${dark}" stroke-width="1.8"/>` +
		`<path d="M-5 -8 C -3 -11 0 -12 3 -11" fill="none" stroke="#fde3a0" stroke-width="2" stroke-linecap="round"/>` +
		`</g>` +
		// 红色蝴蝶结
		`<path d="M-9 -8 C -21 -16 -26 -2 -9 0 Z" fill="${red}" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/>` +
		`<path d="M9 -8 C 21 -16 26 -2 9 0 Z" fill="${red}" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/>` +
		`<circle r="4" fill="${red}" stroke="${dark}" stroke-width="2"/>` +
		`</g>` +
		// 底部小麋鹿
		`<g transform="translate(100 176) scale(0.72)">${reindeer()}</g>`;
	return svg(inner);
})();

/** 圆角五角星（星星黑猫 / 小熊猫挂件用） */
function fiveStar(x, y, r, rot, fill, stroke, sw = 2.4) {
	const pts = [];
	for (let i = 0; i < 10; i++) {
		const a = ((i * 36 - 90 + rot) * Math.PI) / 180;
		const rr = i % 2 ? r * 0.46 : r;
		pts.push(`${(x + rr * Math.cos(a)).toFixed(2)} ${(y + rr * Math.sin(a)).toFixed(2)}`);
	}
	return `<path d="M${pts.join(" L")} Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}

/** 四角星芒 */
function sparkle(x, y, r, fill, stroke, sw = 1.4) {
	const k = +(r * 0.26).toFixed(2);
	const d = `M0 ${-r} L${k} ${-k} L${r} 0 L${k} ${k} L0 ${r} L${-k} ${k} L${-r} 0 L${-k} ${-k} Z`;
	return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" transform="translate(${x} ${y})"/>`;
}

// ---------- 5) 星星黑猫 ----------
// 参考图：灰黑小猫（黑描边 + 米白眼睛）扒在右上环边，缺口黑环 + 黄星星 / 星芒 / 加号点缀
const frameStarCat = svg(
	// 带缺口的黑色环
	`<circle cx="100" cy="100" r="73" fill="none" stroke="#1b1b1b" stroke-width="3.4" stroke-dasharray="150 20 90 18"/>` +
		// 灰黑小猫身体
		`<ellipse cx="152" cy="44" rx="18" ry="11.5" fill="#4b4b55" stroke="#16161a" stroke-width="3" transform="rotate(32 152 44)"/>` +
		// 尾巴小卷
		`<path d="M166 54 C 176 58 182 52 178 45" fill="none" stroke="#16161a" stroke-width="9" stroke-linecap="round"/>` +
		`<path d="M166 54 C 176 58 182 52 178 45" fill="none" stroke="#4b4b55" stroke-width="4.6" stroke-linecap="round"/>` +
		// 前爪扒住环边
		`<ellipse cx="127" cy="48" rx="6.5" ry="5" fill="#4b4b55" stroke="#16161a" stroke-width="2.6" transform="rotate(-18 127 48)"/>` +
		`<ellipse cx="139" cy="54" rx="6.5" ry="5" fill="#4b4b55" stroke="#16161a" stroke-width="2.6" transform="rotate(-18 139 54)"/>` +
		// 头 + 对称耳朵
		`<circle cx="136" cy="37" r="13.5" fill="#4b4b55" stroke="#16161a" stroke-width="3"/>` +
		`<path d="M126.8 29.2 L133.2 24.2 L124.9 18.6 Z" fill="#4b4b55" stroke="#16161a" stroke-width="3" stroke-linejoin="round"/>` +
		`<path d="M138.8 24.2 L145.2 29.2 L147.1 18.6 Z" fill="#4b4b55" stroke="#16161a" stroke-width="3" stroke-linejoin="round"/>` +
		// 米白竖椭圆眼睛
		`<ellipse cx="132.2" cy="36.4" rx="2" ry="3.3" fill="#f6efd9"/>` +
		`<ellipse cx="140.4" cy="37.6" rx="2" ry="3.3" fill="#f6efd9"/>` +
		// 黄星星（左上、右下）
		fiveStar(39, 39, 12, -12, "#ffe08a", "#f39a4a", 3.4) +
		fiveStar(160, 159, 12.5, 12, "#ffe08a", "#f39a4a", 3.4) +
		// 星芒与加号
		sparkle(72, 18, 5, "#ffffff", "#9a9da3") +
		sparkle(171, 24, 4.4, "#ffffff", "#9a9da3") +
		sparkle(28, 132, 4.2, "#ffffff", "#9a9da3") +
		`<path d="M181 56 V 64 M177 60 H 185" stroke="#cfd3d9" stroke-width="2.4" stroke-linecap="round"/>` +
		`<path d="M22 168 V 176 M18 172 H 26" stroke="#cfd3d9" stroke-width="2.4" stroke-linecap="round"/>`,
);

// ---------- 6) 抱环小熊猫 ----------
// 参考图：毛茸茸的橘色小熊猫——大头（蓬松腮毛、深棕耳、奶油口鼻、腮红）趴在左上，
// 肥厚毛绒身体沿右侧环一路绕到底部，奶油色大尾巴卷在下方，深棕爪子扒环；星星与爱心点缀
const frameRedPanda = (() => {
	const dark = "#5b3427";
	const deep = "#2e1a12";
	const fur = "#f08a3c";
	const cream = "#fbe3c8";
	// 毛绒尾巴：由几个圆叠成云朵状（先画深棕大圆做描边，再画奶油内圆）
	const tailBumps = [
		[140, 168, 12],
		[125, 174, 10.5],
		[112, 172, 8.5],
		[151, 160, 9.5],
	];
	return svg(
		// 肥厚毛绒身体（外缘毛簇）
		`<path d="${fluffyArc(340, 505, 70, 85, 7, 7)}" fill="${fur}" stroke="${dark}" stroke-width="2.8" stroke-linejoin="round"/>` +
			// 毛绒尾巴
			tailBumps
				.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 2.6}" fill="${dark}"/>`)
				.join("") +
			tailBumps
				.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cream}"/>`)
				.join("") +
			// 尾巴根部的橘色毛
			`<ellipse cx="148" cy="163" rx="8.5" ry="7.5" fill="${fur}"/>` +
			// 右侧后爪搭在环上
			`<ellipse cx="171" cy="112" rx="7.5" ry="8.5" fill="#4a2a1e" stroke="${deep}" stroke-width="2.2" transform="rotate(70 171 112)"/>` +
			// 两只前爪扒环（在头下方 / 右侧）
			`<ellipse cx="35" cy="66" rx="9" ry="7" fill="#4a2a1e" stroke="${deep}" stroke-width="2.2" transform="rotate(-20 35 66)"/>` +
			`<ellipse cx="72" cy="42" rx="9" ry="7" fill="#4a2a1e" stroke="${deep}" stroke-width="2.2" transform="rotate(22 72 42)"/>` +
			// 耳朵（深棕 + 奶油内耳）
			`<path d="M24 30 L22 8 L44 18 Z" fill="#4a2a1e" stroke="${deep}" stroke-width="2.8" stroke-linejoin="round"/>` +
			`<path d="M27 26 L26 14 L38 19 Z" fill="${cream}"/>` +
			`<path d="M56 16 L74 8 L72 28 Z" fill="#4a2a1e" stroke="${deep}" stroke-width="2.8" stroke-linejoin="round"/>` +
			`<path d="M59 17 L69 13 L68 24 Z" fill="${cream}"/>` +
			// 大头
			`<ellipse cx="43" cy="43" rx="26" ry="20" fill="${fur}" stroke="${dark}" stroke-width="2.8" transform="rotate(-6 43 43)"/>` +
			// 两侧蓬松腮毛
			`<path d="M22 46 L8 50 L21 57 Z" fill="${fur}" stroke="${dark}" stroke-width="2.6" stroke-linejoin="round"/>` +
			`<path d="M65 46 L79 50 L66 57 Z" fill="${fur}" stroke="${dark}" stroke-width="2.6" stroke-linejoin="round"/>` +
			// 奶油色口鼻
			`<ellipse cx="43" cy="51" rx="19" ry="11.5" fill="#fbe6cf"/>` +
			// 眼睛（带高光）+ 腮红
			`<circle cx="32.5" cy="42" r="3.6" fill="${deep}"/>` +
			`<circle cx="53.5" cy="42" r="3.6" fill="${deep}"/>` +
			`<circle cx="31.4" cy="40.8" r="1.1" fill="#ffffff"/>` +
			`<circle cx="52.4" cy="40.8" r="1.1" fill="#ffffff"/>` +
			`<circle cx="25" cy="51.5" r="4.8" fill="#f29a8f" opacity="0.7"/>` +
			`<circle cx="61" cy="51.5" r="4.8" fill="#f29a8f" opacity="0.7"/>` +
			`<path d="M22.5 51 V 53.2 M25 50.4 V 52.6 M27.5 51 V 53.2 M58.5 51 V 53.2 M61 50.4 V 52.6 M63.5 51 V 53.2" stroke="#e07a72" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>` +
			// 小鼻子 + 微笑嘴
			`<ellipse cx="43" cy="47.5" rx="2.8" ry="2" fill="${deep}"/>` +
			`<path d="M43 49.5 V 51.5 M43 51.5 Q39 55 35.5 52 M43 51.5 Q47 55 50.5 52" fill="none" stroke="${dark}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
			// 右上两颗黄星星 + 左上爱心
			fiveStar(176, 26, 7.5, 10, "#f9c94f", "#e8923a", 2.4) +
			fiveStar(188, 48, 5.5, -15, "#f9c94f", "#e8923a", 2.2) +
			`<path d="M0 0 C -6 -7 -14 -2 -14 4 C -14 11 -4 16 0 20 C 4 16 14 11 14 4 C 14 -2 6 -7 0 0 Z" fill="#ef8a72" transform="translate(14 22) rotate(-14) scale(0.58)"/>`
	);
})();

export const AVATAR_FRAMES = [
	{ id: "sprout", name: "头顶小花", svg: frameSprout },
	{ id: "blackcat", name: "黑猫探头", svg: frameBlackCat },
	{ id: "xmas-deer", name: "圣诞麋鹿", svg: frameXmasDeer },
	{ id: "xmas-bell", name: "圣诞铃铛", svg: frameXmasBell },
	{ id: "star-cat", name: "星星黑猫", svg: frameStarCat },
	{ id: "redpanda", name: "抱环小熊猫", svg: frameRedPanda },
];

/** 读取已保存的挂件 id；没有或非法时返回 "" */
export function readAvatarFrameId() {
	try {
		const saved = uni.getStorageSync(FRAME_KEY);
		if (saved && AVATAR_FRAMES.some((f) => f.id === saved)) return saved;
	} catch (e) {}
	return "";
}

export function saveAvatarFrameId(id) {
	const valid = AVATAR_FRAMES.some((f) => f.id === id) ? id : "";
	try {
		if (valid) uni.setStorageSync(FRAME_KEY, valid);
		else uni.removeStorageSync(FRAME_KEY);
	} catch (e) {}
	return valid;
}

/** 按 id 取挂件 svg；id 为空或找不到返回 "" */
export function frameSvgById(id) {
	const hit = AVATAR_FRAMES.find((f) => f.id === id);
	return hit ? hit.svg : "";
}
