<template>
	<view class="single-note-page sc-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">单音练习配置</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<scroll-view class="cp-scroll" scroll-y>
			<view class="cp-body">
				<text class="sc-page-title">选择练习模式</text>
				<view class="sc-mode-list">
					<view
						v-for="mode in modes"
						:key="mode.id"
						class="sc-mode"
						:class="{ active: config.mode === mode.id }"
						hover-class="sc-mode-press"
						:hover-stay-time="80"
						@click="chooseMode(mode.id)"
					>
						<view class="sc-mode-main">
							<view class="sc-mode-icon"><view class="svg-html" v-html="modeIcons[mode.id]"></view></view>
							<view class="sc-mode-info">
								<text class="sc-mode-name">{{ mode.name }}</text>
								<text class="sc-mode-desc">{{ mode.desc }}</text>
							</view>
							<view v-if="config.mode === mode.id" class="sc-mode-check"><text>✓</text></view>
						</view>
						<!-- 选中模式后，数量/时间设置直接在卡片内展开（.stop 防止误触切模式） -->
						<view
							v-if="config.mode === mode.id && (mode.id === 'count' || mode.id === 'combined')"
							class="sc-mode-extra"
							@click.stop
						>
							<text class="sc-extra-title">练习数量</text>
							<view class="cp-stepper">
								<view class="cp-step-btn" @click.stop="stepCount(-5)"><text>−</text></view>
								<text class="cp-step-value">{{ config.count }}</text>
								<view class="cp-step-btn" @click.stop="stepCount(5)"><text>+</text></view>
							</view>
						</view>
						<view
							v-if="config.mode === mode.id && (mode.id === 'timed' || mode.id === 'combined')"
							class="sc-mode-extra"
							@click.stop
						>
							<text class="sc-extra-title">练习时间</text>
							<view class="cp-stepper">
								<view class="cp-step-btn" @click.stop="stepTime(-1)"><text>−</text></view>
								<text class="cp-step-value">{{ timeText() }}</text>
								<view class="cp-step-btn" @click.stop="stepTime(1)"><text>+</text></view>
							</view>
						</view>
					</view>
				</view>

				<view class="cp-block">
					<view class="sc-block-head"><text>通用设置</text></view>
					<view class="settings-card">
						<view
							v-for="item in toggles"
							:key="item.key"
							class="setting-row"
							:class="{ 'is-soon': item.soon }"
							@click="toggleSetting(item)"
						>
							<view class="setting-info">
								<view class="cp-name-line">
									<text class="setting-name">{{ item.name }}</text>
									<text v-if="item.soon" class="cp-soon">即将上线</text>
								</view>
								<text class="setting-desc">{{ item.desc }}</text>
							</view>
							<view
								class="setting-switch"
								:class="{ on: !item.soon && config.settings[item.key], 'is-soon': item.soon }"
								><view class="setting-switch-knob"></view
							></view>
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
import { pageOptions } from "../../js/single-config.js";

export default {
	...pageOptions,
};
</script>

