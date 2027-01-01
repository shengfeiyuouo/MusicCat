// 个性装扮页（修改资料 → 更换个性装扮）：仿参考截图布局。
// 结构：返回 + 双 Tab（头像挂件 / 评论装扮）→ 头像挂件预览（挂件 + 标题 + 说明 + 保存按钮）→ 三列挂件网格。
// 挂件数据见 js/avatar-frames.js，选中的挂件保存到 mb_avatar_frame，修改资料 / 账号页头像同步展示。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import {
	AVATAR_FRAMES,
	readAvatarFrameId,
	saveAvatarFrameId,
} from "./avatar-frames.js";
import { readAvatar, DEFAULT_AVATAR } from "./profile.js";

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		const avatar = readAvatar();
		const savedId = readAvatarFrameId();
		return {
			svgs: APP_SVGS,
			avatarKind: avatar.kind,
			avatarSrc: avatar.src,
			activeTab: "frame",
			frames: AVATAR_FRAMES,
			savedId,
			// 进入页面时：有已保存挂件就选中它，否则先预览第一款（点保存才生效）
			selectedId: savedId || AVATAR_FRAMES[0].id,
		};
	},
	computed: {
		currentFrame() {
			return (
				this.frames.find((f) => f.id === this.selectedId) || this.frames[0] || null
			);
		},
		previewTitle() {
			return this.currentFrame ? `「${this.currentFrame.name}」头像挂件` : "";
		},
		previewDesc() {
			return "已拥有 · 点击「保存」应用到头像";
		},
	},
	onShow() {
		// 从其他页面返回时同步最新头像
		const avatar = readAvatar();
		this.avatarKind = avatar.kind;
		this.avatarSrc = avatar.src;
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
		switchTab(tab) {
			if (this.activeTab === tab) return;
			this.vibrate(6);
			this.activeTab = tab;
		},
		pickFrame(frame) {
			if (!frame || frame.id === this.selectedId) return;
			this.vibrate(10);
			this.selectedId = frame.id;
		},
		saveFrame() {
			if (!this.currentFrame) return;
			this.vibrate(12);
			this.savedId = saveAvatarFrameId(this.currentFrame.id);
			uni.showToast({ title: "已保存", icon: "none" });
		},
		onAvatarError() {
			this.avatarKind = "preset";
			this.avatarSrc = `/static/${DEFAULT_AVATAR}.png`;
		},
	},
};
