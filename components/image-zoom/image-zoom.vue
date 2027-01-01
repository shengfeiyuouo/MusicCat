<template>
	<view
		v-if="panelOn"
		class="iz-stage"
		@touchstart.stop="onTouchStart"
		@touchmove.stop.prevent="onTouchMove"
		@touchend.stop="onTouchEnd"
		@touchcancel.stop="onTouchEnd"
		@click.stop
	>
		<!-- 深色遮罩：随展开一起淡入，关闭时淡出 -->
		<view class="iz-mask" :class="{ on: active }" @click="onMaskClick"></view>

		<!-- 图片框：从缩略图位置/大小/圆角连续过渡到完整画面，关闭时反向飞回 -->
		<view class="iz-frame" :class="{ anim: animOn }" :style="frameStyle" @click="onFrameClick">
			<image class="iz-img" :src="curSrc" mode="aspectFill" @load="onImgLoad" @error="onImgError"></image>
		</view>

		<!-- 浮层控件：关闭按钮 / 序号 / 操作提示 -->
		<view class="iz-chrome" :class="{ on: active }">
			<view class="iz-close" :style="closeStyle" hover-class="iz-press" :hover-stay-time="60" @click.stop="close">
				<view class="iz-close-ico" v-html="svgs.mi_close"></view>
			</view>
			<view v-if="urls.length > 1" class="iz-count" :style="countStyle">
				<text>{{ cur + 1 }} / {{ urls.length }}</text>
			</view>
			<view class="iz-hint" :style="hintStyle">
				<text>{{ urls.length > 1 ? "左右滑动切换 · 轻触关闭" : "轻触任意处关闭" }}</text>
			</view>
		</view>
	</view>
</template>

<script>
// 共享元素图片查看器（图片展开 / 回缩）：
// 点缩略图 → 用同一张图从缩略图矩形展开到完整画面（圆角、位置、尺寸连续过渡）；
// 点关闭 / 轻触任意处 → 反向缩回缩略图原位；多图时左右滑动切换，并回到当前图的原位置。
// 纯视图组件，不依赖 DOM 测量：起始矩形由页面用 createSelectorQuery 实测后通过 anchor 传入。
import APP_SVGS from "../../js/app-svgs.js";

const OPEN_DELAY = 24;
const OPEN_MS = 380;
const CLOSE_MS = 320;

export default {
	name: "ImageZoom",
	props: {
		show: { type: Boolean, default: false },
		urls: { type: Array, default: () => [] },
		index: { type: Number, default: 0 },
		// 起始（缩略图）矩形：{ left, top, width, height }，单位 px，视口坐标
		anchor: { type: Object, default: null },
		// 缩略图圆角（px），展开起点圆角与之对齐，避免第一帧跳变
		radius: { type: Number, default: 8 },
	},
	data() {
		return {
			svgs: APP_SVGS,
			// panelOn：DOM 是否挂载；active：是否已展开（开启过渡目标态）；animOn：是否启用 transition
			panelOn: false,
			active: false,
			animOn: false,
			closing: false,
			cur: 0,
			// 当前图片宽高比（宽 / 高）
			ratio: 1,
			ratioLocked: false,
			startRect: { left: 0, top: 0, width: 100, height: 100 },
			stage: { w: 375, h: 667, safeTop: 0, safeBottom: 0 },
			touchX: 0,
			touchY: 0,
			moved: false,
			multiTouch: false,
			swipedAt: 0,
			openSeq: 0,
			srcSeq: 0,
			timers: [],
		};
	},
	computed: {
		curSrc() {
			return (this.urls && this.urls[this.cur]) || "";
		},
		expandedRadius() {
			return Math.min(14, Math.round(this.stage.w * 0.022));
		},
		// 展开目标：按图片真实比例完整放进屏幕安全区（上方给关闭按钮留位，下方给提示留位）
		frameStyle() {
			const r = this.active ? this.fitRect() : this.startRect;
			const radius = this.active ? this.expandedRadius : Number(this.radius) || 0;
			return {
				left: r.left + "px",
				top: r.top + "px",
				width: r.width + "px",
				height: r.height + "px",
				borderRadius: radius + "px",
			};
		},
		closeStyle() {
			return { top: this.stage.safeTop + 10 + "px", right: "14px" };
		},
		countStyle() {
			return { top: this.stage.safeTop + 16 + "px", left: "16px" };
		},
		hintStyle() {
			return { bottom: this.stage.safeBottom + 14 + "px" };
		},
	},
	watch: {
		show(v) {
			if (v) this.open();
			else if (this.panelOn) this.close();
		},
		// 展开状态下左右切图：父级量到新缩略图后更新 anchor，关闭时回到新图原位
		anchor(v) {
			if (!v || !this.panelOn) return;
			const next = this.normalizeRect(v, this.startRect);
			if (
				next.left !== this.startRect.left ||
				next.top !== this.startRect.top ||
				next.width !== this.startRect.width ||
				next.height !== this.startRect.height
			) {
				this.startRect = next;
			}
		},
	},
	beforeUnmount() {
		this.clearTimers();
	},
	beforeDestroy() {
		this.clearTimers();
	},
	methods: {
		later(fn, ms) {
			const id = setTimeout(() => {
				this.timers = this.timers.filter((x) => x !== id);
				fn();
			}, ms);
			this.timers.push(id);
		},
		clearTimers() {
			(this.timers || []).forEach((id) => clearTimeout(id));
			this.timers = [];
		},
		normalizeRect(a, fb) {
			if (!a) return fb || { left: 0, top: 0, width: 100, height: 100 };
			const left = Number(a.left != null ? a.left : a.x);
			const top = Number(a.top != null ? a.top : a.y);
			const width = Number(a.width);
			const height = Number(a.height);
			if (!isFinite(left) || !isFinite(top) || !(width > 0) || !(height > 0)) {
				return fb || { left: 0, top: 0, width: 100, height: 100 };
			}
			return { left, top, width, height };
		},
		measureStage() {
			let win = {};
			try {
				win = (uni.getSystemInfoSync && uni.getSystemInfoSync()) || {};
			} catch (e) {}
			const w = win.windowWidth || 375;
			const h = win.windowHeight || 667;
			let safeTop = win.statusBarHeight || 0;
			let safeBottom = 0;
			if (win.safeArea) {
				safeTop = Math.max(safeTop, win.safeArea.top || 0);
				if (win.safeArea.bottom != null) {
					safeBottom = Math.max(0, h - win.safeArea.bottom);
				}
			}
			this.stage = { w, h, safeTop, safeBottom };
		},
		// 完整画面矩形：保持真实宽高比，在可用区域内居中
		fitRect() {
			const S = this.stage;
			const ratio = this.ratio > 0 && isFinite(this.ratio) ? this.ratio : 1;
			const padX = 6;
			const top = S.safeTop + 58;
			const bottom = S.safeBottom + 52;
			const aw = Math.max(40, S.w - padX * 2);
			const ah = Math.max(40, S.h - top - bottom);
			let w = aw;
			let h = aw / ratio;
			if (h > ah) {
				h = ah;
				w = ah * ratio;
			}
			return {
				left: (S.w - w) / 2,
				top: top + (ah - h) / 2,
				width: w,
				height: h,
			};
		},
		resolveRatio(src) {
			return new Promise((resolve) => {
				if (!src) return resolve(0);
				let done = false;
				let timer = null;
				const finish = (r) => {
					if (done) return;
					done = true;
					if (timer) clearTimeout(timer);
					resolve(r > 0 && isFinite(r) ? r : 0);
				};
				timer = setTimeout(() => finish(0), 80);
				try {
					uni.getImageInfo({
						src,
						success: (res) => {
							const w = res && res.width;
							const h = res && res.height;
							finish(w > 0 && h > 0 ? w / h : 0);
						},
						fail: () => finish(0),
					});
				} catch (e) {
					finish(0);
				}
			});
		},
		open() {
			this.clearTimers();
			if (!this.urls || !this.urls.length) {
				this.$emit("closed");
				return;
			}
			const idx = Math.max(0, Math.min(this.urls.length - 1, Number(this.index) || 0));
			const start = this.normalizeRect(this.anchor, { left: 0, top: 0, width: 100, height: 100 });
			this.measureStage();
			this.cur = idx;
			this.startRect = start;
			this.ratio = start.width / start.height;
			this.ratioLocked = false;
			this.active = false;
			this.animOn = false;
			this.closing = false;
			this.panelOn = true;
			const seq = ++this.openSeq;
			this.srcSeq++;
			// 先拿到真实宽高比再展开，避免竖图先按缩略图 4:3 横着闪一下；
			// 取不到（如特殊路径）就按缩略图比例展开，图片 load 后再校正。
			this.resolveRatio(this.curSrc).then((r) => {
				if (seq !== this.openSeq) return;
				if (r > 0) {
					this.ratio = r;
					this.ratioLocked = true;
				}
				this.$nextTick(() => {
					if (seq !== this.openSeq) return;
					// 第一帧先按缩略图位置渲染，随后开启过渡并切到展开目标
					this.later(() => {
						if (seq !== this.openSeq) return;
						this.animOn = true;
						this.later(() => {
							if (seq !== this.openSeq) return;
							this.active = true;
						}, OPEN_DELAY);
					}, OPEN_DELAY);
				});
			});
		},
		close() {
			if (!this.panelOn || this.closing) return;
			this.closing = true;
			this.openSeq++;
			this.srcSeq++;
			this.clearTimers();
			if (!this.active) {
				this.finishClose();
				return;
			}
			this.active = false;
			this.later(() => this.finishClose(), CLOSE_MS);
		},
		finishClose() {
			this.closing = false;
			this.active = false;
			this.animOn = false;
			this.panelOn = false;
			this.$emit("closed");
		},
		go(n) {
			if (!this.panelOn || this.closing) return;
			if (n < 0 || n >= this.urls.length || n === this.cur) return;
			this.cur = n;
			this.ratioLocked = false;
			const seq = ++this.srcSeq;
			this.$emit("change", n);
			this.resolveRatio(this.curSrc).then((r) => {
				if (seq !== this.srcSeq || !this.panelOn || this.closing) return;
				if (r > 0) {
					this.ratio = r;
					this.ratioLocked = true;
				}
			});
		},
		onImgLoad(e) {
			if (this.ratioLocked) return;
			const d = (e && e.detail) || {};
			const w = d.width || d.naturalWidth || 0;
			const h = d.height || d.naturalHeight || 0;
			if (w > 0 && h > 0 && isFinite(w / h)) this.ratio = w / h;
		},
		onImgError() {
			if (this.closing) return;
			try {
				uni.showToast({ title: "图片加载失败", icon: "none" });
			} catch (e) {}
			this.close();
		},
		onTouchStart(e) {
			const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
			if (!t) return;
			this.touchX = Number(t.clientX != null ? t.clientX : t.x) || 0;
			this.touchY = Number(t.clientY != null ? t.clientY : t.y) || 0;
			this.moved = false;
			this.multiTouch = !!(e.touches && e.touches.length > 1);
		},
		onTouchMove(e) {
			if (this.multiTouch) return;
			const t = e.touches && e.touches[0];
			if (!t) return;
			const x = Number(t.clientX != null ? t.clientX : t.x) || 0;
			const y = Number(t.clientY != null ? t.clientY : t.y) || 0;
			if (Math.abs(x - this.touchX) > 10 || Math.abs(y - this.touchY) > 10) this.moved = true;
		},
		onTouchEnd(e) {
			if (!this.active || this.closing || this.multiTouch) return;
			const t = e.changedTouches && e.changedTouches[0];
			if (!t) return;
			const x = Number(t.clientX != null ? t.clientX : t.x) || 0;
			const y = Number(t.clientY != null ? t.clientY : t.y) || 0;
			const dx = x - this.touchX;
			const dy = y - this.touchY;
			if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.25) {
				this.swipedAt = Date.now();
				this.go(dx < 0 ? this.cur + 1 : this.cur - 1);
			} else if (this.moved) {
				// 拖动但未达切图阈值：屏蔽松手后的合成 click，避免误关
				this.swipedAt = Date.now();
			}
		},
		onMaskClick() {
			if (Date.now() - this.swipedAt < 320) return;
			this.close();
		},
		onFrameClick() {
			if (Date.now() - this.swipedAt < 320) return;
			this.close();
		},
	},
};
</script>
