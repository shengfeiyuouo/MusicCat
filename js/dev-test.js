// 开发者模式 - 测试详情页：11 项硬件/屏幕测试。
// 端能力差异大：能用 uni/plus API 的真实采集，没有标准接口的不编造，明确提示。
import APP_SVGS from "./app-svgs.js";

// 屏幕测试的纯色序列（dark = 深色底，提示文字改用浅色，否则黑底黑字看不见）
const SCREEN_COLORS = [
	{ name: "白色", value: "#ffffff", dark: false },
	{ name: "黑色", value: "#000000", dark: true },
	{ name: "红色", value: "#ff0000", dark: false },
	{ name: "绿色", value: "#00ff00", dark: false },
	{ name: "蓝色", value: "#0000ff", dark: true },
	{ name: "黄色", value: "#ffff00", dark: false },
	{ name: "青色", value: "#00ffff", dark: false },
	{ name: "品红", value: "#ff00ff", dark: false },
	{ name: "灰色", value: "#808080", dark: false },
];

// 大图标：用内联 SVG，不依赖字体里有没有 ↯ ✦ 这类符号（部分机型会显示成方块）
const ICONS = {
	vib: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="16" y="8" width="16" height="32" rx="4" stroke="currentColor" stroke-width="3.2"/><path d="M9 16c-2.6 4.8-2.6 11.2 0 16M39 16c2.6 4.8 2.6 11.2 0 16M4.5 12c-4 7.4-4 16.6 0 24M43.5 12c4 7.4 4 16.6 0 24" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
	flash: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M27 4L10 27h11l-2 17 19-25H26l1-15z" fill="currentColor"/></svg>`,
	spk: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M6 18h8l11-9v30l-11-9H6z" fill="currentColor"/><path d="M31 17c3 3.8 3 10.2 0 14M36.5 11.5c5.6 6.8 5.6 18.2 0 25" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>`,
};

// ---------- CPU / GPU 频率：Android 读 sysfs，其他平台明确提示 ----------
// 节点路径因厂商而异：按顺序探测，命中即用；单位靠量级判断（Hz / kHz / MHz）
const GPU_NODES = [
	{ cur: "/sys/class/kgsl/kgsl-3d0/devfreq/cur_freq", max: "/sys/class/kgsl/kgsl-3d0/devfreq/max_freq", busy: "/sys/class/kgsl/kgsl-3d0/gpubusy" },
	{ cur: "/sys/class/kgsl/kgsl-3d0/gpuclk", max: "/sys/class/kgsl/kgsl-3d0/max_freq", busy: "/sys/class/kgsl/kgsl-3d0/gpubusy" },
	{ cur: "/sys/class/devfreq/gpufreq/cur_freq", max: "/sys/class/devfreq/gpufreq/max_freq", busy: "" },
	{ cur: "/proc/gpufreq/gpufreq_cur_freq", max: "/proc/gpufreq/gpufreq_max_freq", busy: "" },
	{ cur: "/proc/gpuinfo", max: "", busy: "" },
];
const HIST_MAX = 60; // 曲线保留最近 60 个采样点（每 0.5 秒一个，约 30 秒）

// 读一行 sysfs 文本；节点不存在 / 没权限一律返回空串，绝不编造
function readSys(path) {
	// #ifdef APP-PLUS
	if (!path) return "";
	try {
		const File = plus.android.importClass("java.io.File");
		const FileReader = plus.android.importClass("java.io.FileReader");
		const BufferedReader = plus.android.importClass("java.io.BufferedReader");
		const f = new File(path);
		if (!f.exists()) return "";
		const r = new BufferedReader(new FileReader(f));
		const line = r.readLine();
		r.close();
		return line == null ? "" : String(line).trim();
	} catch (e) {
		return "";
	}
	// #endif
	return "";
}

// 列目录名（用于找 Mali GPU 的平台节点）；失败返回空数组
function listDir(path) {
	// #ifdef APP-PLUS
	try {
		const File = plus.android.importClass("java.io.File");
		const arr = new File(path).listFiles();
		const out = [];
		if (arr) for (let i = 0; i < arr.length; i++) out.push(String(arr[i].getName()));
		return out;
	} catch (e) {
		return [];
	}
	// #endif
	return [];
}

// 频率统一换算成 MHz：量级判断单位（> 2e7 视为 Hz，> 2e4 视为 kHz，否则已是 MHz）
function toMHz(raw) {
	const v = Number(raw);
	if (!isFinite(v) || v <= 0) return 0;
	if (v > 20000000) return v / 1000000;
	if (v > 20000) return v / 1000;
	return v;
}

function fmtMHz(mhz) {
	if (!(mhz > 0)) return "-";
	if (mhz >= 1000) return (mhz / 1000).toFixed(2) + " GHz";
	return Math.round(mhz) + " MHz";
}

// Adreno 的 gpubusy 是 "busy idle" 两个计数；Mali 的 utilization 直接是百分比
function parseBusy(raw) {
	const p = String(raw || "").trim().split(/\s+/);
	if (p.length >= 2) {
		const a = Number(p[0]);
		const b = Number(p[1]);
		if (isFinite(a) && isFinite(b) && a + b > 0) return Math.round((a / (a + b)) * 100);
	}
	const v = Number(p[0]);
	return isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : -1;
}

export const pageOptions = {
	data() {
		return {
			svgs: APP_SVGS,
			icons: ICONS,
			type: "",
			title: "测试",
			// 屏幕测试
			colors: SCREEN_COLORS,
			colorIndex: 0,
			// 触控采样率
			touchRate: "-",
			touchCount: 0,
			touchTiming: false,
			// 坏点划线：画布与触摸都在视图层（renderjs），逻辑层只负责发清屏指令
			penClear: 0,
			// 振动
			vibrateCount: 0,
			// 闪光灯
			flashState: "未开启",
			flashOn: false,
			// 扬声器
			audioPlaying: false,
			// 传感器
			sensor: { ax: "-", ay: "-", az: "-", gx: "-", gy: "-", gz: "-", distance: "-" },
			sensorSupport: true,
			// 光线
			lux: "-",
			lightTip: "",
			// 磁场
			magnetic: { direction: "-", accuracy: "-" },
			magneticTip: "",
			// CPU / GPU 频率
			cores: [], // [{ i, cur, mhz }]
			cpuMax: 0,
			cpuGovernor: "",
			gpuNode: null, // { cur, max, busy }
			gpuMax: 0,
			gpuBusy: -1,
			cpuAvg: 0,
			gpuNow: 0,
			cpuHist: [],
			gpuHist: [],
			chartSeq: 0,
			chartCmd: null,
			freqTip: "",
			// GPU 识别 / 跑分（视图层 detect-gpu 检测后回填）
			gpuCmd: { seq: 0 },
			gpu: {
				loading: true,
				error: "",
				gpu: "",
				renderer: "",
				tier: -1,
				tierLabel: "检测中",
				fps: 0,
				type: "",
				device: "",
				isMobile: null,
				glVersion: "",
			},
		};
	},
	computed: {
		currentColor() {
			return this.colors[this.colorIndex] || { name: "-", value: "#000", dark: true };
		},
		// 提示文字跟着底色走：深色底用浅字，浅色底用深字
		screenInk() {
			return this.currentColor.dark ? "rgba(255,255,255,0.78)" : "rgba(0,0,0,0.55)";
		},
		isScreen() { return this.type === "screen"; },
		isTouch() { return this.type === "touch"; },
		isDeadpixel() { return this.type === "deadpixel"; },
		isVibrate() { return this.type === "vibrate"; },
		isFlash() { return this.type === "flash"; },
		isSpeaker() { return this.type === "speaker"; },
		isSensor() { return this.type === "sensor"; },
		isLight() { return this.type === "light"; },
		isMagnetic() { return this.type === "magnetic"; },
		isFreq() { return this.type === "freq"; },
		isGpu() { return this.type === "gpu"; },
		isMore() { return this.type === "more"; },
		cpuText() { return fmtMHz(this.cpuAvg); },
		cpuMaxText() { return fmtMHz(this.cpuMax); },
		gpuText() { return fmtMHz(this.gpuNow); },
		gpuMaxText() { return fmtMHz(this.gpuMax); },
		gpuSub() {
			if (!this.gpuNode) return "系统未开放节点";
			const parts = ["最高 " + this.gpuMaxText];
			if (this.gpuBusy >= 0) parts.push("占用 " + this.gpuBusy + "%");
			return parts.join(" · ");
		},
	},
	onLoad(options) {
		this.type = (options && options.type) || "";
		const titles = {
			screen: "屏幕测试",
			touch: "触控采样率测试",
			deadpixel: "屏幕坏点测试",
			vibrate: "振动测试",
			flash: "闪光灯测试",
			speaker: "扬声器测试",
			sensor: "传感器数据测试",
			light: "光线传感器测试",
			magnetic: "磁场测试",
			freq: "CPU / GPU 频率",
			gpu: "GPU 识别 / 跑分",
			more: "更多测试",
		};
		this.title = titles[this.type] || "测试";
		this.initByType();
	},
	onUnload() {
		this.cleanup();
	},
	onHide() {
		// 切后台先收掉：传感器与闪光灯继续跑只会白耗电
		this.cleanup();
	},
	onShow() {
		// onHide 已清理，从后台回来必须重新挂载，否则传感器永久停摆。
		// onShow 在首次加载时也会触发（onLoad → onShow），用 _active 守卫避免重复挂载。
		if (this.type && !this._active) this.initByType();
	},
	methods: {
		vibrate(ms = 8) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		goBack() {
			this.vibrate();
			uni.navigateBack({
				fail: () => uni.reLaunch({ url: "/pages/index/index" }),
			});
		},
		initByType() {
			this._active = true;
			if (this.isSensor) this.startSensor();
			if (this.isLight) this.startLight();
			if (this.isMagnetic) this.startMagnetic();
			if (this.isTouch) this.startTouchTimer();
			if (this.isFreq) this.startFreq();
			if (this.isGpu) this.startGpu();
		},
		cleanup() {
			this._active = false;
			try { uni.stopAccelerometer({}); } catch (e) {}
			try { uni.stopGyroscope({}); } catch (e) {}
			// stop 只停采集，监听器必须按引用解绑，否则每次进出本页都会残留一个回调
			try {
				if (this._onAccel && uni.offAccelerometerChange) uni.offAccelerometerChange(this._onAccel);
			} catch (e) {}
			try {
				if (this._onGyro && uni.offGyroscopeChange) uni.offGyroscopeChange(this._onGyro);
			} catch (e) {}
			try {
				if (this._onProximity && uni.offProximityChange) uni.offProximityChange(this._onProximity);
			} catch (e) {}
			try {
				if (this._onCompass && uni.offCompassChange) uni.offCompassChange(this._onCompass);
			} catch (e) {}
			this._onAccel = this._onGyro = this._onProximity = this._onCompass = null;
			if (this._touchTimer) { clearInterval(this._touchTimer); this._touchTimer = null; }
			if (this._freqTimer) { clearInterval(this._freqTimer); this._freqTimer = null; }
			if (this._audio) { try { this._audio.destroy(); } catch (e) {} this._audio = null; }
			if (this._lightObj && this._lightObj.stop) { try { this._lightObj.stop(); } catch (e) {} }
			this._lightObj = null;
			// 闪光灯：定时器被清掉前必须先把灯关掉，否则离开页面灯会一直亮着
			if (this._flashTimer) { clearTimeout(this._flashTimer); this._flashTimer = null; }
			this.torchOff(true);
			// 一次性定时器：页面已卸载就别再回调
			if (this._soundTimer) { clearTimeout(this._soundTimer); this._soundTimer = null; }
			if (this._exitTimer) { clearTimeout(this._exitTimer); this._exitTimer = null; }
		},

		// ---------- 屏幕测试：点击切换纯色，全部切完自动退出 ----------
		nextColor() {
			this.vibrate(6);
			if (this.colorIndex >= this.colors.length - 1) {
				uni.showToast({ title: "测试完成", icon: "none" });
				this._exitTimer = setTimeout(() => this.goBack(), 400);
				return;
			}
			this.colorIndex += 1;
		},

		// ---------- 触控采样率：按住滑动实时估算每秒事件数 ----------
		startTouchTimer() {
			this._touchCount = 0;
			this._touchTimer = setInterval(() => {
				const n = this._touchCount || 0;
				this.touchRate = String(n);
				this.touchCount = n;
				this._touchCount = 0;
			}, 1000);
		},
		onTouchMove() {
			this._touchCount = (this._touchCount || 0) + 1;
		},

		// ---------- 坏点划线：划线由视图层 renderjs 直接监听触摸完成，这里只发清屏指令 ----------
		clearPen() {
			this.penClear += 1;
			this.vibrate();
		},

		// ---------- 振动测试 ----------
		// 一次点击只震一下：先按成功计数，失败回调里退回并提示
		doVibrate(long) {
			const fail = () => {
				this.vibrateCount = Math.max(0, this.vibrateCount - 1);
				uni.showToast({ title: "当前设备不支持振动", icon: "none" });
			};
			this.vibrateCount += 1;
			try {
				if (long) uni.vibrateLong({ fail });
				else uni.vibrateShort({ type: "heavy", fail });
			} catch (e) {
				fail();
			}
		},

		// ---------- 闪光灯：Android 反射 CameraManager 开关手电筒；其他平台明确提示 ----------
		toggleFlash() {
			this.vibrate();
			if (this.flashOn) {
				this.torchOff();
				return;
			}
			let handled = false;
			// #ifdef APP-PLUS
			try {
				if (typeof plus !== "undefined" && plus.android) {
					const main = plus.android.runtimeMainActivity();
					const CameraManager = plus.android.importClass("android.hardware.camera2.CameraManager");
					const cm = main.getSystemService("camera");
					if (cm && CameraManager) {
						const ids = cm.getCameraIdList();
						const id = ids && ids.length ? String(ids[0]) : "0";
						cm.setTorchMode(id, true);
						this._torchOff = () => cm.setTorchMode(id, false);
						this.flashOn = true;
						this.flashState = "已开启（请观察主摄闪光）";
						// 亮太久容易烫：8 秒后自动关
						this._flashTimer = setTimeout(() => this.torchOff(), 8000);
						handled = true;
					}
				}
			} catch (e) {}
			// #endif
			if (!handled) {
				this.flashState = "当前平台不支持直接控制闪光灯";
				uni.showToast({ title: this.flashState, icon: "none" });
			}
		},
		// 关灯：离开页面（silent）时也要走一遍，否则定时器被清掉后灯会一直亮
		torchOff(silent) {
			if (this._flashTimer) { clearTimeout(this._flashTimer); this._flashTimer = null; }
			if (this._torchOff) {
				try { this._torchOff(); } catch (e) {}
				this._torchOff = null;
			}
			if (this.flashOn) {
				this.flashOn = false;
				this.flashState = silent ? "未开启" : "已关闭";
			}
		},

		// ---------- 扬声器：播放本地提示音 ----------
		playSound() {
			this.vibrate();
			try {
				if (!this._audio) {
					this._audio = uni.createInnerAudioContext();
					this._audio.src = "/static/audio/piano/A4.mp3";
					this._audio.onEnded(() => { this.audioPlaying = false; });
					this._audio.onError(() => {
						this.audioPlaying = false;
						uni.showToast({ title: "音频播放失败", icon: "none" });
					});
				}
				if (this._soundTimer) { clearTimeout(this._soundTimer); this._soundTimer = null; }
				this._audio.stop();
				this._audio.play();
				this.audioPlaying = true;
				this._soundTimer = setTimeout(() => { this.audioPlaying = false; }, 1200);
			} catch (e) {
				this.audioPlaying = false;
				uni.showToast({ title: "当前平台不支持音频播放", icon: "none" });
			}
		},

		// ---------- 传感器：加速度 + 陀螺仪 + 距离 ----------
		// 回调存成实例方法，卸载时才能按引用解绑；匿名回调只能 stop 无法 off，
		// 反复进出本页会越积越多，传感器回调在别的页面继续跑并抛错。
		startSensor() {
			this._onAccel = (r) => {
				this.sensor.ax = r.x != null ? r.x.toFixed(2) : "-";
				this.sensor.ay = r.y != null ? r.y.toFixed(2) : "-";
				this.sensor.az = r.z != null ? r.z.toFixed(2) : "-";
			};
			this._onGyro = (r) => {
				this.sensor.gx = r.x != null ? r.x.toFixed(2) : "-";
				this.sensor.gy = r.y != null ? r.y.toFixed(2) : "-";
				this.sensor.gz = r.z != null ? r.z.toFixed(2) : "-";
			};
			this._onProximity = (r) => {
				this.sensor.distance = r && r.value != null ? String(r.value) : "-";
			};
			try {
				uni.startAccelerometer({ interval: "ui" });
				uni.onAccelerometerChange(this._onAccel);
			} catch (e) { this.sensorSupport = false; }
			try {
				uni.startGyroscope({ interval: "ui" });
				uni.onGyroscopeChange(this._onGyro);
			} catch (e) {}
			try {
				if (uni.onProximityChange) uni.onProximityChange(this._onProximity);
			} catch (e) {}
		},

		// ---------- 光线：无标准 uni API，探测 AmbientLightSensor ----------
		startLight() {
			try {
				if (typeof window !== "undefined" && window.AmbientLightSensor) {
					const sensor = new window.AmbientLightSensor({ frequency: 2 });
					sensor.addEventListener("reading", () => {
						this.lux = sensor.illuminance != null ? String(Math.round(sensor.illuminance)) : "-";
					});
					sensor.start();
					this._lightObj = sensor;
					this.lightTip = "";
				} else {
					this.lightTip = "当前平台未提供光线传感器接口";
				}
			} catch (e) {
				this.lightTip = "当前平台未提供光线传感器接口";
			}
		},

		// ---------- 磁场：uni 罗盘接口取方向与精度 ----------
		startMagnetic() {
			this._onCompass = (r) => {
				this.magnetic.direction = r && r.direction != null ? r.direction.toFixed(1) + "°" : "-";
				this.magnetic.accuracy = r && r.accuracy != null ? String(r.accuracy) : "-";
			};
			try {
				uni.onCompassChange(this._onCompass);
			} catch (e) {
				this.magneticTip = "当前设备不支持磁场/罗盘传感器";
			}
		},

		// ---------- CPU / GPU 频率 ----------
		// 启动时探测一次节点，之后每 0.5 秒采样；曲线数据整份交给视图层重画
		startFreq() {
			this.probeFreq();
			this.sampleFreq();
			if (this._freqTimer) clearInterval(this._freqTimer);
			this._freqTimer = setInterval(() => this.sampleFreq(), 500);
		},
		// 探测节点：CPU 逐核找 scaling_cur_freq；GPU 按常见厂商节点顺序试，最后找 Mali 平台节点
		probeFreq() {
			const cores = [];
			for (let i = 0; i < 8; i++) {
				const cur = `/sys/devices/system/cpu/cpu${i}/cpufreq/scaling_cur_freq`;
				if (i > 0 && readSys(cur) === "" && readSys(`/sys/devices/system/cpu/cpu${i}/online`) === "") break;
				cores.push({ i, cur, mhz: 0 });
			}
			this.cores = cores;
			this.cpuMax =
				toMHz(readSys("/sys/devices/system/cpu/cpu0/cpufreq/cpuinfo_max_freq")) ||
				toMHz(readSys("/sys/devices/system/cpu/cpu0/cpufreq/scaling_max_freq"));
			this.cpuGovernor = readSys("/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor");

			let node = null;
			for (const n of GPU_NODES) {
				if (readSys(n.cur) !== "") { node = n; break; }
			}
			if (!node) {
				// Mali：/sys/devices/platform/<name>.mali/devfreq/<name>.mali/cur_freq
				const names = listDir("/sys/devices/platform");
				for (const name of names) {
					if (name.toLowerCase().indexOf("mali") < 0) continue;
					const base = `/sys/devices/platform/${name}/devfreq`;
					for (const sub of [name, ""]) {
						const dir = sub ? `${base}/${sub}` : base;
						if (readSys(`${dir}/cur_freq`) !== "") {
							node = { cur: `${dir}/cur_freq`, max: `${dir}/max_freq`, busy: "" };
							break;
						}
					}
					if (node) break;
				}
			}
			this.gpuNode = node;
			this.gpuMax = node ? toMHz(readSys(node.max)) : 0;

			// #ifdef APP-PLUS
			if (!cores.length || (this.cpuMax === 0 && !node)) {
				this.freqTip = "当前系统未开放频率节点（部分国产 ROM 会限制读取）";
			}
			// #endif
			// #ifndef APP-PLUS
			this.freqTip = "当前平台不提供 CPU / GPU 频率接口（仅 Android App 可读）";
			// #endif
		},
		// 采一个点：逐核读当前频率、GPU 当前频率与占用，换算成「占各自最高频率的百分比」入曲线
		sampleFreq() {
			const cores = this.cores;
			let sum = 0;
			let n = 0;
			for (const c of cores) {
				c.mhz = toMHz(readSys(c.cur));
				if (c.mhz > 0) { sum += c.mhz; n += 1; }
			}
			// 逐核对象被就地改了属性，重新赋值一次让视图刷新
			this.cores = cores.slice();
			this.cpuAvg = n ? sum / n : 0;
			const node = this.gpuNode;
			this.gpuNow = node ? toMHz(readSys(node.cur)) : 0;
			this.gpuBusy = node && node.busy ? parseBusy(readSys(node.busy)) : -1;

			const cpuPct = this.cpuMax > 0 && this.cpuAvg > 0 ? Math.min(100, (this.cpuAvg / this.cpuMax) * 100) : 0;
			const gpuPct = this.gpuMax > 0 && this.gpuNow > 0 ? Math.min(100, (this.gpuNow / this.gpuMax) * 100) : 0;
			this.cpuHist.push(cpuPct);
			this.gpuHist.push(gpuPct);
			if (this.cpuHist.length > HIST_MAX) this.cpuHist.shift();
			if (this.gpuHist.length > HIST_MAX) this.gpuHist.shift();

			this.chartSeq += 1;
			this.chartCmd = { n: this.chartSeq, cpu: this.cpuHist.slice(), gpu: this.gpuHist.slice() };
		},
		// 单核进度条宽度（相对该机最高频率）
		corePct(c) {
			if (!(this.cpuMax > 0) || !(c.mhz > 0)) return 0;
			return Math.min(100, (c.mhz / this.cpuMax) * 100);
		},

		// ---------- GPU 识别 / 跑分 ----------
		// 逻辑层没有 WebGL / DOM，检测交给视图层 renderjs（detect-gpu + 本地基准数据），
		// 结果通过 onGpuResult 回传后只做展示，不在逻辑层编造数据。
		startGpu() {
			this.gpu = {
				loading: true,
				error: "",
				gpu: "",
				renderer: "",
				tier: -1,
				tierLabel: "检测中",
				fps: 0,
				type: "",
				device: "",
				isMobile: null,
				glVersion: "",
			};
			this.gpuCmd = { seq: this.gpuCmd.seq + 1 };
		},
		retryGpu() {
			if (this.gpu.loading) return;
			this.vibrate();
			this.startGpu();
		},
		onGpuResult(res) {
			if (!res) return;
			if (!res.ok) {
				this.gpu = {
					...this.gpu,
					loading: false,
					error: res.error || "检测失败",
					tierLabel: "-",
				};
				return;
			}
			const d = res.data || {};
			const gl = res.gl || {};
			const typeMap = {
				BENCHMARK: "基准比对",
				FALLBACK: "回退判定",
				BLOCKLISTED: "黑名单",
				WEBGL_UNSUPPORTED: "不支持 WebGL",
				SSR: "无浏览器环境",
			};
			const tierMap = ["不支持", "入门", "中端", "高端"];
			const tier = typeof d.tier === "number" ? d.tier : -1;
			const dev = d.device && d.device.name
				? String(d.device.name) + (d.device.model ? " " + String(d.device.model) : "")
				: "";
			this.gpu = {
				loading: false,
				error: "",
				gpu: d.gpu ? String(d.gpu) : "",
				renderer: gl.renderer ? String(gl.renderer) : "",
				tier,
				tierLabel: tier >= 0 ? (tierMap[tier] || "Tier " + tier) : "-",
				fps: typeof d.fps === "number" && d.fps > 0 ? Math.round(d.fps) : 0,
				type: typeMap[d.type] || (d.type ? String(d.type) : "-"),
				device: dev,
				isMobile: typeof d.isMobile === "boolean" ? d.isMobile : null,
				glVersion: gl.glVersion ? String(gl.glVersion) : "",
			};
		},

		// ---------- 更多测试：系统 CIT 无跨端入口，明确说明 ----------
		openMore() {
			this.vibrate();
			uni.showModal({
				title: "更多测试",
				content: "系统自带的 CIT（综合测试）由设备厂商提供，第三方应用无法直接调起。请在系统「设置 → 关于手机 → 硬件检测」中查找。",
				showCancel: false,
			});
		},
	},
};
