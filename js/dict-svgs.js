// ============================================================
// 音符字典：全部符号的 SVG 字符串 + 文案 + 乐谱示例配置
// ------------------------------------------------------------
// 铁律（与 app-svgs.js 一致）：svg 一律带 width/height="100%" 和
// 内联 style；模板里绝不能写 <svg> 标签（App 端会被编译器丢掉）。
// 符号统一 48×48 viewBox，黑色描边，白底卡片上在两种主题下都可读。
// ============================================================

const S = `<svg width="100%" height="100%" style="width:100%;height:100%;display:block" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">`;
const E = `</svg>`;

// 实心符头（可指定位置）
const head = (x, y, rx = 4.8, ry = 3.5) =>
	`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(-20 ${x} ${y})" fill="#1a1a1a"/>`;
// 空心符头
const headO = (x, y, rx = 4.8, ry = 3.5, w = 2.2) =>
	`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(-20 ${x} ${y})" fill="none" stroke="#1a1a1a" stroke-width="${w}"/>`;
// 符干（默认朝上，位于符头右侧）
const stem = (x, yTop, yHead) =>
	`<rect x="${x - 0.9}" y="${yTop}" width="1.8" height="${yHead - yTop + 0.6}" rx="0.9" fill="#1a1a1a"/>`;
// 五线谱底（供休止符等示例符号用）
const staff = () => {
	let out = "";
	[14, 19.5, 25, 30.5, 36].forEach((y) => {
		out += `<line x1="6" y1="${y}" x2="42" y2="${y}" stroke="#c9c2b2" stroke-width="1"/>`;
	});
	return out;
};

export const DICT_SVGS = {
	// ---------- 音符和休止符 ----------
	quarter: {
		svg:
			S +
			head(19, 32) +
			stem(23.6, 9, 31.5) +
			E,
	},
	half: {
		svg:
			S +
			headO(19, 32) +
			stem(23.6, 9, 31.5) +
			E,
	},
	whole: {
		svg: S + headO(24, 25, 9.5, 6.2, 3) + E,
	},
	breve: {
		svg:
			S +
			headO(24, 25, 8, 5.6, 2.4) +
			`<line x1="13" y1="17" x2="13" y2="33" stroke="#1a1a1a" stroke-width="2.2"/>` +
			`<line x1="35" y1="17" x2="35" y2="33" stroke="#1a1a1a" stroke-width="2.2"/>` +
			E,
	},
	eighthPair: {
		svg:
			S +
			head(14, 33) +
			head(31, 33) +
			stem(18.6, 10.5, 32.5) +
			stem(35.6, 13, 32.5) +
			`<path d="M18.7 10.5 L35.7 13 L35.7 17.4 L18.7 14.9 Z" fill="#1a1a1a"/>` +
			E,
	},
	sixteenthPair: {
		svg:
			S +
			head(14, 33) +
			head(31, 33) +
			stem(18.6, 8.5, 32.5) +
			stem(35.6, 11, 32.5) +
			`<path d="M18.7 8.5 L35.7 11 L35.7 15.4 L18.7 12.9 Z" fill="#1a1a1a"/>` +
			`<path d="M18.7 14.5 L35.7 17 L35.7 21 L18.7 18.5 Z" fill="#1a1a1a"/>` +
			E,
	},
	quarterRest: {
		svg:
			S +
			`<path d="M28.5 7.5 C24 13 22.5 16.5 26 20 C29.2 23.2 27.5 26.5 23 30 C27.2 31.6 28.8 35 25.2 38.6 L24.6 41" fill="none" stroke="#1a1a1a" stroke-width="2.8" stroke-linecap="round"/>` +
			E,
	},
	eighthRest: {
		svg:
			S +
			`<path d="M19 11 L29.5 34.5" stroke="#1a1a1a" stroke-width="2.4" stroke-linecap="round"/>` +
			`<circle cx="29.8" cy="34" r="2.7" fill="#1a1a1a"/>` +
			`<path d="M24 26.5 C26.5 28.8 30.6 29.4 32.6 26.8" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/>` +
			E,
	},
	halfRest: {
		svg: S + staff() + `<rect x="20" y="20" width="9" height="5" fill="#1a1a1a"/>` + E,
	},
	wholeRest: {
		svg: S + staff() + `<rect x="20" y="19.6" width="9" height="5.4" fill="#1a1a1a"/>` + E,
	},
	dottedQuarter: {
		svg:
			S +
			head(19, 32) +
			stem(23.6, 9, 31.5) +
			`<circle cx="29" cy="31" r="2.2" fill="#1a1a1a"/>` +
			E,
	},
	triplet: {
		svg:
			S +
			head(13, 35, 3.8, 2.8) +
			head(24, 36.5, 3.8, 2.8) +
			head(35, 35, 3.8, 2.8) +
			stem(16.3, 12, 34.5) +
			stem(27.3, 12, 36) +
			stem(38.3, 12, 34.5) +
			`<rect x="15.4" y="12" width="23.8" height="3.4" fill="#1a1a1a"/>` +
			`<text x="27" y="9" text-anchor="middle" font-size="11" font-family="Georgia, serif" fill="#1a1a1a">3</text>` +
			E,
	},

	// ---------- 演奏方式 ----------
	slur: {
		svg:
			S +
			head(13, 35, 4, 3) +
			head(34, 32, 4, 3) +
			stem(16.6, 11, 34.5) +
			stem(37.6, 9, 31.5) +
			`<path d="M15 11 C19 3 32 1 38.5 9.5" fill="none" stroke="#1a1a1a" stroke-width="2.2" stroke-linecap="round"/>` +
			E,
	},
	tie: {
		svg:
			S +
			head(13, 34, 4, 3) +
			head(33, 34, 4, 3) +
			stem(16.6, 11, 33.5) +
			stem(36.6, 11, 33.5) +
			`<path d="M15 11 C20 3.5 29 3.5 34.5 11" fill="none" stroke="#1a1a1a" stroke-width="2.2" stroke-linecap="round"/>` +
			E,
	},
	fermata: {
		svg:
			S +
			`<path d="M11 30 C11 17 37 17 37 30" fill="none" stroke="#1a1a1a" stroke-width="2.6" stroke-linecap="round"/>` +
			`<circle cx="24" cy="22.5" r="2.3" fill="#1a1a1a"/>` +
			E,
	},
	accent: {
		svg:
			S +
			head(22, 33) +
			stem(26.6, 12, 32.5) +
			`<path d="M17 16 L28 20 L17 24" fill="none" stroke="#1a1a1a" stroke-width="2.4" stroke-linejoin="round"/>` +
			E,
	},
	marcato: {
		svg:
			S +
			head(22, 33) +
			stem(26.6, 12, 32.5) +
			`<path d="M17 21 L22.5 11 L28 21" fill="none" stroke="#1a1a1a" stroke-width="2.4" stroke-linejoin="round"/>` +
			E,
	},
	staccato: {
		svg:
			S +
			head(22, 33) +
			stem(26.6, 12, 32.5) +
			`<circle cx="24.6" cy="7" r="2.1" fill="#1a1a1a"/>` +
			E,
	},
	staccatissimo: {
		svg:
			S +
			head(22, 33) +
			stem(26.6, 12, 32.5) +
			`<path d="M21.8 9.5 L27.4 9.5 L24.6 4.5 Z" fill="#1a1a1a"/>` +
			E,
	},
	arpeggio: {
		svg:
			S +
			head(26, 13, 4.2, 3) +
			head(26, 23, 4.2, 3) +
			head(26, 33, 4.2, 3) +
			`<path d="M15 8 C18.5 11 12.5 14.5 15.5 17.5 C18.5 20.5 12.5 24 15.5 27 C18.5 30 12.5 33.5 15.5 36.5 C18 39 14 41.5 15 42.5" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/>` +
			E,
	},

	// ---------- 变音记号和踏板记号 ----------
	sharp: {
		svg:
			S +
			`<path d="M20.5 8 L18 40 M28.5 8 L26 40 M12.5 18.5 L35.5 15.5 M12.5 31 L35.5 28" stroke="#1a1a1a" stroke-width="2.8" stroke-linecap="round"/>` +
			E,
	},
	flat: {
		svg:
			S +
			`<path d="M20 7 L20 41" stroke="#1a1a1a" stroke-width="2.6" stroke-linecap="round"/>` +
			`<path d="M20 21 C25 16.5 33 20 32 27 C31 34 24.5 35.5 20 33.5" fill="none" stroke="#1a1a1a" stroke-width="2.4"/>` +
			E,
	},
	doubleSharp: {
		svg:
			S +
			`<path d="M16.5 16.5 L31.5 31.5 M31.5 16.5 L16.5 31.5" stroke="#1a1a1a" stroke-width="3.4" stroke-linecap="round"/>` +
			E,
	},
	doubleFlat: {
		svg:
			S +
			`<path d="M15 8 L15 41" stroke="#1a1a1a" stroke-width="2.4" stroke-linecap="round"/>` +
			`<path d="M15 22 C19.5 18 26.5 21 25.7 27 C25 32.8 19.5 34.2 15 32.4" fill="none" stroke="#1a1a1a" stroke-width="2.2"/>` +
			`<path d="M27 8 L27 41" stroke="#1a1a1a" stroke-width="2.4" stroke-linecap="round"/>` +
			`<path d="M27 22 C31.5 18 38.5 21 37.7 27 C37 32.8 31.5 34.2 27 32.4" fill="none" stroke="#1a1a1a" stroke-width="2.2"/>` +
			E,
	},
	natural: {
		svg:
			S +
			`<path d="M19.5 8 L19.5 26 L28.5 22 L28.5 40" fill="none" stroke="#1a1a1a" stroke-width="2.8" stroke-linejoin="round"/>` +
			E,
	},
	pedal: {
		svg:
			S +
			`<text x="24" y="31" text-anchor="middle" font-size="17" font-style="italic" font-family="Georgia, 'Times New Roman', serif" fill="#1a1a1a">Ped.</text>` +
			`<line x1="8" y1="38" x2="40" y2="38" stroke="#1a1a1a" stroke-width="1.6"/>` +
			E,
	},
	pedalRelease: {
		svg:
			S +
			`<g stroke="#1a1a1a" stroke-width="2.6" stroke-linecap="round">` +
			`<path d="M24 11 L24 37"/>` +
			`<path d="M13.5 15 L34.5 33"/>` +
			`<path d="M34.5 15 L13.5 33"/>` +
			`</g>` +
			E,
	},

	// ---------- 装饰音 ----------
	mordent: {
		svg:
			S +
			`<path d="M11 29 L17 21 L23 29 L29 21 L35 29" fill="none" stroke="#1a1a1a" stroke-width="2.6" stroke-linejoin="round"/>` +
			E,
	},
	trill: {
		svg:
			S +
			`<text x="15" y="32" text-anchor="middle" font-size="20" font-style="italic" font-family="Georgia, 'Times New Roman', serif" fill="#1a1a1a">tr</text>` +
			`<path d="M26 24 C29 27 32 24 35 27 C38 30 41 27 44 30" fill="none" stroke="#1a1a1a" stroke-width="2.2" stroke-linecap="round"/>` +
			E,
	},
	glissando: {
		svg:
			S +
			`<path d="M11 39 C19 33 23 29 27 23 C30.5 18 33.5 14 37 10" fill="none" stroke="#1a1a1a" stroke-width="2.6" stroke-linecap="round"/>` +
			E,
	},
	graceNote: {
		svg:
			S +
			head(24, 31, 3.6, 2.7) +
			stem(27.1, 10, 30.5) +
			`<path d="M18.5 14 L31 22.5" stroke="#1a1a1a" stroke-width="1.8" stroke-linecap="round"/>` +
			E,
	},

	// ---------- 音略记谱法 ----------
	octaveShift: {
		svg:
			S +
			`<text x="6" y="16" font-size="12" font-family="Georgia, serif" fill="#1a1a1a">8va</text>` +
			`<line x1="30" y1="12" x2="44" y2="12" stroke="#1a1a1a" stroke-width="1.4" stroke-dasharray="3 2.6"/>` +
			`<text x="6" y="38" font-size="12" font-family="Georgia, serif" fill="#1a1a1a">8vb</text>` +
			`<line x1="30" y1="34" x2="44" y2="34" stroke="#1a1a1a" stroke-width="1.4" stroke-dasharray="3 2.6"/>` +
			E,
	},
	conOctave: {
		svg:
			S +
			`<text x="5" y="26" font-size="12.5" font-style="italic" font-family="Georgia, serif" fill="#1a1a1a">con 8</text>` +
			`<line x1="33" y1="22" x2="44" y2="22" stroke="#1a1a1a" stroke-width="1.4" stroke-dasharray="3 2.6"/>` +
			E,
	},
	repeatSign: {
		svg:
			S +
			`<circle cx="10" cy="17" r="1.9" fill="#1a1a1a"/>` +
			`<circle cx="10" cy="31" r="1.9" fill="#1a1a1a"/>` +
			`<line x1="16" y1="10" x2="16" y2="38" stroke="#1a1a1a" stroke-width="1.6"/>` +
			`<rect x="19.5" y="10" width="3.6" height="28" fill="#1a1a1a"/>` +
			`<rect x="25" y="10" width="3.6" height="28" fill="#1a1a1a"/>` +
			`<line x1="30.5" y1="10" x2="30.5" y2="38" stroke="#1a1a1a" stroke-width="1.6"/>` +
			`<circle cx="37" cy="17" r="1.9" fill="#1a1a1a"/>` +
			`<circle cx="37" cy="31" r="1.9" fill="#1a1a1a"/>` +
			E,
	},
	repeatSlash: {
		svg:
			S +
			`<path d="M16 13 L24 35 M28 13 L36 35" stroke="#1a1a1a" stroke-width="3.2" stroke-linecap="round"/>` +
			E,
	},
};

// ---------- 字典数据（文案 + 乐谱示例配置） ----------
// example.vf   走 renderjs VexFlow 绘制（drawExampleTo）
// example.glyph 直接用符号图形铺在五线谱背景上
export const DICT_SECTIONS = [
	{
		id: "notes",
		title: "音符和休止符",
		items: [
			{
				id: "quarter",
				name: "四分音符",
				brief: "基本音符之一，表示音符长短的单位，为最常用的音符类型之一。",
				meaning:
					"四分音符为最常见的音符类型之一，由符头和符杆组成，其时值为全音符的四分之一，故名为四分音符。一般在谱表中，当符头位置在第三线及以上时，记做符杆朝下的形式；符头位置在第三线以下时，记做符杆朝上的形式。以四分音符为一拍时，四分音符唱奏一拍。",
				example: {
					vf: { notes: [{ key: "c/4", dur: "q" }, { key: "a/4", dur: "q" }] },
				},
			},
			{
				id: "half",
				name: "二分音符",
				brief: "由空心符头与符杆组成，时值为全音符的一半。",
				meaning:
					"二分音符由空心符头和符杆组成，时值为全音符的二分之一、四分音符的两倍。以四分音符为一拍时，二分音符唱奏两拍。符杆方向同样由符头在谱表中的位置决定：符头在第三线及以上符杆朝下，反之朝上。",
				example: {
					vf: { notes: [{ key: "e/4", dur: "h" }, { key: "a/4", dur: "h" }] },
				},
			},
			{
				id: "whole",
				name: "全音符",
				brief: "只有空心符头、没有符杆，是基本音符中时值最长的。",
				meaning:
					"全音符只有一枚空心符头，没有符杆与符尾，时值为二分音符的两倍。以四分音符为一拍时，全音符唱奏四拍，在 4/4 拍中正好占满一小节。它是最早出现的音符形式之一，由中世纪的音符逐渐简化演变而来。",
				example: { vf: { notes: [{ key: "c/4", dur: "w" }] } },
			},
			{
				id: "breve",
				name: "二全音符",
				brief: "空心符头两侧各带一条短竖线，时值为全音符的两倍。",
				meaning:
					"二全音符（倍全音符）的形状是在全音符的空心符头两侧各加一条短竖线，时值为全音符的两倍。它源于有量记谱法时期，现代乐谱中较少见，多出现在文艺复兴与巴洛克时期作品或中世纪风格乐曲中。",
				example: { glyph: "breve" },
			},
			{
				id: "eighthPair",
				name: "八分音符",
				brief: "符杆尾部带一条符尾，相邻的八分音符常用符杠连起来。",
				meaning:
					"八分音符在四分音符的基础上增加一条符尾，时值为四分音符的一半。以四分音符为一拍时，八分音符唱奏半拍。当两个或两个以上八分音符相邻时，通常用符杠（横梁）把符杆连在一起书写，读谱更清晰，图中即两个八分音符共用一条符杠。",
				example: {
					vf: {
						notes: [
							{ key: "c/4", dur: "8" },
							{ key: "e/4", dur: "8" },
						],
						beam: [0, 1],
					},
				},
			},
			{
				id: "sixteenthPair",
				name: "十六分音符",
				brief: "符杆带两条符尾，时值为八分音符的一半。",
				meaning:
					"十六分音符有两条符尾（或两条符杠），时值为八分音符的一半、四分音符的四分之一。以四分音符为一拍时，十六分音符唱奏四分之一拍，一拍之内可以均分四个十六分音符。图中为两个共用双符杠的十六分音符。",
				example: {
					vf: {
						notes: [
							{ key: "c/4", dur: "16" },
							{ key: "e/4", dur: "16" },
						],
						beam: [0, 1],
					},
				},
			},
			{
				id: "quarterRest",
				name: "四分休止符",
				brief: "休止四分音符时值的记号，形状像一道折线。",
				meaning:
					"休止符是记录音乐停顿的符号，其时值关系与音符一致。四分休止符休止一个四分音符的时值，以四分音符为一拍时正好休止一拍。它的形状在不同时期略有差异，现代通用的是这道斜向的折线。",
				example: {
					vf: { notes: [{ rest: "qr" }, { key: "c/4", dur: "q" }] },
				},
			},
			{
				id: "eighthRest",
				name: "八分休止符",
				brief: "休止八分音符时值，形如带一个钩的斜线。",
				meaning:
					"八分休止符休止一个八分音符的时值。它由一条斜线和一个向左的钩形符尾组成，符尾的个数与同时值音符的符尾数一致：一个钩对应八分，两个钩对应十六分。",
				example: {
					vf: { notes: [{ rest: "8r" }, { key: "c/4", dur: "8" }] },
				},
			},
			{
				id: "halfRest",
				name: "二分休止符",
				brief: "写在第三线上方的小黑块，休止两拍。",
				meaning:
					"二分休止符是一个放在第三线上方（紧贴第三线）的小长方形，休止一个二分音符的时值。以四分音符为一拍时休止两拍。它与全休止符形状相同，区别在于位置：二分休止符在线上，全休止符挂在第四线下方。",
				example: { vf: { notes: [{ rest: "hr" }, { key: "c/4", dur: "q" }] } },
			},
			{
				id: "wholeRest",
				name: "全休止符",
				brief: "挂在第四线下方的小黑块，整小节休止。",
				meaning:
					"全休止符是一个倒挂在第四线下方的小长方形，休止一个全音符的时值。在大多数拍号中，无论一小节实际是几拍，全休止符都用来表示整小节休止，因此它在分谱中极为常见。",
				example: { vf: { notes: [{ rest: "wr" }, { key: "c/4", dur: "q" }] } },
			},
			{
				id: "dottedQuarter",
				name: "附点音符",
				brief: "符头右侧的圆点把音符时值延长一半。",
				meaning:
					"写在音符符头（或休止符）右侧的小圆点叫附点，作用是把前面音符的时值延长一半：附点四分音符等于四分音符加八分音符。若使用两个附点（复附点），第二个附点把时值再延长原时值的四分之一。",
				example: {
					vf: {
						notes: [
							{ key: "c/4", dur: "q", dots: 1 },
							{ key: "d/4", dur: "8" },
							{ key: "e/4", dur: "q" },
						],
					},
				},
			},
			{
				id: "triplet",
				name: "三连音",
				brief: "三个音符挤在两拍的位置里平均演奏，上方标数字 3。",
				meaning:
					"三连音是把基本划分无法表示的音符均分的节奏记法：三个音符加连梁并标数字 3，表示在原本两个同时值音符的时值内平均唱奏三个音。以四分音符为一拍时，三个八分音符的三连音正好占一拍。",
				example: {
					vf: {
						notes: [
							{ key: "c/4", dur: "8" },
							{ key: "d/4", dur: "8" },
							{ key: "e/4", dur: "8" },
						],
						tuplet: { from: 0, to: 2 },
					},
				},
			},
		],
	},
	{
		id: "articulation",
		title: "演奏方式",
		items: [
			{
				id: "slur",
				name: "圆滑线",
				brief: "连接不同音高的音符，表示连贯圆滑地演奏。",
				meaning:
					"圆滑线（连音线）画在两个或多个不同音高的音符上方或下方，表示线内的音要连贯圆滑地奏出，音与音之间不换弓、不断句。在声乐谱中它同时表示一句歌词对应多个音。",
				example: {
					vf: {
						notes: [
							{ key: "c/4", dur: "q" },
							{ key: "e/4", dur: "q" },
						],
						slur: [0, 1],
					},
				},
			},
			{
				id: "tie",
				name: "保持音线",
				brief: "连接两个相同音高的音，表示只奏一次、时值相加。",
				meaning:
					"保持音线（同音连线）连接两个音高相同的音符，表示这两个音合并成一个音奏出，时值为二者之和。它常用于跨小节延长一个音，或把无法用一个音符表示的时值组合起来。",
				example: {
					vf: {
						notes: [
							{ key: "c/4", dur: "q" },
							{ key: "c/4", dur: "q" },
						],
						tie: [0, 1],
					},
				},
			},
			{
				id: "fermata",
				name: "延音记号",
				brief: "弧线上加一点，表示该音可自由延长。",
				meaning:
					"延音记号（自由延长记号）形似眼睛，画在音符或休止符上方，表示该音的时值可以适当延长，延长的长短由演奏者根据音乐处理决定。画在小节线上时表示该处可稍作停顿。",
				example: {
					vf: {
						notes: [{ key: "c/4", dur: "w", art: "a@a" }],
					},
				},
			},
			{
				id: "accent",
				name: "重音记号",
				brief: "音符上方的小箭头“>”，表示这个音要奏得强一些。",
				meaning:
					"重音记号（accent）画在音符符头一侧，形如大于号。带有它的音要在起音时适当加强，强调该音，但整体力度仍以乐谱标记的力度记号为准。",
				example: {
					vf: { notes: [{ key: "c/4", dur: "q", art: "a>" }] },
				},
			},
			{
				id: "marcato",
				name: "特强记号",
				brief: "尖顶符号“^”，表示该音要坚定有力地强调。",
				meaning:
					"特强记号（marcato）形似小山，强于普通重音记号：标有它的音不仅要强，还要饱满、坚定，常配合断开的效果奏出。",
				example: {
					vf: { notes: [{ key: "c/4", dur: "q", art: "a^" }] },
				},
			},
			{
				id: "staccato",
				name: "断奏记号",
				brief: "音符上的小圆点，表示音要奏得短促而分离。",
				meaning:
					"断奏（跳音）记号是一个小圆点，表示该音只奏出其时值的一半左右，音与音之间明显断开，听感轻巧跳跃。圆点写在符头一侧，与符杆相反的方向。",
				example: {
					vf: { notes: [{ key: "c/4", dur: "q", art: "a." }] },
				},
			},
			{
				id: "staccatissimo",
				name: "极断奏记号",
				brief: "小楔形符号，比断奏更短促有力。",
				meaning:
					"极断奏记号是一个小楔形（倒三角），表示比断奏更短、更强烈的奏法，音发出后立即收住。在现代乐谱中有时也直接用加粗的圆点表示。",
				example: { glyph: "staccatissimo" },
			},
			{
				id: "arpeggio",
				name: "琶音记号",
				brief: "和弦左侧的竖波浪线，表示各音由低到高快速依次奏出。",
				meaning:
					"琶音记号是一 条竖写的波浪线，画在和弦左侧，表示和弦中的音不要同时奏响，而是按由低到高的顺序快速依次奏出，整体仍保持和弦的连贯效果。",
				example: { glyph: "arpeggio" },
			},
		],
	},
	{
		id: "accidental",
		title: "变音记号和踏板记号",
		items: [
			{
				id: "sharp",
				name: "升号",
				brief: "“♯”表示把基本音级升高半音。",
				meaning:
					"升号写在音符符头左侧，表示该音升高半音演奏。写在谱号之后的升号是调号，对本小节内所有同名音生效；写在音符前的升号是临时变音记号，一般只在本小节内有效。",
				example: {
					vf: { notes: [{ key: "c/4", dur: "q", acc: "#" }, { key: "e/4", dur: "q" }] },
				},
			},
			{
				id: "flat",
				name: "降号",
				brief: "“♭”表示把基本音级降低半音。",
				meaning:
					"降号与升号的作用相反，表示把基本音级降低半音。降号同样分调号与临时记号两种用法。带降号的音名读作某音的“降某”，如降 B（♭B）。",
				example: {
					vf: { notes: [{ key: "b/4", dur: "q", acc: "b" }, { key: "d/4", dur: "q" }] },
				},
			},
			{
				id: "doubleSharp",
				name: "重升号",
				brief: "“𝄪”表示把基本音级升高两个半音（全音）。",
				meaning:
					"重升号形如两个交叉的十字，表示把音升高两个半音。它多出现在升号调的远关系调中，为保持音级排列的逻辑而使用。重升音在实际演奏中等于其上方的大二度音。",
				example: {
					vf: { notes: [{ key: "c/4", dur: "q", acc: "##" }, { key: "e/4", dur: "q" }] },
				},
			},
			{
				id: "doubleFlat",
				name: "重降号",
				brief: "“𝄫”表示把基本音级降低两个半音（全音）。",
				meaning:
					"重降号由两个降号并排组成，表示把音降低两个半音。它同样多见于降号较多的调性中，如降 G 大调的第四级音常记作重降 C。",
				example: {
					vf: { notes: [{ key: "b/4", dur: "q", acc: "bb" }, { key: "d/4", dur: "q" }] },
				},
			},
			{
				id: "natural",
				name: "还原号",
				brief: "“♮”表示取消之前的升降，恢复本位音。",
				meaning:
					"还原号表示把之前升高或降低的音恢复到本位。当同一小节内某个音已经临时升降，后面的同名音要恢复原位时，就用还原号标明。",
				example: {
					vf: { notes: [{ key: "b/4", dur: "q", acc: "n" }, { key: "d/4", dur: "q" }] },
				},
			},
			{
				id: "pedal",
				name: "踏板记号",
				brief: "“Ped.”表示踩下钢琴延音踏板。",
				meaning:
					"踏板记号是钢琴专用记号之一。“Ped.”提示在此处踩下延音踏板，使音在离键后继续延响。踏板的起止也可以用横线表示：线开始处踩下，线结束、出现花形记号处放开。",
				example: { glyph: "pedal" },
			},
			{
				id: "pedalRelease",
				name: "松踏板记号",
				brief: "花形符号“✳”表示放开延音踏板。",
				meaning:
					"花形（星形）记号与踏板记号配对使用，表示在此处放开延音踏板。需要快速换踏板时，两者会连续交替出现；现在也常用一条横线加起止记号来表示踏板的持续范围。",
				example: { glyph: "pedalRelease" },
			},
		],
	},
	{
		id: "ornament",
		title: "装饰音",
		items: [
			{
				id: "mordent",
				name: "波音",
				brief: "波形短线，表示主音与其邻音快速交替。",
				meaning:
					"波音（modernt）记在音符上方，表示主音与上方邻音（顺波音）或下方邻音（逆波音）作一次快速的交替，占据主音的时值。波音为旋律增添灵动的色彩，常见于古典时期作品。",
				example: { glyph: "mordent" },
			},
			{
				id: "trill",
				name: "颤音",
				brief: "“tr”加波浪线，表示主音与上方邻音快速均匀交替。",
				meaning:
					"颤音（trill）用 tr 记号加波浪线表示，演奏时主音与其上方的邻音快速、均匀地反复交替，一直持续到该音的时值结束。颤音的起止与具体奏法在不同时期有不同的惯例。",
				example: { glyph: "trill" },
			},
			{
				id: "glissando",
				name: "滑音",
				brief: "斜向波浪线，表示在音之间连续滑奏。",
				meaning:
					"滑音（刮奏）记号是连接两个音的斜线（常带波浪），表示从起始音连续不间断地滑到结束音：钢琴上用手指或手掌刮过琴键，弦乐与管乐则通过连续变换音高实现。",
				example: { glyph: "glissando" },
			},
			{
				id: "graceNote",
				name: "倚音",
				brief: "符干上划斜线的小音符，依附于主音、不占时值。",
				meaning:
					"倚音（装饰音的一种）写成比主音小的音符，写在主音前面。带斜线的小八分音符叫短倚音，几乎不占时值、要尽快滑向主音；不带斜线的长倚音则占用主音的一部分时值。",
				example: { glyph: "graceNote" },
			},
		],
	},
	{
		id: "abbrev",
		title: "音略记谱法",
		items: [
			{
				id: "octaveShift",
				name: "八度记号",
				brief: "8va 高八度演奏，8vb 低八度演奏。",
				meaning:
					"当音符的实际演奏音高与记谱位置相差一个八度时，用 8va（all'ottava）表示照记谱高八度演奏，8vb 表示低八度演奏，并用虚线标出记号的作用范围，到虚线结束处恢复原位。这样可避免谱面出现大量加线。",
				example: { glyph: "octaveShift" },
			},
			{
				id: "conOctave",
				name: "移动八度记号",
				brief: "con 8 表示与低八度音同时奏出。",
				meaning:
					"con 8（con ottava）表示在旋律进行的同时，把下方（或上方）八度的音一齐奏出，常用于需要加厚音响的段落。虚线范围内的每个音都附加这个八度音。",
				example: { glyph: "conOctave" },
			},
			{
				id: "repeatSign",
				name: "反复记号",
				brief: "双竖线加两点，表示其间音乐重复一遍。",
				meaning:
					"反复记号由粗细双纵线和两个圆点组成。演奏到右侧记号时，回到左侧记号（或乐曲开头）再奏一遍；如果反复时结尾不同，可用一房子、二房子（跳越记号）分别处理两次的结束。",
				example: { glyph: "repeatSign" },
			},
			{
				id: "repeatSlash",
				name: "反复斜线",
				brief: "斜线记号，表示把前面的音型原样重复。",
				meaning:
					"反复斜线（余音记号）画在小节或音符组上方，表示与前面完全相同的音型或小节再重复一次。斜线数量与被重复音符的符尾数一致，一条斜线相当于八分音符的重复。",
				example: { glyph: "repeatSlash" },
			},
		],
	},
];

export function allDictItems() {
	const out = [];
	DICT_SECTIONS.forEach((sec) => sec.items.forEach((it) => out.push(it)));
	return out;
}

export function findDictItem(id) {
	return allDictItems().find((it) => it.id === id) || null;
}

// 把符号图形合并进条目：模板直接用 it.svg / detail.svg
DICT_SECTIONS.forEach((sec) => {
	sec.items.forEach((it) => {
		const glyph = DICT_SVGS[it.id];
		it.svg = glyph ? glyph.svg : "";
	});
});

// 供“乐谱示例”用的：符号图形铺在五线谱背景上的 SVG（逻辑层拼字符串，v-html 渲染）
export function glyphExampleSvg(glyphId) {
	const item = findDictItem(glyphId);
	const glyph = item ? item.svg : "";
	if (!glyph) return "";
	return (
		`<svg width="100%" height="100%" style="width:100%;height:auto;display:block" viewBox="0 0 320 130" fill="none" xmlns="http://www.w3.org/2000/svg">` +
		[28, 44, 60, 76, 92]
			.map(
				(y) =>
					`<line x1="16" y1="${y}" x2="304" y2="${y}" stroke="#d8d1c1" stroke-width="1.4"/>`,
			)
			.join("") +
		`<g transform="translate(136 36) scale(1.0)"><g transform="scale(1)">` +
		glyph.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "") +
		`</g></g>` +
		`</svg>`
	);
}
