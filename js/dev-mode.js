// 开发者模式页（DevScope 风格）：展示设备/系统/电池/网络/处理器信息。
// 端能力差异大，所有字段独立兜底：采集不到一律显示 "-"，不编造数据。
import APP_SVGS from "./app-svgs.js";

// 统一空值处理：undefined / null / 空串 / 纯空白 都归为 "-"
function safe(v) {
	if (v === undefined || v === null || v === "") return "-";
	const s = String(v).trim();
	return s === "" ? "-" : s;
}

// Android 版本 -> API 级别（常见映射，未收录的取 "-"）
const ANDROID_API = {
	"5": "21",
	"5.1": "22",
	"6": "23",
	"7": "24",
	"7.1": "25",
	"8": "26",
	"8.1": "27",
	"9": "28",
	"10": "29",
	"11": "30",
	"12": "31",
	"12.1": "32",
	"13": "33",
	"14": "34",
	"15": "35",
	"16": "36",
};

function apiFromSystem(system) {
	const m = String(system || "").match(/(?:Android|android)\s*([\d.]+)/);
	if (!m) return "-";
	const v = m[1].replace(/\.$/, "");
	if (ANDROID_API[v]) return ANDROID_API[v];
	// 形如 12 的整版本取主版本兜底
	const major = v.split(".")[0];
	return ANDROID_API[major] || "-";
}

function networkLabel(t) {
	const map = {
		wifi: "Wi-Fi",
		ethernet: "以太网",
		"4g": "4G",
		"5g": "5G",
		"3g": "3G",
		"2g": "2G",
		none: "无网络",
		unknown: "未知",
	};
	return map[t] || (t ? safe(t) : "-");
}

// ---- 底部导航栏几何（10 单位 = 1vw，比例对照参考图）----
const BAR_W = 910; // 底板宽 91vw
const BAR_H = 126; // 底板高 12.6vw
const BAR_PAD = 58; // 底板左右内边距 5.8vw：首尾 Tab 的凹槽也能完整落在胶囊内
const NOTCH_R = 66; // 凹槽主圆半径（圆心在底板顶边），比徽标半径大，底部贴合、两侧留宽缝
const SHOULDER_R = 8; // 肩部小圆角：与顶边、凹槽圆都相切，缺口两侧不会留硬折角

export const pageOptions = {
	data() {
		return {
			svgs: APP_SVGS,
			tabs: [
				{ key: "overview", label: "概览", icon: "dv_overview" },
				{ key: "device", label: "设备", icon: "dv_device" },
				{ key: "system", label: "系统", icon: "dv_system" },
				{ key: "cpu", label: "处理器", icon: "dv_cpu" },
				{ key: "test", label: "测试", icon: "dv_test" },
			],
			tab: "overview",
			// 星空启停指令：seq 递增，视图层（renderjs）幂等处理
			skyCmd: { seq: 0, on: false },
			brand: "-",
			model: "-",
			apiLevel: "-",
			overview: [],
			deviceList: [],
			systemList: [],
			cpuList: [],
			// 测试入口列表：label/desc/icon 对照参考截图
			tests: [
				{ key: "screen", label: "屏幕测试", desc: "全屏显示多种纯色，点击切换，全部切换完自动退出", icon: "dt_grid" },
				{ key: "touch", label: "触控采样率测试", desc: "按住并滑动屏幕，实时估算触控事件采样率", icon: "dt_touch" },
				{ key: "deadpixel", label: "屏幕坏点测试", desc: "全屏随手划线，检查触控断线、坏区和边缘响应", icon: "dt_warn" },
				{ key: "vibrate", label: "振动测试", desc: "测试马达反馈是否正常", icon: "dt_touch" },
				{ key: "flash", label: "闪光灯测试", desc: "测试主摄像头闪光灯开关", icon: "dt_grid" },
				{ key: "speaker", label: "扬声器测试", desc: "播放提示音测试音频输出", icon: "dt_warn" },
				{ key: "sensor", label: "传感器数据测试", desc: "实时读取加速度计、陀螺仪和距离传感器", icon: "dt_touch" },
				{ key: "light", label: "光线传感器测试", desc: "检测环境光变化，观察亮度值", icon: "dt_grid" },
				{ key: "magnetic", label: "磁场测试", desc: "读取磁场强度并观察数值", icon: "dt_warn" },
				{ key: "freq", label: "CPU / GPU 频率", desc: "实时读取 CPU 与 GPU 当前频率并绘制曲线", icon: "dt_freq" },
				{ key: "gpu", label: "GPU 识别 / 跑分", desc: "读取 GPU 型号与渲染器，比对基准库给出性能档位", icon: "dt_gpu" },
				{ key: "more", label: "更多测试", desc: "系统自带的cit测试", icon: "dt_monitor" },
			],
		};
	},
	computed: {
		// 当前 Tab 的序号
		tabIndex() {
			const i = this.tabs.findIndex((t) => t.key === this.tab);
			return i < 0 ? 0 : i;
		},
		// 悬浮圆徽标的中心位置（占底板宽度的百分比），和底板凹槽用同一个位置
		dragX() {
			const n = this.tabs.length || 1;
			const pad = BAR_PAD / BAR_W;
			const pct = (pad + ((this.tabIndex + 0.5) * (1 - 2 * pad)) / n) * 100;
			return pct.toFixed(3) + "%";
		},
		// 底板遮罩的位置：遮罩图宽是底板的 3 倍、凹槽居中，
		// mask-position 的百分比按「容器宽 - 图宽」计算，所以要换算成 (1.5 - 中心比例) / 2
		notchP() {
			const n = this.tabs.length || 1;
			const pad = BAR_PAD / BAR_W;
			const x = pad + ((this.tabIndex + 0.5) * (1 - 2 * pad)) / n;
			return ((1.5 - x) / 2).toFixed(4);
		},
		itemCount() {
			return this.overview.length + this.deviceList.length + this.systemList.length + this.cpuList.length;
		},
		deviceTitle() {
			return this.brand === "-" && this.model === "-"
				? "-"
				: (this.brand === "-" ? "" : this.brand + " ") + this.model;
		},
		currentList() {
			const map = {
				overview: this.overview,
				device: this.deviceList,
				system: this.systemList,
				cpu: this.cpuList,
				test: this.tests,
			};
			const list = map[this.tab] || [];
			return list;
		},
		sectionTitle() {
			return {
				overview: "实时概览",
				device: "设备信息",
				system: "系统信息",
				cpu: "处理器",
				test: "设备测试",
			}[this.tab] || "实时概览";
		},
	},
	onLoad() {
		// #ifdef APP-PLUS
		// App 端 plus 在 onLoad 时未必 ready：先按现有信息采一次，
		// plus 就绪后只补采一次（原先 plus.ready 与 setTimeout 两条路都会重试，
		// 加上首采共 3 次 collect，纯粹重复渲染）
		this.collect();
		if (typeof plus !== "undefined" && plus.ready) {
			plus.ready(() => this.collect());
		} else {
			setTimeout(() => this.collect(), 300);
		}
		// #endif
		// #ifndef APP-PLUS
		this.collect();
		// #endif
	},
	onShow() {
		// 电量/网络会变化，回到前台时刷新。
		// onShow 在首次加载时也会触发（onLoad → onShow），此时 onLoad 刚采过，不必重采。
		// 用 onHide 复位 _collected 来区分"首次"与"从后台回来"。
		if (!this._collected) this.collect();
		// 星空只在页面可见时跑，离开就停，省电
		this.skyCmd = { seq: this.skyCmd.seq + 1, on: true };
	},
	onHide() {
		// 标记需要刷新：下次 onShow 才会重新采集
		this._collected = false;
		this.skyCmd = { seq: this.skyCmd.seq + 1, on: false };
	},
	onUnload() {
		this.skyCmd = { seq: this.skyCmd.seq + 1, on: false };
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
		switchTab(key) {
			if (key === this.tab) return;
			this.vibrate();
			this.tab = key;
		},
		// 打开对应测试详情页
		onTest(item) {
			this.vibrate();
			uni.navigateTo({ url: "/pages/dev-test/dev-test?type=" + item.key });
		},
		// 采集主入口：每个字段独立兜底，互不拖累
		collect() {
			this._collected = true;
			let s = {};
			try {
				s = uni.getSystemInfoSync() || {};
			} catch (e) {}

			// App 端 plus 补充（vendor / uuid / abi 等）
			let pv = "", puuid = "";
			try {
				if (typeof plus !== "undefined" && plus.device) {
					pv = plus.device.vendor || "";
					puuid = plus.device.uuid || "";
				}
			} catch (e) {}

			const brand = safe(s.brand || pv);
			const model = safe(s.model);
			const system = safe(s.system || s.osVersion);
			const api = apiFromSystem(system);
			this.brand = brand;
			this.model = model;
			this.apiLevel = api;

			// ---- 概览 ----
			let battery = "-",
				batterySub = "-";
			try {
				const b = uni.getBatteryInfoSync && uni.getBatteryInfoSync();
				if (b && typeof b.level === "number") {
					battery = Math.round(b.level * 100) + "%";
					batterySub = (b.isCharging ? "充电中" : "放电中") + " / -";
				}
			} catch (e) {}

			let memAvail = "-",
				memTotal = "-";
			try {
				if (typeof navigator !== "undefined" && navigator.deviceMemory)
					memTotal = safe(navigator.deviceMemory + " GB");
			} catch (e) {}

			// 设备级"可用内存/可用存储"没有跨端可靠接口：浏览器配额不等于设备存储，
			// 不拿它冒充，保持 "-" 以免误导。
			this.overview = [
				{ label: "设备", value: (brand === "-" ? "" : brand + " ") + model, sub: "-" },
				{ label: "系统", value: system, sub: "API " + api + " / -" },
				{ label: "电池", value: battery, sub: batterySub },
				{ label: "可用内存", value: memAvail, sub: "总计 " + memTotal },
				{ label: "可用存储", value: "-", sub: "总计 -" },
				{ label: "网络", value: "-", sub: "当前连接类型" },
			];

			// 网络异步回调后回填
			try {
				uni.getNetworkType({
					success: (r) => {
						const label = networkLabel(r.networkType);
						this.overview = this.overview.map((it) =>
							it.label === "网络" ? { ...it, value: label } : it
						);
					},
					fail: () => {},
				});
			} catch (e) {}

			// ---- 设备 ----
			const res = safe(s.screenWidth && s.screenHeight
				? Math.round(s.screenWidth) + " × " + Math.round(s.screenHeight)
				: "");
			const ratio = s.pixelRatio ? safe(s.pixelRatio) : "-";
			this.deviceList = [
				{ label: "设备品牌", value: brand, sub: "" },
				{ label: "设备型号", value: model, sub: "" },
				{ label: "设备名称", value: safe(s.deviceName || s.hostName), sub: "" },
				{ label: "屏幕分辨率", value: res, sub: "逻辑像素" },
				{ label: "物理分辨率", value: ratio !== "-" && res !== "-"
					? Math.round(s.screenWidth * s.pixelRatio) + " × " + Math.round(s.screenHeight * s.pixelRatio)
					: "-", sub: "像素比 " + ratio },
				{ label: "像素密度", value: ratio, sub: "devicePixelRatio" },
				{ label: "屏幕方向", value: safe(s.deviceOrientation), sub: "" },
				{ label: "系统语言", value: safe(s.language || s.osLanguage), sub: "" },
				{ label: "设备标识", value: safe(puuid), sub: "UUID" },
				{ label: "厂商", value: safe(pv || s.brand), sub: "" },
			];

			// ---- 系统 ----
			this.systemList = [
				{ label: "系统版本", value: system, sub: safe(s.platform) },
				{ label: "API 级别", value: api, sub: "Android" },
				{ label: "系统语言", value: safe(s.osLanguage || s.language), sub: "" },
				{ label: "应用版本", value: safe(s.appVersion || s.version), sub: "" },
				{ label: "应用名称", value: safe(s.appName), sub: "" },
				{ label: "运行平台", value: safe(s.uniPlatform || s.platform), sub: "" },
				{ label: "运行时版本", value: safe(s.uniRuntimeVersion || s.sdkVersion), sub: "" },
				{ label: "状态栏高度", value: s.statusBarHeight != null ? safe(s.statusBarHeight + " px") : "-", sub: "" },
				{ label: "安全区域", value: s.safeArea
					? Math.round(s.safeArea.top) + ", " + Math.round(s.safeArea.bottom) + ", " + Math.round(s.safeArea.left) + ", " + Math.round(s.safeArea.right)
					: "-", sub: "top, bottom, left, right" },
			];

			// ---- 处理器 ----
			let cores = "-";
			try {
				if (typeof navigator !== "undefined" && navigator.hardwareConcurrency)
					cores = safe(navigator.hardwareConcurrency + " 核");
			} catch (e) {}
			this.cpuList = [
				{ label: "CPU 架构", value: safe(s.abi || s.cpuType), sub: "" },
				{ label: "逻辑核心", value: cores, sub: "hardwareConcurrency" },
				{ label: "CPU 型号", value: "-", sub: "系统未公开" },
				{ label: "GPU", value: "-", sub: "系统未公开" },
				{ label: "制程工艺", value: "-", sub: "系统未公开" },
				{ label: "最大主频", value: "-", sub: "系统未公开" },
			];
		},
	},
};
