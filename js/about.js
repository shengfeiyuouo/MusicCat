// 关于页（侧边栏「关于」进入）：复刻参考布局，文案用乐理猫自己的信息。
// 结构：顶栏 → App 标识 → 核准号卡 → 功能列表卡 → 联系邮箱卡 → 版权。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,
			appName: "乐理猫 MusicCat",
			appTrademark: "™",
			versionLine: "1.0.0 (100) Release",
			// 备案/核准信息属于上线合规内容，未取得前用占位，不编造真实号码
			approvalLabel: "App 核准号",
			approvalValue: "暂无 · 上线前补充",
			// 功能列表：icon 对应 app-svgs 的 ab_link / ab_chev
			links: [
				{ label: "制作人员", icon: "ab_chev", action: "authors" },
				{ label: "软件使用条款", icon: "ab_link", action: "terms" },
				{ label: "隐私协议", icon: "ab_link", action: "privacy" },
				{ label: "开放源代码许可", icon: "ab_link", action: "license" },
				{ label: "更新文档", icon: "ab_link", action: "changelog" },
			],
			supportEmail: "3510282411@QQ.com",
		};
	},
	computed: {
		hasApproval() {
			return !!this.approvalValue && !/暂无/.test(this.approvalValue);
		},
	},
	methods: {
		onApproval() {
			this.vibrate();
			uni.showToast({
				title: this.hasApproval ? this.approvalValue : "核准信息待上线补充",
				icon: "none",
			});
		},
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
				fail: () => uni.reLaunch({ url: "/pages/index/index" }),
			});
		},
		// 更新文档：内置 web-view 打开本地 HTML；其余条目暂未接入
		onLink(item) {
			this.vibrate();
			if (item.action === "changelog") {
				uni.navigateTo({
					url: "/pages/doc/doc?type=update",
					fail: () => uni.showToast({ title: "打开失败，请重试", icon: "none" }),
				});
				return;
			}
			const titles = {
				authors: "制作人员",
				terms: "软件使用条款",
				privacy: "隐私协议",
				license: "开放源代码许可",
			};
			uni.showToast({
				title: (titles[item.action] || item.label) + " · 即将上线",
				icon: "none",
			});
		},
		copyEmail() {
			this.vibrate();
			uni.setClipboardData({
				data: this.supportEmail,
				success: () =>
					uni.showToast({ title: "邮箱已复制", icon: "none" }),
				fail: () =>
					uni.showToast({ title: this.supportEmail, icon: "none" }),
			});
		},
	},
};
