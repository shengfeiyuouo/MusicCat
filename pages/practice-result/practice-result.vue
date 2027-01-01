<template>
	<view class="single-note-page pr-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">练习结果</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<scroll-view v-if="hasResult" class="pr-scroll" scroll-y>
			<view class="pr-body">
				<text class="pr-subject">{{ result.title || '单音练习' }}</text>

				<view class="pr-ring" :class="ringTone">
					<view class="svg-html" v-html="ringSvg"></view>
					<view class="pr-ring-center">
						<text class="pr-ring-value"
							>{{ accuracy }}<text class="pr-ring-unit">%</text></text
						>
						<text class="pr-ring-label">正确率</text>
					</view>
				</view>

				<view class="pr-stars">
					<text
						v-for="(on, i) in starList"
						:key="i"
						class="pr-star"
						:class="{ on }"
						>★</text
					>
				</view>

				<view class="pr-card">
					<text class="pr-card-title">练习详情</text>
					<view class="pr-detail">
						<view class="pr-detail-item">
							<text class="pr-detail-value">{{ result.correct }}</text>
							<text class="pr-detail-label">正确题数</text>
						</view>
						<view class="pr-detail-item">
							<text class="pr-detail-value">{{ wrongCount }}</text>
							<text class="pr-detail-label">错误题数</text>
						</view>
						<view class="pr-detail-item">
							<text class="pr-detail-value">{{ timeText }}</text>
							<text class="pr-detail-label">用时(秒)</text>
						</view>
						<view class="pr-detail-item">
							<text class="pr-detail-value">{{ points }}</text>
							<text class="pr-detail-label">获得积分</text>
						</view>
					</view>

					<view class="pr-wrong">
						<view class="pr-wrong-head">
							<text class="pr-card-title">错题集</text>
							<text v-if="mistakes.length" class="pr-link" @click="reviewMistakes"
								>复习这些音符</text
							>
						</view>
						<text v-if="!mistakes.length" class="pr-empty"
							>这次全部答对，没有错题</text
						>
						<text
							v-for="m in mistakePreview"
							:key="m.n"
							class="pr-wrong-line"
							>· 第{{ m.n }}题：正确答案是 {{ m.answer }}，但是选择了
							{{ m.picked }}</text
						>
						<text v-if="mistakes.length > 3" class="pr-wrong-more"
							>… 还有 {{ mistakes.length - 3 }} 个错题</text
						>
					</view>
				</view>

				<view class="pr-card">
					<view class="pr-rank-head">
						<text class="pr-card-title">排行榜</text>
						<text v-if="myRank" class="pr-rank-pos">本机第 {{ myRank }} 名</text>
					</view>
					<text class="pr-rank-tip">本机记录 · 按用时排序</text>
					<view class="pr-rank-list">
						<view
							v-for="r in topRecords"
							:key="r.date"
							class="pr-rank-row"
							:class="{ mine: r.mine }"
						>
							<view class="pr-rank-badge" :class="'n' + r.rank"
								><text>{{ r.rank }}</text></view
							>
							<view class="pr-avatar"><text>喵</text></view>
							<view class="pr-rank-info">
								<view class="pr-rank-name-line">
									<text class="pr-rank-name">喵星人</text>
									<text v-if="r.mine" class="pr-me">本次</text>
								</view>
								<text class="pr-rank-sub"
									>{{ r.dateText }} · {{ r.title }}</text
								>
							</view>
							<text class="pr-rank-time">{{ r.timeText }} 秒</text>
						</view>
						<text v-if="!topRecords.length" class="pr-empty"
							>还没有记录，练一次就会出现在这里</text
						>
					</view>
				</view>
			</view>
		</scroll-view>

		<view v-else class="pr-body pr-empty-page">
			<text class="pr-empty">还没有练习结果</text>
			<view class="pr-btn primary pr-back-btn" @click="goBack"
				><text>返回</text></view
			>
		</view>

		<view v-if="hasResult" class="pr-actions">
			<view class="pr-btn ghost" @click="retry"><text>再次练习</text></view>
			<view class="pr-btn primary" @click="share"><text>分享一下</text></view>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/practice-result.js";

export default {
	...pageOptions,
};
</script>

