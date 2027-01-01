<template>
	<view
		class="single-note-page note-groups-page"
		:class="themeClass"
	>
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">单音练习</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<view class="note-groups-body">
			<!-- 难度切换 -->
			<view
				class="difficulty-tabs"
				@touchstart="onLevelDragStart"
				@touchmove.prevent="onLevelDragMove"
				@touchend="onLevelDragEnd"
				@touchcancel="onLevelDragEnd"
			>
				<view
					class="difficulty-bar"
					:class="{ dragging: levelDragging }"
					:style="levelBarStyle"
				></view>
				<view
					v-for="(item, index) in difficulties"
					:key="item"
					class="difficulty-tab"
					:class="{
						active: (levelDragging ? levelDragIndex : difficulty) === index,
					}"
					@click="onLevelTap(index)"
				>
					<text>{{ item }}</text>
				</view>
			</view>

			<view
				v-for="section in sections"
				:key="section.title"
				class="group-section"
			>
				<text class="group-section-title">{{ section.title }}</text>
				<view class="group-list">
					<view
						v-for="group in section.groups"
						:id="'group-card-' + group.id"
						:key="group.id"
						class="group-item"
						@click="openGroup(group)"
					>
						<view class="group-icon">
							<view class="svg-html" v-html="svgs.ng1"></view>
						</view>
						<view class="group-info">
							<text class="group-name">{{ group.name }}</text>
							<text class="group-range"
								>{{ group.range }} | 音符数量 {{ group.count }}</text
							>
						</view>
						<text class="group-chev">›</text>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/note-groups.js";

// 用对象字面量承接外部配置，确保 SFC 编译器能正常挂载模板 render
export default {
	...pageOptions,
};
</script>

