<template>
	<view class="single-note-page sg-page mdb-page" :class="themeClass">
		<view class="sg-topbar">
			<view
				class="sg-back"
				hover-class="sg-back--press"
				:hover-stay-time="0"
				@click="goBack"
			>
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<text class="sg-title">MIDI调试</text>
		</view>

		<scroll-view class="sg-scroll" scroll-y :show-scrollbar="false">
			<view class="mi-body">
				<!-- 连接状态 -->
				<view class="mi-card">
					<view class="mi-card-head">
						<text class="mi-card-title">连接状态</text>
						<view
							class="mi-mini-btn"
							hover-class="mi-row--press"
							:hover-stay-time="80"
							@click="onRefresh"
						>
							<view class="mi-mini-btn-ico">
								<view class="svg-html" v-html="svgs.mi_refresh"></view>
							</view>
							<text>刷新</text>
						</view>
					</view>
					<view class="mdb-state-row">
						<view class="mdb-dot" :class="{ on: connected }"></view>
						<text class="mdb-state-text">{{ stateText }}</text>
					</view>
					<view v-if="connected" class="mdb-device-row">
						<view class="mdb-note-ico">
							<view class="svg-html" v-html="svgs.mi_note"></view>
						</view>
						<text class="mdb-device-name">{{ deviceName || "MIDI 设备" }}</text>
					</view>
					<text v-else class="mdb-device-empty">暂无已连接设备</text>
				</view>

				<!-- 性能测试 -->
				<view class="mi-card">
					<text class="mi-card-title">性能测试</text>
					<view class="mdb-rows">
						<view class="mdb-row">
							<text class="mdb-k">延迟 (Latency)</text>
							<text class="mdb-v">{{ latencyText }}</text>
						</view>
						<view class="mdb-row">
							<text class="mdb-k">接收消息数</text>
							<text class="mdb-v">{{ stats.received }}</text>
						</view>
						<view class="mdb-row">
							<text class="mdb-k">丢失消息数</text>
							<text class="mdb-v">{{ stats.dropped }}</text>
						</view>
						<view class="mdb-row">
							<text class="mdb-k">最后活动</text>
							<text class="mdb-v">{{ lastActiveText }}</text>
						</view>
					</view>
					<view class="mi-btn-row">
						<view
							class="mi-btn mi-btn--primary"
							hover-class="mi-btn--press"
							:hover-stay-time="80"
							@click="onTestLatency"
						>
							<view class="mi-btn-ico">
								<view class="svg-html" v-html="svgs.mi_wrench"></view>
							</view>
							<text>测试延迟</text>
						</view>
						<view
							class="mi-btn mi-btn--gray"
							hover-class="mi-btn--press"
							:hover-stay-time="80"
							@click="onReset"
						>
							<view class="mi-btn-ico">
								<view class="svg-html" v-html="svgs.mi_refresh"></view>
							</view>
							<text>重置</text>
						</view>
					</view>
				</view>

				<!-- MIDI 消息日志 -->
				<view class="mi-card">
					<view class="mi-card-head">
						<text class="mi-card-title">MIDI消息日志</text>
						<view
							class="mi-mini-btn"
							hover-class="mi-row--press"
							:hover-stay-time="80"
							@click="onClearLog"
						>
							<view class="mi-mini-btn-ico">
								<view class="svg-html" v-html="svgs.mi_trash"></view>
							</view>
							<text>清除</text>
						</view>
					</view>
					<scroll-view class="mdb-log" scroll-y :show-scrollbar="false">
						<text v-if="!logs.length" class="mdb-log-empty"
							>暂无消息，连接键盘后弹奏即可看到实时日志</text
						>
						<view v-for="(line, idx) in logs" :key="idx" class="mdb-log-line">
							<text class="mdb-log-time">[{{ line.time }}]</text>
							<text class="mdb-log-text"> {{ line.text }}</text>
						</view>
					</scroll-view>
					<view class="mdb-log-tip">
						<view class="mdb-tip-ico">
							<view class="svg-html" v-html="svgs.mi_info"></view>
						</view>
						<text>实时显示 MIDI 设备发送的所有消息，包括音符开/关、控制器变化等</text>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/midi-debug.js";

export default {
	...pageOptions,
};
</script>
