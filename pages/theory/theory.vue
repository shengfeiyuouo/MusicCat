<template>
	<view class="single-note-page th-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">{{ mode === "read" ? "第 " + cur.n + " 课" : "基本乐理" }}</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<!-- ==================== 章节目录 ==================== -->
		<scroll-view
			v-if="mode === 'list'"
			key="th-list"
			class="th-scroll"
			scroll-y
			:scroll-top="listScroll"
			@scroll="onListScroll"
		>
			<view class="th-wrap th-anim">
				<!-- 头图：内容量 + 学习进度 -->
				<view class="th-hero">
					<text class="th-hero-kicker">基础乐理 · 从唱名到和弦</text>
					<text class="th-hero-title">从零开始，把乐谱真正看懂</text>

					<view class="th-hero-stats">
						<view class="th-stat">
							<text class="th-stat-v">{{ totalChapters }}</text>
							<text class="th-stat-k">课</text>
						</view>
						<view class="th-stat">
							<text class="th-stat-v">{{ modules.length }}</text>
							<text class="th-stat-k">板块</text>
						</view>
						<view class="th-stat">
							<text class="th-stat-v">{{ totalFigs }}</text>
							<text class="th-stat-k">张图</text>
						</view>
					</view>

					<view class="th-progress">
						<view class="th-progress-row">
							<text class="th-progress-label">已学 {{ readTotal }} / {{ totalChapters }} 课</text>
							<text class="th-progress-pct">{{ readPercent }}%</text>
						</view>
						<view class="th-bar"><view class="th-bar-fill" :style="{ width: readPercent + '%' }"></view></view>
					</view>
				</view>

				<!-- 板块手风琴 -->
				<view class="th-list">
					<view v-for="(m, i) in modules" :key="m.id" class="th-mod" :class="{ open: isOpen(m) }">
						<view class="th-mod-head" hover-class="th-mod-press" :hover-stay-time="60" @click="toggle(m)">
							<text class="th-mod-idx">{{ cnNum[i] }}</text>
							<view class="th-mod-info">
								<text class="th-mod-name">{{ m.name }}</text>
								<text class="th-mod-desc">{{ m.desc }}</text>
							</view>
							<text class="th-mod-count" :class="{ done: readCountOf(m) === m.chapters.length }"
								>{{ readCountOf(m) }}/{{ m.chapters.length }}</text
							>
							<view class="th-chev" :class="{ open: isOpen(m) }"></view>
						</view>
						<view v-if="isOpen(m)" class="th-chaps">
							<view
								v-for="c in m.chapters"
								:key="c.n"
								class="th-chap"
								hover-class="th-chap-press"
								:hover-stay-time="60"
								@click="openChapter(c)"
							>
								<text class="th-chap-no">{{ pad(c.n) }}</text>
								<text class="th-chap-title">{{ c.t }}</text>
								<text v-if="c.x" class="th-chap-tag">拓展</text>
								<view class="th-dot" :class="{ on: isRead(c.n) }"></view>
							</view>
						</view>
					</view>
				</view>

				<view class="th-foot"><text>按板块顺序整理，从唱名、音名一路到调式与和弦，建议按顺序学</text></view>
			</view>
		</scroll-view>

		<!-- ==================== 章节阅读 ==================== -->
		<scroll-view
			v-else
			key="th-read"
			class="th-scroll th-read-scroll"
			scroll-y
			:scroll-top="readScroll"
			:autocmd="autoCmd"
			:change:autocmd="autoFx.cmd"
			@scroll="onReadScroll"
		>
			<view class="th-read th-anim" :style="readVars">
				<view class="th-read-head" :key="'h' + cur.n">
					<view class="th-read-tags">
						<text class="th-read-no">第 {{ cur.n }} 课</text>
						<text v-if="cur.x" class="th-read-tag">拓展 · 选学</text>
						<text v-if="isRead(cur.n)" class="th-read-tag th-read-tag--done">已学</text>
					</view>
					<text class="th-read-title">{{ cur.t }}</text>
					<text class="th-read-meta">{{ readMeta }}</text>
				</view>

				<!-- 原书页内顺序：段落 + 要点图（谱例 / 表格 / 红框标注） -->
				<view class="th-read-body">
					<template v-for="(it, i) in items">
						<view v-if="it.k === 'p'" :key="'p' + i" class="th-para" :class="{ 'th-para--head': isHead(it) }">
							<text class="th-para-text">{{ it.v }}</text>
						</view>
						<view
							v-else
							:key="'i' + i"
							class="th-fig"
							hover-class="th-fig-press"
							:hover-stay-time="80"
							@click="previewFig(i)"
						>
							<image class="th-fig-img" :src="it.s" mode="widthFix" lazy-load></image>
							<view class="th-fig-tip">
								<view class="th-fig-tip-icon"><view class="svg-html" v-html="svgs.th_zoom"></view></view>
								<text>查看原图</text>
							</view>
						</view>
					</template>
					<view v-if="!items.length" class="th-para"><text class="th-para-text">本课内容都在原图里，点开慢慢看。</text></view>
				</view>

				<!-- 底部导航：主操作是「下一课」，相邻课标题直接写在按钮里 -->
				<view class="th-read-nav">
					<view
						class="th-nav-btn"
						:class="{ off: !hasPrev }"
						hover-class="th-nav-press"
						:hover-stay-time="80"
						@click="hasPrev && goAdjacent(-1)"
					>
						<text class="th-nav-label">上一课</text>
						<text class="th-nav-title">{{ prevLesson ? prevLesson.t : "已是第一课" }}</text>
					</view>
					<view
						class="th-nav-btn th-nav-btn--main"
						:class="{ off: !hasNext }"
						hover-class="th-nav-press"
						:hover-stay-time="80"
						@click="hasNext && goAdjacent(1)"
					>
						<text class="th-nav-label">下一课</text>
						<text class="th-nav-title">{{ nextLesson ? nextLesson.t : "已是最后一课" }}</text>
					</view>
				</view>

				<view class="th-read-back" hover-class="th-read-back-press" :hover-stay-time="80" @click="goBack">
					<view class="th-read-back-icon"><view class="svg-html" v-html="svgs.th_list"></view></view>
					<text>返回目录</text>
				</view>

				<view class="th-read-foot"><text>P{{ cur.p }} · 共 {{ totalChapters }} 课</text></view>
			</view>
		</scroll-view>

		<!-- ==================== 阅读辅助：高斯模糊悬浮圆 ==================== -->
		<view v-if="mode === 'read'" class="th-fab-layer" :class="{ tucked: panel === 'style' }">
			<!-- 展开时点空白处收起；不挡滚动（transparent + 只吃 click） -->
			<view v-if="fabOpen" class="th-fab-scrim" @click="closeFab"></view>

			<view class="th-fab" :class="{ open: fabOpen, idle: fabIdle && !fabOpen }" :style="fabStyle">
				<!-- 三个功能圆：从主圆圆心沿扇面冒出去 -->
				<view
					v-for="s in subList"
					:key="s.k"
					class="th-sub"
					:class="{ on: s.on }"
					:style="{
						transform: fabOpen ? 'translate(' + s.dx + 'px,' + s.dy + 'px) scale(1)' : 'translate(0,0) scale(0.2)',
						opacity: fabOpen ? 1 : 0,
						transitionDelay: fabOpen ? s.delay + 'ms' : '0ms',
					}"
					@click="pickSub(s.k)"
				>
					<view class="th-sub-icon"><view class="svg-html" v-html="svgs[s.icon]"></view></view>
					<text class="th-sub-label">{{ s.label }}</text>
				</view>

				<!-- 主圆：按住可拖动，轻点展开 -->
				<view
					class="th-fab-main"
					hover-class="th-fab-press"
					:hover-stay-time="80"
					@touchstart="onFabTouchStart"
					@touchmove.stop.prevent="onFabTouchMove"
					@touchend="onFabTouchEnd"
					@touchcancel="onFabTouchEnd"
					@click="onFabClick"
				>
					<view class="th-fab-icon" :class="{ open: fabOpen }"><view class="svg-html" v-html="svgs.th_plus"></view></view>
				</view>
			</view>
		</view>

		<!-- ==================== 样式面板：字号 / 字色 无极调节 ==================== -->
		<view v-if="panel === 'style'" class="th-panel-scrim" @click="closePanel"></view>
		<view v-if="panel === 'style'" class="th-panel" :class="themeClass">
			<view class="th-panel-grip"></view>
			<view class="th-panel-head">
				<text class="th-panel-title">阅读样式</text>
				<view class="th-panel-reset" hover-class="th-clear-press" :hover-stay-time="60" @click="resetStyle">
					<view class="th-panel-reset-icon"><view class="svg-html" v-html="svgs.th_reset"></view></view>
					<text>恢复默认</text>
				</view>
			</view>

			<!-- 字号：无极滑块 + 两侧快捷步进 -->
			<view class="th-row">
				<text class="th-row-label">字号</text>
				<view class="th-step" hover-class="th-clear-press" :hover-stay-time="60" @click="stepFs(-1)"><text>A-</text></view>
				<slider
					class="th-slider"
					:min="0.8"
					:max="1.8"
					:step="0.01"
					:value="fs"
					:block-size="22"
					activeColor="#7BA05B"
					backgroundColor="rgba(58,54,46,0.14)"
					@changing="onFs"
					@change="onFs"
				/>
				<view class="th-step" hover-class="th-clear-press" :hover-stay-time="60" @click="stepFs(1)"><text>A+</text></view>
				<text class="th-row-val">{{ fsPercent }}</text>
			</view>

			<!-- 字色：色相环。点/拖环上任意位置即取该色相，正文实时变色 -->
			<view class="th-wheel-row">
				<view class="th-wheel" :wheelcmd="wheelCmd" :change:wheelcmd="autoFx.bindWheel">
					<view class="svg-html" v-html="wheelSvg"></view>
					<view class="th-wheel-core" :style="{ color: hueInk }"><text>文</text></view>
					<view class="th-wheel-handle" :class="{ off: hue < 0 }" :style="wheelHandleStyle"></view>
				</view>
			</view>
		</view>

		<!-- ==================== 自动滚动：速度档 + 暂停 ==================== -->
		<view v-if="autoOn" class="th-auto-bar" :class="themeClass">
			<text class="th-auto-label" @click.stop="stopAuto('')">自动滚动中 · 轻触正文即停</text>
			<view class="th-auto-seg">
				<view
					v-for="(t, i) in ['慢', '中', '快']"
					:key="t"
					class="th-auto-opt"
					:class="{ on: speedLevel === i }"
					hover-class="th-clear-press"
					:hover-stay-time="60"
					@click="setSpeed(i)"
				>
					<text>{{ t }}</text>
				</view>
			</view>
			<view class="th-auto-stop" hover-class="th-auto-stop-press" :hover-stay-time="90" @click.stop="stopAuto('')">
				<view class="th-auto-stop-icon"><view class="svg-html" v-html="svgs.th_pause"></view></view>
			</view>
		</view>

		<!-- 要点图共享元素查看器：从缩略图原位展开、关闭缩回原位 -->
		<image-zoom
			:show="figViewer.show"
			:urls="figUrls"
			:index="figViewer.index"
			:anchor="figViewer.anchor"
			:radius="figViewer.radius"
			@change="onFigViewerChange"
			@closed="onFigViewerClosed"
		></image-zoom>
	</view>
</template>
<script>
import { pageOptions } from "../../js/theory.js";
import ImageZoom from "../../components/image-zoom/image-zoom.vue";

// methods / computed 全部在 js/theory.js 的 pageOptions 里，这里只展开。
export default {
	...pageOptions,
	components: { ImageZoom },
};
</script>


<!-- 视图层通道（renderjs）：逻辑层没有 DOM，自动滚动的逐帧推进与色相环取色都必须在视图层做 -->
<script module="autoFx" lang="renderjs">
export default {
	methods: {
		// ================= 自动滚动 =================
		cmd(c, oldC, owner) {
			if (!c || typeof document === "undefined" || !owner) return;
			// 同一个 seq 只处理一次，避免数据层重复下发时反复重启
			if (this._seq === c.seq) return;
			this._seq = c.seq;
			// 一次滑行：像素 / 滑行时长 / 之后停顿时长，都由逻辑层按档位下发
			this._step = c.step || 40;
			this._glideMs = c.glide || 420;
			this._restMs = c.rest == null ? 1500 : c.rest;
			this._owner = owner;
			if (!c.on) {
				this.halt();
				return;
			}
			this._try = 0;
			this.run();
		},
		// 找到阅读区里真正能滚的那个节点。
		// App 端 uni-scroll-view 的结构是：uni-scroll-view > div.uni-scroll-view（overflow-y:auto）
		//   > div > div.uni-scroll-view-content —— 只有中间那层是滚动容器，所以必须按 overflow 找，
		//   只看 scrollHeight 会把外层容器误当成滚动层。
		scroller() {
			// 阅读区的 scroll-view；类名万一没落到组件根上，就退一步找页面上唯一的 scroll-view
			const host =
				document.querySelector(".th-read-scroll") || document.querySelector("uni-scroll-view");
			if (!host) return { el: null, why: "missing" };
			const cands = [host].concat(Array.prototype.slice.call(host.querySelectorAll("div")));
			let fallback = null;
			for (let i = 0; i < cands.length; i++) {
				const el = cands[i];
				if (el.scrollHeight <= el.clientHeight + 4) continue;
				const oy = getComputedStyle(el).overflowY;
				if (oy === "auto" || oy === "scroll") return { el: el, why: "" };
				if (!fallback) fallback = el;
			}
			// 找到了内容但没有 overflow:auto 的层：内容太短，本来就滚不动
			if (fallback) return { el: null, why: "short" };
			return { el: null, why: "missing" };
		},
		run() {
			// 改速度会重发指令：先把上一轮循环停掉，否则两个 rAF 同时跑，速度直接翻倍
			if (this._raf) cancelAnimationFrame(this._raf);
			this._raf = 0;
			const hit = this.scroller();
			if (!hit.el) {
				// 视图刚挂载时元素可能还没进文档：最多再等 1 秒，仍不行就如实告诉逻辑层
				if (++this._try > 60) {
					this.halt();
					if (this._owner) this._owner.callMethod("stopAuto", hit.why === "short" ? "short" : "fail");
					return;
				}
				this._raf = requestAnimationFrame(() => this.run());
				return;
			}
			const el = hit.el;
			this._el = el;
			this._last = 0;
			// 从当前位置立刻滑一段，之后进入停顿；读者看清了再滑下一段
			this._pos = el.scrollTop;
			this._beginGlide();
			// 手指碰到内容就停：读者想自己看的时候不该被抢走
			if (this._boundEl !== el) {
				this._bound = (e) => {
					if (!this._on) return;
					const t = e && e.target;
					// 点在悬浮圆/面板/速度条上不算打断
					if (t && t.closest && (t.closest(".th-fab") || t.closest(".th-panel") || t.closest(".th-auto-bar"))) return;
					this.halt();
					if (this._owner) this._owner.callMethod("stopAuto", "touch");
				};
				el.addEventListener("touchstart", this._bound, { passive: true });
				el.addEventListener("mousedown", this._bound);
				this._boundEl = el;
			}
			this._on = true;
			this._raf = requestAnimationFrame((t) => this.tick(t));
		},
		// 开始一段滑行：到本档的步距为止，最多滑到底
		_beginGlide() {
			const el = this._el;
			const max = Math.max(0, el.scrollHeight - el.clientHeight);
			this._phase = "glide";
			this._gt = 0;
			this._from = this._pos;
			this._to = Math.min(max, this._pos + this._step);
		},
		// 滑一下 → 顿一下 → 再滑一下。停顿时间是留给眼睛的，不是卡顿。
		tick(now) {
			if (!this._on || !this._el) return;
			const el = this._el;
			const dt = this._last ? Math.min(64, now - this._last) : 16;
			this._last = now;
			// 读者自己拖过内容：以真实位置为准，重新从当前处滑一段
			if (typeof this._pos !== "number" || Math.abs(el.scrollTop - this._pos) > 2) {
				this._pos = el.scrollTop;
				this._beginGlide();
			}
			if (this._phase === "rest") {
				this._rest -= dt;
				if (this._rest <= 0) this._beginGlide();
			} else {
				this._gt += dt;
				const p = Math.min(1, this._gt / this._glideMs);
				// 起停柔和：缓出曲线，别让文字突然窜出去又急刹
				const ease = 1 - (1 - p) * (1 - p);
				const target = this._from + (this._to - this._from) * ease;
				const next = Math.max(this._from, Math.min(this._to, Math.round(target)));
				if (next !== this._pos) {
					this._pos = next;
					el.scrollTop = next;
				}
				if (p >= 1) {
					// 这一段滑到底了：直接结束，不再让人读空白
					if (this._to >= el.scrollHeight - el.clientHeight - 1) {
						this.halt();
						if (this._owner) this._owner.callMethod("stopAuto", "end");
						return;
					}
					this._phase = "rest";
					this._rest = this._restMs;
				}
			}
			this._raf = requestAnimationFrame((t) => this.tick(t));
		},
		halt() {
			this._on = false;
			if (this._raf) cancelAnimationFrame(this._raf);
			this._raf = 0;
			this._last = 0;
		},

		// ================= 色相环取色 =================
		// 逻辑层拿不到 getBoundingClientRect，角度只能在视图层算；算完把色相回传逻辑层。
		bindWheel(c, oldC, owner) {
			if (typeof document === "undefined" || !owner) return;
			this._wheelOwner = owner;
			// document 级的 mousemove / mouseup 只挂一次：
			// 样式面板是 v-if 挂载的，每次打开都是新元素，原写法每开一次面板
			// 就往 document 上多挂一对监听且永不摘除，反复开关会越积越多。
			if (!this._wheelDocBound) {
				this._wheelDocBound = true;
				document.addEventListener("mousemove", (e) => {
					if (!this._wheelDragging) return;
					this._wheelSend(e.clientX, e.clientY);
				});
				document.addEventListener("mouseup", () => {
					this._wheelDragging = false;
				});
			}
			const tryBind = (n) => {
				const el = document.querySelector(".th-wheel");
				if (!el) {
					// 面板是抽屉动画挂上来的，元素进文档可能晚几帧
					if (n > 0) requestAnimationFrame(() => tryBind(n - 1));
					return;
				}
				if (el.__wheelBound) return;
				el.__wheelBound = true;
				this._wheelEl = el;
				// 0° 在正上方，顺时针增加，与色环的画法一致
				const pick = (cx, cy) => {
					const r = el.getBoundingClientRect();
					const dx = cx - (r.left + r.width / 2);
					const dy = cy - (r.top + r.height / 2);
					if (!dx && !dy) return -1;
					let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
					if (deg < 0) deg += 360;
					return Math.round(deg) % 360;
				};
				this._wheelPick = pick;
				const send = (v) => {
					if (v >= 0 && this._wheelOwner) this._wheelOwner.callMethod("setHue", v);
				};
				this._wheelSend = (cx, cy) => send(pick(cx, cy));
				el.addEventListener(
					"touchstart",
					(e) => {
						const t = e.touches[0];
						this._wheelDragging = true;
						send(pick(t.clientX, t.clientY));
						if (e.cancelable) e.preventDefault();
					},
					{ passive: false }
				);
				el.addEventListener(
					"touchmove",
					(e) => {
						if (!this._wheelDragging) return;
						const t = e.touches[0];
						send(pick(t.clientX, t.clientY));
						if (e.cancelable) e.preventDefault();
					},
					{ passive: false }
				);
				el.addEventListener("touchend", () => {
					this._wheelDragging = false;
				});
				el.addEventListener("touchcancel", () => {
					this._wheelDragging = false;
				});
				// 鼠标（H5 / 平板外接鼠标）
				el.addEventListener("mousedown", (e) => {
					this._wheelDragging = true;
					send(pick(e.clientX, e.clientY));
					e.preventDefault();
				});
			};
			tryBind(45);
		},
	},
};
</script>
