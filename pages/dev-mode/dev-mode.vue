<template>
	<view class="dv-page">
		<!-- 背景星空：星云渐变（纯 CSS）+ 视图层 canvas 画的飞行星空（renderjs）；
		     CSS 星点只在 canvas 没跑起来时兜底，跑起来后由 is-live 隐藏 -->
		<view class="dv-stars" aria-hidden="true">
			<view class="dv-nebula"></view>
			<view class="dv-sky" :skycmd="skyCmd" :change:skycmd="skyFx.cmd"></view>
			<view v-for="i in 14" :key="i" class="dv-star"></view>
		</view>

		<!-- 顶栏：返回 + 居中标题（渐进式高斯模糊，星点由清晰到模糊连续过渡） -->
		<view class="dv-topbar">
			<view class="dv-topbar-line"></view>
			<view class="dv-back" @click="goBack">
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<text class="dv-title">开发者模式</text>
			<view class="dv-topbar-spacer"></view>
		</view>

		<scroll-view class="dv-scroll" scroll-y>
			<view class="dv-body">
				<!-- 设备概览蓝卡 -->
				<view class="dv-hero">
					<view class="dv-hero-icon">
						<view class="svg-html" v-html="svgs.dv_chip"></view>
					</view>
					<view class="dv-hero-main">
						<text class="dv-hero-name">开发者模式</text>
						<text class="dv-hero-model">{{ deviceTitle }}</text>
					</view>
					<view class="dv-hero-meta">
						<text class="dv-hero-count">{{ itemCount }} 项</text>
						<text class="dv-hero-api">API {{ apiLevel }}</text>
					</view>
				</view>

				<!-- 五个 Tab：圆角胶囊导航 + 悬浮圆形徽标（底板在徽标下方凹下去一块，肩部圆角平滑过渡） -->
				<view
					class="dv-tabs"
					:style="{ '--dv-x': dragX, '--dv-p': notchP }"
				>
					<view class="dv-tabs-bar"></view>
					<view class="dv-tabs-list">
						<view
							v-for="(t, i) in tabs"
							:key="t.key"
							class="dv-tab"
							:class="{ active: i === tabIndex }"
							@click="switchTab(t.key)"
						>
							<view class="dv-tab-ico">
								<view class="svg-html" v-html="svgs[t.icon]"></view>
							</view>
							<text class="dv-tab-label">{{ t.label }}</text>
						</view>
					</view>
					<view class="dv-tabs-badge">
						<view
							v-for="(t, i) in tabs"
							:key="'badge-' + t.key"
							class="dv-tabs-badge-ico"
							:class="{ on: i === tabIndex }"
						>
							<view class="svg-html" v-html="svgs[t.icon]"></view>
						</view>
					</view>
				</view>

				<!-- 小节标题 -->
				<view class="dv-section-title">{{ sectionTitle }}</view>

				<!-- 测试 Tab：蓝色图标 + 标题 + 描述 + 右箭头（对照截图） -->
				<view v-if="tab === 'test'" class="dv-test-list">
					<view
						v-for="(item, i) in currentList"
						:key="'test-' + i"
						class="dt-item"
						@click="onTest(item)"
					>
						<view class="dt-item-ico">
							<view class="svg-html" v-html="svgs[item.icon]"></view>
						</view>
						<view class="dt-item-main">
							<text class="dt-item-title">{{ item.label }}</text>
							<text class="dt-item-desc">{{ item.desc }}</text>
						</view>
						<view class="dt-item-chev">
							<view class="svg-html" v-html="svgs.dt_chev"></view>
						</view>
					</view>
					<view v-if="currentList.length === 0" class="dv-empty">无匹配信息</view>
				</view>

				<!-- 信息卡列表（概览/设备/系统/处理器） -->
				<view v-else class="dv-cards">
					<view v-for="(item, i) in currentList" :key="tab + '-' + i" class="dv-card">
						<text class="dv-card-label">{{ item.label }}</text>
						<view class="dv-card-right">
							<text class="dv-card-value">{{ item.value }}</text>
							<text v-if="item.sub" class="dv-card-sub">{{ item.sub }}</text>
						</view>
					</view>
					<view v-if="currentList.length === 0" class="dv-empty">无匹配信息</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/dev-mode.js";

export default {
	...pageOptions,
};
</script>

<!-- 视图层通道（renderjs）：逻辑层没有 DOM，飞行星空的逐帧绘制只能在视图层做。
     思路参考 gVguy/thru-space（3D 星点朝观察者飞来 + 间歇"光速"拖尾）与
     elliottprogrammer/comet-js（带渐隐拖尾的彗星），MIT 项目，这里按本页可读性要求重写为轻量实现：
     不引第三方库、星点亮度封顶、拖尾只在爆发时出现。 -->
<script module="skyFx" lang="renderjs">
const TINTS = ["rgb(214,226,255)", "rgb(255,232,205)", "rgb(186,228,255)", "rgb(226,214,255)"];

export default {
	methods: {
		// 逻辑层下发的启停指令：seq 递增，幂等处理
		cmd(c, oldC, owner) {
			if (!c || typeof document === "undefined") return;
			if (this._seq === c.seq) return;
			this._seq = c.seq;
			if (c.on) this.start();
			else this.stop();
		},

		// 拿到宿主并挂上真正的 <canvas>（模板里的 <view> 只当宿主，避免 uni-canvas 组件的上下文差异）
		host() {
			const el = document.querySelector(".dv-sky");
			if (!el) return null;
			if (!this._cv) {
				const cv = document.createElement("canvas");
				cv.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:block";
				el.appendChild(cv);
				this._cv = cv;
				this._ctx = cv.getContext("2d");
				// 系统开了「减少动态效果」：只画一帧静止星空，不跑循环
				this._still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
			}
			return el;
		},

		// 尺寸与星点数：窗口变了才重建，星点数量按面积算并封顶，避免大屏上拖慢
		measure() {
			const el = document.querySelector(".dv-sky");
			const w = el.clientWidth;
			const h = el.clientHeight;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			if (w === this._w && h === this._h && dpr === this._dpr) return true;
			this._w = w;
			this._h = h;
			this._dpr = dpr;
			this._cv.width = Math.max(1, Math.round(w * dpr));
			this._cv.height = Math.max(1, Math.round(h * dpr));
			// 投影焦距取短边 0.62：远星聚在中间、近星才飞出边缘，这样屏幕内能留住足够多的星
			const n = Math.max(160, Math.min(480, Math.round(w * h * 0.0028)));
			this._stars = [];
			for (let i = 0; i < n; i++) this._stars.push(this.makeStar(true));
			return true;
		},

		// x/y 取 [-1,1]，z∈(0,1]：z 越小离观察者越近
		makeStar(anyZ) {
			return {
				x: Math.random() * 2 - 1,
				y: Math.random() * 2 - 1,
				z: anyZ ? 0.05 + Math.random() * 0.95 : 1,
				px: 0,
				py: 0,
				fresh: true,
				color: TINTS[(Math.random() * TINTS.length) | 0],
				ph: Math.random() * 6.283,
				tw: 0.6 + Math.random() * 2.2,
			};
		},

		start() {
			if (this._raf) return;
			if (!this.host()) {
				// 视图刚挂载时元素可能还没进文档：最多再等约 1 秒
				this._try = (this._try || 0) + 1;
				if (this._try > 60) return;
				setTimeout(() => this.start(), 16);
				return;
			}
			this._try = 0;
			this.measure();
			// canvas 跑起来了：CSS 兜底星点让位
			const el = document.querySelector(".dv-sky");
			if (el && el.parentNode) el.parentNode.classList.add("is-live");
			this._on = true;
			this._last = 0;
			this._v = 0.03;
			this._burstT = 4 + Math.random() * 3;
			this._bursting = false;
			this._cometT = 1.5 + Math.random() * 2.5;
			this._comet = null;
			if (this._still) {
				this.draw(0, 0.016);
				return;
			}
			this._raf = requestAnimationFrame((t) => this.frame(t));
		},

		stop() {
			this._on = false;
			if (this._raf) cancelAnimationFrame(this._raf);
			this._raf = 0;
		},

		// 约 40fps：星点在动但不需要 60 帧，省电
		frame(now) {
			if (!this._on) return;
			this._raf = requestAnimationFrame((t) => this.frame(t));
			if (now - (this._lastDraw || 0) < 24) return;
			const dt = this._last ? Math.min(0.05, (now - this._last) / 1000) : 0.016;
			this._last = now;
			this._lastDraw = now;
			this.measure();
			this.draw(now / 1000, dt);
		},

		// 柔光贴图：只画一次，之后近处亮星用 drawImage 贴上去（比每帧建径向渐变省得多）
		glow() {
			if (this._glow) return this._glow;
			const c = document.createElement("canvas");
			c.width = c.height = 64;
			const g = c.getContext("2d");
			const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
			rg.addColorStop(0, "rgba(224,234,255,0.95)");
			rg.addColorStop(0.3, "rgba(200,220,255,0.3)");
			rg.addColorStop(1, "rgba(200,220,255,0)");
			g.fillStyle = rg;
			g.fillRect(0, 0, 64, 64);
			this._glow = c;
			return c;
		},

		draw(t, dt) {
			const ctx = this._ctx;
			const w = this._w;
			const h = this._h;
			const dpr = this._dpr;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, w, h);

			// 速度：平时极慢地飘；每隔一阵爆发成"光速"，带拖尾，1.3 秒后回落
			if (!this._still) {
				this._burstT -= dt;
				if (this._burstT <= 0 && !this._bursting) {
					this._bursting = true;
					this._burstLeft = 1.3;
				}
				if (this._bursting) {
					this._burstLeft -= dt;
					if (this._burstLeft <= 0) {
						this._bursting = false;
						this._burstT = 9 + Math.random() * 7;
					}
				}
				const target = this._bursting ? 1.15 : 0.03;
				this._v += (target - this._v) * Math.min(1, dt * (this._bursting ? 4 : 1.6));
			}
			const v = this._v;
			// 拖尾系数：平时几乎没有，爆发时才拉长
			const tail = Math.min(0.92, v * 0.7);

			const cx = w / 2;
			const cy = h * 0.42;
			const f = Math.min(w, h) * 0.62;
			const stars = this._stars;
			ctx.lineCap = "round";
			for (let i = 0; i < stars.length; i++) {
				const s = stars[i];
				if (!this._still) s.z -= v * dt;
				if (s.z <= 0.04) {
					const n = this.makeStar(false);
					s.x = n.x;
					s.y = n.y;
					s.z = 1;
					s.fresh = true;
				}
				const sx = cx + (s.x / s.z) * f;
				const sy = cy + (s.y / s.z) * f;
				if (s.fresh) {
					s.px = sx;
					s.py = sy;
					s.fresh = false;
				}
				if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) {
					s.px = sx;
					s.py = sy;
					continue;
				}
				const k = 1 - s.z;
				const r = 0.5 + k * 1.7;
				// 亮度封顶 0.9：卡片是半透明的，星点透过来只剩两三成，压在文字下也不抢对比度
				const a = (0.25 + k * 0.65) * (0.72 + 0.28 * Math.sin(s.ph + t * s.tw));
				if (tail > 0.03) {
					const tx = sx + (s.px - sx) * tail;
					const ty = sy + (s.py - sy) * tail;
					ctx.strokeStyle = s.color;
					ctx.globalAlpha = Math.min(0.5, a * 0.65);
					ctx.lineWidth = r * 1.6;
					ctx.beginPath();
					ctx.moveTo(sx, sy);
					ctx.lineTo(tx, ty);
					ctx.stroke();
				}
				ctx.fillStyle = s.color;
				// 近处最亮的几颗贴一层柔光，像真的在发光
				if (k > 0.6) {
					const d = r * 9;
					ctx.globalAlpha = Math.min(0.6, a * 0.7);
					ctx.drawImage(this.glow(), sx - d / 2, sy - d / 2, d, d);
				}
				ctx.globalAlpha = Math.min(0.9, a);
				if (r < 1) ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
				else {
					ctx.beginPath();
					ctx.arc(sx, sy, r, 0, 6.283);
					ctx.fill();
				}
				s.px = sx;
				s.py = sy;
			}
			ctx.globalAlpha = 1;

			if (!this._still) this.drawComet(ctx, w, h, dt);
		},

		// 彗星：头部径向光晕 + 线性渐隐拖尾，整段淡入淡出
		drawComet(ctx, w, h, dt) {
			this._cometT -= dt;
			if (this._cometT <= 0 && !this._comet) {
				const dir = Math.random() < 0.5 ? 1 : -1;
				this._comet = {
					x: w * (0.15 + Math.random() * 0.7),
					y: h * (0.05 + Math.random() * 0.2),
					vx: dir * w * (0.5 + Math.random() * 0.3),
					vy: h * (0.32 + Math.random() * 0.22),
					t: 0,
					dur: 0.9 + Math.random() * 0.6,
					len: Math.min(w, h) * (0.24 + Math.random() * 0.12),
				};
			}
			const c = this._comet;
			if (!c) return;
			c.t += dt;
			const p = c.t / c.dur;
			if (p >= 1) {
				this._comet = null;
				this._cometT = 6 + Math.random() * 6;
				return;
			}
			const e = 1 - (1 - p) * (1 - p);
			const hx = c.x + c.vx * e;
			const hy = c.y + c.vy * e;
			const n = Math.hypot(c.vx, c.vy) || 1;
			const tx = hx - (c.vx / n) * c.len;
			const ty = hy - (c.vy / n) * c.len;
			const a = Math.sin(Math.PI * p);
			const g = ctx.createLinearGradient(hx, hy, tx, ty);
			g.addColorStop(0, "rgba(226,238,255," + (0.7 * a).toFixed(3) + ")");
			g.addColorStop(1, "rgba(226,238,255,0)");
			ctx.strokeStyle = g;
			ctx.lineWidth = 1.6;
			ctx.beginPath();
			ctx.moveTo(hx, hy);
			ctx.lineTo(tx, ty);
			ctx.stroke();
			const rg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 7);
			rg.addColorStop(0, "rgba(255,255,255," + (0.85 * a).toFixed(3) + ")");
			rg.addColorStop(1, "rgba(255,255,255,0)");
			ctx.fillStyle = rg;
			ctx.beginPath();
			ctx.arc(hx, hy, 7, 0, 6.283);
			ctx.fill();
		},
	},
};
</script>
