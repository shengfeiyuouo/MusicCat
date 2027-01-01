<template>
	<view class="single-note-page cp-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">自定义练习</text>
			<view class="cp-reset" @click="resetConfig"><text>↺</text></view>
		</view>

		<scroll-view class="cp-scroll" scroll-y>
			<view class="cp-body">
				<view class="cp-block">
					<text class="cp-block-title">当前设置</text>
					<view class="cp-card">
						<view
							v-for="row in rows"
							:key="row.key"
							class="cp-row"
							hover-class="cp-row-press"
							:hover-stay-time="100"
							@click="openPicker(row.key)"
						>
							<text class="cp-row-name">{{ row.title }}</text>
							<text class="cp-row-value">{{ row.value }}</text>
							<text class="cp-chev">›</text>
						</view>
					</view>
				</view>

				<view class="cp-block">
					<text class="cp-block-title">通用设置</text>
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
						<view class="setting-row">
							<view class="setting-info">
								<text class="setting-name">练习数量</text>
								<text class="setting-desc">本次要练几题</text>
							</view>
							<view class="cp-stepper">
								<view class="cp-step-btn" @click.stop="stepCount(-5)"><text>−</text></view>
								<text class="cp-step-value">{{ config.count }}</text>
								<view class="cp-step-btn" @click.stop="stepCount(5)"><text>+</text></view>
							</view>
						</view>
					</view>
					<text class="cp-summary">{{ summaryText }}</text>
				</view>
			</view>
		</scroll-view>

		<view class="cp-footer">
			<view class="cp-start" :class="{ disabled: startDisabled }" @click="startPractice">
				<text>开始练习</text>
			</view>
		</view>

		<!-- 选项弹层：谱表 / 音符区域 / 调号 / 变音记号 共用 -->
		<view class="settings-mask" :class="{ show: pickerOpen }" @click="closePicker"></view>
		<view class="settings-sheet cp-sheet" :class="{ show: pickerOpen }">
			<view class="settings-sheet-handle"></view>
			<view class="settings-sheet-head">
				<text class="settings-sheet-title">{{ pickerTitle }}</text>
				<view class="settings-sheet-close" @click="closePicker"><text>×</text></view>
			</view>
			<scroll-view class="cp-options" scroll-y>
				<view
					v-for="option in pickerOptions"
					:key="option.id"
					class="cp-option"
					:class="{ active: option.id === pickerValue }"
					@click="choose(option)"
				>
					<view class="cp-option-main">
						<text class="cp-option-name">{{ option.label }}</text>
						<text v-if="option.tag" class="cp-option-tag">{{ option.tag }}</text>
					</view>
					<view v-if="option.id === pickerValue" class="cp-check"><text>✓</text></view>
				</view>
			</scroll-view>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/custom-practice.js";

export default {
	...pageOptions,
};
</script>

