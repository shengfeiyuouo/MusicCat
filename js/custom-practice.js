// 自定义练习：谱表 / 音符区域 / 调号 / 变音记号 + 通用设置
// 配置存本机（mb_custom_config），练习页读同一份配置生成音池。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import {
	STAFFS,
	AREAS,
	KEYSIGS,
	ACCIDENTALS,
	DEFAULT_SETTINGS,
	loadCustomConfig,
	saveCustomConfig,
	buildCustomPool,
	configSummary,
} from "./practice-config.js";

// 通用设置开关（多音练习已开放：练习页按 settings.multi 走多音出题）
const TOGGLES = [
	{ key: "shuffle", name: "随机顺序", desc: "音符将以随机顺序出现" },
	{ key: "showName", name: "显示音符名称", desc: "练习时显示音符的名称" },
	{ key: "sound", name: "播放声音", desc: "弹奏时播放对应音符的声音" },
	{ key: "autoScroll", name: "自动滚动", desc: "钢琴自动滚动到音符所在分组" },
	{ key: "colorMark", name: "音符颜色标记", desc: "练习时标记已练习音符的颜色" },
	{ key: "multi", name: "多音练习", desc: "每次显示多个音符进行练习" },
];

const PICKER_META = {
	staff: { title: "谱表", options: STAFFS },
	area: { title: "音符区域", options: AREAS },
	keySig: { title: "调号", options: KEYSIGS.map((k) => ({ id: k.id, label: k.label, tag: k.tag })) },
	accidental: { title: "变音记号", options: ACCIDENTALS },
};

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		const config = loadCustomConfig();
		return {
			svgs: APP_SVGS,			config,
			toggles: TOGGLES,
			pickerOpen: false,
			pickerKey: "",
			pickerTitle: "",
			pickerOptions: [],
			pickerValue: "",
		};
	},
	computed: {
		rows() {
			const s = configSummary(this.config);
			return [
				{ key: "staff", title: "谱表", value: s.staff },
				{ key: "area", title: "音符区域", value: s.area },
				{ key: "keySig", title: "调号", value: s.keySig },
				{ key: "accidental", title: "变音记号", value: s.accidental },
			];
		},
		// 实时算一下这套设置有多少个音，避免配出空池
		poolInfo() {
			try {
				const built = buildCustomPool(this.config);
				return { count: built.pool.length, keySig: built.keySignature };
			} catch (e) {
				return { count: 0, keySig: null };
			}
		},
		summaryText() {
			return `${this.poolInfo.count} 个音 · ${this.config.count} 题`;
		},
		startDisabled() {
			return this.poolInfo.count === 0;
		},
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
		persist() {
			saveCustomConfig(this.config);
		},
		openPicker(key) {
			const meta = PICKER_META[key];
			if (!meta) return;
			this.vibrate();
			this.pickerKey = key;
			this.pickerTitle = meta.title;
			this.pickerOptions = meta.options;
			this.pickerValue = this.config[key];
			this.pickerOpen = true;
		},
		closePicker() {
			this.pickerOpen = false;
		},
		choose(option) {
			if (this.pickerKey) {
				this.config = { ...this.config, [this.pickerKey]: option.id };
				this.persist();
			}
			this.vibrate();
			this.pickerOpen = false;
		},
		toggleSetting(item) {
			const settings = { ...this.config.settings };
			settings[item.key] = !settings[item.key];
			this.config = { ...this.config, settings };
			this.persist();
			this.vibrate(10);
		},
		stepCount(delta) {
			const next = Math.max(5, Math.min(100, this.config.count + delta));
			if (next === this.config.count) return;
			this.config = { ...this.config, count: next };
			this.persist();
			this.vibrate(6);
		},
		startPractice() {
			if (this.startDisabled) {
				uni.showToast({ title: "当前设置有误，请调整", icon: "none" });
				return;
			}
			this.vibrate(12);
			this.persist();
			uni.navigateTo({
				url: "/pages/note-practice/note-practice?mode=custom",
				fail: () => {
					uni.showToast({ title: "打开失败，请重新运行项目", icon: "none" });
				},
			});
		},
		resetConfig() {
			const settings = { ...DEFAULT_SETTINGS };
			this.config = {
				staff: "treble",
				area: "small",
				keySig: "C",
				accidental: "none",
				count: 30,
				settings,
			};
			this.persist();
			this.vibrate();
			uni.showToast({ title: "已恢复默认设置", icon: "none" });
		},
	},
};
