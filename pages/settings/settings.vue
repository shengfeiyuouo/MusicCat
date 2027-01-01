<template>
	<view class="single-note-page sg-page" :class="themeClass">
		<!-- 顶栏：圆形返回按钮 + 左对齐大标题 -->
		<view class="sg-topbar">
			<view
				class="sg-back"
				hover-class="sg-back--press"
				:hover-stay-time="0"
				@click="goBack"
			>
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<text class="sg-title">设置</text>
		</view>

		<scroll-view class="sg-scroll" scroll-y :show-scrollbar="false">
			<view class="sg-body">
				<view v-for="group in groups" :key="group.key" class="sg-group">
					<text class="sg-group-label">{{ group.label }}</text>

					<view class="sg-cards">
						<!-- 卡片行：圆形图标 + 标题 / 说明 + chevron -->
						<view
							v-for="item in group.items"
							:key="item.key"
							class="sg-card"
							hover-class="sg-row--press"
							:hover-stay-time="0"
							@click="onItem(item)"
						>
							<view class="sg-row">
								<view class="sg-tile" :class="'sg-tile--' + item.tone">
									<view class="svg-html" v-html="svgs[item.icon]"></view>
								</view>
								<view class="sg-row-main">
									<text class="sg-row-title">{{ item.label }}</text>
									<text v-if="item.desc" class="sg-row-desc">{{ item.desc }}</text>
								</view>
								<view class="sg-chev" v-html="svgs.ac_chev"></view>
							</view>
						</view>
					</view>
				</view>

				<!-- 底部提示 -->
				<text class="sg-foot">更多设置项将逐步开放</text>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/settings.js";

export default {
	...pageOptions,
};
</script>
