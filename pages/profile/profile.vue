<template>
	<view class="single-note-page pf-page" :class="themeClass">
		<!-- 顶栏：返回箭头 + 居中标题 -->
		<view class="pf-topbar">
			<view class="pf-back" @click="goBack">
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<text class="pf-title">修改资料</text>
			<view class="pf-topbar-spacer"></view>
		</view>

		<scroll-view class="pf-scroll" scroll-y>
			<view class="pf-body">
				<!-- 头像区：居中头像 + 点击修改头像 + 右侧更换个性装扮 -->
				<view class="pf-hero">
					<view class="pf-avatar-box" @click="openAvatarSheet">
						<view class="pf-avatar-wrap">
							<image
								class="pf-avatar"
								:src="avatarSrc"
								mode="aspectFill"
								@error="onAvatarError"
							/>
						</view>
						<view v-if="frameSvg" class="pf-avatar-frame" v-html="frameSvg"></view>
					</view>
					<text class="pf-avatar-hint" @click="openAvatarSheet">点击修改头像</text>
					<view
						class="pf-dress"
						hover-class="pf-dress--press"
						:hover-stay-time="0"
						@click="onDress"
					>
						<text class="pf-dress-text">更换个性装扮</text>
						<view class="pf-dress-chev" v-html="svgs.ac_chev"></view>
					</view>
				</view>

				<!-- 资料行：昵称 / 性别 -->
				<view class="pf-list">
					<view
						class="pf-row"
						hover-class="pf-row--press"
						:hover-stay-time="0"
						@click="openNickEdit"
					>
						<text class="pf-row-label">昵称</text>
						<text class="pf-row-value">{{ nickname }}</text>
						<view class="pf-chev" v-html="svgs.ac_chev"></view>
					</view>
					<view class="pf-divider"></view>
					<view
						class="pf-row"
						hover-class="pf-row--press"
						:hover-stay-time="0"
						@click="openGenderPick"
					>
						<text class="pf-row-label">性别</text>
						<text class="pf-row-value">{{ gender }}</text>
						<view class="pf-chev" v-html="svgs.ac_chev"></view>
					</view>
				</view>
			</view>
		</scroll-view>

		<!-- 更换头像弹层（样式与首页共用） -->
		<view
			class="avatar-mask"
			:class="{ show: avatarSheetOpen }"
			@click="closeAvatarSheet"
		></view>
		<view class="avatar-sheet" :class="{ show: avatarSheetOpen }">
			<view class="avatar-sheet-handle"></view>
			<view v-if="avatarSheetMode === 'menu'" class="avatar-menu">
				<view class="avatar-option" @click="showPresetGrid">
					<view class="avatar-option-icon">
						<view class="svg-html" v-html="svgs.idx26"></view>
					</view>
					<text class="avatar-option-name">选择默认头像</text>
					<text class="avatar-chev">›</text>
				</view>
				<view class="avatar-option" @click="pickFromCamera">
					<view class="avatar-option-icon">
						<view class="svg-html" v-html="svgs.idx27"></view>
					</view>
					<text class="avatar-option-name">拍照</text>
					<text class="avatar-chev">›</text>
				</view>
				<view class="avatar-option" @click="pickFromAlbum">
					<view class="avatar-option-icon">
						<view class="svg-html" v-html="svgs.idx28"></view>
					</view>
					<text class="avatar-option-name">从相册上传</text>
					<text class="avatar-chev">›</text>
				</view>
			</view>
			<view v-else class="avatar-preset">
				<text class="avatar-preset-title">选择默认头像</text>
				<view class="avatar-grid">
					<view
						v-for="name in avatarPresets"
						:key="name"
						class="avatar-cell"
						:class="{ active: isPresetActive(name) }"
						@click="pickPreset(name)"
					>
						<image
							class="avatar-cell-img"
							:src="'/static/' + name + '.png'"
							mode="aspectFill"
						/>
					</view>
				</view>
			</view>
			<view class="avatar-cancel" @click="closeAvatarSheet">
				<text class="avatar-cancel-text">取消</text>
			</view>
		</view>

		<!-- 修改昵称弹窗 -->
		<view v-if="nickEditOpen" class="pf-mask" @click="cancelNickEdit">
			<view class="pf-dialog" @click.stop>
				<text class="pf-dialog-title">修改昵称</text>
				<input
					class="pf-input"
					v-model="nickDraft"
					maxlength="16"
					placeholder="请输入昵称"
					placeholder-class="pf-input-ph"
					confirm-type="done"
					@confirm="saveNickEdit"
				/>
				<view class="pf-dialog-btns">
					<view class="pf-btn pf-btn--cancel" @click="cancelNickEdit">
						<text class="pf-btn-text">取消</text>
					</view>
					<view class="pf-btn pf-btn--ok" @click="saveNickEdit">
						<text class="pf-btn-text pf-btn-text--ok">保存</text>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/profile.js";

export default {
	...pageOptions,
};
</script>
