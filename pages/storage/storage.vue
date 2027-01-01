<template>
	<view class="single-note-page st-page" :class="themeClass">
		<!-- 顶栏：返回 + 标题（参考截图：标题跟在返回按钮右侧） -->
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">存储</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<scroll-view class="cp-scroll" scroll-y>
			<view class="st-body">
				<!-- 卡片一：环形图（本体/缓存占比 + 顶部底部标注 + 图例） -->
				<view class="st-card" :class="{ in: pageIn }">
					<view class="st-donut-host">
						<view class="svg-html" v-html="donutSvg"></view>
					</view>
					<view class="st-legend">
						<view class="st-legend-item">
							<view class="st-dot st-dot--body"></view>
							<text class="st-legend-text">本体</text>
						</view>
						<view class="st-legend-item">
							<view class="st-dot st-dot--cache"></view>
							<text class="st-legend-text">缓存</text>
						</view>
					</view>
				</view>

				<!-- 卡片二：大小 + 2×2 统计网格 -->
				<view class="st-card" :class="{ in: pageIn }">
					<text class="st-card-label">大小</text>
					<text class="st-total">{{ totalText }}</text>
					<view class="st-grid">
						<view class="st-grid-item">
							<text class="st-g-label">本体</text>
							<text class="st-g-value">{{ bodyText }}</text>
						</view>
						<view class="st-grid-item">
							<text class="st-g-label">缓存</text>
							<text class="st-g-value">{{ cacheText }}</text>
						</view>
						<view class="st-grid-item">
							<text class="st-g-label">音频资源</text>
							<text class="st-g-value">{{ audioText }}</text>
						</view>
						<view class="st-grid-item">
							<text class="st-g-label">其他文件</text>
							<text class="st-g-value">{{ otherText }}</text>
						</view>
					</view>
				</view>

				<!-- 卡片三：清理缓存（可点击，弹确认框） -->
				<view class="st-card st-card--action" :class="{ in: pageIn }" @click="openClearDialog">
					<view class="st-action-text">
						<text class="st-action-title">清理缓存</text>
						<text class="st-action-sub">{{ cacheText }} 可释放</text>
					</view>
					<text class="st-chev">›</text>
				</view>
			</view>
		</scroll-view>

		<!-- 清理确认弹窗（复用项目弹窗风格） -->
		<view
			class="exit-mask"
			:class="{ show: clearDialogOpen }"
			@click="closeClearDialog"
		></view>
		<view class="exit-dialog" :class="{ show: clearDialogOpen }">
			<text class="exit-dialog-title">清理缓存？</text>
			<text class="exit-dialog-desc"
				>将只清理应用运行产生的临时缓存（约 {{ cacheText }}）。练习记录、设置、头像与音频资源都不会被删除。</text
			>
			<view class="exit-dialog-actions">
				<view class="exit-dialog-btn ghost" @click="closeClearDialog"
					><text class="btn-label">取消</text></view
				>
				<view class="exit-dialog-btn danger" @click="doClearCache"
					><text class="btn-label">清理</text></view
				>
			</view>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/storage.js";

export default {
	...pageOptions,
};
</script>
