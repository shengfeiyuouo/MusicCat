<template>
	<view class="single-note-page ac-page" :class="themeClass">
		<!-- 顶栏：仅返回箭头（参考截图无标题） -->
		<view class="ac-topbar">
			<view class="ac-back" @click="goBack">
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
		</view>

		<scroll-view class="ac-scroll" scroll-y>
			<view class="ac-body">
				<!-- 居中头像 + 昵称 + 账号 ID -->
				<view class="ac-hero">
					<view class="ac-avatar-box">
						<view class="ac-avatar-wrap">
							<image
								class="ac-avatar"
								:src="avatarSrc"
								mode="aspectFill"
								@error="onAvatarError"
							/>
						</view>
						<view v-if="frameSvg" class="ac-avatar-frame" v-html="frameSvg"></view>
					</view>
					<text class="ac-name">{{ nickname }}</text>
					<text class="ac-id">{{ accountId }}</text>
				</view>

				<!-- 单行卡：修改资料 -->
				<view class="ac-card ac-card--single">
					<view
						class="ac-row"
						hover-class="ac-row--press"
						:hover-stay-time="0"
						@click="onItem(firstItem)"
					>
						<view class="ac-tile" :class="firstItem.tile">
							<view class="ac-tile-ico" v-html="svgs[firstItem.icon]"></view>
						</view>
						<text class="ac-row-text">{{ firstItem.label }}</text>
						<view class="ac-chev" v-html="svgs.ac_chev"></view>
					</view>
				</view>

				<!-- 三行卡：账号安全中心 / 隐私管理 / 登录设备管理 -->
				<view class="ac-card ac-card--group">
					<view
						v-for="item in groupItems"
						:key="item.key"
						class="ac-row"
						hover-class="ac-row--press"
						:hover-stay-time="0"
						@click="onItem(item)"
					>
						<view class="ac-tile" :class="item.tile">
							<view class="ac-tile-ico" v-html="svgs[item.icon]"></view>
						</view>
						<text class="ac-row-text">{{ item.label }}</text>
						<view class="ac-chev" v-html="svgs.ac_chev"></view>
					</view>
				</view>

				<!-- 退出登录 -->
				<view
					class="ac-logout"
					hover-class="ac-logout--press"
					:hover-stay-time="0"
					@click="onLogout"
				>
					<text class="ac-logout-text">退出登录</text>
				</view>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/account.js";

export default {
	...pageOptions,
};
</script>
