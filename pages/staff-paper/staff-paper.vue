<template>
	<view class="single-note-page sp-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">{{ preview ? preview.name : '空白五线谱' }}</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<!-- 列表 -->
		<scroll-view v-if="!preview" class="sp-scroll" scroll-y>
			<view class="sp-intro">
				<text>提供多种规格和类型的空白五线谱，可保存到相册或调起打印</text>
			</view>
			<view v-for="group in groups" :key="group.id" class="sp-group">
				<view class="sp-group-title"><text>{{ group.title }}</text></view>
				<view class="sp-grid">
					<view
						v-for="paper in group.items"
						:key="paper.id"
						class="sp-item"
						hover-class="sp-item-press"
						:hover-stay-time="80"
						@click="openPaper(paper)"
					>
						<view class="sp-thumb">
							<!-- 缩略图：成品整张谱纸的本地静态图（与预览完全一致） -->
							<image
								class="sp-thumb-img"
								:src="paper.thumb"
								mode="aspectFill"
							></image>
						</view>
						<text class="sp-name">{{ paper.name }}</text>
						<text class="sp-desc">{{ paper.desc }}</text>
					</view>
				</view>
			</view>
		</scroll-view>

		<!-- 预览：整张 A4 + 保存/打印 -->
		<scroll-view v-else class="sp-scroll" scroll-y>
			<view class="sp-preview-wrap">
				<view class="sp-paper">
					<view
						id="sp-paper-host"
						class="sp-paper-host"
						:paperspec="paperSpec"
						:change:paperspec="paperFx.draw"
					></view>
				</view>
				<view
					class="sp-actions"
					:paperact="paperAction"
					:change:paperact="paperFx.action"
				>
					<view class="sp-btn" :class="{ working }" @click="doAction('save')">
						<text>保存到相册</text>
					</view>
					<view class="sp-btn sp-btn--primary" :class="{ working }" @click="doAction('print')">
						<text>{{ working ? '生成中…' : '打印' }}</text>
					</view>
				</view>
				<text class="sp-preview-tip">保存为高清 PNG（约 A4 @200dpi）；打印将生成标准 A4 PDF</text>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/staff-paper.js";

export default {
	...pageOptions,
};
</script>
<script module="paperFx" lang="renderjs">
// 视图层：整张 A4 谱纸由 VexFlow 绘制；保存/打印从这里导出图片与 PDF
// （App 端逻辑层没有 DOM/canvas，图片生成只能在视图层做）
import { drawPaperTo } from "../../js/staff-render.js";
import { jpegB64ToPdfB64 } from "../../js/paper-pdf.js";

// 谱面逻辑尺寸（与 drawPaperTo 一致），3 倍导出 ≈ A4@200dpi
const PAPER_W = 760;
const PAPER_H = 1075;
const SCALE = 3;

export default {
	methods: {
		draw(spec) {
			if (!spec || !spec.kind) return;
			try {
				drawPaperTo(spec);
			} catch (e) {}
		},
		// 指令通道：save / print
		action(cmd, oldVal, owner) {
			if (!cmd || !cmd.type || cmd.seq === (this._seq || 0)) return;
			this._seq = cmd.seq;
			if (cmd.type === "save") this.doSave(owner);
			else if (cmd.type === "print") this.doPrint(owner);
		},
		// 把预览的 SVG 光栅化成高清图片 dataURL
		buildImage(mime, quality) {
			return new Promise((resolve, reject) => {
				const host = document.getElementById("sp-paper-host");
				const svgEl = host && host.querySelector("svg");
				if (!svgEl) return reject(new Error("paper not ready"));
				const clone = svgEl.cloneNode(true);
				clone.setAttribute("width", PAPER_W);
				clone.setAttribute("height", PAPER_H);
				clone.setAttribute("style", "display:block");
				// 独立 <img> 解码要求 SVG 自带命名空间声明
				if (!clone.getAttribute("xmlns")) {
					clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
				}
				const src =
					"data:image/svg+xml;charset=utf-8," +
					encodeURIComponent(clone.outerHTML);
				const img = new Image();
				img.onload = () => {
					try {
						const canvas = document.createElement("canvas");
						canvas.width = PAPER_W * SCALE;
						canvas.height = PAPER_H * SCALE;
						const ctx = canvas.getContext("2d");
						ctx.fillStyle = "#ffffff";
						ctx.fillRect(0, 0, canvas.width, canvas.height);
						ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
						resolve(canvas.toDataURL(mime, quality));
					} catch (e) {
						reject(e);
					}
				};
				img.onerror = () => reject(new Error("svg rasterize failed"));
				img.src = src;
			});
		},
		// H5：浏览器下载
		h5Download(url) {
			const a = document.createElement("a");
			a.href = url;
			a.download = "乐理猫五线谱-A4.png";
			document.body.appendChild(a);
			a.click();
			setTimeout(() => a.remove(), 300);
		},
		// H5 / 支持 window.print 的 WebView：隐藏 iframe 直接调起打印
		h5Print(url) {
			const frame = document.createElement("iframe");
			frame.style.cssText =
				"position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
			frame.srcdoc =
				'<html><head><meta charset="utf-8"><style>@page{size:A4;margin:0}html,body{margin:0;padding:0}img{width:100%;display:block}</style></head><body><img src="' +
				url +
				'"/></body></html>';
			frame.onload = () => {
				try {
					frame.contentWindow.focus();
					frame.contentWindow.print();
				} catch (e) {}
				// 打印对话框可能长时间停留，延后清理
				setTimeout(() => frame.remove(), 60000);
			};
			document.body.appendChild(frame);
		},
		async doSave(owner) {
			try {
				const url = await this.buildImage("image/png");
				if (typeof plus === "undefined") {
					this.h5Download(url);
					if (owner) owner.callMethod("onActionDone", { type: "save" });
					return;
				}
				if (owner) owner.callMethod("onPaperPng", { b64: url.split(",")[1] });
			} catch (e) {
				if (owner) owner.callMethod("onActionFail", { msg: "生成图片失败" });
			}
		},
		async doPrint(owner) {
			try {
				const url = await this.buildImage("image/jpeg", 0.92);
				if (typeof plus === "undefined") {
					this.h5Print(url);
					if (owner) owner.callMethod("onActionDone", { type: "print" });
					return;
				}
				// App 端：JPEG → 单页 A4 PDF → 逻辑层写文件 → 系统查看器打开打印
				const b64 = url.split(",")[1];
				const pdfB64 = jpegB64ToPdfB64(b64, PAPER_W * SCALE, PAPER_H * SCALE);
				if (owner) owner.callMethod("onPaperPdf", { b64: pdfB64 });
			} catch (e) {
				if (owner) owner.callMethod("onActionFail", { msg: "生成文档失败" });
			}
		},
	},
};
</script>

