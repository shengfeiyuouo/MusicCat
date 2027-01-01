<template>
	<view class="single-note-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">单音练习</text>
			<view class="practice-setting-btn" @click="toggleSettings">
				<view class="svg-html" v-html="svgs.sn1"></view>
			</view>
		</view>
		<view class="practice-body">
			<view class="level-row">
				<view
					v-for="(level, index) in levels"
					:key="level"
					class="level-chip"
					:class="{ active: practiceLevel === index }"
					@click="setLevel(index)"
					><text>{{ level }}</text></view
				>
			</view>

			<view class="staff-card">
				<text class="np-clef-badge">{{ clefLabel }}</text>
				<view
					id="vex-staff"
					class="vex-staff"
					:staffspec="staffSpec"
					:change:staffspec="pageFx.draw"
					:sndcmd="soundCmd"
					:change:sndcmd="pageFx.onCmd"
				></view>
			</view>

			<view class="practice-group-tip" v-if="groupName"
				><text>{{ groupName }} · 音名练习</text></view
			>
			<view class="practice-question"
				><text>这个音符的音名是？</text></view
			>
			<view class="option-grid">
				<view
					v-for="option in answerOptions"
					:key="option"
					class="option-btn"
					:class="{
						selected: selectedAnswer === option,
						correct: submitted && option === answerName,
						wrong:
							submitted &&
							selectedAnswer === option &&
							!isCorrect,
					}"
					@click="selectOption(option)"
					><text>{{ option }}</text></view
				>
			</view>
			<view
				v-if="submitted"
				class="feedback"
				:class="isCorrect ? 'ok' : 'bad'"
			>
				<text>{{
					isCorrect
						? "回答正确！"
						: "正确答案是 " + answerLabel
				}}</text>
			</view>
			<view class="stat-line" v-if="settings.showStats"
				><text
					>正确率 {{ accuracy }}%（{{ correctCount }}/{{
						totalCount
					}}）</text
				></view
			>
			<view class="practice-actions">
				<view
					v-if="!submitted"
					class="practice-btn"
					@click="submitAnswer"
					><text>提交答案</text></view
				>
				<view
					v-else
					class="practice-btn"
					@click="nextQuestion"
					><text>下一题</text></view
				>
			</view>
		</view>

		<!-- 设置弹层 -->
		<view
			class="settings-mask"
			:class="{ show: settingsOpen }"
			@click="toggleSettings"
		></view>
		<view class="settings-sheet" :class="{ show: settingsOpen }">
			<view class="settings-sheet-handle"></view>
			<view class="settings-sheet-head">
				<text class="settings-sheet-title">练习设置</text>
				<view class="settings-sheet-close" @click="toggleSettings"
					><text>×</text></view
				>
			</view>
			<view class="settings-card">
				<view class="setting-row" @click="toggleSetting('autoNext')">
					<view class="setting-info">
						<text class="setting-name">自动下一题</text>
						<text class="setting-desc">答完自动进入下一题</text>
					</view>
					<view
						class="setting-switch"
						:class="{ on: settings.autoNext }"
						><view class="setting-switch-knob"></view
					></view>
				</view>
				<view class="setting-row" @click="toggleSetting('haptics')">
					<view class="setting-info">
						<text class="setting-name">轻触反馈</text>
						<text class="setting-desc">操作时轻微震动提示</text>
					</view>
					<view
						class="setting-switch"
						:class="{ on: settings.haptics }"
						><view class="setting-switch-knob"></view
					></view>
				</view>
				<view class="setting-row" @click="toggleSetting('showStats')">
					<view class="setting-info">
					<text class="setting-name">显示答题统计</text>
					<text class="setting-desc">练习时展示正确率</text>
				</view>
				<view
					class="setting-switch"
					:class="{ on: settings.showStats }"
					><view class="setting-switch-knob"></view
				></view>
			</view>
			<view class="setting-row" @click="toggleSetting('sound')">
				<view class="setting-info">
					<text class="setting-name">播放正确音高</text>
					<text class="setting-desc">提交后听一遍答案的琴声</text>
				</view>
				<view
					class="setting-switch"
					:class="{ on: settings.sound }"
					><view class="setting-switch-knob"></view
				></view>
			</view>
			</view>
			<text class="settings-tip">设置会自动保存在本机</text>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/single-note.js";

// 用对象字面量承接外部配置，确保 SFC 编译器能正常挂载模板 render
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
			else if (cmd.action === "close") this.bridge.close();
		},
	},
};
</script>

