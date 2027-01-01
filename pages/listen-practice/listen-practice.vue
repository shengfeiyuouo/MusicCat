<template>
	<view class="single-note-page note-practice-page lp-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">听音训练</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<view class="np-status">
			<text class="np-progress">{{ progressText }}</text>
			<text v-if="questionIndex" class="np-progress">正确率 {{ accuracy }}%</text>
			<text v-if="midiNoteShow && midi.heldNote" class="lp-midi-held"
				>按键 {{ midi.heldNote }}</text
			>
			<text class="np-timer">{{ timeText }}</text>
		</view>

		<!-- 听音台：大按钮播放，下面钢琴作答；sndcmd 是发声指令的过桥通道 -->
		<view class="lp-stage" :sndcmd="soundCmd" :change:sndcmd="pageFx.onCmd">
			<view
				class="lp-play"
				:class="{ playing, disabled: playDisabled }"
				hover-class="lp-play-press"
				:hover-stay-time="100"
				@click="playQuestion"
			>
				<view class="lp-play-icon"><view class="svg-html" v-html="playSvg"></view></view>
			</view>
			<view class="lp-play-copy">
				<text class="lp-play-label">{{ playLabel }}</text>
				<text class="lp-hint">
					{{
						voices > 1
							? `听${voices}个音，在下方钢琴依次按下`
							: "听音后，在下方钢琴按下对应的琴键"
					}}
				</text>
			</view>
		</view>

		<view class="np-bottom">
			<view v-if="!midiMode" class="np-strip-wrap">
				<view v-if="bubbleText" class="np-bubble" :class="bubbleKind">{{ bubbleText }}</view>
				<view id="np-strip" class="piano-strip np-strip" @click="onStripTap">
					<view class="piano-svg-host" v-html="stripSvg"></view>
				</view>
			</view>
			<view class="np-tools">
				<view class="np-tool-left">
					<view
						class="lp-chip"
						hover-class="np-press"
						:hover-stay-time="120"
						@click="clearPicks"
					><text>{{ pickedText || '清除' }}</text></view>
				</view>
				<view class="np-tool-right">
					<view class="np-seg">
						<view
							class="np-seg-item"
							:class="{ on: !midiMode }"
							@click="setMidiMode(false)"
						>
							<view class="svg-html" v-html="svgs.np4"></view>
							<text>设备</text>
						</view>
						<view
							class="np-seg-item"
							:class="{ on: midiMode }"
							@click="setMidiMode(true)"
						>
							<view class="svg-html" v-html="svgs.np5"></view>
							<text>MIDI</text>
						</view>
					</view>
					<view
						class="lp-chip"
						hover-class="np-press"
						:hover-stay-time="120"
						@click="finishSession"
					><text>结束</text></view>
				</view>
			</view>

			<scroll-view
				v-if="!midiMode"
				id="lp-piano"
				class="np-piano"
				scroll-x
				:scroll-left="pianoScrollLeft"
				scroll-with-animation
				:show-scrollbar="false"
				@scroll="onPianoScroll"
			>
				<view class="np-piano-inner">
					<view
						v-for="key in whiteKeys"
						:key="key.id"
						:id="key.id"
						class="np-white-key"
						:class="{ picked: isPicked(key) && !submitted, pickedOk: submitted && isCorrect && isPicked(key), pressed: submitted && !isCorrect && isPicked(key) }"
						@touchstart="onKeyTouchStart(key, $event)"
						@touchmove="onKeyTouchMove"
						@touchend="onKeyTouchEnd(key, $event)"
						@click="onKeyClick(key)"
					>
						<text v-if="keyLabel(key)" class="np-white-label">{{ keyLabel(key) }}</text>
					</view>
					<view
						v-for="key in blackKeys"
						:key="key.id"
						:id="key.id"
						class="np-black-key"
						:style="{ left: `calc(${key.left}vw)` }"
						:class="{ picked: isPicked(key) && !submitted, pickedOk: submitted && isCorrect && isPicked(key), pressed: submitted && !isCorrect && isPicked(key) }"
						@touchstart="onKeyTouchStart(key, $event)"
						@touchmove="onKeyTouchMove"
						@touchend="onKeyTouchEnd(key, $event)"
						@click="onKeyClick(key)"
					></view>
				</view>
			</scroll-view>

			<!-- MIDI 模式：外接键盘面板（未连接空状态 / 已连接设备卡片） -->
			<view v-else class="midi-mode-panel">
				<view v-if="bubbleText" class="midi-mode-bubble" :class="bubbleKind">{{
					bubbleText
				}}</view>
				<block v-if="midi.connected">
					<view class="mi-dev-card connected midi-panel-card">
						<view class="mi-dev-head">
							<view class="mi-dev-tile connected">
								<view class="svg-html" v-html="svgs.mi_keyboard"></view>
							</view>
							<view class="mi-dev-main">
								<text class="mi-dev-name">{{ midi.name }}</text>
								<text class="mi-dev-sub">MIDI设备</text>
							</view>
							<text class="mi-badge connected">已连接</text>
						</view>
						<view class="mi-btn-row">
							<view
								class="mi-btn mi-btn--gray"
								hover-class="mi-btn--press"
								:hover-stay-time="80"
								@click="openMidiDebug"
							>
								<view class="mi-btn-ico">
									<view class="svg-html" v-html="svgs.mi_wrench"></view>
								</view>
								<text>调试</text>
							</view>
							<view
								class="mi-btn mi-btn--danger"
								hover-class="mi-btn--press"
								:hover-stay-time="80"
								@click="disconnectMidi"
							>
								<view class="mi-btn-ico">
									<view class="svg-html" v-html="svgs.mi_close"></view>
								</view>
								<text>断开</text>
							</view>
						</view>
					</view>
					<view class="midi-mode-hint">
						<view class="midi-mode-hint-ico">
							<view class="svg-html" v-html="svgs.mi_hand"></view>
						</view>
						<text>请在 MIDI 键盘上弹奏对应音符</text>
					</view>
				</block>
				<view v-else class="midi-mode-empty">
					<text class="midi-mode-empty-title">未检测到 MIDI 键盘</text>
					<text class="midi-mode-empty-desc"
						>连接 MIDI 键盘以获得更真实的弹奏体验和触感反馈</text
					>
					<view
						class="midi-mode-manage"
						hover-class="midi-mode-manage--press"
						:hover-stay-time="80"
						@click="openMidiManager"
					>
						<view class="svg-html" v-html="svgs.np2"></view>
						<text>MIDI设备管理</text>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/listen-practice.js";

export default {
	...pageOptions,
};
</script>
<script module="pageFx" lang="renderjs">
// 视图层 webview：Web Audio / Audio 元素都在这里跑
import { PianoBridge } from "../../js/piano-bridge.js";

export default {
	created() {
		this.bridge = new PianoBridge();
	},
	// renderjs 不支持 beforeDestroy / beforeUnmount，释放统一由逻辑层发 close 指令
	methods: {
		onCmd(cmd) {
			if (!cmd || !this.bridge) return;
			if (cmd.action === "init") this.bridge.init(cmd.base);
			else if (cmd.action === "sample")
				this.bridge.receiveSample(cmd.name, cmd.b64);
			else if (cmd.action === "play")
				this.bridge.play(cmd.midi, cmd.freq, cmd.volume || 0.7);
			else if (cmd.action === "release") this.bridge.release(cmd.midi);
			else if (cmd.action === "close") this.bridge.close();
		},
	},
};
</script>

