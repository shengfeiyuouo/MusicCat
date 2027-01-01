// 账号与安全页（侧边栏「账号与安全」进入）：仿参考截图布局。
// 结构：返回箭头 → 居中头像/昵称/ID → 单行卡（修改资料）→ 三行卡（账号安全中心/隐私管理/登录设备管理）→ 退出登录按钮。
// 配色跟随 app 主题（日间/深夜/奶牛猫），由 CSS 变量统一接管。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { readProfile, readAvatar, DEFAULT_AVATAR } from "./profile.js";
import { readAvatarFrameId, frameSvgById } from "./avatar-frames.js";

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		const avatar = readAvatar();
		const profile = readProfile();
		return {
			svgs: APP_SVGS,
			avatarKind: avatar.kind,
			avatarSrc: avatar.src,
			frameId: readAvatarFrameId(),
			// 昵称读取「修改资料」保存的资料，ID 为占位编号
			nickname: profile.nickname,
			accountId: "3629158407",
			items: [
				{
					key: "profile",
					label: "修改资料",
					tile: "ac-tile--purple",
					icon: "ac_edit",
				},
				{
					key: "security",
					label: "账号安全中心",
					tile: "ac-tile--slate",
					icon: "ac_shield",
				},
				{
					key: "privacy",
					label: "隐私管理",
					tile: "ac-tile--blue",
					icon: "ac_eye",
				},
				{
					key: "devices",
					label: "登录设备管理",
					tile: "ac-tile--slate",
					icon: "ac_devices",
				},
			],
		};
	},
	computed: {
		frameSvg() {
			return frameSvgById(this.frameId);
		},
		firstItem() {
			return this.items[0];
		},
		groupItems() {
			return this.items.slice(1);
		},
	},
	onShow() {
		// 从「修改资料」返回时同步最新昵称、头像与挂件
		const profile = readProfile();
		this.nickname = profile.nickname;
		const avatar = readAvatar();
		this.avatarKind = avatar.kind;
		this.avatarSrc = avatar.src;
		this.frameId = readAvatarFrameId();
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
				fail: () => uni.reLaunch({ url: "/pages/index/index" }),
			});
		},
		onItem(item) {
			this.vibrate();
			if (item.key === "profile") {
				// 与首页 openTool 相同的跳转锁：click 与 touchend 连发时只跳一次
				const now = Date.now();
				if (now - (this._navAt || 0) < 600) return;
				this._navAt = now;
				uni.navigateTo({
					url: "/pages/profile/profile",
					fail: () => {
						this._navAt = 0;
						uni.showToast({ title: "打开失败，请重试", icon: "none" });
					},
				});
				return;
			}
			uni.showToast({ title: item.label + " · 开发中", icon: "none" });
		},
		onLogout() {
			this.vibrate();
			uni.showToast({ title: "当前为本地账号，无需登录", icon: "none" });
		},
		onAvatarError() {
			this.avatarKind = "preset";
			this.avatarSrc = `/static/${DEFAULT_AVATAR}.png`;
		},
	},
};
