<template>
	<view class="dr-page" :class="themeClass">
		<!-- 顶栏：返回箭头 + 两个 Tab -->
		<view class="dr-topbar">
			<view class="dr-back" @click="goBack">
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<view class="dr-tabs">
				<view
					class="dr-tab"
					:class="{ active: activeTab === 'frame' }"
					@click="switchTab('frame')"
				>
					<text class="dr-tab-text">头像挂件</text>
					<view class="dr-tab-bar" :class="{ show: activeTab === 'frame' }"></view>
				</view>
				<view
					class="dr-tab"
					:class="{ active: activeTab === 'comment' }"
					@click="switchTab('comment')"
				>
					<text class="dr-tab-text">评论装扮</text>
					<view class="dr-tab-bar" :class="{ show: activeTab === 'comment' }"></view>
				</view>
			</view>
			<view class="dr-topbar-spacer"></view>
		</view>

		<!-- 头像挂件 -->
		<block v-if="activeTab === 'frame'">
			<view class="dr-preview">
				<view class="dr-avatar">
					<view class="dr-avatar-inner">
						<image
							class="dr-avatar-img"
							:src="avatarSrc"
							mode="aspectFill"
							@error="onAvatarError"
						/>
					</view>
					<view
						v-if="currentFrame"
						class="dr-avatar-frame"
						v-html="currentFrame.svg"
					></view>
				</view>
				<text class="dr-title">{{ previewTitle }}</text>
				<text class="dr-desc">{{ previewDesc }}</text>
				<view class="dr-save-row">
					<view
						class="dr-save"
						hover-class="dr-save--press"
						:hover-stay-time="0"
						@click="saveFrame"
					>
						<text class="dr-save-text">保存</text>
					</view>
				</view>
			</view>

			<!-- 挂件网格：三列 -->
			<scroll-view class="dr-sheet" scroll-y>
				<view class="dr-grid">
					<view
						v-for="f in frames"
						:key="f.id"
						class="dr-cell"
						@click="pickFrame(f)"
					>
						<view class="dr-card" :class="{ active: selectedId === f.id }">
							<view class="dr-thumb">
								<view class="dr-thumb-inner">
									<image
										class="dr-thumb-img"
										:src="avatarSrc"
										mode="aspectFill"
									/>
								</view>
								<view class="dr-thumb-frame" v-html="f.svg"></view>
							</view>
						</view>
						<text
							class="dr-cell-name"
							:class="{ active: selectedId === f.id }"
							>「{{ f.name }}」</text
						>
					</view>
				</view>
			</scroll-view>
		</block>

		<!-- 评论装扮：占位 -->
		<view v-else class="dr-empty">
			<view class="dr-empty-ico">
				<view class="svg-html" v-html="svgs.ac_edit"></view>
			</view>
			<text class="dr-empty-title">评论装扮即将上线</text>
			<text class="dr-empty-desc">先挑一款喜欢的头像挂件吧</text>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/dressup.js";

export default {
	...pageOptions,
};
</script>
