// 底部导航栏图标（默认态 / 激活态）
import { themeMixin } from "./theme.js";
import { loadWrongNotes } from "./practice-config.js";
import { readProfile, readAvatar, AVATAR_KEY, normalizeAvatarSrc } from "./profile.js";
import { getExpSummary, getExpLog } from "./exp.js";
import { readAvatarFrameId, frameSvgById } from "./avatar-frames.js";
import APP_SVGS from "./app-svgs.js";
import { midiInput, midiToFreq } from "./midi.js";
import { SAMPLE_NAMES } from "./piano-sound.js";
import { readSampleB64 } from "./sample-transfer.js";

const defaultIcons = [
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><g clip-path="url(#icon-4b807c7955a411ae)"><path d="M15.3808 32.844C9.72351 31.4294 0.531437 34.9652 9.72365 38.5006C13.2595 47.6933 16.7947 38.5006 15.3808 32.844Z" fill="none" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M22.4823 10.2475C17.5789 10.2344 11.2504 11.7843 10.4533 13.9754C9.87553 15.5637 12.878 17.6767 16.7036 18.7932" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M37.9776 25.7423C37.9907 30.6457 36.4407 36.9742 34.2497 37.7713C32.6614 38.3491 30.5484 35.3466 29.4319 31.521" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M37.9993 25.7646C44.6625 19.6999 40.1249 8.0912 40.1249 8.0912C40.1249 8.0912 28.1079 4.55954 22.4511 10.2164C16.7942 15.8732 15.38 32.8438 15.38 32.8438C15.38 32.8438 31.3362 31.8294 37.9993 25.7646Z" fill="none" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M38.0075 25.7731C38.0075 25.7731 31.29 24.7125 27.4009 20.8234C23.5118 16.9343 22.4512 10.2168 22.4512 10.2168" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="33.7656" cy="14.4593" r="2" transform="rotate(45 33.7656 14.4593)" fill="#999"/><path d="M40.9998 20.9447C40.4591 22.7043 39.5215 24.3792 37.9993 25.7647C36.3518 27.2642 34.1363 28.4549 31.7344 29.3979" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M27.0002 7.65642C25.3026 8.14453 23.7176 8.9504 22.4513 10.2167C21.2665 11.4015 20.2678 13.0826 19.4293 15" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g><defs><clipPath id="icon-4b807c7955a411ae"><rect width="48" height="48" fill="#999"/></clipPath></defs></svg>`,
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><path d="M7 9C7 7.34315 8.34315 6 10 6H41V42H10C8.34315 42 7 40.6569 7 39V9Z" fill="none" stroke="#999" stroke-width="4" stroke-linejoin="round"/><path d="M7 34L41 34" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 30V38" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M41 30V38" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 6H25V26L20 22L15 26V6Z" fill="none" stroke="#999" stroke-width="4" stroke-linejoin="round"/><path d="M11 6L29 6" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><rect x="4" y="8" width="40" height="16" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="4" y="24" width="40" height="16" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 24V32" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 24V32" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 24V32" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 24V32" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M38 24V32" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><path d="M12 33H4V7H44V33H36H12Z" fill="none" stroke="#999" stroke-width="4" stroke-linejoin="round"/><path d="M16 22V26" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 33V39" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 18V26" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 14V26" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 41H36" stroke="#999" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><path d="M24 44C35.0457 44 44 35.0457 44 24C44 12.9543 35.0457 4 24 4C12.9543 4 4 12.9543 4 24C4 35.0457 12.9543 44 24 44Z" fill="none" stroke="#999" stroke-width="4" stroke-linejoin="round"/><circle cx="14" cy="24" r="3" fill="#999"/><circle cx="24" cy="24" r="3" fill="#999"/><circle cx="34" cy="24" r="3" fill="#999"/></svg>`,
];

const activeIcons = [
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><g clip-path="url(#icon-184fc6a555a411ae)"><path d="M15.3808 32.844C9.72351 31.4294 0.531437 34.9652 9.72365 38.5006C13.2595 47.6933 16.7947 38.5006 15.3808 32.844Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M22.4823 10.2475C17.5789 10.2344 11.2504 11.7843 10.4533 13.9754C9.87553 15.5637 12.878 17.6767 16.7036 18.7932" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M37.9776 25.7423C37.9907 30.6457 36.4407 36.9742 34.2497 37.7713C32.6614 38.3491 30.5484 35.3466 29.4319 31.521" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M37.9993 25.7646C44.6625 19.6999 40.1249 8.0912 40.1249 8.0912C40.1249 8.0912 28.1079 4.55954 22.4511 10.2164C16.7942 15.8732 15.38 32.8438 15.38 32.8438C15.38 32.8438 31.3362 31.8294 37.9993 25.7646Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M38.0075 25.7731C38.0075 25.7731 31.29 24.7125 27.4009 20.8234C23.5118 16.9343 22.4512 10.2168 22.4512 10.2168" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="33.7656" cy="14.4593" r="2" transform="rotate(45 33.7656 14.4593)" fill="#FFF"/><path d="M40.9998 20.9447C40.4591 22.7043 39.5215 24.3792 37.9993 25.7647C36.3518 27.2642 34.1363 28.4549 31.7344 29.3979" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M27.0002 7.65642C25.3026 8.14453 23.7176 8.9504 22.4513 10.2167C21.2665 11.4015 20.2678 13.0826 19.4293 15" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g><defs><clipPath id="icon-184fc6a555a411ae"><rect width="48" height="48" fill="#FFF"/></clipPath></defs></svg>`,
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><path d="M7 9C7 7.34315 8.34315 6 10 6H41V42H10C8.34315 42 7 40.6569 7 39V9Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linejoin="round"/><path d="M7 34L41 34" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 30V38" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M41 30V38" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 6H25V26L20 22L15 26V6Z" fill="#FFF" stroke="#FFF" stroke-width="4" stroke-linejoin="round"/><path d="M11 6L29 6" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><rect x="4" y="8" width="40" height="16" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="4" y="24" width="40" height="16" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 24V32" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 24V32" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 24V32" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 24V32" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M38 24V32" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><path d="M12 33H4V7H44V33H36H12Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linejoin="round"/><path d="M16 22V26" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 33V39" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 18V26" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 14V26" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 41H36" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	`<svg width="26" height="26" viewBox="0 0 48 48" fill="none"><path d="M24 44C35.0457 44 44 35.0457 44 24C44 12.9543 35.0457 4 24 4C12.9543 4 4 12.9543 4 24C4 35.0457 12.9543 44 24 44Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linejoin="round"/><circle cx="14" cy="24" r="3" fill="#FFF"/><circle cx="24" cy="24" r="3" fill="#FFF"/><circle cx="34" cy="24" r="3" fill="#FFF"/></svg>`,
];

// 奶牛猫头像：顶栏与「我的」资料卡共用同一份，保证统一
const cowCatSvg = `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="32" fill="#ececec"/><path d="M18 29L17 11L30 20Z" fill="#2f2b28"/><path d="M46 29L47 11L34 20Z" fill="#2f2b28"/><path d="M21 25L20.5 16L27 21Z" fill="#d98a96"/><path d="M43 25L43.5 16L37 21Z" fill="#d98a96"/><path d="M14 38C14 25 21 19 32 19C43 19 50 25 50 38C50 48 43 54 32 54C21 54 14 48 14 38Z" fill="#2f2b28"/><path d="M32 19C29 24 29 30 32 34C35 30 35 24 32 19Z" fill="#fff"/><ellipse cx="32" cy="43" rx="12" ry="8" fill="#fff"/><ellipse cx="25" cy="35" rx="3.2" ry="3.8" fill="#fff"/><ellipse cx="39" cy="35" rx="3.2" ry="3.8" fill="#fff"/><ellipse cx="25" cy="35" rx="1.4" ry="2.6" fill="#2f2b28"/><ellipse cx="39" cy="35" rx="1.4" ry="2.6" fill="#2f2b28"/><path d="M30 41H34L32 43.5L30 41Z" fill="#e8853d"/><path d="M32 43.5V45M32 45C30 47 28 47 27 45M32 45C34 47 36 47 37 45" stroke="#8a7a6a" stroke-width="1" stroke-linecap="round"/></svg>`;

// 本地 9 张默认头像（static/cat_r{1..3}_c{1..3}.png），默认用第一行第三个
const AVATAR_PRESETS = [
	"cat_r1_c1",
	"cat_r1_c2",
	"cat_r1_c3",
	"cat_r2_c1",
	"cat_r2_c2",
	"cat_r2_c3",
	"cat_r3_c1",
	"cat_r3_c2",
	"cat_r3_c3",
];
const DEFAULT_AVATAR = "cat_r1_c3";

const NOTE_NAMES = ["C", "#C", "D", "#D", "E", "F", "#F", "G", "#G", "A", "#A", "B"];
function midiNoteName(note) {
	const n = Number(note);
	if (!isFinite(n)) return "";
	return NOTE_NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		// 首屏直接读本地设置，避免先闪一下默认头像再换
		const avatar = readAvatar();
		const exp = getExpSummary();
		return {
			// 告诉主题 mixin：本页铺了圆形扩散遮罩层（模板里的 .theme-reveal）
			revealLayer: true,
			avatarSvg: cowCatSvg,
			avatarSrc: avatar.src,
			avatarKind: avatar.kind,
			frameId: readAvatarFrameId(),
			// 头像弹层：menu = 三个选项，preset = 九宫格挑默认头像
			avatarSheetOpen: false,
			avatarSheetMode: "menu",
			avatarPresets: AVATAR_PRESETS,
			// 经验记录弹层：点「我的」资料卡经验条打开
			expLogOpen: false,
			expLogList: [],
			expLogTotal: exp.total,
			navItems: [
				{ label: "首页", icon: 1, page: 0 },
				{ label: "练习", icon: 2, page: 2 },
				{ label: "工具箱", icon: 3, page: 3 },
				{ label: "我的", icon: 0, page: 1 },
				{ label: "更多", icon: 4 },
			],
			defaultIcons,
			activeIcons,
			// 模板内联 svg 改由字符串注入（App 端不支持模板 svg 标签）
			svgs: APP_SVGS,
			currentPage: 0,
			activeNav: 0,
			moreOpen: false,
			savedNav: 0,
			sideBarOpen: false,
			exitConfirmOpen: false,
			exited: false,
			barX: 0,
			barW: 0,
			// 导航实测通道：renderjs 每次收到 seq 变化就在视图层量一次并回传
			navMeasureSeq: 0,
			navDragging: false,
			navPreview: 0,
			startX: 0,
			startY: 0,
			swipeTracking: false,
			lastSwitchTime: 0,
			courses: [
				{ name: "音阶", mark: "阶", desc: "大调、小调与调号" },
				{ name: "音程", mark: "程", desc: "全音、半音与度数" },
				{ name: "音符", mark: "符", desc: "音名、唱名与时值" },
				{ name: "节奏", mark: "拍", desc: "拍号与常见节奏型" },
			],
			toolboxTools: [
				{
					icon: "tb1",
					name: "基本乐理",
					desc: "基础乐理知识查询和交互式学习",
					mark: "理",
				},
				{
					icon: "tb2",
					name: "节拍器",
					desc: "可调节速度的节拍器，辅助练习",
					mark: "拍",
				},
				{
					icon: "tb3",
					name: "音符字典",
					desc: "查询各种音符的名称、外观和用法",
					mark: "符",
				},
				{
					icon: "tb4",
					name: "节奏训练",
					desc: "互动式节奏练习和节奏型识别",
					mark: "节",
				},
				{
					icon: "tb5",
					name: "音程计算器",
					desc: "计算两个音符之间的音程关系",
					mark: "程",
				},
				{
					icon: "tb6",
					name: "空白五线谱",
					desc: "生成、打印和分享各类典型的空白五线谱",
					mark: "谱",
				},
			],
			// 「我的」页资料卡：昵称读取「修改资料」保存的资料；等级/经验来自本地经验体系
			profile: {
				nickname: readProfile().nickname,
				title: exp.title,
				growth: exp.inLevel,
				maxGrowth: exp.need,
				level: exp.level,
			},
			// 共享元素过渡：顶栏头像/昵称 ↔ 我的页资料卡
			headIdentityHidden: false,
			cardIdentityHidden: false,
			heroFlying: false,
			heroAvatarStyle: {},
			heroNameStyle: {},
			// 飞行坐标指令：逻辑层没有 DOM，把这个对象丢给 renderjs 去实测
			heroCmd: null,
			heroSeq: 0,
			_heroToken: 0,
			_heroTimer: null,
			_heroDone: false,
			practiceStats: { total: 0, correct: 0, sessions: 0 },
			studyDates: [],
			totalCount: 0,
			// 错题本角标：错题本卡片上的数量提示
			wrongCount: 0,
			// 经验条进场动画：显示值（growthShown）从 0 缓动到 growthPercent
			growthShown: 0,
			growthAnimOn: false,
			// 蓝牙 MIDI：状态来自全局 midiInput，管理/调试在独立页面
			midi: {
				connected: false,
				name: "",
				lastNote: "",
			},
			// 音符通过 renderjs 桥交给视图层 PianoBridge 发声
			midiSoundCmd: { seq: 0 },
		};
	},
	computed: {
		// 当前头像挂件 svg（未选挂件时为空）
		frameSvg() {
			return frameSvgById(this.frameId);
		},
		// 资料卡经验进度（0~100%），用于橙色进度条与滑块位置
		growthPercent() {
			const max = this.profile.maxGrowth || 1;
			return Math.max(0, Math.min(100, (this.profile.growth / max) * 100));
		},
		// 顶栏右上角只保留「私信」一个图标（原第 2 个）：仅工具箱页隐藏，其余页面显示
		headerHidden() {
			const map = { 3: [1] };
			return map[this.currentPage] || [];
		},
		midiStatusText() {
			return "蓝牙未连接";
		},
			barStyle() {
				// 拖拽时胶囊放大，像 iOS 长按/拖动时抬起的指示泡
				const scale = this.navDragging ? 1.12 : 1;
				return {
					transform: `translateX(${this.barX}px) scale(${scale})`,
				};
			},
			barWidth() {
				return this.barW ? { width: `${this.barW}px` } : {};
			},
		practiceTotal() {
			return this.practiceStats.total || 0;
		},
		practiceSessions() {
			return this.practiceStats.sessions || 0;
		},
		practiceAccuracy() {
			const total = this.practiceStats.total || 0;
			return total
				? Math.round((this.practiceStats.correct / total) * 100)
				: 0;
		},
		correctCount() {
			return this.practiceStats.correct || 0;
		},
		// 最近14天日期（从今天倒推，最早在前）
		recentDays() {
			const weekText = ["日", "一", "二", "三", "四", "五", "六"];
			const today = new Date();
			const list = [];
			for (let i = 13; i >= 0; i--) {
				const date = new Date(
					today.getFullYear(),
					today.getMonth(),
					today.getDate() - i,
				);
				const key = this.formatDate(date);
				list.push({
					key,
					day: date.getDate(),
					week: weekText[date.getDay()],
					studied: this.studyDates.includes(key),
					isToday: i === 0,
				});
			}
			return list;
		},
		// 连续学习天数：从今天（未学则从昨天）向前累计
		streakDays() {
			const studied = new Set(this.studyDates);
			const today = new Date();
			const cursor = new Date(
				today.getFullYear(),
				today.getMonth(),
				today.getDate(),
			);
			if (!studied.has(this.formatDate(cursor))) {
				cursor.setDate(cursor.getDate() - 1);
			}
			let count = 0;
			while (studied.has(this.formatDate(cursor))) {
				count += 1;
				cursor.setDate(cursor.getDate() - 1);
			}
			return count;
		},
		// 本周完成率：本周（周一至周日）已学习天数 / 7
		weeklyRate() {
			const studied = new Set(this.studyDates);
			const today = new Date();
			const weekday = today.getDay() || 7; // 周日按 7 计
			let count = 0;
			for (let i = 1; i <= weekday; i++) {
				const date = new Date(
					today.getFullYear(),
					today.getMonth(),
					today.getDate() - (weekday - i),
				);
				if (studied.has(this.formatDate(date))) count += 1;
			}
			return Math.round((count / 7) * 100);
		},
	},
	watch: {
		activeNav() {
			this.updateMainBar();
		},
		currentPage(next, prev) {
			// 滑动切页：跳过头像飞行动画与强制回顶（快速手势里插入 520ms 飞行很突兀），
			// 直接落到终态——进「我的」隐藏顶栏头像，离开恢复顶栏头像
			if (this._navViaSwipe) {
				this._navViaSwipe = false;
				this.finishIdentityHero(next === 1);
				return;
			}
			if (next === 1 && prev !== 1) {
				// 进入「我的」前先同步最新经验/等级，再让进度条动画滑到最新值
				this.refreshExpProfile();
				this.runIdentityHero("in");
			} else if (next !== 1 && prev === 1) {
				this.runIdentityHero("out");
			}
		},
	},
	onShow() {
		this.loadPracticeStats();
		this.loadStudyDates();
		this.refreshWrongCount();
		this.refreshExpProfile(this.currentPage === 1);
		// 回到首页才接管 MIDI 音符回调：练习页在前台时它自己订阅，
		// 两边同时监听会让一个键响两遍。
		this.initMidiBridge();
		// 从「修改资料」等页面返回时同步昵称、头像与挂件
		this.profile.nickname = readProfile().nickname;
		const avatar = readAvatar();
		this.avatarKind = avatar.kind;
		this.avatarSrc = avatar.src;
		this.frameId = readAvatarFrameId();
	},
	onHide() {
		// 页面切走时让出 MIDI 音符回调，但保留已连接的蓝牙 MIDI 设备。
		// 让出回调给练习页，避免首页在后台仍把音符转成声音（双份发声）。
		this.unbindMidiBridge();
	},
	onReady() {
		// App 端首帧布局比 H5 慢，onReady 再量一次
		this.scheduleBarMeasure();
	},
	mounted() {
		this.scheduleBarMeasure();
		this.loadPracticeStats();
		this.loadStudyDates();
		this.refreshWrongCount();
		this.refreshExpProfile();
		this.initMidiBridge();
		// App 端逻辑层没有 window/document，用 uni 的窗口尺寸事件
		try {
			uni.onWindowResize(this.onResize);
		} catch (e) {}
	},
	beforeUnmount() {
		try {
			uni.offWindowResize(this.onResize);
		} catch (e) {}
		try {
			if (typeof document !== "undefined") {
				document.removeEventListener("click", this.onOutsideClick);
				document.removeEventListener("touchmove", this.preventBackgroundScroll);
			}
		} catch (e) {}
		clearTimeout(this._resizeTimer);
		clearTimeout(this._heroTimer);
		clearTimeout(this._navSuppressTimer);
		clearTimeout(this._exitOpenTimer);
		clearTimeout(this._growthTimer);
		clearTimeout(this._heroStepTimer);
		(this._barTimers || []).forEach((t) => clearTimeout(t));
		this._barTimers = [];
		if (this.moreOpen) this.setScrollLock(false);
		this.closeMidiAudio();
		// 不在这里 closeAdapter：midiInput 是全局单例，适配器随 App 生命周期释放；
		// reLaunch 回首页时关掉适配器会把已连接的蓝牙 MIDI 键盘一起断开。
	},
	methods: {
		vibrate(ms = 10) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate)
					navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		setScrollLock(locked) {
			// App 端逻辑层没有 document，跳过（页面本身是固定布局）
			if (typeof document === "undefined") return;
			const value = locked ? "hidden" : "auto";
			document.body.style.overflow = value;
			["uni-page-body", "uni-page-wrapper"].forEach((sel) => {
				const el = document.querySelector(sel);
				if (el) el.style.overflow = value;
			});
		},
		// renderjs 在视图层量到的导航几何（[{x,w}×5]，x 已扣除高亮条基准偏移）。
		// App 端按窗口宽换算在不同机型上有偏差，实测值优先，解析值只做首帧兜底。
		onNavMetricsMeasured(rects) {
			if (!rects || !rects.length) return;
			this._navRects = rects;
			this.updateMainBar();
		},
		// 让 renderjs 量一次（幂等，量不到时保留解析兜底值）
		bumpNavMeasure() {
			this.navMeasureSeq = this.navMeasureSeq + 1;
		},
		// 解析兜底：五项在 89.72vw 的胶囊里等分（内衬 0.9347vw）
		getNavMetrics() {
			const rects = this._navRects;
			if (rects && rects.length > 1) {
				const itemW = rects[1].x - rects[0].x || rects[0].w;
				return { itemW, minX: rects[0].x, maxX: rects[rects.length - 1].x };
			}
			const count = this.navItems.length || 5;
			let w = 375;
			try {
				w = uni.getSystemInfoSync().windowWidth || 375;
			} catch (e) {}
			// 列表宽是 89.72vw（不是 100vw），内衬 0.9347vw×2 后五项等分：
			// 每项 (89.72 - 1.8694)/5 = 17.5701vw —— 实测 375 宽下 65.9px/项
			const itemW = (w * (89.72 - 1.8694)) / 100 / count;
			return { itemW, minX: 0, maxX: itemW * (count - 1) };
		},
		// 高亮泡位置：优先实测，没有实测值时按等分布局解析
		updateMainBar() {
			const rects = this._navRects;
			const m = this.getNavMetrics();
			if (rects && rects[this.activeNav]) {
				this.barW = rects[this.activeNav].w || m.itemW;
				this.barX = rects[this.activeNav].x;
			} else {
				this.barW = m.itemW;
				this.barX = m.minX + this.activeNav * m.itemW;
			}
		},
		// App 端布局是异步的：解析值先上屏，实测值随后校正
		scheduleBarMeasure() {
			// 存下 id：离开页面时统一清掉。原来是裸 setTimeout，
			// 页面卸载后这 5 个回调还会对已销毁的实例调 updateMainBar / bumpNavMeasure。
			(this._barTimers || []).forEach((t) => clearTimeout(t));
			this._barTimers = [0, 60, 180, 420, 900].map((delay) =>
				setTimeout(() => {
					this.updateMainBar();
					this.bumpNavMeasure();
				}, delay),
			);
		},
		// 点击导航：拖拽结束后短时间内吞掉合成 click，避免切两次
		onNavTap(index) {
			if (this._suppressNavClick) return;
			this.onNavClick(index);
		},
		// iOS 式拖拽：高亮胶囊跟手、跨项震动、边缘阻尼、松手吸附
		onNavDragStart(e) {
			if (this.moreOpen) return;
			const touch = e.touches && e.touches[0];
			const m = this.getNavMetrics();
			if (!touch || !m) return;
			this._navDragMetrics = m;
			this._dragStartX = touch.clientX;
			this._dragStartBarX = this.barX;
			this.navPreview = this.activeNav;
			this.navDragging = true;
			this.navDragMoved = false;
		},
		onNavDragMove(e) {
			if (!this.navDragging) return;
			const touch = e.touches && e.touches[0];
			const m = this._navDragMetrics;
			if (!touch || !m) return;
			const delta = touch.clientX - this._dragStartX;
			if (Math.abs(delta) > 3) this.navDragMoved = true;
			let x = this._dragStartBarX + delta;
			// 边缘阻尼：拖出两端只能移动一小段，像 iOS 的橡皮筋
			if (x < m.minX) x = m.minX - (m.minX - x) * 0.28;
			if (x > m.maxX) x = m.maxX + (x - m.maxX) * 0.28;
			this.barX = x;
			const index = Math.max(
				0,
				Math.min(
					this.navItems.length - 1,
					Math.round((x - m.minX) / m.itemW),
				),
			);
			if (index !== this.navPreview) {
				this.navPreview = index;
				this.vibrate(6);
			}
		},
		onNavDragEnd() {
			if (!this.navDragging) return;
			this.navDragging = false;
			this._navDragMetrics = null;
			// 纯点击交给 click 处理，避免重复震动/切页
			if (!this.navDragMoved) {
				this.$nextTick(() => this.updateMainBar());
				return;
			}
			const target = this.navPreview;
			this._suppressNavClick = true;
			clearTimeout(this._navSuppressTimer);
			this._navSuppressTimer = setTimeout(() => {
				this._suppressNavClick = false;
			}, 350);
			this.onNavClick(target);
			this.$nextTick(() => this.updateMainBar());
		},
		onResize() {
			clearTimeout(this._resizeTimer);
			this._resizeTimer = setTimeout(() => {
				this._navRects = null;
				this.updateMainBar();
				this.bumpNavMeasure();
			}, 100);
		},
		// ===== 共享元素过渡：顶栏头像/昵称 ↔ 我的页资料卡 =====
		// App 端逻辑层没有 DOM，坐标统一由视图层 renderjs（heroFx.measure）实测回传，
		// 逻辑层只负责按坐标驱动 style。原来是 typeof document === "undefined" 直接降级，
		// 所以真机上这段动画一直是被吞掉的。
		_heroStyle(rect, isName) {
			return isName
				? { left: rect.left + "px", top: rect.top + "px", fontSize: rect.fontSize + "px", opacity: 1 }
				: { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px", opacity: 1 };
		},
		runIdentityHero(direction) {
			clearTimeout(this._heroTimer);
			const token = ++this._heroToken;
			this._heroDone = false;
			const entering = direction === "in";

			if (entering) {
				// 进入：先回顶部，确保资料卡在视口内，避免滚到底部时用负坐标飞行
				try {
					uni.pageScrollTo({ scrollTop: 0, duration: 0 });
				} catch (e) {}
				try {
					if (typeof window !== "undefined" && window.scrollTo) window.scrollTo(0, 0);
				} catch (e) {}
			}

			// 等 page2 显示 + 视图层布局完成，再让 renderjs 量坐标
			this.$nextTick(() => {
				if (token !== this._heroToken) return;
				this.heroSeq += 1;
				this.heroCmd = { seq: this.heroSeq, dir: entering ? "in" : "out" };
				// 兜底：420ms 还没量到就硬切，别把顶栏/资料卡一直藏在透明里
				this._heroTimer = setTimeout(() => {
					if (token !== this._heroToken || this._heroDone) return;
					this._heroDone = true;
					this.finishIdentityHero(false);
				}, 420);
			});
		},
		// renderjs 实测回调：{ seq, dir, m }
		onHeroMeasure(payload) {
			if (!payload || payload.seq !== this.heroSeq) return;
			if (this._heroDone) return;
			this._heroDone = true;
			clearTimeout(this._heroTimer);
			const token = this._heroToken;
			const entering = payload.dir === "in";
			const m = payload.m;
			// 资料卡不在视口：跳过动画，顶栏保持显示，避免头像"消失"或负坐标乱飞
			if (!m || !m.headAvatar) return this.finishIdentityHero(false);

			// 离开「我的」时 page2 已经隐藏，量不到卡片就用进入时缓存的坐标，动画不至于丢
			const cardAvatar = m.cardAvatar || (this._heroCache || {}).cardAvatar;
			const cardName = m.cardName || (this._heroCache || {}).cardName;
			if (!cardAvatar || !cardName) return this.finishIdentityHero(false);
			// 进入成功后缓存卡片坐标，供下次离开时兜底
			this._heroCache = { cardAvatar, cardName };

			const from = entering ? m.headAvatar : cardAvatar;
			const fromName = entering ? m.headName : cardName;
			const to = entering ? cardAvatar : m.headAvatar;
			const toName = entering ? cardName : m.headName;

			this.cardIdentityHidden = true;
			this.headIdentityHidden = true;
			this.heroAvatarStyle = this._heroStyle(from, false);
			this.heroNameStyle = this._heroStyle(fromName, true);
			this.heroFlying = true;
			// 起始帧必须先真正上屏，再改终点坐标；App 端要过一次渲染，
			// 同一帧内改两次会直接落到终点，动画就又被吞了
			this.$nextTick(() => {
				clearTimeout(this._heroStepTimer);
				this._heroStepTimer = setTimeout(() => {
					if (token !== this._heroToken) return;
					this.heroAvatarStyle = this._heroStyle(to, false);
					this.heroNameStyle = this._heroStyle(toName, true);
				}, 40);
			});
			this._heroTimer = setTimeout(() => this.finishIdentityHero(entering), 620);
		},
		// 动画收尾：显示目标处元素，顶栏在「我的」页保持隐藏以消除重复
		finishIdentityHero(atMine) {
			clearTimeout(this._heroTimer);
			this.heroFlying = false;
			this.cardIdentityHidden = false;
			this.headIdentityHidden = !!atMine;
		},
		// 底部导航：前四项切页，「更多」打开弹层
		// viaSwipe=true 表示滑动手势切页：头像不飞、不强制回顶，直接落终态
		onNavClick(index, viaSwipe) {
			if (index === this.navItems.length - 1) {
				this.toggleMoreCard();
				return;
			}
			if (this.moreOpen) this.toggleMoreCard();
			this.vibrate();
			this._navViaSwipe = !!viaSwipe;
			this.activeNav = index;
			this.currentPage = this.navItems[index].page;
			// 点进「我的」页时，先同步最新经验/等级，再让经验条从 0 先慢后快滑到目标
			if (this.navItems[index].page === 1) {
				this.refreshExpProfile();
				this.animateGrowth();
			}
		},
		// 经验条动效：先瞬间归零（无过渡），下一帧恢复过渡并滑向目标；
		// 曲线 cubic-bezier(0.3,0,0.42,1.18)：起步慢 → 加速冲 → 末端轻微过冲回弹，丝滑有活力
		animateGrowth() {
			this.growthAnimOn = false;
			this.growthShown = 0;
			this.$nextTick(() => {
				clearTimeout(this._growthTimer);
				this._growthTimer = setTimeout(() => {
					this.growthAnimOn = true;
					this.growthShown = this.growthPercent;
				}, 40);
			});
		},
		toggleMoreCard() {
			this.vibrate();
			if (this.moreOpen) {
				this.moreOpen = false;
				this.activeNav = this.savedNav;
				this.setScrollLock(false);
				try {
					if (typeof document !== "undefined") {
						document.removeEventListener(
							"touchmove",
							this.preventBackgroundScroll,
						);
						document.removeEventListener("click", this.onOutsideClick);
					}
				} catch (e) {}
			} else {
				this.savedNav = this.activeNav;
				this.moreOpen = true;
				this.activeNav = this.navItems.length - 1;
				this.setScrollLock(true);
				// App 端无 document：弹层是浮层组件，点击遮罩即关闭，无需外部点击监听
				try {
					if (typeof document !== "undefined") {
						document.addEventListener(
							"touchmove",
							this.preventBackgroundScroll,
							{ passive: false },
						);
						// 延迟注册，避免把"打开"这一次点击当成外部点击
						setTimeout(() => {
							if (this.moreOpen)
								document.addEventListener("click", this.onOutsideClick);
						}, 0);
					}
				} catch (e) {}
			}
		},
		preventBackgroundScroll(event) {
			if (typeof document === "undefined") return;
			const card = document.querySelector(".moreCard");
			if (card && !card.contains(event.target)) event.preventDefault();
		},
		onOutsideClick(event) {
			if (!this.moreOpen || typeof document === "undefined") return;
			const card = document.querySelector(".moreCard");
			if (card && !card.contains(event.target)) this.toggleMoreCard();
		},
		toggleSideBar() {
			this.vibrate();
			this.sideBarOpen = !this.sideBarOpen;
			this.setScrollLock(this.sideBarOpen);
		},
		// ===== 侧边栏往左滑回 =====
		// 打开后向左滑收起侧边栏；遮罩与侧边栏本体都接。
		// 判定与页面滑动同一套（见 onSwipeEnd）：松手时按总位移判断，
		// 浏览器接管纵向滚动会发 touchcancel，这里直接复位。
		// 滑动结束后可能补发 click，用 _sideCloseSwipeAt 让遮罩和条目点击让路 400ms。
		onSideCloseSwipeStart(e) {
			if (!this.sideBarOpen) return;
			const t = e && e.touches && e.touches[0];
			if (!t) return;
			this._sideCloseStartX = t.clientX;
			this._sideCloseStartY = t.clientY;
			this._sideCloseT0 = Date.now();
			this._sideCloseTracking = true;
		},
		onSideCloseSwipeCancel() {
			this._sideCloseTracking = false;
		},
		onSideCloseSwipeEnd(e) {
			if (!this._sideCloseTracking) return;
			this._sideCloseTracking = false;
			const t =
				e && ((e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]));
			if (!t) return;
			const dx = t.clientX - this._sideCloseStartX;
			const dy = t.clientY - this._sideCloseStartY;
			const adx = Math.abs(dx);
			if (dx > -16 || adx <= Math.abs(dy)) return;
			const dt = Math.max(1, Date.now() - this._sideCloseT0);
			if (adx < 36 && adx / dt < 0.2) return;
			if (!this.sideBarOpen) return;
			this._sideCloseSwipeAt = Date.now();
			this.toggleSideBar();
		},
		onSideOverlayTap() {
			// 左滑收起时遮罩上残留的 click 不能把侧边栏又切回来
			if (Date.now() - (this._sideCloseSwipeAt || 0) < 400) return;
			this.toggleSideBar();
		},
		// 侧边栏退出按钮：先收起侧边栏，再弹确认框，避免两层浮层叠在一起
		openExitConfirm() {
			// 左滑收起时条目上残留的 click 让路
			if (Date.now() - (this._sideCloseSwipeAt || 0) < 400) return;
			// click 与 touchend 可能先后触发，这里做一次去重
			const now = Date.now();
			if (now - (this._exitTapTime || 0) < 400) return;
			this._exitTapTime = now;
			if (this.exitConfirmOpen) return;

			this.vibrate();
			this.sideBarOpen = false;
			clearTimeout(this._exitOpenTimer);
			this._exitOpenTimer = setTimeout(() => {
				this.exitConfirmOpen = true;
				this.setScrollLock(true);
			}, 160);
		},
		cancelExit() {
			this.exitConfirmOpen = false;
			this.setScrollLock(false);
		},
		confirmExit() {
			this.exitConfirmOpen = false;
			this.setScrollLock(false);
			this.vibrate(20);

			// #ifdef APP-PLUS
			if (typeof plus !== "undefined" && plus.runtime) {
				plus.runtime.quit();
				return;
			}
			// #endif

			// #ifdef H5
			// 浏览器只允许脚本关闭自己打开的窗口，关不掉时显示已退出画面
			try {
				window.close();
			} catch (e) {}
			setTimeout(() => {
				if (!window.closed) this.showExitScreen();
			}, 320);
			return;
			// #endif

			// #ifdef MP-WEIXIN
			if (typeof wx !== "undefined" && wx.exitMiniProgram) {
				wx.exitMiniProgram({ fail: () => this.showExitScreen() });
				return;
			}
			// #endif

			this.showExitScreen();
		},
		showExitScreen() {
			this.exited = true;
			this.setScrollLock(true);
		},
		enterAgain() {
			this.exited = false;
			this.setScrollLock(false);
			// #ifdef H5
			window.location.reload();
			// #endif
			// #ifndef H5
			uni.reLaunch({ url: "/pages/index/index" });
			// #endif
		},
		// 左右滑动切换页面（Vue 事件绑定）
		// 真机（App 逻辑层）没有 performance / window，计时一律用 Date.now()。
		// 判定只放在 touchend：
		// - 纵向滚动交给浏览器（.pages-container 已设 touch-action: pan-y），
		//   浏览器真的接管滚动会发 touchcancel，这里直接复位；
		// - 不在 touchmove 里提前锁方向：真机拇指起手常带纵向弧线，
		//   提前锁成纵向会把后面的横向位移全丢掉（之前"很难触发"的主因之一）；
		// - 松手时横向占优（|dx| > |dy|），且拖够 36px 或快速轻扫（≥16px 且 ≥0.2px/ms）即触发。
		onSwipeStart(e) {
			// App 端合成事件没有 closest，按 moreOpen 状态即可（弹层开着不切页）
			if (this.moreOpen || this.sideBarOpen) return;
			const t = e && e.touches && e.touches[0];
			if (!t) return;
			if (e.target && e.target.closest && e.target.closest(".moreCard")) return;
			// 滑动安全区：常用工具/推荐卡片内滑动不触发切页（H5 兜底，App 端由模板 .stop 拦截）
			if (e.target && e.target.closest && e.target.closest(".swipe-safe")) return;
			this.startX = t.clientX;
			this.startY = t.clientY;
			this._swipeT0 = Date.now();
			this.swipeTracking = true;
		},
		onSwipeCancel() {
			this.swipeTracking = false;
		},
		onSwipeEnd(e) {
			if (!this.swipeTracking) return;
			this.swipeTracking = false;
			const t =
				e && ((e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]));
			if (!t) return;
			const dx = t.clientX - this.startX;
			const dy = t.clientY - this.startY;
			const adx = Math.abs(dx);
			if (adx < 16 || adx <= Math.abs(dy)) return;
			const dt = Math.max(1, Date.now() - this._swipeT0);
			if (adx < 36 && adx / dt < 0.2) return;
			if (this.moreOpen) return;

			// 首页往右滑：滑出侧边栏（首页没有上一页可切）
			if (dx > 0 && this.activeNav === 0) {
				if (
					!this.sideBarOpen &&
					!this.exitConfirmOpen &&
					!this.exited &&
					!this.avatarSheetOpen
				) {
					this.toggleSideBar();
				}
				return;
			}

			// 注意：App 逻辑层没有 performance，这里之前用 performance.now() 直接抛异常，
			// 导致除首页右滑外的分支全部静默失效（只能划出侧边栏、划不了其他页面）
			if (Date.now() - this.lastSwitchTime < 450) return;

			const current = this.activeNav;
			// 末项「更多」是弹层而非页面，滑动切页时不计入
			const lastIndex = this.navItems.length - 2;
			let next = -1;
			if (dx < 0 && current < lastIndex) {
				next = current + 1;
			} else if (dx > 0 && current > 0) {
				next = current - 1;
			}
			if (next === -1) return;

			this.lastSwitchTime = Date.now();
			this.onNavClick(next, true);
		},
		// ===== 蓝牙 MIDI（真实扫描 / 连接 / 断开 / 实时发声） =====
		initMidiBridge() {
			// 幂等：每次回到首页都重设回调（onHide 时会让出给练习页），
			// 并用全局状态恢复设备名/UUID——可能在练习页连过或断开过。
			midiInput.onEvent = (e) => this.onMidiEvent(e);
			midiInput.onState = (s) => this.onMidiState(s);
			this._midiBound = true;
			this.onMidiState(midiInput.getStatus());
		},
		unbindMidiBridge() {
			if (!this._midiBound) return;
			midiInput.onEvent = null;
			midiInput.onState = null;
			this._midiBound = false;
		},
		initMidiSound() {
			if (this._midiSoundReady) return;
			this._midiSoundReady = true;
			let base = "";
			try {
				if (
					typeof plus !== "undefined" &&
					plus.io &&
					plus.io.convertLocalFileSystemURL
				) {
					base = plus.io.convertLocalFileSystemURL("_www/static/audio/piano/");
				}
			} catch (e) {}
			this.sendSound({ action: "init", base });
			if (base && !this._samplesSending) {
				this._samplesSending = true;
				(async () => {
					for (const name of SAMPLE_NAMES) {
						try {
							const b64 = await readSampleB64(name);
							if (b64) this.sendSound({ action: "sample", name, b64 });
						} catch (e) {}
					}
					this._samplesSending = false;
				})();
			}
		},
		sendSound(cmd) {
			this.midiSoundCmd = Object.assign(
				{ seq: (this._sndSeq = (this._sndSeq || 0) + 1) },
				cmd,
			);
		},
		closeMidiAudio() {
			this.sendSound({ action: "close" });
		},
		onMidiState(state) {
			if (!state) return;
			if (state.error) {
				uni.showToast({ title: state.error, icon: "none" });
			}
			if (state.connected) {
				this.midi.connected = true;
				this.midi.name = state.name || "MIDI 设备";
				// 设备管理页连上后回到首页即可直接弹奏发声
				this.initMidiSound();
			} else {
				this.midi.connected = false;
				this.midi.name = "";
				this.midi.lastNote = "";
			}
		},
		onMidiEvent(e) {
			if (!e) return;
			if (e.type === "noteon") {
				this._lastMidi = e.note;
				this.midi.lastNote = midiNoteName(e.note);
				const volume = Math.max(0.15, Math.min(1, (e.velocity || 96) / 127));
				this.sendSound({
					action: "play",
					midi: e.note,
					freq: midiToFreq(e.note),
					volume,
				});
			} else if (e.type === "noteoff") {
				this.sendSound({ action: "release", midi: e.note });
			}
		},
		openMidiManager() {
			this.vibrate();
			this.initMidiSound();
			uni.navigateTo({ url: "/pages/midi/devices" });
		},
		openMidiDebug() {
			if (!this.midi.connected) {
				uni.showToast({ title: "请先连接 MIDI 设备", icon: "none" });
				return;
			}
			this.vibrate();
			uni.navigateTo({ url: "/pages/midi/debug" });
		},
		disconnectMidi() {
			this.vibrate();
			if (this._lastMidi != null) {
				this.sendSound({ action: "release", midi: this._lastMidi });
				this._lastMidi = null;
			}
			midiInput.disconnect();
			this.midi.connected = false;
			this.midi.name = "";
			this.midi.lastNote = "";
			uni.showToast({ title: "已断开 MIDI 设备", icon: "none" });
		},
		// ===== 其他页面交互 =====
		openTool(name) {
			// 左滑收起侧边栏时条目上残留的 click 让路
			if (Date.now() - (this._sideCloseSwipeAt || 0) < 400) return;
			this.vibrate();
			const pages = {
				基本乐理: "/pages/theory/theory",
				节拍器: "/pages/metronome/metronome",
				节奏训练: "/pages/rhythm/rhythm",
				音符字典: "/pages/note-dict/note-dict",
				音程计算器: "/pages/interval-calc/interval-calc",
				空白五线谱: "/pages/staff-paper/staff-paper",
				存储: "/pages/storage/storage",
				关于: "/pages/about/about",
				账号与安全: "/pages/account/account",
				设置: "/pages/settings/settings",
				开发者模式: "/pages/dev-mode/dev-mode",
			};
			const url = pages[name];
			if (!url) {
				uni.showToast({ title: name + " · 开发中", icon: "none" });
				return;
			}
			// 真机上同一次点击可能由 click 与 touchend 先后触发，二次 navigateTo 必然失败并弹
			//「打开失败，请重新运行项目」。这里统一加一道跳转锁，600ms 内只走一次。
			const now = Date.now();
			if (now - (this._navAt || 0) < 600) return;
			this._navAt = now;
			// 先把抽屉收掉，从子页面返回时才是干净的首页
			if (this.sideBarOpen) {
				this.sideBarOpen = false;
				this.setScrollLock(false);
			}
			uni.navigateTo({
				url,
				fail: () => {
					this._navAt = 0;
					uni.showToast({ title: "打开失败，请重试", icon: "none" });
				},
			});
		},
		openCourse(name) {
			uni.showToast({ title: name + "课程 · 开发中", icon: "none" });
		},
		// 顶栏右上角私信图标：打开消息列表（与 openTool 同样的 600ms 跳转锁，防连点重复跳转）
		openMessages() {
			this.vibrate();
			const now = Date.now();
			if (now - (this._navAt || 0) < 600) return;
			this._navAt = now;
			uni.navigateTo({
				url: "/pages/messages/messages",
				fail: () => {
					this._navAt = 0;
					uni.showToast({ title: "打开失败，请重试", icon: "none" });
				},
			});
		},
		// 同步经验 / 等级到资料卡与顶栏（真实进度：当前等级内经验 / 本级所需经验）
		refreshExpProfile(syncBar) {
			try {
				const exp = getExpSummary();
				this.profile = Object.assign({}, this.profile, {
					title: exp.title,
					growth: exp.inLevel,
					maxGrowth: exp.need,
					level: exp.level,
				});
				// 已经停在「我的」页时（如回到前台补发了打卡经验），进度条直接跟上最新进度；
				// 刚点进「我的」页时交给 animateGrowth 播进场动画，这里不抢
				if (syncBar && this.currentPage === 1) {
					this.growthShown = this.growthPercent;
				}
			} catch (e) {}
		},
		formatDate(date) {
			const month = String(date.getMonth() + 1).padStart(2, "0");
			const day = String(date.getDate()).padStart(2, "0");
			return `${date.getFullYear()}-${month}-${day}`;
		},
		loadStudyDates() {
			try {
				const raw = uni.getStorageSync("mb_study_dates");
				this.studyDates = Array.isArray(raw) ? raw : [];
			} catch (e) {
				this.studyDates = [];
			}
		},
		onMineAction(name) {
			// 左滑收起侧边栏时条目上残留的 click 让路
			if (Date.now() - (this._sideCloseSwipeAt || 0) < 400) return;
			this.vibrate();
			// 侧边栏「使用文档」直接打开本地使用文档页
			if (name === "使用文档") {
				this.sideBarOpen = false;
				this.setScrollLock(false);
				uni.navigateTo({
					url: "/pages/doc/doc?type=guide",
					fail: () => uni.showToast({ title: "打开失败，请重试", icon: "none" }),
				});
				return;
			}
			uni.showToast({ title: name + " · 开发中", icon: "none" });
		},
		onMoreAction(name) {
			if (this.moreOpen) this.toggleMoreCard();
			uni.showToast({ title: name + " · 开发中", icon: "none" });
		},
		// 读取本地累计的练习数据（单音练习页写入）
		loadPracticeStats() {
			try {
				const raw = uni.getStorageSync("mb_practice_stats");
				if (raw && typeof raw === "object") {
					this.practiceStats = {
						total: Number(raw.total) || 0,
						correct: Number(raw.correct) || 0,
						sessions: Number(raw.sessions) || 0,
					};
					this.totalCount = this.practiceStats.total;
				}
			} catch (e) {
				this.practiceStats = { total: 0, correct: 0, sessions: 0 };
			}
		},
		startSinglePractice() {
			this.vibrate();
			uni.navigateTo({
				url: "/pages/note-groups/note-groups",
				fail: () => {
					uni.showToast({
						title: "跳转失败，请重新运行项目",
						icon: "none",
					});
				},
			});
		},
		// 练习卡片上的设置按钮
		openPracticeSettings(name) {
			this.vibrate();
			if (name === "单音练习") {
				uni.navigateTo({
					url: "/pages/single-config/single-config",
					fail: () => {
						uni.showToast({ title: "跳转失败", icon: "none" });
					},
				});
				return;
			}
			uni.showToast({ title: name + "设置 · 开发中", icon: "none" });
		},
		openPractice(name) {
			this.vibrate();
			if (name === "单音练习") {
				this.startSinglePractice();
				return;
			}
			if (name === "听音训练") {
				uni.navigateTo({
					url: "/pages/listen-config/listen-config",
					fail: () => {
						uni.showToast({ title: "跳转失败", icon: "none" });
					},
				});
				return;
			}
			// 错题本 / 自定义练习已经是独立页面，直接进
			const pages = {
				错题本: "/pages/wrong-book/wrong-book",
				自定义练习: "/pages/custom-practice/custom-practice",
			};
			const url = pages[name];
			if (url) {
				uni.navigateTo({
					url,
					fail: () => {
						uni.showToast({ title: "跳转失败，请重新运行项目", icon: "none" });
					},
				});
				return;
			}
			uni.showToast({ title: name + " · 开发中", icon: "none" });
		},
		refreshWrongCount() {
			try {
				this.wrongCount = loadWrongNotes().length;
			} catch (e) {
				this.wrongCount = 0;
			}
		},
		// ===== 更换头像：默认头像 / 拍照 / 相册 =====
		openAvatarSheet() {
			this.vibrate();
			this.avatarSheetMode = "menu";
			this.avatarSheetOpen = true;
			this.setScrollLock(true);
		},
		closeAvatarSheet() {
			if (!this.avatarSheetOpen) return;
			this.avatarSheetOpen = false;
			this.setScrollLock(false);
		},
		// ===== 经验记录弹层：点资料卡经验条查看获得记录 =====
		openExpLog() {
			this.vibrate();
			try {
				this.expLogList = getExpLog(60);
				this.expLogTotal = getExpSummary().total;
			} catch (e) {
				this.expLogList = [];
			}
			this.expLogOpen = true;
			this.setScrollLock(true);
		},
		closeExpLog() {
			if (!this.expLogOpen) return;
			this.expLogOpen = false;
			this.setScrollLock(false);
		},
		formatExpLogTime(t) {
			const stamp = Number(t) || 0;
			if (stamp <= 0) return "";
			const d = new Date(stamp);
			if (isNaN(d.getTime())) return "";
			const now = new Date();
			const pad = (n) => (n < 10 ? "0" + n : "" + n);
			const hm = pad(d.getHours()) + ":" + pad(d.getMinutes());
			const dayStart = new Date(
				now.getFullYear(),
				now.getMonth(),
				now.getDate(),
			).getTime();
			const thatDay = new Date(
				d.getFullYear(),
				d.getMonth(),
				d.getDate(),
			).getTime();
			const diff = Math.round((dayStart - thatDay) / 86400000);
			if (diff === 0) return "今天 " + hm;
			if (diff === 1) return "昨天 " + hm;
			if (d.getFullYear() === now.getFullYear()) {
				return d.getMonth() + 1 + "月" + d.getDate() + "日 " + hm;
			}
			return (
				d.getFullYear() +
				"年" +
				(d.getMonth() + 1) +
				"月" +
				d.getDate() +
				"日"
			);
		},
		showPresetGrid() {
			this.vibrate(8);
			this.avatarSheetMode = "preset";
		},
		isPresetActive(name) {
			return (
				this.avatarKind === "preset" &&
				this.avatarSrc.indexOf(`/static/${name}.png`) !== -1
			);
		},
		pickPreset(name) {
			this.vibrate(12);
			this.saveAvatar({ kind: "preset", src: `/static/${name}.png` });
		},
		pickFromCamera() {
			this.pickImage("camera");
		},
		pickFromAlbum() {
			this.pickImage("album");
		},
		pickImage(source) {
			this.vibrate();
			uni.chooseImage({
				count: 1,
				sizeType: ["compressed"],
				sourceType: [source],
				success: (res) => {
					const temp = res && res.tempFilePaths && res.tempFilePaths[0];
					if (temp) this.persistImage(temp);
				},
				// 用户自己取消也会走到 fail，这里静默即可
				fail: () => {},
			});
		},
		persistImage(temp) {
			const finish = (src) => this.saveAvatar({ kind: "custom", src });
			// App/小程序有永久目录，落盘后重进 App 还在；
			// H5 没有 saveFile，只能用临时路径（刷新页面会回到默认头像）
			if (typeof uni.saveFile === "function") {
				uni.saveFile({
					tempFilePath: temp,
					success: (res) => finish((res && res.savedFilePath) || temp),
					fail: () => finish(temp),
				});
			} else {
				finish(temp);
			}
		},
		saveAvatar(next) {
			this.avatarKind = next.kind;
			this.avatarSrc =
				next.kind === "custom" ? normalizeAvatarSrc(next.src) : next.src;
			try {
				uni.setStorageSync(AVATAR_KEY, next);
			} catch (e) {}
			this.closeAvatarSheet();
		},
		// 自定义头像文件被删/读不到时退回默认头像，避免出现空白圆
		onAvatarError() {
			if (this.avatarKind !== "custom") return;
			const fallback = { kind: "preset", src: `/static/${DEFAULT_AVATAR}.png` };
			this.avatarKind = fallback.kind;
			this.avatarSrc = fallback.src;
			try {
				uni.setStorageSync(AVATAR_KEY, fallback);
			} catch (e) {}
		},
	},
};
