// 设置子页（通知与提醒 / 音频输出 / 判定与校准）共用逻辑。
// 三个子页结构一致：返回 + 标题 + 卡片里的若干字段行，字段值统一存在 app-settings.js。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import {
	loadAppSettings,
	patchAppSettings,
	BUFFER_OPTIONS,
	JUDGE_OPTIONS,
	DEFAULT_SETTINGS,
} from "./app-settings.js";

/**
 * @param {object} extra 额外数据，例如 { title: "通知与提醒" }
 */
export function subPageOptions(extra) {
	return {
		mixins: [themeMixin],
		data() {
			return Object.assign(
				{
					svgs: APP_SVGS,
					s: loadAppSettings(),
					bufferOptions: BUFFER_OPTIONS,
					judgeOptions: JUDGE_OPTIONS,
				},
				extra || {},
			);
		},
		computed: {
			// 滑块 / 分段高亮用的主题主色（uni 组件只吃具体色值，不吃 CSS 变量）
			accent() {
				if (this.themeMode === 2) return "#f26d21";
				if (this.themeMode === 1) return "#8fb36a";
				return "#7ba05b";
			},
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
			setField(key, value) {
				this.vibrate(6);
				this.s = patchAppSettings({ [key]: value });
			},
			toggleField(key) {
				this.vibrate();
				this.setField(key, !this.s[key]);
			},
			onTime(key, e) {
				const v = e && e.detail && e.detail.value;
				if (v) this.setField(key, v);
			},
			// 松手落盘
			onSlide(key, e) {
				const v = e && e.detail && e.detail.value;
				if (v === undefined || v === null) return;
				this.setField(key, Number(v));
			},
			// 拖动中只改内存里的值（跟手），不落盘
			onSlideLive(key, e) {
				const v = e && e.detail && e.detail.value;
				if (v === undefined || v === null) return;
				this.s = Object.assign({}, this.s, { [key]: Number(v) });
			},
			/** 把给定字段恢复默认值 */
			resetFields(keys) {
				this.vibrate();
				const patch = {};
				keys.forEach((k) => {
					patch[k] = DEFAULT_SETTINGS[k];
				});
				this.s = patchAppSettings(patch);
				uni.showToast({ title: "已恢复默认", icon: "none" });
			},
		},
	};
}
