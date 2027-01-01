<template>
	<view class="single-note-page nd-page" :class="themeClass">
		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"><view class="svg-html" v-html="svgs.back"></view></view>
			<text class="practice-topbar-title">音符字典</text>
			<view class="practice-topbar-spacer"></view>
		</view>

		<!-- 列表模式 -->
		<scroll-view v-if="!detail" class="nd-scroll" scroll-y>
			<view class="nd-hero">
				<image class="nd-hero-bg" src="/static/note-dict-hero.jpg" mode="aspectFill"></image>
				<view class="nd-hero-mask"></view>
				<text class="nd-hero-title">#符号字典#</text>
				<view class="nd-hero-frame"><text>五线谱中各种常见符号汇总释意</text></view>
			</view>

			<view v-for="sec in sections" :key="sec.id" class="nd-section">
				<view class="nd-section-bar"><text>{{ sec.title }}</text></view>
				<view class="nd-grid">
					<view
						v-for="it in sec.items"
						:key="it.id"
						class="nd-tile"
						hover-class="nd-tile-press"
						:hover-stay-time="80"
						@click="openItem(it.id)"
					>
						<view class="nd-tile-glyph"><view class="svg-html" v-html="it.svg"></view></view>
					</view>
				</view>
			</view>
			<view class="nd-more"><text>更多内容即将上线…</text></view>
		</scroll-view>

		<!-- 详情模式 -->
		<scroll-view v-else class="nd-scroll" scroll-y>
			<view class="nd-hero nd-hero--detail">
				<view class="nd-detail-head">
					<view class="nd-detail-glyph"><view class="svg-html" v-html="detail.svg"></view></view>
					<view class="nd-detail-info">
						<text class="nd-detail-name">{{ detail.name }}</text>
						<text class="nd-detail-brief">{{ detail.brief }}</text>
					</view>
				</view>
			</view>

			<view class="nd-card">
				<view class="nd-card-title"><text class="nd-card-diamond">◇</text><text>乐谱示例</text></view>
				<view class="nd-example">
					<view v-if="exampleGlyph" class="nd-example-glyph" v-html="exampleGlyph"></view>
					<view
						v-else
						id="nd-example-staff"
						class="nd-example-host"
						:exspec="exampleSpec"
						:change:exspec="pageFx.draw"
					></view>
				</view>
			</view>

			<view class="nd-card">
				<view class="nd-card-title"><text class="nd-card-diamond">◇</text><text>释义</text></view>
				<text class="nd-meaning">{{ detail.meaning }}</text>
			</view>
			<view class="nd-more nd-more--detail"><text>　</text></view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/note-dict.js";

export default {
	...pageOptions,
};
</script>
<script module="pageFx" lang="renderjs">
// 视图层：乐谱示例用 VexFlow 绘制（App 端逻辑层没有 DOM）
import { drawExampleTo } from "../../js/staff-render.js";

export default {
	methods: {
		draw(spec) {
			if (!spec || !spec.notes) return;
			try {
				drawExampleTo(spec);
			} catch (e) {}
		},
	},
};
</script>

