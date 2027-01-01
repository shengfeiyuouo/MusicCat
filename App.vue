<script>
	import { maybeRemind } from "./js/app-settings.js";
	import { midiInput } from "./js/midi.js";
	import { rewardLogin, tickUsage } from "./js/exp.js";

	export default {
		onLaunch: function() {
			// 发布版不留生命周期日志：App 端日志会进系统日志并拖慢冷启动
		},
		onShow: function() {
			// 每日登录打卡：每天首次回到前台发一次经验（静默入账，记录在「我的」经验条弹层里看）
			try {
				rewardLogin();
			} catch (e) {}
			// 软件使用时长：前台每 10 秒结算一次，切后台自动停表
			this.startUsageClock();
			// 通知与提醒：启动 / 回到前台时检查一次，每天每种提醒只弹一次
			setTimeout(() => {
				try {
					maybeRemind();
				} catch (e) {}
			}, 900);
			// 全局设置「自动连接」：仅本次启动后首次进入前台尝试重连上次的 MIDI 设备
			if (!this._midiAutoTried) {
				this._midiAutoTried = true;
				setTimeout(() => {
					try {
						midiInput.autoConnect();
					} catch (e) {}
				}, 1200);
			}
		},
		onHide: function() {
			this.stopUsageClock();
		},
		methods: {
			// 使用时长计时：只在前台累计，攒满 60 秒结算一次；切后台时把尾巴也记上
			// （经验规则由 exp.js 控制：每满 1 分钟 +1，每日上限 30）
			startUsageClock() {
				this.stopUsageClock(true);
				this._usageAt = Date.now();
				this._usagePending = 0;
				this._usageTimer = setInterval(() => {
					const sec = Math.floor((Date.now() - this._usageAt) / 1000);
					if (sec < 1) return;
					this._usageAt += sec * 1000;
					this._usagePending = (this._usagePending || 0) + sec;
					if (this._usagePending < 60) return;
					const chunk = this._usagePending;
					this._usagePending = 0;
					try {
						tickUsage(chunk);
					} catch (e) {}
				}, 10000);
			},
			stopUsageClock(settle) {
				if (this._usageTimer) {
					clearInterval(this._usageTimer);
					this._usageTimer = null;
				}
				let sec = this._usagePending || 0;
				this._usagePending = 0;
				if (this._usageAt) {
					sec += Math.floor((Date.now() - this._usageAt) / 1000);
					this._usageAt = 0;
				}
				if (settle !== false && sec > 0) {
					try {
						tickUsage(sec);
					} catch (e) {}
				}
			},
		}
	}
</script>

<style>
	/* 全局样式只在此处引入一次。
	   原先 18 个页面各自 @import 同一份 index.css，App 端每页都会生成一份独立 css，
	   合计约 1.1MB 冗余；移到 App.vue 后只打包一次。
	   顶栏让位状态栏统一用 uni-app 内置的 --status-bar-height（App 端为真机高度）。 */
	@import "./css/index.css";
</style>
