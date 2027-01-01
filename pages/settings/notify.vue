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
						<view class="sg-field" @click="toggleField('practiceReminder')">
							<view class="sg-field-main">
								<text class="sg-field-label">练习提醒</text>
								<text class="sg-field-desc">每天到点提醒你练琴</text>
							</view>
							<view class="setting-switch" :class="{ on: s.practiceReminder }">
								<view class="setting-switch-knob"></view>
							</view>
						</view>
						<picker mode="time" :value="s.practiceTime" @change="onTime('practiceTime', $event)">
							<view class="sg-field" :class="{ 'sg-field--off': !s.practiceReminder }">
								<view class="sg-field-main">
									<text class="sg-field-label">提醒时间</text>
								</view>
								<text class="sg-field-value">{{ s.practiceTime }}</text>
							</view>
						</picker>

						<view class="sg-field" @click="toggleField('checkinReminder')">
							<view class="sg-field-main">
								<text class="sg-field-label">打卡提醒</text>
								<text class="sg-field-desc">每天提醒一次打卡</text>
							</view>
							<view class="setting-switch" :class="{ on: s.checkinReminder }">
								<view class="setting-switch-knob"></view>
							</view>
						</view>
						<picker mode="time" :value="s.checkinTime" @change="onTime('checkinTime', $event)">
							<view class="sg-field" :class="{ 'sg-field--off': !s.checkinReminder }">
								<view class="sg-field-main">
									<text class="sg-field-label">打卡时间</text>
								</view>
								<text class="sg-field-value">{{ s.checkinTime }}</text>
							</view>
						</picker>

						<view class="sg-field" @click="toggleField('dnd')">
							<view class="sg-field-main">
								<text class="sg-field-label">免打扰时段</text>
								<text class="sg-field-desc">该时段内不弹任何提醒</text>
							</view>
							<view class="setting-switch" :class="{ on: s.dnd }">
								<view class="setting-switch-knob"></view>
							</view>
						</view>
						<view class="sg-field-pair" :class="{ 'sg-field--off': !s.dnd }">
							<picker mode="time" :value="s.dndStart" @change="onTime('dndStart', $event)">
								<view class="sg-field sg-field--half">
									<view class="sg-field-main">
										<text class="sg-field-label">开始</text>
									</view>
									<text class="sg-field-value">{{ s.dndStart }}</text>
								</view>
							</picker>
							<picker mode="time" :value="s.dndEnd" @change="onTime('dndEnd', $event)">
								<view class="sg-field sg-field--half">
									<view class="sg-field-main">
										<text class="sg-field-label">结束</text>
									</view>
									<text class="sg-field-value">{{ s.dndEnd }}</text>
								</view>
							</picker>
						</view>
					</view>
				</view>

				<text class="sg-note">提醒在打开 App 或回到前台时检查，每天每种只弹一次；免打扰时段内不弹。</text>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { subPageOptions } from "../../js/settings-sub.js";

export default {
	...subPageOptions({ title: "通知与提醒" }),
};
</script>
