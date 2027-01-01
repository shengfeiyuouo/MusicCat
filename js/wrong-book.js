// 错题本：汇总练错的音，勾选后直接组一套练习
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { groupPitchLabel } from "./notation.js";
import {
	DEFAULT_SETTINGS,
	loadCustomConfig,
	saveCustomConfig,
	loadWrongNotes,
	clearWrongNotes,
	wrongBookStats,
	accidentalLabel,
	formatDate,
	saveWrongQueue,
	saveReviewNotes,
	loadReviewNotes,
} from "./practice-config.js";

const WRONG_CFG = "mb_wrong_config";
const TABS = ["全部错题", "近期错题", "高频错题"];

function loadWrongConfig() {
	const base = loadCustomConfig();
	try {
		const raw = uni.getStorageSync(WRONG_CFG);
		if (raw && typeof raw === "object") {
			return {
				reps: Math.max(1, Math.min(10, Number(raw.reps) || 3)),
				settings: { ...base.settings, ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
			};
		}
	} catch (e) {}
	return { reps: 3, settings: { ...base.settings } };
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		const cfg = loadWrongConfig();
		return {
			svgs: APP_SVGS,			tabs: TABS,
			tab: 0,
			notes: loadWrongNotes(),
			// 勾选状态放对象里，key = 音名_八度
			selected: {},
			reps: cfg.reps,
			settings: cfg.settings,
			toggles: [
				{ key: "shuffle", name: "随机顺序", desc: "音符将以随机顺序出现" },
				{ key: "showName", name: "显示音符名称", desc: "练习时显示音符的名称" },
				{ key: "sound", name: "播放声音", desc: "弹奏时播放对应音符的声音" },
				{ key: "autoScroll", name: "自动滚动", desc: "钢琴自动滚动到音符所在分组" },
				{ key: "colorMark", name: "音符颜色标记", desc: "练习时标记已练习音符的颜色" },
				{ key: "multi", name: "多音练习", desc: "每次显示多个音符进行练习" },
			],
		};
	},
	computed: {
		stats() {
			return wrongBookStats(this.notes);
		},
		// 当前 Tab 下的错题
		filtered() {
			const now = Date.now();
			const weekAgo = now - 7 * 86400000;
			const list = this.notes.slice();
			if (this.tab === 1) {
				return list
					.filter((w) => (Number(w.lastWrong) || 0) >= weekAgo)
					.sort((a, b) => b.lastWrong - a.lastWrong);
			}
			if (this.tab === 2) {
				return list
					.filter((w) => w.wrongCount >= 2)
					.sort((a, b) => b.wrongCount - a.wrongCount || b.lastWrong - a.lastWrong);
			}
			return list.sort((a, b) => b.lastWrong - a.lastWrong);
		},
		items() {
			return this.filtered.map((w) => ({
				...w,
				label: groupPitchLabel(w.display || w.name, w.octave),
				tag: accidentalLabel(w),
				dateText: formatDate(w.lastWrong),
				checked: !!this.selected[w.key],
			}));
		},
		selectedCount() {
			// 跨 Tab 统计：在「近期错题」里勾了音，切到「全部错题」也应该算已选
			return this.selectedNotes.length;
		},
		selectedNotes() {
			return this.notes.filter((w) => this.selected[w.key]);
		},
		allSelected() {
			return this.filtered.length > 0 && this.filtered.every((w) => this.selected[w.key]);
		},
		startCount() {
			// 没勾就练当前筛选出来的全部错题
			return this.selectedCount || this.filtered.length;
		},
	},
	onLoad(options) {
		const opts = options || {};
		if (opts.review) {
			const keys = loadReviewNotes();
			const map = {};
			keys.forEach((k) => {
				map[k] = true;
			});
			this.selected = map;
			saveReviewNotes([]);
		}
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
			uni.navigateBack();
		},
		switchTab(index) {
			if (index === this.tab) return;
			this.tab = index;
			this.vibrate(8);
		},
		toggleItem(key) {
			this.selected = { ...this.selected, [key]: !this.selected[key] };
			this.vibrate(6);
		},
		toggleAll() {
			const map = { ...this.selected };
			if (this.allSelected) {
				// 当前 Tab 已全选：只取消当前 Tab 的勾
				this.filtered.forEach((w) => {
					delete map[w.key];
				});
			} else {
				this.filtered.forEach((w) => {
					map[w.key] = true;
				});
			}
			this.selected = map;
			this.vibrate(8);
		},
		clearAll() {
			if (!this.notes.length) return;
			uni.showModal({
				title: "清除错题本",
				content: "所有错题记录都会被清空，确定吗？",
				confirmText: "清除",
				confirmColor: "#b45b52",
				success: (res) => {
					if (!res.confirm) return;
					clearWrongNotes();
					this.notes = [];
					this.selected = {};
					uni.showToast({ title: "已清空", icon: "none" });
				},
			});
		},
		persist() {
			const cfg = loadCustomConfig();
			cfg.settings = { ...cfg.settings, ...this.settings };
			saveCustomConfig(cfg);
			try {
				uni.setStorageSync(WRONG_CFG, { reps: this.reps, settings: this.settings });
			} catch (e) {}
		},
		toggleSetting(item) {
			this.settings = { ...this.settings, [item.key]: !this.settings[item.key] };
			this.persist();
			this.vibrate(10);
		},
		stepReps(delta) {
			const next = Math.max(1, Math.min(10, this.reps + delta));
			if (next === this.reps) return;
			this.reps = next;
			this.persist();
			this.vibrate(6);
		},
		startPractice() {
			const pool = this.selectedCount ? this.selectedNotes : this.filtered;
			if (!pool.length) {
				uni.showToast({ title: "这里还没有错题", icon: "none" });
				return;
			}
			this.vibrate(12);
			saveWrongQueue({ notes: pool, reps: this.reps, settings: this.settings });
			uni.navigateTo({
				url: "/pages/note-practice/note-practice?mode=wrong",
				fail: () => {
					uni.showToast({ title: "打开失败，请重新运行项目", icon: "none" });
				},
			});
		},
	},
};
