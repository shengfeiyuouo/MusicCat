// 练习结果：正确率圆环 + 星级 + 练习详情 + 错题集 + 本机排行榜
// 没有服务端账号体系，榜单用本机最近 20 次的成绩按用时排序（标为"本机"）。
import { themeMixin } from "./theme.js";
import {
	loadResult,
	loadRecords,
	saveReviewNotes,
	formatDate,
} from "./practice-config.js";
import APP_SVGS from "./app-svgs.js";

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			result: null,
			svgs: APP_SVGS,
			records: [],
		};
	},
	computed: {
		hasResult() {
			return !!this.result;
		},
		accuracy() {
			return this.result ? Math.round(Number(this.result.accuracy) || 0) : 0;
		},
		stars() {
			return this.result ? Math.max(1, Math.min(5, Number(this.result.stars) || 1)) : 0;
		},
		starList() {
			const list = [];
			for (let i = 1; i <= 5; i++) list.push(i <= this.stars);
			return list;
		},
		// 圆环 svg 字符串：原来模板里带 :stroke-dasharray 绑定，App 端模板 svg 会被丢，
		// 改成按当前正确率拼字符串再 v-html 注入
		ringSvg() {
			// App 端 v-html 注入的 SVG：class 不保证命中，内联 style 里的 var() 也可能不解析，
			// 所以 fill/stroke 全部写具体色值（按主题选），否则会黑圆或整圈消失。
			const dark = !!this.themeDark;
			// ringTone 是 computed（返回字符串），不是方法，不能 this.ringTone() 调用 —— 会抛
			// TypeError 让整个 computed 求值失败、v-html 注入空，圆环和中心文字一起消失。
			const acc = this.accuracy;
			const tone = acc >= 90 ? "great" : acc >= 70 ? "good" : "bad";
			const track = dark ? "#3d4230" : "#c9d6b4";
			const fill =
				tone === "good"
					? "#d2a24a"
					: tone === "bad"
						? dark
							? "#c97b70"
							: "#b45b52"
						: dark
							? "#8fb36a"
							: "#7ba05b";
			return (
				`<svg class="pr-ring-svg" width="100%" height="100%" style="width:100%;height:100%;display:block" viewBox="0 0 100 100">` +
				`<circle cx="50" cy="50" r="44" style="fill:none;stroke:${track};stroke-width:7"/>` +
				`<circle cx="50" cy="50" r="44" style="fill:none;stroke:${fill};stroke-width:7;stroke-linecap:round;stroke-dasharray:${this.ringDash}" transform="rotate(-90 50 50)"/>` +
				`</svg>`
			);
		},
		ringDash() {
			const circumference = 2 * Math.PI * 44;
			return `${(this.accuracy / 100) * circumference} ${circumference}`;
		},
		ringTone() {
			if (this.accuracy >= 90) return "great";
			if (this.accuracy >= 70) return "good";
			return "bad";
		},
		timeText() {
			// 计时器按整秒累加，页面上直接显示秒数（素材里的"用时(秒)"）
			return this.result ? String(Math.max(0, Number(this.result.elapsed) || 0)) : "0";
		},
		points() {
			return this.result ? Number(this.result.points) || 0 : 0;
		},
		wrongCount() {
			return this.result ? Number(this.result.wrong) || 0 : 0;
		},
		mistakes() {
			return this.result && Array.isArray(this.result.mistakes) ? this.result.mistakes : [];
		},
		mistakePreview() {
			return this.mistakes.slice(0, 3);
		},
		// 本次在本机成绩里的名次（按用时升序）
		myRank() {
			const stamp = this.result ? this.result.timestamp : 0;
			const i = this.records.findIndex((r) => r.date === stamp);
			return i < 0 ? 0 : i + 1;
		},
		topRecords() {
			const stamp = this.result ? this.result.timestamp : 0;
			return this.records.slice(0, 5).map((r, i) => ({
				...r,
				rank: i + 1,
				mine: r.date === stamp,
				timeText: String(Math.max(0, Number(r.time) || 0)),
				dateText: formatDate(r.date),
			}));
		},
		shareText() {
			if (!this.result) return "";
			return `【乐理猫】${this.result.title}：正确率 ${this.accuracy}%，${this.result.correct}/${this.result.total} 题，用时 ${this.timeText} 秒，获得 ${this.points} 积分。`;
		},
	},
	onLoad() {
		this.result = loadResult();
		this.records = loadRecords();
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
			uni.navigateBack({
				fail: () => {
					uni.reLaunch({ url: "/pages/index/index" });
				},
			});
		},
		retry() {
			this.vibrate(10);
			const url =
				(this.result && this.result.retryUrl) || "/pages/note-practice/note-practice";
			uni.redirectTo({
				url,
				fail: () => {
					uni.navigateTo({ url });
				},
			});
		},
		// 错题集 → 错题本，并把本次错过的音预先勾上
		reviewMistakes() {
			this.vibrate();
			const keys = this.mistakes.map((m) => m.noteKey).filter(Boolean);
			saveReviewNotes(keys);
			uni.navigateTo({
				url: "/pages/wrong-book/wrong-book?review=1",
				fail: () => {
					uni.showToast({ title: "打开错题本失败", icon: "none" });
				},
			});
		},
		share() {
			this.vibrate();
			const data = this.shareText;
			uni.setClipboardData({
				data,
				success: () => {
					uni.showToast({ title: "成绩已复制，去分享吧", icon: "none" });
				},
				fail: () => {
					uni.showToast({ title: data, icon: "none", duration: 3000 });
				},
			});
		},
	},
};
