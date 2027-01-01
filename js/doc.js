// 文档页（关于页「更新文档 / 使用文档」、侧边栏「使用文档」进入）：
// 用内置 web-view 打开本地 HTML，页面放在项目根目录 hybrid/html/ 下。
// 以后有了官网，把这里换成官网地址即可（例如 https://xxx/update.html）。
import { rewardArticle } from "./exp.js";

export const pageOptions = {
	data() {
		return {
			src: "",
		};
	},
	onLoad(options) {
		const type = options && options.type === "guide" ? "guide" : "update";
		const title = type === "guide" ? "使用文档 | 乐理猫" : "更新记录 | 乐理猫";
		uni.setNavigationBarTitle({ title });
		// App 端 web-view 加载本地 HTML 的约定路径：/hybrid/html/xxx.html
		// H5 预览（HBuilderX 内置浏览器）走开发服务器根目录，同样能取到该文件
		this.src = "/hybrid/html/" + type + ".html";
		// 阅读文章：每篇文档首次打开给一次经验（重复阅读不重复给）
		try {
			rewardArticle("doc_" + type, type === "guide" ? "使用文档" : "更新记录");
		} catch (e) {}
	},
};
