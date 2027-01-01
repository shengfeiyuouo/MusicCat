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
						<view class="sg-field sg-field--stack">
							<view class="sg-field-main">
								<view class="sg-field-head">
									<text class="sg-field-label">触控延迟补偿</text>
									<text class="sg-field-num"
										>{{ s.touchDelayMs > 0 ? "+" : "" }}{{ s.touchDelayMs }}ms</text
									>
								</view>
								<text class="sg-field-desc">触屏反应慢，就往右调</text>
							</view>
							<slider
								class="sg-slider"
								:value="s.touchDelayMs"
								:min="-150"
								:max="150"
								:step="5"
								:activeColor="accent"
								backgroundColor="rgba(128,128,128,0.28)"
								block-size="18"
								@changing="onSlideLive('touchDelayMs', $event)"
								@change="onSlide('touchDelayMs', $event)"
							/>
						</view>

						<view class="sg-field sg-field--stack">
							<view class="sg-field-main">
								<text class="sg-field-label">判定灵敏度</text>
								<text class="sg-field-desc">放宽后判定窗口更宽，更容易拿「完美」</text>
							</view>
							<view class="sg-seg">
								<view
									v-for="opt in judgeOptions"
									:key="opt.value"
									class="sg-seg-item"
									:class="{ on: s.judgeScale === opt.value }"
									hover-class="sg-seg-item--press"
									:hover-stay-time="0"
									@click="setField('judgeScale', opt.value)"
								>
									<text class="sg-seg-text">{{ opt.label }}</text>
								</view>
							</view>
						</view>

						<view
							class="sg-reset"
							@click="resetFields(['touchDelayMs', 'judgeScale'])"
						>
							<text class="sg-reset-text">恢复默认</text>
						</view>
					</view>
				</view>

				<text class="sg-note">作用于节奏训练；结果页的 ± 校准会在此基础上叠加。</text>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { subPageOptions } from "../../js/settings-sub.js";

export default {
	...subPageOptions({ title: "判定与校准" }),
};
</script>
