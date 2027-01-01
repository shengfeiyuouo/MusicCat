<template>
	<view class="single-note-page ic-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">音程计算器</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<scroll-view class="ic-scroll" scroll-y>
			<view class="ic-body">
				<view class="ic-intro">
					<text>选择两个音符计算它们之间的音程，显示音程类型、度数与半音数。八度采用中文音组记法，小字一组即中央 C 所在组。</text>
				</view>

				<view class="ic-card">
					<view class="ic-pickers">
						<view class="ic-note-col">
							<text class="ic-col-label">第一个音</text>
							<picker mode="selector" :range="noteLabels" :value="firstNoteIndex" @change="onPickNote('first', $event)">
								<view class="ic-select"><text class="ic-select-text">{{ firstLetterLabel }}</text><text class="ic-chev">▾</text></view>
							</picker>
							<picker mode="selector" :range="octaveLabels" :value="firstOctaveIndex" @change="onPickOctave('first', $event)">
								<view class="ic-select"><text class="ic-select-text">{{ firstOctaveLabel }}</text><text class="ic-chev">▾</text></view>
							</picker>
						</view>
						<view class="ic-swap" @click="swap"><text>⇄</text></view>
						<view class="ic-note-col">
							<text class="ic-col-label">第二个音</text>
							<picker mode="selector" :range="noteLabels" :value="secondNoteIndex" @change="onPickNote('second', $event)">
								<view class="ic-select"><text class="ic-select-text">{{ secondLetterLabel }}</text><text class="ic-chev">▾</text></view>
							</picker>
							<picker mode="selector" :range="octaveLabels" :value="secondOctaveIndex" @change="onPickOctave('second', $event)">
								<view class="ic-select"><text class="ic-select-text">{{ secondOctaveLabel }}</text><text class="ic-chev">▾</text></view>
							</picker>
						</view>
					</view>

					<view class="ic-calc-btn" @click="calc"><text>计算音程</text></view>

					<view v-if="result" class="ic-result">
						<view class="ic-result-main"><text>{{ result.type }}</text></view>
						<view class="ic-result-rows">
							<view class="ic-result-row"><text class="ic-result-k">音符</text><text class="ic-result-v">{{ result.fromLabel }} → {{ result.toLabel }}（{{ result.direction }}）</text></view>
							<view class="ic-result-row"><text class="ic-result-k">音程数</text><text class="ic-result-v">{{ result.generic }}（{{ result.degree }}）</text></view>
							<view class="ic-result-row"><text class="ic-result-k">半音数</text><text class="ic-result-v">{{ result.semitones }}</text></view>
						</view>
					</view>
				</view>

				<view class="ic-card ic-card--plain">
					<view class="ic-card-head"><text>常见音程示例</text></view>
					<view class="ic-ex-grid">
						<view
							v-for="ex in examples"
							:key="ex.name"
							class="ic-ex-item"
							hover-class="ic-ex-press"
							:hover-stay-time="80"
							@click="applyExample(ex)"
						>
							<text class="ic-ex-name">{{ ex.name }}</text>
							<text class="ic-ex-notes">{{ exLabel(ex) }}</text>
						</view>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/interval-calc.js";

// 所有 methods / computed 统一放在 js/interval-calc.js 的 pageOptions 里，
// 这里只做展开。切勿在本文件再写 methods / computed —— 对象展开后同名键会
// 覆盖整个 pageOptions.methods，导致 calc / swap / picker / 返回全部失效。
export default {
	...pageOptions,
};
</script>

