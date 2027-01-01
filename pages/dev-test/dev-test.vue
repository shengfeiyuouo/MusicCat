<template>
	<view class="dt-page">
		<!-- 顶栏：整屏测试（屏幕 / 坏点）时隐藏，把屏幕完整让给测试区 -->
		<view v-if="!isScreen && !isDeadpixel" class="dv-topbar">
			<view class="dv-topbar-line"></view>
			<view class="dv-back" @click="goBack">
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<text class="dv-title">{{ title }}</text>
			<view class="dv-topbar-spacer"></view>
		</view>

		<scroll-view
			class="dv-scroll"
			:class="{ 'dt-full': isScreen || isDeadpixel }"
			:scroll-y="!isScreen && !isDeadpixel"
			:show-scrollbar="false"
		>
			<view class="dt-body">
				<!-- 屏幕测试：点击切换纯色 -->
				<view v-if="isScreen" class="dt-screen-wrap">
					<view
						class="dt-screen-swatch"
						:style="{ backgroundColor: currentColor.value }"
						@click="nextColor"
					></view>
					<text class="dt-screen-info" :style="{ color: screenInk }">
						{{ currentColor.name }} · {{ colorIndex + 1 }} / {{ colors.length }}
					</text>
					<view class="dt-screen-exit" @click="goBack">退出</view>
				</view>

				<!-- 触控采样率 -->
				<view v-else-if="isTouch" class="dt-panel">
					<view class="dt-rate-box">
						<text class="dt-rate-value">{{ touchRate }}</text>
						<text class="dt-rate-unit">次/秒</text>
						<text class="dt-rate-sub">上一秒共 {{ touchCount }} 次 touchmove</text>
					</view>
					<view class="dt-touch-pad" @touchmove="onTouchMove">
						<text class="dt-touch-hint">按住此处快速来回滑动</text>
					</view>
				</view>

				<!-- 坏点划线：整屏画布 + 底部悬浮工具条。
				     画布与触摸都由视图层 renderjs 直接处理（模板只留一个 <view> 宿主）：
				     uni-app 的 <canvas> 组件在 App 端会包一层 uni-canvas，renderjs 的 :change 绑定
				     与触摸坐标都不可靠，之前正是因此画不出线。 -->
				<view v-else-if="isDeadpixel" class="dt-dead-wrap">
					<view
						class="dt-dead-canvas-host"
						:penclr="penClear"
						:change:penclr="penFx.clear"
					></view>
					<view class="dt-dead-bar">
						<text class="dt-dead-tip">在屏幕上划线涂抹，便于发现坏点 / 亮点</text>
						<view class="dt-dead-clear" @click="clearPen">清屏</view>
						<view class="dt-dead-exit" @click="goBack">退出</view>
					</view>
				</view>

				<!-- 振动测试 -->
				<view v-else-if="isVibrate" class="dt-panel">
					<view class="dt-icon">
						<view class="svg-html" v-html="icons.vib"></view>
					</view>
					<text class="dt-panel-sub">已振动 {{ vibrateCount }} 次</text>
					<view class="dt-btn-row">
						<view class="dt-btn" @click="doVibrate(false)">短振动</view>
						<view class="dt-btn" @click="doVibrate(true)">长振动</view>
					</view>
				</view>

				<!-- 闪光灯测试 -->
				<view v-else-if="isFlash" class="dt-panel">
					<view class="dt-icon">
						<view class="svg-html" v-html="icons.flash"></view>
					</view>
					<text class="dt-panel-sub">{{ flashState }}</text>
					<view class="dt-btn-row">
						<view class="dt-btn" :class="{ on: flashOn }" @click="toggleFlash">
							{{ flashOn ? "关闭闪光" : "开启闪光" }}
						</view>
					</view>
					<text class="dt-panel-tip">开启后请观察主摄闪光灯，8 秒后自动关闭</text>
				</view>

				<!-- 扬声器测试 -->
				<view v-else-if="isSpeaker" class="dt-panel">
					<view class="dt-icon">
						<view class="svg-html" v-html="icons.spk"></view>
					</view>
					<text class="dt-panel-sub">{{ audioPlaying ? "播放中…" : "点击播放提示音" }}</text>
					<view class="dt-btn-row">
						<view class="dt-btn" @click="playSound">播放提示音</view>
					</view>
				</view>

				<!-- 传感器数据 -->
				<view v-else-if="isSensor" class="dt-panel">
					<view class="dt-sensor-card">
						<text class="dt-sensor-title">加速度 (m/s²)</text>
						<text class="dt-sensor-row">X：{{ sensor.ax }}</text>
						<text class="dt-sensor-row">Y：{{ sensor.ay }}</text>
						<text class="dt-sensor-row">Z：{{ sensor.az }}</text>
					</view>
					<view class="dt-sensor-card">
						<text class="dt-sensor-title">陀螺仪 (rad/s)</text>
						<text class="dt-sensor-row">X：{{ sensor.gx }}</text>
						<text class="dt-sensor-row">Y：{{ sensor.gy }}</text>
						<text class="dt-sensor-row">Z：{{ sensor.gz }}</text>
					</view>
					<view class="dt-sensor-card">
						<text class="dt-sensor-title">距离传感器</text>
						<text class="dt-sensor-row">{{ sensor.distance }}</text>
					</view>
					<text v-if="!sensorSupport" class="dt-panel-tip">当前设备不支持传感器</text>
				</view>

				<!-- 光线传感器 -->
				<view v-else-if="isLight" class="dt-panel">
					<view class="dt-lux-box">
						<text class="dt-lux-value">{{ lux }}</text>
						<text class="dt-lux-unit">lux</text>
					</view>
					<text v-if="lightTip" class="dt-panel-tip">{{ lightTip }}</text>
				</view>

				<!-- 磁场 -->
				<view v-else-if="isMagnetic" class="dt-panel">
					<view class="dt-mag-box">
						<text class="dt-mag-value">{{ magnetic.direction }}</text>
						<text class="dt-mag-label">方向（精度 {{ magnetic.accuracy }}）</text>
					</view>
					<text v-if="magneticTip" class="dt-panel-tip">{{ magneticTip }}</text>
				</view>

				<!-- CPU / GPU 频率：当前值卡片 + 实时曲线 + 逐核进度条 -->
				<view v-else-if="isFreq" class="dt-panel">
					<view class="dt-freq-cards">
						<view class="dt-freq-card">
							<view class="dt-freq-name"><view class="dt-freq-dot cpu"></view><text>CPU</text></view>
							<text class="dt-freq-val">{{ cpuText }}</text>
							<text class="dt-freq-sub">最高 {{ cpuMaxText }}{{ cpuGovernor ? " · " + cpuGovernor : "" }}</text>
						</view>
						<view class="dt-freq-card">
							<view class="dt-freq-name"><view class="dt-freq-dot gpu"></view><text>GPU</text></view>
							<text class="dt-freq-val">{{ gpuText }}</text>
							<text class="dt-freq-sub">{{ gpuSub }}</text>
						</view>
					</view>

					<view class="dt-chart-box">
						<view class="dt-chart-head">
							<text>实时曲线</text>
							<text class="dt-chart-note">占各自最高频率的百分比 · 最近 30 秒</text>
						</view>
						<!-- 曲线由视图层 uPlot 绘制（renderjs），数据整份下发 -->
						<view class="dt-chart-host" :chartcmd="chartCmd" :change:chartcmd="chartFx.draw"></view>
					</view>

					<view v-if="cores.length" class="dt-cores">
						<view v-for="c in cores" :key="c.i" class="dt-core">
							<text class="dt-core-name">CPU{{ c.i }}</text>
							<view class="dt-core-bar">
								<view class="dt-core-fill" :style="{ width: corePct(c) + '%' }"></view>
							</view>
							<text class="dt-core-val">{{ c.mhz > 0 ? Math.round(c.mhz) + " MHz" : "-" }}</text>
						</view>
					</view>

					<text v-if="freqTip" class="dt-panel-tip">{{ freqTip }}</text>
				</view>

				<!-- GPU 识别 / 跑分：视图层用 detect-gpu 读取 GPU 型号并比对本地基准库 -->
				<view v-else-if="isGpu" class="dt-panel">
					<view class="dt-gpu-hero">
						<text class="dt-gpu-tier">{{ gpu.loading ? "…" : gpu.tierLabel }}</text>
						<text class="dt-gpu-tier-label">性能档位</text>
					</view>
					<view class="dt-gpu-card">
						<view class="dt-gpu-row">
							<text class="dt-gpu-k">GPU 型号</text>
							<text class="dt-gpu-v">{{ gpu.gpu || "-" }}</text>
						</view>
						<view class="dt-gpu-row">
							<text class="dt-gpu-k">渲染器</text>
							<text class="dt-gpu-v">{{ gpu.renderer || "-" }}</text>
						</view>
						<view class="dt-gpu-row">
							<text class="dt-gpu-k">基准帧率</text>
							<text class="dt-gpu-v">{{ gpu.fps ? gpu.fps + " fps" : "-" }}</text>
						</view>
						<view class="dt-gpu-row">
							<text class="dt-gpu-k">判定方式</text>
							<text class="dt-gpu-v">{{ gpu.type || "-" }}</text>
						</view>
						<view class="dt-gpu-row">
							<text class="dt-gpu-k">设备类型</text>
							<text class="dt-gpu-v">{{ gpu.isMobile == null ? "-" : (gpu.isMobile ? "移动设备" : "桌面设备") }}</text>
						</view>
						<view class="dt-gpu-row">
							<text class="dt-gpu-k">基准机型</text>
							<text class="dt-gpu-v">{{ gpu.device || "-" }}</text>
						</view>
						<view class="dt-gpu-row">
							<text class="dt-gpu-k">WebGL</text>
							<text class="dt-gpu-v">{{ gpu.glVersion || "-" }}</text>
						</view>
					</view>
					<view class="dt-btn-row">
						<view class="dt-btn" @click="retryGpu">{{ gpu.loading ? "检测中…" : "重新检测" }}</view>
					</view>
					<text v-if="gpu.error" class="dt-panel-tip">{{ gpu.error }}</text>
					<text v-else class="dt-panel-tip">GPU 型号与档位来自 detect-gpu 基准库（已内置离线数据），帧率取同型号设备参考值</text>
					<!-- 触发 renderjs 执行检测（逻辑层没有 WebGL / DOM） -->
					<view class="dt-gpu-host" :gpucmd="gpuCmd" :change:gpucmd="gpuFx.run"></view>
				</view>

				<!-- 更多测试 -->
				<view v-else class="dt-panel">
					<text class="dt-more-text">更多系统级测试（屏幕校准、距离感应、耳机插拔等）</text>
					<view class="dt-btn-row">
						<view class="dt-btn" @click="openMore">查看说明</view>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script>
import { pageOptions } from "../../js/dev-test.js";

export default {
	...pageOptions,
};
</script>

<!-- 视图层通道（renderjs）：逻辑层没有 DOM / WebGL，划线、曲线与 GPU 检测都在视图层完成。
     uPlot 与 detect-gpu 都以 ES 模块形式放在 js/ 下，不引入 npm 依赖，不影响 HBuilderX 打包。 -->
<script module="penFx" lang="renderjs">
export default {
	created() {
		// 视图层创建后在宿主 <view> 里自己建 canvas，并直接监听触摸（绕开逻辑层桥与 uni-canvas）
		this._try = 0;
		this.boot();
	},
	methods: {
		boot() {
			if (typeof document === "undefined") return;
			if (this._bound) return;
			const host = document.querySelector(".dt-dead-canvas-host");
			if (!host) {
				// 宿主可能还没进文档（或本页不是坏点测试）：短暂重试后放弃
				if ((this._try = (this._try || 0) + 1) < 40) setTimeout(() => this.boot(), 50);
				return;
			}
			const cv = document.createElement("canvas");
			cv.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:block";
			host.appendChild(cv);
			this._host = host;
			this._cv = cv;
			this._ctx = cv.getContext("2d");
			this._bound = true;
			this.syncSize();
			// 触摸直接绑在视图层：passive: false 才能 preventDefault 掉页面滚动/系统手势
			const opts = { passive: false };
			host.addEventListener("touchstart", (e) => this.onStart(e), opts);
			host.addEventListener("touchmove", (e) => this.onMove(e), opts);
			host.addEventListener("touchend", () => { this.last = null; });
			host.addEventListener("touchcancel", () => { this.last = null; });
		},
		// 画布像素尺寸 = 宿主 CSS 尺寸 × dpr，绘制坐标统一用相对宿主的 CSS 像素
		syncSize() {
			const host = this._host;
			const cv = this._cv;
			if (!host || !cv) return;
			const rect = host.getBoundingClientRect();
			const w = Math.max(1, Math.round(rect.width));
			const h = Math.max(1, Math.round(rect.height));
			const dpr = Math.min(window.devicePixelRatio || 1, 3);
			this._rect = rect;
			if (cv.width === Math.round(w * dpr) && cv.height === Math.round(h * dpr) && this._dpr === dpr) return;
			this._dpr = dpr;
			cv.width = Math.round(w * dpr);
			cv.height = Math.round(h * dpr);
			this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			this.last = null;
		},
		// 触点换算成相对画布左上角的坐标
		point(e) {
			const list = (e.touches && e.touches.length ? e.touches : e.changedTouches) || [];
			const t = list[0];
			if (!t || !this._host) return null;
			const r = this._host.getBoundingClientRect();
			this._rect = r;
			return { x: t.clientX - r.left, y: t.clientY - r.top };
		},
		dot(p) {
			const ctx = this._ctx;
			if (!ctx) return;
			ctx.fillStyle = "#ff3b30";
			ctx.beginPath();
			ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
			ctx.fill();
		},
		onStart(e) {
			if (!this._bound) return;
			if (e.cancelable) e.preventDefault();
			this.syncSize();
			this.last = null;
			const p = this.point(e);
			if (!p) return;
			this.dot(p);
			this.last = p;
		},
		onMove(e) {
			if (!this._bound) return;
			if (e.cancelable) e.preventDefault();
			const p = this.point(e);
			if (!p) return;
			const ctx = this._ctx;
			ctx.strokeStyle = "#ff3b30";
			ctx.lineCap = "round";
			ctx.lineJoin = "round";
			ctx.lineWidth = 4;
			if (this.last) {
				ctx.beginPath();
				ctx.moveTo(this.last.x, this.last.y);
				ctx.lineTo(p.x, p.y);
				ctx.stroke();
			}
			this.dot(p);
			this.last = p;
		},
		// 逻辑层点「清屏」：penClear 递增触发，幂等处理
		clear(c) {
			if (!this._bound) return;
			if (this._lastClr === c) return;
			this._lastClr = c;
			const cv = this._cv;
			const ctx = this._ctx;
			ctx.save();
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.clearRect(0, 0, cv.width, cv.height);
			ctx.restore();
			this.last = null;
		},
	},
};
</script>

<script module="chartFx" lang="renderjs">
import uPlot from "../../js/uplot.js";

// 固定 60 个点位（每 0.5 秒一个，约 30 秒），新数据靠右
const N = 60;
const XS = Array.from({ length: N }, (_, i) => i);

export default {
	methods: {
		// 收到一份完整曲线数据就更新 uPlot：新数据靠右，不足 60 点时左侧留空
		draw(c, oldC, owner) {
			if (!c || typeof document === "undefined") return;
			if (this._seq === c.n) return;
			this._seq = c.n;
			const host = document.querySelector(".dt-chart-host");
			if (!host) return;
			const w = host.clientWidth;
			const h = host.clientHeight;
			if (!(w > 0 && h > 0)) return;
			// 宿主被 v-if 重建过：旧图表作废，重新建
			if (this._chart && this._chart.root && this._chart.root.parentNode !== host) {
				try { this._chart.destroy(); } catch (e) {}
				this._chart = null;
			}
			if (!this._chart) {
				this._chart = this.create(host, w, h);
				this._w = w;
				this._h = h;
			} else if (w !== this._w || h !== this._h) {
				// 横竖屏切换 / 尺寸变化时同步图表尺寸
				this._w = w;
				this._h = h;
				this._chart.setSize({ width: w, height: h });
				this.style(this._chart, w, h);
			}
			this._chart.setData([XS, this.pad(c.cpu), this.pad(c.gpu)]);
		},
		// 数据右对齐：不足 60 个时前面补 null（uPlot 把 null 当断点，不连线）
		pad(arr) {
			const a = (arr || []).slice(-N);
			const out = new Array(N - a.length).fill(null);
			for (let i = 0; i < a.length; i++) {
				out.push(Math.max(0, Math.min(100, Number(a[i]) || 0)));
			}
			return out;
		},
		create(host, w, h) {
			host.innerHTML = "";
			const axisFont = "10px -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";
			// 面积渐变：从上到下淡出
			const fillOf = (rgb) => (u) => {
				const ctx = u.ctx;
				const top = u.bbox.top / (window.devicePixelRatio || 1);
				const bottom = (u.bbox.top + u.bbox.height) / (window.devicePixelRatio || 1);
				const g = ctx.createLinearGradient(0, top, 0, bottom);
				g.addColorStop(0, `rgba(${rgb},0.26)`);
				g.addColorStop(1, `rgba(${rgb},0)`);
				return g;
			};
			const blank = XS.map(() => null);
			const chart = new uPlot(
				{
					width: w,
					height: h,
					padding: [8, 6, 2, 2],
					legend: { show: false },
					cursor: { drag: { x: false, y: false }, points: { show: false } },
					scales: {
						x: { time: false, range: [0, N - 1] },
						y: { range: [0, 100] },
					},
					axes: [
						{
							stroke: "#6d6f74",
							font: axisFont,
							size: 22,
							grid: { show: false },
							ticks: { show: false },
							splits: () => [0, N - 1],
							values: (u, splits) => splits.map((v) => (v <= 0 ? "30 秒前" : "现在")),
						},
						{
							stroke: "#6d6f74",
							font: axisFont,
							size: 28,
							grid: { stroke: "rgba(255,255,255,0.08)", width: 1 },
							ticks: { show: false },
							splits: () => [0, 25, 50, 75, 100],
							values: (u, splits) => splits.map((v) => v + "%"),
						},
					],
					series: [
						{ label: "时间" },
						{ label: "CPU", stroke: "#82abe9", width: 2, fill: fillOf("130,171,233") },
						{ label: "GPU", stroke: "#f0a35e", width: 2, fill: fillOf("240,163,94") },
					],
				},
				[XS, blank, blank],
				host
			);
			this.style(chart, w, h);
			return chart;
		},
		// App 端 renderjs 动态插入的 DOM 不能指望外部样式表生效：
		// 关键布局直接写成内联样式，否则 canvas 会按物理像素尺寸（CSS 宽高 × dpr）撑开，
		// 把图表卡片撑破、盖到下面的逐核列表上
		style(chart, w, h) {
			const root = chart.root;
			if (!root) return;
			root.style.position = "relative";
			root.style.width = w + "px";
			root.style.height = h + "px";
			root.style.maxWidth = "100%";
			root.style.overflow = "hidden";
			root.style.lineHeight = "1";
			const wrap = root.querySelector(".u-wrap");
			if (wrap) wrap.style.position = "relative";
			const abs = root.querySelectorAll(".u-over, .u-under, .u-axis, .u-cursor-x, .u-cursor-y, .u-select");
			for (let i = 0; i < abs.length; i++) abs[i].style.position = "absolute";
			const cvs = root.querySelectorAll("canvas");
			for (let i = 0; i < cvs.length; i++) {
				const s = cvs[i].style;
				s.display = "block";
				s.position = "relative";
				s.width = "100%";
				s.height = "100%";
			}
		},
	},
};
</script>

<script module="gpuFx" lang="renderjs">
import { getGPUTier } from "../../js/detect-gpu.js";
import BENCHMARKS from "../../js/detect-gpu-benchmarks.js";

// 读取原始 GPU 渲染器与 WebGL 信息（detect-gpu 内部会归一化型号名，原始串单独取）
function readGL() {
	const out = { renderer: "", glVersion: "" };
	try {
		const cv = document.createElement("canvas");
		const gl = cv.getContext("webgl") || cv.getContext("experimental-webgl");
		if (!gl) return out;
		const ext = gl.getExtension("WEBGL_debug_renderer_info");
		const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
		out.renderer = r ? String(r) : "";
		out.glVersion = gl.getParameter(gl.VERSION) || "";
	} catch (e) {}
	return out;
}

export default {
	methods: {
		// 视图层执行 detect-gpu：用本地基准数据离线比对，结果回传逻辑层展示
		async run(cmd, oldCmd, owner) {
			if (!cmd || typeof document === "undefined") return;
			if (this._seq === cmd.seq) return;
			this._seq = cmd.seq;
			if (this._running) return;
			this._running = true;
			const payload = { ok: false };
			try {
				const r = await getGPUTier({
					loadBenchmarks: async (file) => {
						const arr = BENCHMARKS[file];
						if (!arr) throw new Error("本地基准库缺少 " + file);
						return arr;
					},
				});
				payload.ok = true;
				payload.data = r || {};
				payload.gl = readGL();
			} catch (e) {
				payload.error = (e && e.message) || "检测失败";
			}
			this._running = false;
			if (owner && owner.callMethod) owner.callMethod("onGpuResult", payload);
		},
	},
};
</script>
