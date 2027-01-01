<template>
	<view class="single-note-page ms-page" :class="themeClass">
		<!-- 顶栏：黑底白字，返回 + 居中标题(带未读) + 清理 / 更多 -->
		<view class="ms-topbar">
			<view
				class="ms-topbar-back"
				hover-class="ms-press"
				:hover-stay-time="0"
				@click="goBack"
			>
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<view class="ms-topbar-center">
				<text class="ms-topbar-title">消息</text>
				<text v-if="totalUnread > 0" class="ms-topbar-unread">{{ totalUnread }} 条未读</text>
			</view>
			<view class="ms-topbar-actions">
				<view
					class="ms-topbar-btn"
					hover-class="ms-press"
					:hover-stay-time="0"
					@click="onClean"
				>
					<view class="svg-html" v-html="svgs.msg_clean"></view>
				</view>
				<view
					class="ms-topbar-btn"
					hover-class="ms-press"
					:hover-stay-time="0"
					@click="onMore"
				>
					<view class="svg-html" v-html="svgs.msg_more"></view>
				</view>
			</view>
		</view>

		<!-- 搜索会话 -->
		<view class="ms-searchbar">
			<view class="ms-search-icon"><view class="svg-html" v-html="svgs.msg_search"></view></view>
			<input
				class="ms-search-input"
				:value="searchKey"
				placeholder="搜索会话"
				placeholder-class="ms-input-ph"
				@input="onSearchInput"
				@confirm="onSearchInput"
			/>
			<view v-if="searching" class="ms-search-clear" hover-class="ms-press" @click="clearSearch">×</view>
		</view>

		<scroll-view class="ms-scroll" scroll-y :show-scrollbar="false">
			<view class="ms-list">
				<view
					v-for="c in shownConversations"
					:key="c.id"
					class="ms-row"
					:hover-class="'ms-row--press'"
					:hover-stay-time="0"
					@click="openChat(c)"
					@longpress="openMenu(c, $event)"
				>
					<view class="ms-avatar" :class="'ms-avatar--' + c.tone">
						<view class="svg-html" v-html="svgs[c.icon]"></view>
						<view v-if="c.unread > 0 && !c.muted" class="ms-unread-dot"></view>
					</view>
					<view class="ms-row-main">
						<view class="ms-row-head">
							<view class="ms-row-name-wrap">
								<text v-if="c.pinned" class="ms-tag ms-tag--pin">置顶</text>
								<text v-if="c.muted" class="ms-tag ms-tag--mute">免打扰</text>
								<text class="ms-row-name">{{ c.name }}</text>
							</view>
							<text class="ms-row-time">{{ c.time }}</text>
						</view>
						<view class="ms-row-foot">
							<text class="ms-row-preview">{{ c.preview }}</text>
							<text v-if="c.unread > 0" class="ms-unread-badge" :class="{ 'ms-unread-badge--mute': c.muted }">
								{{ c.muted ? '·' : (c.unread > 99 ? '99+' : c.unread) }}
							</text>
						</view>
					</view>
				</view>

				<!-- 空状态 -->
				<view v-if="!shownConversations.length" class="ms-empty">
					<view class="ms-empty-icon"><view class="svg-html" v-html="svgs.msg_speaker"></view></view>
					<text class="ms-empty-text">{{ searching ? '没有匹配的会话' : '暂无会话' }}</text>
				</view>
			</view>
		</scroll-view>

		<!-- 会话长按菜单：置顶 / 免打扰 / 删除 -->
		<view v-if="menuId != null" class="ms-menu-mask" @touchstart="closeMenu"></view>
		<view
			v-if="menuId != null"
			class="ms-menu ms-menu--thread"
			:style="menuStyle"
			@click.stop
		>
			<view class="ms-menu-item" hover-class="ms-menu-item--press" :hover-stay-time="0" @click="pinMenu">置顶</view>
			<view class="ms-menu-item" hover-class="ms-menu-item--press" :hover-stay-time="0" @click="muteMenu">免打扰</view>
			<view class="ms-menu-item ms-menu-item--danger" hover-class="ms-menu-item--press" :hover-stay-time="0" @click="deleteMenu">删除</view>
		</view>
	</view>
</template>
<script>
import { listPageOptions } from "../../js/messages.js";

export default {
	...listPageOptions,
};
</script>
