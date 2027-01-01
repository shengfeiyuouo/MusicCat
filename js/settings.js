// 设置页（侧边栏「设置」进入）：仿参考截图的全局设置布局。
// 结构：返回 + 标题「设置」→ 分组小标题 → 若干圆角卡片行（圆形图标 + 标题 + 说明）。
// 「通知与提醒 / 音频输出 / 判定与校准」三项各是独立子页，点进去再调；
// 其余条目仍是占位，点击提示开发中。配色跟随 app 主题（日间 / 深夜 / 奶牛猫）。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,
			groups: [
				{
					key: "general",
					label: "通用设置",
					items: [
						{
							key: "pref",
							label: "偏好设置",
							desc: "主题、通知、界面和常规设置",
							icon: "sg_pref",
							tone: "blue",
						},
						{
							key: "notify",
							label: "通知与提醒",
							desc: "练习提醒、打卡提醒与免打扰时段",
							icon: "sg_bell",
							tone: "blue",
							url: "/pages/settings/notify",
						},
						{
							key: "launch",
							label: "启动与首页",
							desc: "启动页、默认打开的页面与首页模块排序",
							icon: "sg_home",
							tone: "blue",
						},
						{
							key: "ext",
							label: "扩展管理",
							desc: "管理音色包、皮肤与技能等扩展",
							icon: "sg_ext",
							tone: "blue",
						},
					],
				},
				{
					key: "audio",
					label: "练习与音频",
					items: [
						{
							key: "output",
							label: "音频输出",
							desc: "输出设备、缓冲大小与延迟校准",
							icon: "sg_audio",
							tone: "purple",
							url: "/pages/settings/audio",
						},
						{
							key: "calib",
							label: "判定与校准",
							desc: "触控延迟、判定偏移与灵敏度",
							icon: "sg_calib",
							tone: "purple",
							url: "/pages/settings/calib",
						},
					],
				},
			],
		};
	},
	methods: {
		vibrate(ms = 8) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		goBack() {
			this.vibrate();
			uni.navigateBack({
				fail: () => uni.reLaunch({ url: "/pages/index/index" }),
			});
		},
		// 有子页的条目：跳转；其余：占位提示
		onItem(item) {
			this.vibrate();
			if (!item.url) {
				uni.showToast({ title: item.label + " · 开发中", icon: "none" });
				return;
			}
			uni.navigateTo({ url: item.url });
		},
	},
};
