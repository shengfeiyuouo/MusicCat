<template>
	<view class="single-note-page sg-page" :class="themeClass">
		<view class="sg-topbar">
			<view class="sg-back" hover-class="sg-back--press" :hover-stay-time="0" @click="goBack">
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<text class="sg-title">{{ title }}</text>
		</view>

		<scroll-view class="sg-scroll" scroll-y :show-scrollbar="false">
			<view class="sg-body sg-sub-body">
				<view class="sg-cards">
					<view class="sg-card sg-card--pad">
						<view class="sg-field">
							<view class="sg-field-main">
								<text class="sg-field-label">输出设备</text>
								<text class="sg-field-desc">跟随系统输出（蓝牙耳机 / 扬声器）</text>
							</view>
							<text class="sg-field-value">系统默认</text>
						</view>

						<view class="sg-field sg-field--stack">
							<view class="sg-field-main">
								<text class="sg-field-label">缓冲大小</text>
								<text class="sg-field-desc">越小越跟手，越大越不容易爆音</text>
							</view>
							<view class="sg-seg">
								<view
									v-for="opt in bufferOptions"
									:key="opt.value"
									class="sg-seg-item"
									:class="{ on: s.buffer === opt.value }"
									hover-class="sg-seg-item--press"
									:hover-stay-time="0"
									@click="setField('buffer', opt.value)"
								>
									<text class="sg-seg-text">{{ opt.label }}</text>
								</view>
							</view>
						</view>

						<view class="sg-field sg-field--stack">
							<view class="sg-field-main">
								<view class="sg-field-head">
									<text class="sg-field-label">延迟校准</text>
									<text class="sg-field-num"
										>{{ s.audioLatencyMs > 0 ? "+" : "" }}{{ s.audioLatencyMs }}ms</text
									>
								</view>
								<text class="sg-field-desc">声音比预期晚，就往右调</text>
							</view>
							<slider
								class="sg-slider"
								:value="s.audioLatencyMs"
								:min="-200"
								:max="200"
								:step="5"
								:activeColor="accent"
								backgroundColor="rgba(128,128,128,0.28)"
								block-size="18"
								@changing="onSlideLive('audioLatencyMs', $event)"
								@change="onSlide('audioLatencyMs', $event)"
							/>
						</view>
					</view>
				</view>

				<text class="sg-note">缓冲与延迟校准作用于节奏训练，下次开始练习时生效。</text>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { subPageOptions } from "../../js/settings-sub.js";

export default {
	...subPageOptions({ title: "音频输出" }),
};
</script>
