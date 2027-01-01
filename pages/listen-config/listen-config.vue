<template>
	<view class="single-note-page lc-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">听音练习设置</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<scroll-view class="cp-scroll" scroll-y>
			<view class="cp-body">
				<!-- 练习内容 -->
				<view class="cp-block">
					<text class="cp-block-title">练习内容</text>
					<view class="lc-card">
						<text class="lc-label">标准音参考</text>
						<view class="lc-ref-row">
							<view
								v-for="ref in references"
								:key="ref.id"
								class="lc-ref"
								:class="{ active: config.reference === ref.id }"
								@click="setReference(ref.id)"
							>
								<text class="lc-ref-name">{{ ref.label }}</text>
								<text class="lc-ref-tag">{{ ref.tag }}</text>
							</view>
						</view>

						<text class="lc-label">练习模式</text>
						<view class="lc-seg">
							<view
								v-for="m in voiceModes"
								:key="m.id"
								class="lc-seg-item"
								:class="{ active: config.voices === m.id }"
								@click="setVoices(m.id)"
							>
								<text>{{ m.label }}</text>
							</view>
						</view>

						<text class="lc-label">选择音符</text>
						<view class="lc-seg">
							<view
								v-for="n in noteSels"
								:key="n.id"
								class="lc-seg-item"
								:class="{ active: config.noteSel === n.id }"
								@click="setNoteSel(n.id)"
							>
								<text>{{ n.label }}</text>
							</view>
						</view>
						<view class="lc-piano"><view class="lc-piano-host" v-html="pianoPreviewSvg"></view></view>

						<text class="lc-label">音域范围</text>
						<view class="lc-range-row">
							<view
								v-for="r in ranges"
								:key="r.id"
								class="lc-range"
								:class="{ active: config.range === r.id }"
								@click="setRange(r.id)"
							>
								<text class="lc-range-name">{{ r.name }}</text>
								<text class="lc-range-tag">{{ r.tag }}</text>
								<text class="lc-range-desc">{{ r.desc }}</text>
							</view>
						</view>
					</view>
				</view>

				<!-- 播放设置 -->
				<view class="cp-block">
					<text class="cp-block-title">播放设置</text>
					<view class="lc-card">
						<text class="lc-label">播放速率</text>
						<slider
							class="lc-slider"
							:min="0.5"
							:max="2"
							:step="0.5"
							:value="config.rate"
							activeColor="#7BA05B"
							backgroundColor="#e4decf"
							block-size="22"
							@change="onRate"
						/>
						<view class="lc-ticks">
							<text v-for="t in rateLabels" :key="t">{{ t }}</text>
						</view>
						<text class="lc-label">音符之间间隔</text>
						<slider
							class="lc-slider"
							:min="0"
							:max="2"
							:step="0.5"
							:value="config.gap"
							activeColor="#7BA05B"
							backgroundColor="#e4decf"
							block-size="22"
							@change="onGap"
						/>
						<view class="lc-ticks">
							<text v-for="t in gapLabels" :key="t">{{ t }}</text>
						</view>
					</view>
				</view>

				<!-- 其他设置 -->
				<view class="cp-block">
					<text class="cp-block-title">其他设置</text>
					<view class="settings-card">
						<view class="setting-row" @click="toggle('autoNext')">
							<view class="setting-info">
								<text class="setting-name">自动播放下一音符</text>
								<text class="setting-desc">回答后自动播放下一个练习</text>
							</view>
							<view class="setting-switch" :class="{ on: config.autoNext }"><view class="setting-switch-knob"></view></view>
						</view>
						<view class="setting-row" @click="toggle('replay')">
							<view class="setting-info">
								<text class="setting-name">允许重复听</text>
								<text class="setting-desc">可多次点击播放按钮重复听音符</text>
							</view>
							<view class="setting-switch" :class="{ on: config.replay }"><view class="setting-switch-knob"></view></view>
						</view>
						<view class="setting-row lc-count-row">
							<view class="setting-info">
								<text class="setting-name">练习数量</text>
								<text class="setting-desc">{{ config.count }} 题</text>
							</view>
						</view>
						<slider
							class="lc-slider lc-slider--wide"
							:min="10"
							:max="50"
							:step="10"
							:value="config.count"
							activeColor="#7BA05B"
							backgroundColor="#e4decf"
							block-size="22"
							@change="onCount"
						/>
						<view class="lc-ticks lc-ticks--pad">
							<text v-for="t in countLabels" :key="t">{{ t }}</text>
						</view>
					</view>
				</view>
			</view>
		</scroll-view>

		<view class="cp-footer">
			<view class="cp-start" @click="startPractice">
				<text>保存设置并开始练习</text>
			</view>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/listen-config.js";

export default {
	...pageOptions,
};
</script>

