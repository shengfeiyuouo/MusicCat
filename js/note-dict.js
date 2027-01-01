// 音符字典：列表 + 详情（同一页面，?id= 进入详情）
// 符号图形在 js/dict-svgs.js；VexFlow 示例经 renderjs 画（staff-render.drawExampleTo）
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { DICT_SECTIONS, glyphExampleSvg } from "./dict-svgs.js";
import { DICT_GLYPHS } from "./dict-glyphs.js";

// 符号图形统一用 Bravura(SMuFL) 标准字形生成的 SVG，覆盖 dict-svgs.js 里的手绘占位。
// 只覆盖有标准字形的条目，避免未来新增条目时丢失图形。
for (const sec of DICT_SECTIONS) {
	for (const it of sec.items) {
		if (DICT_GLYPHS[it.id]) it.svg = DICT_GLYPHS[it.id];
	}
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,			sections: DICT_SECTIONS,
			// 详情模式
			detail: null,
			// VexFlow 示例参数（纯数据过桥）；glyph 示例直接拼 SVG 字符串
			exampleSpec: null,
			exampleGlyph: "",
		};
	},
	computed: {},
	onLoad(options) {
		const id = options && options.id;
		if (id) {
			const item = this.findItem(id);
			if (item) {
				this.detail = item;
				if (item.example && item.example.glyph) {
					this.exampleGlyph = glyphExampleSvg(item.example.glyph);
				} else if (item.example && item.example.vf) {
					this.exampleSpec = {
						seq: 1,
						el: "nd-example-staff",
						...item.example.vf,
					};
				}
			}
		}
	},
	onReady() {
		// App 端 change 监听对首帧前的初始值未必触发，挂载后重发一次
		if (this.detail && this.exampleSpec) {
			this.$nextTick(() => {
				this.exampleSpec = Object.assign({}, this.exampleSpec, {
					seq: 2,
				});
			});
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
			// 详情是从列表 push 进来的；直接返回上一层
			uni.navigateBack({
				fail: () => {
					uni.reLaunch({ url: "/pages/index/index" });
				},
			});
		},
		findItem(id) {
			for (const sec of DICT_SECTIONS) {
				for (const it of sec.items) {
					if (it.id === id) return it;
				}
			}
			return null;
		},
		openItem(id) {
			this.vibrate();
			uni.navigateTo({
				url: `/pages/note-dict/note-dict?id=${id}`,
				fail: () => {
					uni.showToast({ title: "打开失败", icon: "none" });
				},
			});
		},
	},
};
