<template>
	<view
		class="single-note-page note-practice-page"
		:class="themeClass"
	>
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">{{ groupName || '单音练习' }}</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<view class="np-status">
			<text class="np-progress">{{ progressText }}</text>
			<!-- 正确率只在设置里打开「显示答题统计」且已答过题时出现 -->
			<text v-if="settings.showStats && questionIndex" class="np-progress"
				>正确率 {{ accuracy }}%</text
			>
			<text v-if="timeLimit" class="np-timer np-timer--left">剩余 {{ timeLeftText }}</text>
			<text v-else class="np-timer">{{ timeText }}</text>
		</view>

		<view class="np-staff-card">
			<!-- 通用设置里的「显示音符名称」：练习时就标出这个音叫什么 -->
			<view v-if="settings.showName && !submitted" class="np-name-chip"
				><text>{{ noteNameLabel }}</text></view
			>
			<!-- 多音练习：左上角显示已按进度，集齐自动判题 -->
			<view v-if="multiOn && currentNotes.length > 1 && !submitted" class="np-multi-chip"
				><text>已按 {{ pickedCount }}/{{ currentNotes.length }}</text></view
			>
			<!-- 全局设置「音符显示」：实时显示 MIDI 键盘按下的音符 -->
			<view v-if="midiNoteShow && midi.heldNote" class="np-midi-held"
				><text>{{ midi.heldNote }}</text></view
			>
			<view
				id="practice-vex-staff"
				class="np-vex-staff"
				:staffspec="staffSpec"
				:change:staffspec="pageFx.draw"
				:sndcmd="soundCmd"
				:change:sndcmd="pageFx.onCmd"
			></view>
		</view>

		<!-- 底部操作区：工具栏 + 键盘整体吸底 -->
		<view class="np-bottom">
		<!-- 钢琴条：在键盘组件正上方，红线分隔音组，蓝色遮罩标出键盘当前所在的那一组 -->
		<view v-if="!midiMode" class="np-strip-wrap">
		<!-- 判题结果以气泡形式贴在钢琴条上沿弹出 -->
		<view v-if="bubbleText" class="np-bubble" :class="bubbleKind">{{ bubbleText }}</view>
		<view id="np-strip" class="piano-strip np-strip" @click="onStripTap">
<view class="piano-svg-host" v-html="stripSvg"></view>
		</view>
		</view>
		<view class="np-tools">
			<view class="np-tool-left">
				<view
					class="np-keycap"
					:class="{ tap: toolActive === 'name', mode: labelMode > 0 }"
					hover-class="np-press"
					:hover-stay-time="120"
					@click="cycleLabelMode"
				><text>{{ labelModeChip }}</text></view>
				<view
					class="np-tool"
					:class="{ tap: toolActive === 'settings', on: settingsOpen }"
					hover-class="np-press"
					:hover-stay-time="120"
					@click="toggleSettings"
				>
					<view class="svg-html" v-html="svgs.np2"></view>
				</view>
				<view
					class="np-tool"
					:class="{ tap: toolActive === 'hint' }"
					hover-class="np-press"
					:hover-stay-time="120"
					@click="showHint"
				>
					<view class="svg-html" v-html="svgs.np3"></view>
				</view>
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
			</view>
		</view>

		<!-- 设备模式：屏幕钢琴（88 键键盘） -->
		<view v-if="!midiMode" class="np-piano-wrap">
			<scroll-view
				id="np-piano"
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
						:class="{ pressed: selectedKey === key.id, hint: hintKey === key.id }"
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
						:class="{ pressed: selectedKey === key.id, hint: hintKey === key.id }"
						@touchstart="onKeyTouchStart(key, $event)"
						@touchmove="onKeyTouchMove"
						@touchend="onKeyTouchEnd(key, $event)"
						@click="onKeyClick(key)"
					></view>
				</view>
			</scroll-view>
		</view>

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

		<!-- 设置弹层 -->
		<view class="settings-mask" :class="{ show: settingsOpen }" @click="toggleSettings"></view>
		<view class="settings-sheet" :class="{ show: settingsOpen }">
			<view class="settings-sheet-handle"></view>
			<view class="settings-sheet-head">
				<text class="settings-sheet-title">练习设置</text>
				<view class="settings-sheet-close" @click="toggleSettings"><text>×</text></view>
			</view>
			<view class="settings-card">
				<view class="setting-row" @click="toggleSetting('autoNext')">
					<view class="setting-info">
						<text class="setting-name">自动下一题</text>
						<text class="setting-desc">答完自动进入下一题</text>
					</view>
					<view class="setting-switch" :class="{ on: settings.autoNext }"><view class="setting-switch-knob"></view></view>
				</view>
				<view class="setting-row" @click="toggleSetting('haptics')">
					<view class="setting-info">
						<text class="setting-name">轻触反馈</text>
						<text class="setting-desc">操作时轻微震动提示</text>
					</view>
					<view class="setting-switch" :class="{ on: settings.haptics }"><view class="setting-switch-knob"></view></view>
				</view>
				<view class="setting-row" @click="toggleSetting('showStats')">
					<view class="setting-info">
						<text class="setting-name">显示答题统计</text>
						<text class="setting-desc">练习时展示正确率</text>
					</view>
					<view class="setting-switch" :class="{ on: settings.showStats }"><view class="setting-switch-knob"></view></view>
				</view>
				<view class="setting-row" @click="toggleSetting('sound')">
					<view class="setting-info">
						<text class="setting-name">播放声音</text>
						<text class="setting-desc">弹奏时播放对应音符的声音</text>
					</view>
					<view class="setting-switch" :class="{ on: settings.sound }"><view class="setting-switch-knob"></view></view>
				</view>
			</view>
			<view class="np-finish-btn" @click="finishSession">
				<text>结束并查看结果</text>
			</view>
			<text class="settings-tip">设置会自动保存在本机</text>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/note-practice.js";

export default {
	...pageOptions,
};
</script>
<script module="pageFx" lang="renderjs">
// 运行在视图层 webview：这里有 window / document / AudioContext / VexFlow 所需 DOM。
// App 端逻辑层（v8）没有这些，谱面绘制与发声都必须放到这一层执行。
import { drawStaffTo } from "../../js/staff-render.js";
import { PianoBridge } from "../../js/piano-bridge.js";

export default {
	created() {
		this.bridge = new PianoBridge();
	},
	// renderjs 不支持 beforeDestroy / beforeUnmount，释放统一由逻辑层发 close 指令
	methods: {
		// 逻辑层把谱面参数（纯数据）打包过来，这里负责真正画谱
		draw(spec) {
			if (!spec || !spec.key) return;
			try {
				drawStaffTo(spec);
			} catch (e) {}
		},
		// 发声指令：init（带采样路径）/ play / close
		onCmd(cmd) {
			if (!cmd || !this.bridge) return;
			if (cmd.action === "init") this.bridge.init(cmd.base);
			else if (cmd.action === "sample")
				this.bridge.receiveSample(cmd.name, cmd.b64);
			else if (cmd.action === "play")
				this.bridge.play(cmd.midi, cmd.freq, cmd.volume || 0.62);
			else if (cmd.action === "release") this.bridge.release(cmd.midi);
			else if (cmd.action === "close") this.bridge.close();
		},
	},
};
</script>

