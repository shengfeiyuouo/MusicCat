<template>
	<view class="single-note-page wb-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">错题本练习</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<scroll-view class="wb-scroll" scroll-y>
			<view class="wb-body">
				<view class="wb-hero">
					<view class="wb-stat">
						<text class="wb-stat-value">{{ stats.total }}</text>
						<text class="wb-stat-label">总错题数</text>
					</view>
					<view class="wb-stat">
						<text class="wb-stat-value">{{ stats.fresh }}</text>
						<text class="wb-stat-label">本周新增</text>
					</view>
					<view class="wb-stat">
						<text class="wb-stat-value"
							>{{ stats.accuracy }}<text class="wb-stat-unit">%</text></text
						>
						<text class="wb-stat-label">正确率</text>
					</view>
				</view>

				<view class="wb-tabs">
					<view
						v-for="(item, index) in tabs"
						:key="item"
						class="wb-tab"
						:class="{ active: tab === index }"
						@click="switchTab(index)"
						><text>{{ item }}</text></view
					>
				</view>

				<view class="wb-select-bar">
					<text class="wb-selected"
						>已选择: {{ selectedCount }}/{{ filtered.length }}</text
					>
					<view class="wb-actions">
						<text class="wb-action" @click="toggleAll"
							>{{ allSelected ? "取消全选" : "全选" }}</text
						>
						<text class="wb-action danger" @click="clearAll">清除</text>
					</view>
				</view>

				<view class="wb-list">
					<view
						v-for="item in items"
						:key="item.key"
						class="wb-item"
						@click="toggleItem(item.key)"
					>
						<view class="wb-check" :class="{ on: item.checked }"
							><text v-if="item.checked">✓</text></view
						>
						<view class="wb-label">
							<view class="wb-note-line">
								<text class="wb-note">{{ item.label }}</text>
								<text class="wb-tag">{{ item.tag }}</text>
							</view>
						</view>
						<view class="wb-meta">
							<text class="wb-count">错误 {{ item.wrongCount }} 次</text>
							<text class="wb-date">{{ item.dateText }}</text>
						</view>
					</view>
					<view v-if="!items.length" class="wb-empty">
						<text class="wb-empty-title">这里还没有错题</text>
						<text class="wb-empty-tip">练习时答错的音会自动收进来</text>
					</view>
				</view>

				<view class="wb-settings">
					<text class="wb-block-title">通用设置</text>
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
								:class="{ on: !item.soon && settings[item.key], 'is-soon': item.soon }"
								><view class="setting-switch-knob"></view
							></view>
						</view>
						<view class="setting-row">
							<view class="setting-info">
								<text class="setting-name">练习次数</text>
								<text class="setting-desc">每个错题过几遍</text>
							</view>
							<view class="cp-stepper">
								<view class="cp-step-btn" @click.stop="stepReps(-1)"><text>−</text></view>
								<text class="cp-step-value">{{ reps }}</text>
								<view class="cp-step-btn" @click.stop="stepReps(1)"><text>+</text></view>
							</view>
						</view>
					</view>
				</view>
			</view>
		</scroll-view>

		<view class="wb-footer">
			<view class="wb-start" @click="startPractice">
				<text>开始练习 · {{ startCount }} 个音</text>
			</view>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/wrong-book.js";

export default {
	...pageOptions,
};
</script>

