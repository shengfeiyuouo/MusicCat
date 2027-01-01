// 存储页（侧边栏「存储」进入）：环形图展示 App 本体/缓存占比 + 统计网格 + 清理缓存。
// 清理只允许 plus.cache.clear()——官方 API 只清应用运行缓存（WebView 网络缓存等），
// 绝不动 _doc（头像所在）、uni storage（练习记录/设置）、_www（打包音频与代码）。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";

// App 端判定必须在调用时做：模块顶层求值时 plus 可能还没注入
// （HBuilderX 基座里 plus 要等 plusready），顶层求值会让真机永远走 H5 分支，
// 存储页一直显示估算值、清理缓存也只会弹「浏览器缓存由系统管理」。
function isApp() {
	return typeof plus !== "undefined" && !!plus.io;
}

// App 安装资源估算（统计失败时的兜底，保证页面不会全是 0）
const FALLBACK_BODY = 3.1 * 1024 * 1024;
const FALLBACK_AUDIO = 1.9 * 1024 * 1024;

// Android 原生递归：plus.io 的 readEntries 在部分机型/基座上对根目录不回调，
// Promise 会一直挂着 → 页面永远停在 0。原生 File 遍历是同步的，最稳。
function androidDirSize(url) {
	try {
		if (!plus || !plus.os || plus.os.name !== "Android" || !plus.android) return -1;
		const File = plus.android.importClass("java.io.File");
		// 支持 _www 这类相对路径，也支持 getCacheDir() 给的绝对路径
		let abs = url.charAt(0) === "/" ? url : plus.io.convertLocalFileSystemURL(url);
		if (!abs) return -1;
		// java.io.File 不认 file:// 前缀，也不认百分号转义
		abs = abs.replace(/^file:\/\//, "");
		try {
			abs = decodeURIComponent(abs);
		} catch (e) {}
		const root = new File(abs);
		if (!root.exists()) return 0;
		let total = 0;
		const stack = [root];
		while (stack.length) {
			const dir = stack.pop();
			if (!dir.isDirectory()) {
				total += dir.length();
				continue;
			}
			const list = dir.listFiles();
			if (!list) continue;
			for (let i = 0; i < list.length; i++) stack.push(list[i]);
		}
		return total;
	} catch (e) {
		return -1;
	}
}

// 递归统计目录大小（字节）。readEntries 会分批返回，必须读到空批为止。
function dirSize(url) {
	// 原生能算就直接用，省掉一次异步递归
	const native = androidDirSize(url);
	if (native >= 0) return Promise.resolve(native);
	return new Promise((resolve) => {
		if (!isApp()) return resolve(0);
		let settled = false;
		// 兜底：有的机型 resolveLocalFileSystemURL 既不回调成功也不回调失败，2s 后强制返回
		const timer = setTimeout(() => done(-1), 2000);
		const done = (v) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			resolve(v);
		};
		try {
			plus.io.resolveLocalFileSystemURL(url, (entry) => {
				if (!entry.isDirectory) {
					entry.file((f) => done(f.size || 0), () => done(0));
					return;
				}
				let total = 0;
				const reader = entry.createReader();
				const step = () => {
					reader.readEntries(async (entries) => {
						if (!entries.length) return done(total);
						for (let i = 0; i < entries.length; i++) {
							const e = entries[i];
							if (e.isDirectory) {
								total += await dirSize(e.toURL());
							} else {
								total += await new Promise((r) =>
									e.file((f) => r(f.size || 0), () => r(0))
								);
							}
						}
						step();
					}, () => done(total));
				};
				step();
			}, () => done(0));
		} catch (e) {
			done(-1);
		}
	});
}

function fmtSize(bytes) {
	const mb = bytes / 1024 / 1024;
	if (mb >= 1024) return (mb / 1024).toFixed(2) + " GB";
	if (mb >= 0.1) return mb.toFixed(2) + " MB";
	if (bytes > 0) return Math.max(1, Math.round(bytes / 1024)) + " KB";
	return "0";
}

export const pageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,			loading: true,
			// 字节统计：body=应用本体（_www），cache=运行缓存（_cache），audio=打包音频，other=其余资源
			body: 0,
			cache: 0,
			audio: 0,
			other: 0,
			// 环形图入场动画（本体弧从 0 滑到占比，与经验条同款曲线）
			donutOn: false,
			// PPT 式增进进场：卡片依次滑入
			pageIn: false,
			clearDialogOpen: false,
			clearing: false,
		};
	},
	computed: {
		totalBytes() {
			return this.body + this.cache;
		},
		cachePercent() {
			if (this.totalBytes <= 0) return 0;
			return (this.cache / this.totalBytes) * 100;
		},
		bodyPercent() {
			return Math.max(0, 100 - this.cachePercent);
		},
		totalText() {
			return fmtSize(this.totalBytes);
		},
		bodyText() {
			return fmtSize(this.body);
		},
		cacheText() {
			return fmtSize(this.cache);
		},
		audioText() {
			return fmtSize(this.audio);
		},
		otherText() {
			return fmtSize(this.other);
		},
		// 环形图：缓存浅绿底环打底，本体绿色弧覆盖占比；
		// 标注引线跟随各扇区中心角（角度从顶部顺时针计），文字按象限对齐避免出界
		donutSvg() {
			const CX = 120, CY = 120, R = 76;
			const CIRC = 2 * Math.PI * R;
			const bodyLen = this.donutOn ? (CIRC * this.bodyPercent) / 100 : 0;
			const cp = this.cachePercent.toFixed(1) + "%";
			const bp = this.bodyPercent.toFixed(1) + "%";
			const rad = (d) => (d * Math.PI) / 180;
			// 段中心角：本体 [0, 3.6*bodyPct]，缓存为剩余弧
			const angBody = 1.8 * this.bodyPercent;
			const angCache = 3.6 * this.bodyPercent + 1.8 * this.cachePercent;
			const label = (ang, pct, name) => {
				const s = Math.sin(rad(ang));
				const c = Math.cos(rad(ang));
				const x1 = CX + (R + 9) * s;
				const y1 = CY - (R + 9) * c;
				const x2 = CX + (R + 19) * s;
				const y2 = CY - (R + 19) * c;
				let tx, ty, anchor;
				if (c > 0.5) {
					// 顶部：两行文字在引线上方
					tx = CX + (R + 16) * s;
					ty = y2 - 15;
					anchor = "middle";
				} else if (c < -0.5) {
					// 底部：两行文字在引线下方
					tx = CX + (R + 16) * s;
					ty = y2 + 15;
					anchor = "middle";
				} else {
					// 两侧：文字贴引线端点，向远离环的方向收
					tx = x2;
					ty = y2 + 4;
					anchor = s > 0 ? "end" : "start";
				}
				return (
					'<path d="M' + x1.toFixed(1) + " " + y1.toFixed(1) + " L" + x2.toFixed(1) + " " + y2.toFixed(1) + '" stroke="#8a8a8a" stroke-width="1.5"/>' +
					'<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" text-anchor="' + anchor + '" font-size="11" fill="#3A362E">' + pct + "</text>" +
					'<text x="' + tx.toFixed(1) + '" y="' + (ty + 12).toFixed(1) + '" text-anchor="' + anchor + '" font-size="10" fill="#9a958a">' + name + "</text>"
				);
			};
			return (
				'<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 240 240" fill="none">' +
				'<circle cx="' + CX + '" cy="' + CY + '" r="' + R + '" stroke="#D9E6C9" stroke-width="20" fill="none"/>' +
				'<circle cx="' + CX + '" cy="' + CY + '" r="' + R + '" stroke="#7BA05B" stroke-width="20" fill="none" stroke-linecap="butt" transform="rotate(-90 ' + CX + " " + CY + ')" stroke-dasharray="' + bodyLen.toFixed(1) + " " + (CIRC + 10).toFixed(1) + '" style="transition: stroke-dasharray 0.9s cubic-bezier(0.3,0,0.42,1.18)"/>' +
				'<circle cx="' + CX + '" cy="' + CY + '" r="52" stroke="#e6e1d4" stroke-width="5" fill="none"/>' +
				label(angCache, cp, "缓存") +
				label(angBody, bp, "本体") +
				"</svg>"
			);
		},
	},
	onShow() {
		this._alive = true;
		// 每次进入页面：卡片依次滑入，随后环形弧展开（数字由 refreshStats 滚到真实值）
		this.pageIn = false;
		this.donutOn = false;
		this.clearTimers();
		this.$nextTick(() => {
			this._enterTimer = setTimeout(() => {
				if (!this._alive) return;
				this.pageIn = true;
				this._donutTimer = setTimeout(() => {
					if (this._alive) this.donutOn = true;
				}, 380);
			}, 60);
		});
		this.refreshStats();
	},
	onHide() {
		this._alive = false;
		this.clearTimers();
	},
	onUnload() {
		this._alive = false;
		this.clearTimers();
	},
	beforeUnmount() {
		this._alive = false;
		this.clearTimers();
	},
	methods: {
		clearTimers() {
			clearTimeout(this._enterTimer);
			clearTimeout(this._donutTimer);
			clearTimeout(this._numTimer);
			this._enterTimer = null;
			this._donutTimer = null;
			this._numTimer = null;
		},
		// 运行缓存目录：Android 走 context.getCacheDir()，其它平台退回 _cache
		cacheDirSize() {
			try {
				if (plus.os && plus.os.name === "Android" && plus.android) {
					const main = plus.android.runtimeMainActivity();
					const abs = main.getCacheDir().getAbsolutePath();
					const size = androidDirSize(abs);
					if (size >= 0) return Promise.resolve(size);
				}
			} catch (e) {}
			return dirSize("_cache");
		},
		goBack() {
			uni.navigateBack({
				fail: () => uni.reLaunch({ url: "/pages/index/index" }),
			});
		},
		refreshStats() {
			if (isApp()) {
				// App 真实统计：_www=本体（安装资源），缓存目录=运行缓存
				// 取不到（-1）就用估算值兜底，避免整页 0 看起来像坏掉
				Promise.all([
					dirSize("_www"),
					this.cacheDirSize(),
					dirSize("_www/static/audio"),
				]).then(([body, cache, audio]) => {
					const audioSafe = audio > 0 ? audio : FALLBACK_AUDIO;
					const bodySafe = body > 0 ? Math.max(body, audioSafe) : FALLBACK_BODY;
					this.animateNumbers({
						body: bodySafe,
						cache: cache > 0 ? cache : 0,
						audio: audioSafe,
						other: Math.max(0, bodySafe - audioSafe),
					});
				});
			} else {
				// H5 预览：浏览器存储配额估算 + 音频资源估算值（服务端文件无法遍历）
				const est = navigator.storage && navigator.storage.estimate;
				if (est) {
					navigator.storage
						.estimate()
						.then((e) => {
							this.animateNumbers({
								body: 3.1 * 1024 * 1024,
								cache: e.usage || 0,
								audio: 1.9 * 1024 * 1024,
								other: (3.1 - 1.9) * 1024 * 1024,
							});
						})
						.catch(() => {
							this.animateNumbers({ body: 3.1 * 1024 * 1024, cache: 0, audio: 1.9 * 1024 * 1024, other: 1.2 * 1024 * 1024 });
						});
				} else {
					this.animateNumbers({ body: 3.1 * 1024 * 1024, cache: 0, audio: 1.9 * 1024 * 1024, other: 1.2 * 1024 * 1024 });
				}
			}
		},
		// 数字滚动：所有统计值从当前显示值 easeOutCubic 滚到目标（PPT 增进感）
		animateNumbers(target) {
			this._target = target;
			clearTimeout(this._numTimer);
			const from = {
				body: this.body,
				cache: this.cache,
				audio: this.audio,
				other: this.other,
			};
			const t0 = Date.now();
			const dur = 700;
			const step = () => {
				if (!this._alive) return;
				const p = Math.min(1, (Date.now() - t0) / dur);
				const e = 1 - Math.pow(1 - p, 3);
				this.body = Math.round(from.body + (target.body - from.body) * e);
				this.cache = Math.round(from.cache + (target.cache - from.cache) * e);
				this.audio = Math.round(from.audio + (target.audio - from.audio) * e);
				this.other = Math.round(from.other + (target.other - from.other) * e);
				if (p < 1) this._numTimer = setTimeout(step, 16);
			};
			step();
		},
		openClearDialog() {
			this.vibrate();
			this.clearDialogOpen = true;
		},
		vibrate(ms = 8) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate)
					navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		closeClearDialog() {
			this.clearDialogOpen = false;
		},
		// 清理缓存：仅 plus.cache.clear()（官方 API，只清运行缓存）。
		// 不触碰 _doc（头像）、storage（练习记录/设置）、_www（音频与代码）。
		doClearCache() {
			if (this.clearing) return;
			this.clearing = true;
			if (isApp()) {
				plus.cache.clear(
					() => {
						this.clearing = false;
						this.clearDialogOpen = false;
						uni.showToast({ title: "缓存已清理", icon: "none" });
						this.refreshStats();
					},
					() => {
						this.clearing = false;
						this.clearDialogOpen = false;
						uni.showToast({ title: "清理失败，请重试", icon: "none" });
					}
				);
			} else {
				// H5：HTTP 缓存由浏览器管理，应用层无法也不应清除
				this.clearing = false;
				this.clearDialogOpen = false;
				uni.showToast({ title: "浏览器缓存由系统管理", icon: "none" });
			}
		},
	},
};
