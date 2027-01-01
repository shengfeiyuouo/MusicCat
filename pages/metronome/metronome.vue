<template>
	<view class="single-note-page metronome-page" :class="themeClass">
		<!-- 发声指令通道：App 端逻辑层没有 AudioContext，走拍在视图层（renderjs）执行 -->
		<view
			class="mt-audio-host"
			:mtcmd="audioCmd"
			:change:mtcmd="metroAudio.onCmd"
			style="display: none"
		></view>
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">节拍器</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<view class="mt-body">
			<!-- 速度术语：告诉新手这个数字算快还是算慢 -->
			<view class="mt-tempo">
				<text class="mt-tempo-name">{{ tempo.name }}</text>
				<text class="mt-tempo-hint">{{ tempo.hint }}</text>
			</view>

			<!-- 调速 + 表盘：左右两个大按钮夹着表盘，单手拇指就够得到 -->
			<view class="mt-stage">
				<view
					class="mt-step"
					hover-class="mt-press"
					:hover-stay-time="80"
					@touchstart="onHoldStart(-1)"
					@touchend="onHoldEnd"
					@touchcancel="onHoldEnd"
					@click="onStepClick(-1)"
					><text>−</text></view
				>

				<!-- 表盘本身就是开关：点一下开始 / 停止 -->
				<view
					class="mt-dial"
					:class="{ on: running }"
					hover-class="mt-dial-press"
					:hover-stay-time="80"
					@click="toggle"
				>
					<!-- 每拍向外扩一圈的呼吸：动画由 renderjs 重启，和声音同一个时钟 -->
					<view v-show="running" class="mt-pulse" id="mtPulse"></view>
					<text class="mt-bpm">{{ bpm }}</text>
					<text class="mt-unit">BPM</text>
					<text class="mt-dial-hint">{{ dialHint }}</text>
					<!-- 一小节里的每一拍：当前拍高亮（active 由 renderjs 直接写，避免过桥延迟） -->
					<view class="mt-dots">
						<view
							v-for="dot in beatDots"
							:key="dot.index"
							class="mt-dot"
							:class="{ down: dot.down }"
						></view>
					</view>
				</view>

				<view
					class="mt-step"
					hover-class="mt-press"
					:hover-stay-time="80"
					@touchstart="onHoldStart(1)"
					@touchend="onHoldEnd"
					@touchcancel="onHoldEnd"
					@click="onStepClick(1)"
					><text>+</text></view
				>
			</view>

			<!-- 常用速度 -->
			<view class="mt-card">
				<text class="mt-card-title">常用速度</text>
				<view class="mt-chips">
					<view
						v-for="p in presets"
						:key="p"
						class="mt-chip"
						:class="{ active: bpm === p }"
						@click="setPreset(p)"
						><text>{{ p }}</text></view
					>
				</view>
			</view>

			<!-- 拍号 + 测速 -->
			<view class="mt-card">
				<text class="mt-card-title">每小节拍数</text>
				<view class="mt-chips">
					<view
						v-for="m in meters"
						:key="m.beats"
						class="mt-chip"
						:class="{ active: beats === m.beats }"
						@click="setBeats(m.beats)"
						><text>{{ m.label }}</text></view
					>
				</view>
				<view class="mt-tap" hover-class="mt-press" :hover-stay-time="80" @click="tapTempo">
					<text class="mt-tap-name">轻点测速</text>
					<text class="mt-tap-desc">跟着心里的节奏连点几下</text>
				</view>
			</view>

			<!-- 两个小开关 -->
			<view class="mt-card mt-switches">
				<view class="mt-switch" @click="toggleAccent">
					<text class="mt-switch-name">首拍重音</text>
					<view class="mt-track" :class="{ on: accent }"><view class="mt-knob"></view></view>
				</view>
				<view class="mt-switch" @click="toggleHaptic">
					<text class="mt-switch-name">震动反馈</text>
					<view class="mt-track" :class="{ on: haptic }"><view class="mt-knob"></view></view>
				</view>
			</view>

			<text class="mt-tip">BPM 是每分钟拍数。刚开始练习，选 60–80 跟着唱拍子最稳。</text>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/metronome.js";

export default {
	...pageOptions,
};
</script>
<script module="metroAudio" lang="renderjs">
// 运行在视图层 webview：这里有 window / document / AudioContext
import { MetroAudio } from "../../js/metro-audio.js";

export default {
	created() {
		this.audio = new MetroAudio();
		// 视觉走拍也放在这里：和发声同一个时钟、同一帧，不会再"改速度后越走越错开"
		this.audio.setVisual((idx) => this.lightBeat(idx));
		// 首次真实触摸时解锁 AudioContext（App 端 WebView 的手势要求）
		this.audio.autoUnlock();
	},
	// renderjs 不支持 beforeDestroy / beforeUnmount，释放统一由逻辑层发 close 指令
	methods: {
		// idx = -1 表示停表清空高亮
		lightBeat(idx) {
			if (typeof document === "undefined") return;
			const dots = document.querySelectorAll(".mt-dot");
			for (let i = 0; i < dots.length; i++) {
				if (i === idx) dots[i].classList.add("active");
				else dots[i].classList.remove("active");
			}
			if (idx < 0) return;
			// 呼吸圈：摘下再挂上，重放一圈动画（App 端 WebView 支持强制重排）
			const pulse = document.getElementById("mtPulse");
			if (!pulse) return;
			pulse.classList.remove("run");
			void pulse.offsetWidth;
			pulse.classList.add("run");
		},
		onCmd(cmd, oldVal, ownerInstance) {
			if (!cmd || !this.audio) return;
			const ok = this.audio.onCmd(cmd);
			if (cmd.action === "start" && ok === false && ownerInstance) {
				ownerInstance.callMethod("onAudioUnsupported");
			}
		},
	},
};
</script>

