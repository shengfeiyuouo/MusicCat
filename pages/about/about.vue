<template>
	<view class="single-note-page ab-page" :class="themeClass">
		<!-- 顶栏：圆形返回 + 标题（紧随其右，左对齐） -->
		<view class="practice-topbar ab-topbar">
			<view class="practice-back" @click="goBack">
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<text class="practice-topbar-title">关于</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<scroll-view class="ab-scroll" scroll-y>
			<view class="ab-body">
				<!-- App 标识：图标 + 名称 + 版本 -->
				<view class="ab-hero">
					<view class="ab-logo">
						<image class="ab-logo-img" src="/static/app-icon.png" mode="aspectFit"></image>
					</view>
					<view class="ab-hero-name"
						>{{ appName }}<text class="ab-tm">{{ appTrademark }}</text></view
					>
					<text class="ab-version">{{ versionLine }}</text>
				</view>

				<!-- 核准号卡 -->
				<view class="ab-card ab-card--single" @click="onApproval">
					<view class="ab-single-main">
						<text class="ab-single-title">{{ approvalLabel }}</text>
						<text class="ab-single-sub">{{ approvalValue }}</text>
					</view>
					<view class="ab-link-ico" :class="{ muted: !hasApproval }">
						<view class="svg-html" v-html="svgs.ab_link"></view>
					</view>
				</view>

				<!-- 功能列表卡 -->
				<view class="ab-card ab-list">
					<view
						v-for="item in links"
						:key="item.action"
						class="ab-list-row"
						@click="onLink(item)"
					>
						<text class="ab-list-label">{{ item.label }}</text>
						<view class="ab-link-ico">
							<view class="svg-html" v-html="svgs[item.icon]"></view>
						</view>
					</view>
				</view>

				<!-- 联系邮箱卡 -->
				<view class="ab-card ab-card--single" @click="copyEmail">
					<view class="ab-single-main">
						<text class="ab-single-title">联系邮箱</text>
						<text class="ab-single-sub">{{ supportEmail }}</text>
					</view>
				</view>

				<!-- 版权 -->
				<view class="ab-copyright">
					<text class="ab-cr-line">Powered by 碳酸生肥鱼OuO</text>
					<text class="ab-cr-line"
						>Copyright © 2026 MusicCat. All Rights Reserved.</text
					>
					<text class="ab-cr-line"
						>面向音乐初学者的乐理学习与音乐辅助工具。</text
					>
				</view>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/about.js";

export default {
	...pageOptions,
};
</script>
