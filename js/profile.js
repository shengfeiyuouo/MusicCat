// 修改资料页（账号与安全 → 修改资料）：完全参考截图的布局。
// 结构：顶栏（返回 + 居中标题）→ 头像区（右侧「更换个性装扮」）→ 昵称 / 性别 两行。
// 截图里的「个性签名」「标签」按需求不保留。
// 配色跟随 app 主题（日间/深夜/奶牛猫），由 CSS 变量统一接管。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { readAvatarFrameId, frameSvgById } from "./avatar-frames.js";

// 资料存储（昵称 / 性别），账号页与首页资料卡共用同一份
const PROFILE_KEY = "mb_profile";
const GENDER_OPTIONS = ["男", "女", "保密"];
const DEFAULT_PROFILE = { nickname: "喵星人", gender: "保密" };

export function readProfile() {
	const fallback = { nickname: DEFAULT_PROFILE.nickname, gender: DEFAULT_PROFILE.gender };
	try {
		const saved = uni.getStorageSync(PROFILE_KEY);
		if (!saved || typeof saved !== "object") return fallback;
		const nickname = String(saved.nickname || "").trim();
		const gender =
			GENDER_OPTIONS.indexOf(saved.gender) !== -1 ? saved.gender : fallback.gender;
		return { nickname: nickname || fallback.nickname, gender };
	} catch (e) {
		return fallback;
	}
}

export function saveProfile(next) {
	const profile = {
		nickname: String(next.nickname || "").trim() || DEFAULT_PROFILE.nickname,
		gender:
			GENDER_OPTIONS.indexOf(next.gender) !== -1 ? next.gender : DEFAULT_PROFILE.gender,
	};
	try {
		uni.setStorageSync(PROFILE_KEY, profile);
	} catch (e) {}
	return profile;
}

// 与首页共用同一份头像存储（mb_avatar）
export const AVATAR_KEY = "mb_avatar";
export const AVATAR_PRESETS = [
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
export const DEFAULT_AVATAR = "cat_r1_c3";

export function normalizeAvatarSrc(src) {
	const value = String(src || "");
	if (value.indexOf("_doc") === 0 && typeof plus !== "undefined" && plus.io) {
		try {
			return plus.io.convertLocalFileSystemURL(value);
		} catch (e) {}
	}
	return value;
}

export function readAvatar() {
	const fallback = { kind: "preset", src: `/static/${DEFAULT_AVATAR}.png` };
	try {
		const saved = uni.getStorageSync(AVATAR_KEY);
		if (!saved || !saved.src) return fallback;
		if (saved.kind === "preset") {
			const name = String(saved.src).replace(/^.*\//, "").replace(/\.png$/, "");
			if (AVATAR_PRESETS.indexOf(name) !== -1) {
				return { kind: "preset", src: `/static/${name}.png` };
			}
			return fallback;
		}
		if (saved.kind === "custom") {
			if (String(saved.src)) {
				return { kind: "custom", src: normalizeAvatarSrc(saved.src) };
			}
		}
	} catch (e) {}
	return fallback;
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		const profile = readProfile();
		const avatar = readAvatar();
		return {
			svgs: APP_SVGS,
			nickname: profile.nickname,
			gender: profile.gender,
			avatarKind: avatar.kind,
			avatarSrc: avatar.src,
			frameId: readAvatarFrameId(),
			avatarPresets: AVATAR_PRESETS,
			avatarSheetOpen: false,
			avatarSheetMode: "menu",
			nickEditOpen: false,
			nickDraft: "",
		};
	},
	computed: {
		frameSvg() {
			return frameSvgById(this.frameId);
		},
	},
	onShow() {
		// 从其他页面返回时同步最新资料、头像与挂件
		const profile = readProfile();
		this.nickname = profile.nickname;
		this.gender = profile.gender;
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
		// ===== 更换头像：默认头像 / 拍照 / 相册（与首页一致） =====
		openAvatarSheet() {
			this.vibrate();
			this.avatarSheetMode = "menu";
			this.avatarSheetOpen = true;
		},
		closeAvatarSheet() {
			if (!this.avatarSheetOpen) return;
			this.avatarSheetOpen = false;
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
		onAvatarError() {
			if (this.avatarKind !== "custom") return;
			const fallback = { kind: "preset", src: `/static/${DEFAULT_AVATAR}.png` };
			this.avatarKind = fallback.kind;
			this.avatarSrc = fallback.src;
			try {
				uni.setStorageSync(AVATAR_KEY, fallback);
			} catch (e) {}
		},
		// ===== 修改昵称 =====
		openNickEdit() {
			this.vibrate();
			this.nickDraft = this.nickname;
			this.nickEditOpen = true;
		},
		cancelNickEdit() {
			this.nickEditOpen = false;
		},
		saveNickEdit() {
			const name = String(this.nickDraft || "").trim();
			if (!name) {
				uni.showToast({ title: "昵称不能为空", icon: "none" });
				return;
			}
			if (name.length > 16) {
				uni.showToast({ title: "昵称最多 16 个字", icon: "none" });
				return;
			}
			this.vibrate(12);
			const saved = saveProfile({ nickname: name, gender: this.gender });
			this.nickname = saved.nickname;
			this.nickEditOpen = false;
			uni.showToast({ title: "昵称已修改", icon: "none" });
		},
		// ===== 修改性别 =====
		openGenderPick() {
			this.vibrate();
			uni.showActionSheet({
				itemList: GENDER_OPTIONS,
				success: (res) => {
					const next = GENDER_OPTIONS[res.tapIndex];
					if (!next || next === this.gender) return;
					this.vibrate(12);
					const saved = saveProfile({ nickname: this.nickname, gender: next });
					this.gender = saved.gender;
				},
			});
		},
		// 个性装扮：进入头像挂件页挑选
		onDress() {
			this.vibrate();
			const now = Date.now();
			if (now - (this._navAt || 0) < 600) return;
			this._navAt = now;
			uni.navigateTo({
				url: "/pages/dressup/dressup",
				fail: () => {
					this._navAt = 0;
					uni.showToast({ title: "打开失败，请重试", icon: "none" });
				},
			});
		},
	},
};
