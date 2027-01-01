<template>
	<view class="single-note-page sg-page mi-page" :class="themeClass">
		<view class="sg-topbar">
			<view
				class="sg-back"
				hover-class="sg-back--press"
				:hover-stay-time="0"
				@click="goBack"
			>
				<view class="svg-html" v-html="svgs.back"></view>
			</view>
			<text class="sg-title">MIDI设备管理</text>
		</view>

		<scroll-view class="sg-scroll" scroll-y :show-scrollbar="false">
			<view class="mi-body">
				<!-- 连接指南 -->
				<view class="mi-card mi-guide-card">
					<view
						class="mi-guide-btn"
						hover-class="mi-guide-btn--press"
						:hover-stay-time="80"
						@click="showGuide"
					>
						<view class="mi-guide-ico">
							<view class="svg-html" v-html="svgs.mi_help"></view>
						</view>
						<text>MIDI键盘连接指南</text>
					</view>
				</view>

				<!-- 全局设置 -->
				<view class="mi-card mi-prefs">
					<text class="mi-card-title">全局设置</text>
					<view
						class="mi-pref-row"
						hover-class="mi-row--press"
						:hover-stay-time="80"
						@click="togglePref('autoConnect')"
					>
						<view class="mi-pref-info">
							<text class="mi-pref-name">自动连接</text>
							<text class="mi-pref-desc">自动连接上次使用的MIDI设备</text>
						</view>
						<view class="setting-switch" :class="{ on: prefs.autoConnect }">
							<view class="setting-switch-knob"></view>
						</view>
					</view>
					<view
						class="mi-pref-row"
						hover-class="mi-row--press"
						:hover-stay-time="80"
						@click="togglePref('showNote')"
					>
						<view class="mi-pref-info">
							<text class="mi-pref-name">音符显示</text>
							<text class="mi-pref-desc">在五线谱上实时显示按下的音符</text>
						</view>
						<view class="setting-switch" :class="{ on: prefs.showNote }">
							<view class="setting-switch-knob"></view>
						</view>
					</view>
				</view>

				<!-- 我的设备 -->
				<text class="mi-section-title">我的设备</text>

				<view v-if="!sortedKnown.length && !otherList.length" class="mi-empty">
					<text class="mi-empty-title">{{
						scanning ? "正在搜索 MIDI 设备…" : "还没有 MIDI 设备"
					}}</text>
					<text class="mi-empty-desc">{{
						scanning
							? "请打开键盘蓝牙，并保持在可发现状态"
							: "连接成功后设备会保存在这里，下次可一键连接"
					}}</text>
				</view>

				<view
					v-for="dev in sortedKnown"
					:key="'k-' + dev.deviceId"
					class="mi-dev-card"
					:class="{ connected: isConnected(dev) }"
				>
					<view class="mi-dev-head">
						<view class="mi-dev-tile" :class="{ connected: isConnected(dev) }">
							<view class="svg-html" v-html="svgs.mi_keyboard"></view>
						</view>
						<view class="mi-dev-main">
							<text class="mi-dev-name">{{ dev.name }}</text>
							<text class="mi-dev-sub">MIDI设备</text>
						</view>
						<text class="mi-badge" :class="{ connected: isConnected(dev) }">{{
							isConnected(dev) ? "已连接" : "未连接"
						}}</text>
					</view>

					<block v-if="isConnected(dev)">
						<view class="mi-dev-detail">
							<view class="mi-detail-row">
								<text class="mi-detail-k">制造商:</text>
								<text class="mi-detail-v">未知厂商</text>
							</view>
							<view class="mi-detail-row">
								<text class="mi-detail-k">连接类型:</text>
								<text class="mi-detail-v">Bluetooth</text>
							</view>
							<view class="mi-detail-row">
								<text class="mi-detail-k">信号强度:</text>
								<text class="mi-detail-v">{{ rssiText(dev.rssi) }}</text>
							</view>
						</view>
						<view class="mi-btn-row">
							<view
								class="mi-btn mi-btn--gray"
								hover-class="mi-btn--press"
								:hover-stay-time="80"
								@click="onDebug"
							>
								<view class="mi-btn-ico">
									<view class="svg-html" v-html="svgs.mi_wrench"></view>
								</view>
								<text>调试</text>
							</view>
							<view
								class="mi-btn mi-btn--danger"
								hover-class="mi-btn--press"
								:hover-stay-time="80"
								@click="disconnect"
							>
								<view class="mi-btn-ico">
									<view class="svg-html" v-html="svgs.mi_close"></view>
								</view>
								<text>断开</text>
							</view>
						</view>
					</block>

					<view v-else class="mi-btn-row mi-btn-row--3">
						<view
							class="mi-btn mi-btn--primary"
							hover-class="mi-btn--press"
							:hover-stay-time="80"
							@click="connect(dev)"
						>
							<view class="mi-btn-ico">
								<view class="svg-html" v-html="svgs.mi_link"></view>
							</view>
							<text>{{ isConnecting(dev) ? "连接中" : "连接" }}</text>
						</view>
						<view
							class="mi-btn mi-btn--gray"
							hover-class="mi-btn--press"
							:hover-stay-time="80"
							@click="onInfo(dev)"
						>
							<view class="mi-btn-ico">
								<view class="svg-html" v-html="svgs.mi_info"></view>
							</view>
							<text>信息</text>
						</view>
						<view
							class="mi-btn mi-btn--gray"
							hover-class="mi-btn--press"
							:hover-stay-time="80"
							@click="onIgnore(dev)"
						>
							<view class="mi-btn-ico mi-btn-ico--danger">
								<view class="svg-html" v-html="svgs.mi_trash"></view>
							</view>
							<text>忽略</text>
						</view>
					</view>
				</view>

				<!-- 其他设备 -->
				<view class="mi-section-head">
					<text class="mi-section-title mi-section-title--inline">其他设备</text>
					<text class="mi-section-action" @click="restartScan">{{ scanStateText }}</text>
				</view>

				<view v-if="!otherList.length" class="mi-other-empty">
					<text>{{ scanning ? "正在搜索附近蓝牙设备…" : "未发现其他可连接的设备" }}</text>
				</view>
				<view
					v-for="dev in otherList"
					:key="'o-' + dev.deviceId"
					class="mi-dev-card"
				>
					<view class="mi-dev-head">
						<view class="mi-dev-tile">
							<view class="svg-html" v-html="svgs.mi_keyboard"></view>
						</view>
						<view class="mi-dev-main">
							<text class="mi-dev-name">{{ dev.name }}</text>
							<text class="mi-dev-sub"
								>MIDI设备{{ dev.rssi != null ? " · " + rssiText(dev.rssi) : "" }}</text
							>
						</view>
						<text class="mi-badge">未连接</text>
					</view>
					<view class="mi-btn-row">
						<view
							class="mi-btn mi-btn--primary"
							hover-class="mi-btn--press"
							:hover-stay-time="80"
							@click="connect(dev)"
						>
							<view class="mi-btn-ico">
								<view class="svg-html" v-html="svgs.mi_link"></view>
							</view>
							<text>{{ isConnecting(dev) ? "连接中" : "连接" }}</text>
						</view>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/midi-devices.js";

export default {
	...pageOptions,
};
</script>
