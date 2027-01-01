// 空白五线谱：列表 + 整张 A4 预览（VexFlow 经 renderjs 绘制）
// 全部免水印、无 VIP；「保存到相册」= 视图层画布 3 倍分辨率导出 PNG
// （约 A4@200dpi）→ App 端写文件后 plus.gallery.save；「打印」=
// App 端封成单页 A4 PDF 用系统查看器打开调起打印，H5 直接打印对话框。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";

export const PAPERS = [
	{
		id: "plain-a4",
		name: "五线谱-A4",
		desc: "适合各种乐器记谱",
		kind: "plain",
		thumb: "/static/staff-paper/thumb-plain.png",
	},
	{
		id: "treble-a4",
		name: "高音谱表-A4",
		desc: "适合高音乐器记谱",
		kind: "treble",
		thumb: "/static/staff-paper/thumb-treble.png",
	},
	{
		id: "bass-a4",
		name: "低音谱表-A4",
		desc: "适合低音乐器记谱",
		kind: "bass",
		thumb: "/static/staff-paper/thumb-bass.png",
	},
	{
		id: "alto-a4",
		name: "中音谱表-A4",
		desc: "适合中音乐器记谱",
		kind: "alto",
		thumb: "/static/staff-paper/thumb-alto.png",
	},
	{
		id: "piano-a4",
		name: "钢琴五线谱-A4",
		desc: "高低音双谱表组合",
		kind: "piano",
		thumb: "/static/staff-paper/thumb-piano.png",
	},
];

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,			groups: [
				{ id: "common", title: "常用五线谱", items: PAPERS.slice(0, 1) },
				{ id: "special", title: "特殊五线谱", items: PAPERS.slice(1) },
			],
			papers: PAPERS,
			// 当前预览的谱纸（null = 列表模式）
			preview: null,
			paperSpec: null,
			// 保存/打印指令（纯数据，经桥传给 renderjs 生成图片/PDF）
			paperAction: { seq: 0 },
			working: false,
		};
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
			if (this.preview) {
				this.preview = null;
				this.paperSpec = null;
				return;
			}
			uni.navigateBack({
				fail: () => {
					uni.reLaunch({ url: "/pages/index/index" });
				},
			});
		},
		openPaper(paper) {
			this.vibrate();
			this.preview = paper;
			this.paperSpec = {
				seq: 1,
				el: "sp-paper-host",
				kind: paper.kind,
			};
			// App 端首帧前的 change 可能不触发，挂载后重发一次
			this.$nextTick(() => {
				if (this.paperSpec)
					this.paperSpec = Object.assign({}, this.paperSpec, { seq: 2 });
			});
		},
		// 触发保存 / 打印：renderjs 生成图片后回调 onPaperPng / onPaperPdf
		doAction(type) {
			if (this.working) return;
			this.vibrate(12);
			this.working = true;
			uni.showToast({
				title: type === "print" ? "正在生成 A4 文档…" : "正在生成高清图片…",
				icon: "none",
				duration: 20000,
			});
			this.paperAction = {
				seq: (this._actSeq = (this._actSeq || 0) + 1),
				type,
			};
		},
		// H5：视图层已直接下载/打印
		onActionDone(payload) {
			this.working = false;
			uni.hideToast();
			const type = payload && payload.type;
			uni.showToast({
				title: type === "save" ? "已开始下载图片" : "已调起打印对话框",
				icon: "none",
			});
		},
		onActionFail(payload) {
			this.working = false;
			uni.hideToast();
			uni.showToast({
				title: (payload && payload.msg) || "操作失败",
				icon: "none",
			});
		},
		// App 端：PNG 写入 _doc 后存入系统相册
		onPaperPng(payload) {
			const b64 = payload && payload.b64;
			if (!b64) return this.onActionFail({ msg: "生成图片失败" });
			this._writeAndOpen(b64, "png");
		},
		// App 端：PDF 写入 _doc 后用系统查看器打开（查看器里可打印）
		onPaperPdf(payload) {
			const b64 = payload && payload.b64;
			if (!b64) return this.onActionFail({ msg: "生成文档失败" });
			this._writeAndOpen(b64, "pdf");
		},
		_writeAndOpen(b64, ext) {
			// .js 模块不走条件编译，运行时判断（视图层已在 App 端把活儿转过来）
			if (typeof plus === "undefined" || !plus.io) {
				this.working = false;
				uni.hideToast();
				return;
			}
			const name = `mb-staff-paper-${Date.now()}.${ext}`;
			const fail = (msg) => {
				this.working = false;
				uni.hideToast();
				uni.showToast({ title: msg, icon: "none" });
			};
			// 历史临时文件清理：每次写入前删掉上一批 mb-staff-paper-*，
			// 避免保存/打印次数多了以后 _doc 里无限累积大文件（只动自己生成的临时文件）
			const purgeOld = (fs) => {
				try {
					const reader = fs.root.createReader();
					const step = () => {
						reader.readEntries(
							(entries) => {
								if (!entries || !entries.length) return;
								entries.forEach((e) => {
									if (!e || e.isDirectory) return;
									if (e.name.indexOf("mb-staff-paper-") !== 0) return;
									if (e.name === name) return;
									try {
										e.remove(() => {}, () => {});
									} catch (err) {}
								});
								step();
							},
							() => {},
						);
					};
					step();
				} catch (e) {}
			};
			try {
				plus.io.requestFileSystem(
					plus.io.PRIVATE_DOC,
					(fs) => {
						purgeOld(fs);
						fs.root.getFile(
							name,
							{ create: true },
							(entry) => {
								entry.createWriter(
									(writer) => {
										writer.onwrite = () => {
											const path = plus.io.convertLocalFileSystemURL("_doc/" + name);
											if (ext === "png") {
												plus.gallery.save(
													path,
													() => {
														// 相册里已有一份，临时文件即时清掉
														try {
															entry.remove(() => {}, () => {});
														} catch (err) {}
														this.working = false;
														uni.hideToast();
														uni.showToast({ title: "已保存到系统相册", icon: "none" });
													},
													() => fail("保存失败，请检查相册权限"),
												);
											} else {
												this.working = false;
												uni.hideToast();
												try {
													plus.runtime.openURL(
														path,
														() => {
															uni.showToast({
																title: "已生成 A4 PDF，可在打开的文档中打印",
																icon: "none",
																duration: 3000,
															});
														},
														() => fail("打开 PDF 失败"),
													);
												} catch (e) {
													fail("打开 PDF 失败");
												}
											}
										};
										writer.onerror = () => fail("写入文件失败");
										writer.writeAsBinary(b64);
									},
									() => fail("写入文件失败"),
								);
							},
							() => fail("写入文件失败"),
						);
					},
					() => fail("存储不可用"),
				);
			} catch (e) {
				fail("操作失败");
			}
		},
		// 列表缩略图改由 renderjs 用 VexFlow 绘制（thumbSpec + paperFx.thumb），
		// 与点进去的预览完全同一渲染器，不再用手绘示意版。
	},
};
