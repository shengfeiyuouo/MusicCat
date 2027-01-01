// ============================================================
// 节拍器发声（renderjs 侧专用）
// App 端逻辑层（v8）没有 AudioContext，只有视图层 webview 里才有；
// 声音调度用 Web Audio 时钟提前排期（每 25ms 醒一次，排未来 0.15s 的拍子），
// 逻辑层只负责 UI（表盘高亮/震动），两边各自走各自的时间基准。
// 本模块只应被 .vue 里的 <script lang="renderjs"> 导入。
// ============================================================

const TICK_MS = 25;
const LOOKAHEAD = 0.15;

export class MetroAudio {
	constructor() {
		this.ctx = null;
		// 每次 start 建一条独立的 master 增益总线：停止时淡出并断开，
		// LOOKAHEAD 窗口里已经排期但还没响的拍子就一起作废
		this._master = null;
		this._ticker = null;
		this._beat = 0;
		this._nextTime = 0;
		this.bpm = 90;
		this.beats = 4;
		this.accent = true;
		this._unlockBound = false;
		// 视觉回调：由 renderjs 注入，直接点亮圆点（不过桥，和声音同帧）
		this._visual = null;
		this._visualTimers = [];
	}

	/** 注入视觉回调：fn(beatIndex)，beatIndex=-1 表示清空 */
	setVisual(fn) {
		this._visual = typeof fn === "function" ? fn : null;
	}

	// 按音频时钟 `at` 排一个视觉定时器，声音响的同时亮灯
	_scheduleVisual(ctx, at, idx) {
		if (!this._visual) return;
		const delay = Math.max(0, (at - ctx.currentTime) * 1000);
		const id = setTimeout(() => {
			try {
				this._visual(idx);
			} catch (e) {}
		}, delay);
		this._visualTimers.push(id);
		// 定时器 id 只增不减会攒着，清掉早已触发的前半段
		if (this._visualTimers.length > 64) {
			this._visualTimers.splice(0, 32).forEach((t) => clearTimeout(t));
		}
	}

	_clearVisual() {
		this._visualTimers.forEach((t) => clearTimeout(t));
		this._visualTimers = [];
		if (this._visual) {
			try {
				this._visual(-1);
			} catch (e) {}
		}
	}

	ensureCtx() {
		const Ctx =
			typeof window !== "undefined" &&
			(window.AudioContext || window.webkitAudioContext);
		if (!Ctx) return null;
		if (!this.ctx) this.ctx = new Ctx();
		return this.ctx;
	}

	/** 首次真实触摸时解锁（视图层有 DOM 手势，比逻辑层的 touch 事件有效） */
	autoUnlock() {
		if (this._unlockBound || typeof document === "undefined") return;
		this._unlockBound = true;
		const handler = () => {
			const ctx = this.ensureCtx();
			if (ctx && ctx.state === "suspended") ctx.resume();
			document.removeEventListener("touchstart", handler, true);
			document.removeEventListener("click", handler, true);
		};
		document.addEventListener("touchstart", handler, true);
		document.addEventListener("click", handler, true);
	}

	/** 处理逻辑层发来的命令。返回值只对 start 有意义（是否成功建 ctx） */
	onCmd(cmd) {
		if (!cmd) return null;
		switch (cmd.action) {
			case "start":
				return this.start(cmd);
			case "update":
				this.update(cmd);
				return true;
			case "stop":
				this.stop();
				return true;
			case "close":
				this.dispose();
				return true;
		}
		return null;
	}

	start({ bpm, beats, accent }) {
		const ctx = this.ensureCtx();
		// 建不起 AudioContext 时让逻辑层弹"不支持发声"提示
		if (!ctx) return false;
		if (ctx.state === "suspended") ctx.resume();
		this.bpm = bpm;
		this.beats = beats;
		this.accent = accent !== false;
		this._beat = 0;
		// 先收掉上一轮可能还在淡出的总线，再建新的
		this._killMaster();
		this._master = ctx.createGain();
		this._master.gain.setValueAtTime(1, ctx.currentTime);
		this._master.connect(ctx.destination);
		this._nextTime = ctx.currentTime + 0.12;
		this.stopSchedule();
		this._clearVisual();
		this._ticker = setInterval(() => this.tick(), TICK_MS);
		this.tick();
		return true;
	}

	/** 运行中改速度/拍号/重音：下一拍立刻生效 */
	update({ bpm, beats, accent }) {
		if (bpm != null) this.bpm = bpm;
		if (beats != null) {
			this.beats = beats;
			if (this._beat != null) this._beat = this._beat % beats;
		}
		if (accent != null) this.accent = accent !== false;
	}

	// 一声"哒"：短促的正弦点击。重音更高更响，其余拍子低一点。
	click(ctx, at, isAccent) {
		const out = this._master || ctx.destination;
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.type = "sine";
		osc.frequency.setValueAtTime(isAccent ? 1760 : 1175, at);
		const peak = isAccent ? 0.75 : 0.5;
		gain.gain.setValueAtTime(0.0001, at);
		gain.gain.exponentialRampToValueAtTime(peak, at + 0.002);
		gain.gain.exponentialRampToValueAtTime(0.0001, at + (isAccent ? 0.09 : 0.06));
		osc.connect(gain);
		gain.connect(out);
		osc.start(at);
		osc.stop(at + 0.1);
	}

	tick() {
		const ctx = this.ctx;
		if (!ctx || !this._ticker) return;
		const horizon = ctx.currentTime + LOOKAHEAD;
		while (this._nextTime < horizon) {
			const at = this._nextTime;
			const beatIdx = this._beat;
			this.click(ctx, at, beatIdx === 0 && this.accent);
			// 视觉与声音共用同一个 `at`：不再各自算时钟，改速度也不会越走越错开
			this._scheduleVisual(ctx, at, beatIdx);
			// 间隔在每一拍重新读取：运行中改速度，下一拍立刻生效
			this._nextTime += 60 / this.bpm;
			this._beat = (this._beat + 1) % this.beats;
		}
	}

	stopSchedule() {
		if (this._ticker) {
			clearInterval(this._ticker);
			this._ticker = null;
		}
	}

	/**
	 * 立即静音：仅清 interval 不够 —— LOOKAHEAD 窗口内已经 osc.start() 的拍子
	 * 照样会响，最多拖出 150ms 余音。这里把总线 10ms 淡出后断开，
	 * 已排期的拍子全部随之作废，听感上就是"立停"。
	 */
	_killMaster() {
		const master = this._master;
		this._master = null;
		if (!master) return;
		const ctx = this.ctx;
		if (ctx && ctx.state !== "closed") {
			try {
				const now = ctx.currentTime;
				master.gain.cancelScheduledValues(now);
				master.gain.setValueAtTime(master.gain.value || 1, now);
				master.gain.linearRampToValueAtTime(0, now + 0.01);
			} catch (e) {}
		}
		// 淡出完成后再物理断开，避免硬切爆音
		setTimeout(() => {
			try {
				master.disconnect();
			} catch (e) {}
		}, 30);
	}

	stop() {
		this.stopSchedule();
		this._killMaster();
		this._clearVisual();
	}

	dispose() {
		this.stop();
		if (this.ctx) {
			// ctx.close() 会连还没响的排期一起回收
			try {
				this.ctx.close();
			} catch (e) {}
			this.ctx = null;
		}
	}
}
