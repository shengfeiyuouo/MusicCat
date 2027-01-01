<template>
	<view class="single-note-page ms-page ms-chat" :class="themeClass">
		<!-- 顶栏：返回箭头 + 左对齐昵称 + 更多 -->
		<view class="ms-chat-topbar">
			<view
				class="ms-chat-back"
				hover-class="ms-press"
				:hover-stay-time="0"
				@click="goBack"
			>
				<view class="svg-html" v-html="svgs.msg_arrow_left"></view>
			</view>
			<text class="ms-chat-title">{{ title }}</text>
			<view
				class="ms-topbar-btn ms-chat-more"
				hover-class="ms-press"
				:hover-stay-time="0"
				@click="onMore"
			>
				<view class="svg-html" v-html="svgs.msg_more"></view>
			</view>
		</view>

		<!-- 消息区：内容少时贴底显示，超出后可滚动 -->
		<scroll-view
			class="ms-chat-scroll"
			scroll-y
			:scroll-top="scrollTop"
			@scrolltoupper="loadMore"
			@click="closeMenu"
		>
			<view class="ms-chat-body">
				<!-- 分页：顶部加载更早提示 -->
				<view v-if="hasMore" class="ms-load-more" hover-class="ms-press" @click="loadMore">
					<text class="ms-load-more-text">↑ 查看更早消息</text>
				</view>
				<template v-for="(m, i) in shownMessages" :key="m.id">
					<!-- 时间分隔：首条、或与上条间隔超过 5 分钟时显示 -->
					<text v-if="showTime(i)" class="ms-chat-time">{{ formatMsgTime(m.ts) }}</text>
					<!-- 系统提示：撤回等（居中灰条） -->
					<view v-if="m.type === 'system'" class="ms-chat-system">
						<text>{{ m.text }}</text>
					</view>
					<view v-else class="ms-chat-msg" :class="{ 'ms-chat-msg--me': m.side === 'right' }">
						<!-- 对方头像（系统通知图标） -->
						<view
							v-if="m.side === 'left'"
							class="ms-avatar ms-avatar--sm"
							:class="'ms-avatar--' + avatarTone"
						>
							<view class="svg-html" v-html="svgs[avatarIcon]"></view>
						</view>
						<view class="ms-msg-col">
							<!-- 图片消息：无白边圆角矩形，点击预览 -->
							<view
								v-if="m.type === 'image'"
								:id="'msb' + m.id"
								class="ms-bubble ms-bubble--image"
								:class="{
									'ms-bubble--me': m.side === 'right',
									'ms-bubble--active': menuId === m.id,
								}"
								@longpress="openMenu(m, $event)"
								@click="previewImage(m)"
							>
								<image
									class="ms-msg-img"
									:src="m.src"
									mode="aspectFill"
									@error="onImageError(m)"
								></image>
							</view>
							<!-- 文字消息 -->
							<view
								v-else
								:id="'msb' + m.id"
								class="ms-bubble"
								:class="{
									'ms-bubble--me': m.side === 'right',
									'ms-bubble--active': menuId === m.id,
								}"
								@longpress="openMenu(m, $event)"
							>
								{{ m.text }}
							</view>
							<!-- 发送失败：状态 + 重发 -->
							<view v-if="m.status === 'failed'" class="ms-msg-fail" hover-class="ms-press" @click="resend(m)">
								<text class="ms-msg-fail-icon">!</text>
								<text>发送失败，点击重发</text>
							</view>
						</view>
						<!-- 自己的真实头像（右侧）：与首页/账号页同源 -->
						<image
							v-if="m.side === 'right'"
							class="ms-avatar ms-avatar--sm ms-avatar--me"
							:src="myAvatar.src"
							mode="aspectFill"
						></image>
					</view>
				</template>
			</view>
		</scroll-view>

		<!-- 底部输入栏：图片 + 写私信 + 表情 -->
		<view class="ms-inputbar">
			<view
				class="ms-input-icon"
				hover-class="ms-press"
				:hover-stay-time="0"
				@click="onPickImage"
			>
				<view class="svg-html" v-html="svgs.msg_image"></view>
			</view>
			<view class="ms-input-pill">
				<input
					class="ms-input"
					:value="draft"
					placeholder="发个消息聊聊呗"
					placeholder-class="ms-input-ph"
					confirm-type="send"
					@input="onDraftInput"
					@confirm="send"
					@focus="onInputFocus"
				/>
			</view>
			<view
				class="ms-input-icon ms-input-icon--smile"
				:class="{ 'ms-input-icon--active': emojiOpen }"
				hover-class="ms-press"
				:hover-stay-time="0"
				@click="onSmile"
			>
				<view class="svg-html" v-html="svgs.msg_smile"></view>
			</view>
		</view>

		<!-- 表情面板：emoji-mart（Web Component）跑在视图层 renderjs，逻辑层只传开/关指令 -->
		<view
			v-if="emojiOpen"
			class="ms-emoji-panel"
			:emojiCmd="emojiCmd"
			:change:emojiCmd="emojiFx.onCmd"
			@click.stop
		>
			<view id="emoji-mart-host" class="ms-emoji-mart-host"></view>
		</view>

		<!-- 长按气泡弹出的操作条：fixed 浮层（不挤动消息列表，避免内容位移后松手误触「删除」） -->
		<!-- 遮罩只监听 touchstart：长按松手补发的 click 不会误收起菜单，重新点一下才关 -->
		<view v-if="menuId != null" class="ms-menu-mask" @touchstart="closeMenu"></view>
		<view
			v-if="menuId != null"
			class="ms-menu"
			:class="{ 'ms-menu--up': menuPos.up }"
			:style="menuStyle"
			@click.stop
		>
			<view class="ms-menu-arrow" :style="{ left: menuPos.arrow + 'px' }"></view>
			<!-- 自己发的消息：重发(失败时) / 保存(图片) + 撤回 + 删除 -->
			<block v-if="menuTarget && menuTarget.side === 'right'">
				<view
					v-if="menuTarget.status === 'failed'"
					class="ms-menu-item"
					hover-class="ms-menu-item--press"
					:hover-stay-time="0"
					@click="resendMenu"
				>重发</view>
				<view
					v-else-if="menuTarget.type === 'image'"
					class="ms-menu-item"
					hover-class="ms-menu-item--press"
					:hover-stay-time="0"
					@click="saveMenu"
				>保存</view>
				<view
					v-else
					class="ms-menu-item"
					hover-class="ms-menu-item--press"
					:hover-stay-time="0"
					@click="copyMenu"
				>复制</view>
				<view class="ms-menu-item" hover-class="ms-menu-item--press" :hover-stay-time="0" @click="retractMenu">撤回</view>
				<view class="ms-menu-item ms-menu-item--danger" hover-class="ms-menu-item--press" :hover-stay-time="0" @click="deleteMenu">删除</view>
			</block>
			<!-- 对方消息：图片保存 / 文字复制 + 删除 -->
			<block v-else>
				<view
					class="ms-menu-item"
					hover-class="ms-menu-item--press"
					:hover-stay-time="0"
					@click="menuTarget && menuTarget.type === 'image' ? saveMenu() : copyMenu()"
				>{{ menuTarget && menuTarget.type === 'image' ? '保存' : '复制' }}</view>
				<view class="ms-menu-item" hover-class="ms-menu-item--press" :hover-stay-time="0" @click="deleteMenu">删除</view>
			</block>
		</view>

		<!-- 图片消息共享元素查看器：从气泡原位展开，关闭缩回原气泡 -->
		<image-zoom
			:show="imgViewer.show"
			:urls="imageUrls"
			:index="imgViewer.index"
			:anchor="imgViewer.anchor"
			:radius="imgViewer.radius"
			@change="onImgViewerChange"
			@closed="onImgViewerClosed"
		></image-zoom>
	</view>
</template>
<script>
import { chatPageOptions } from "../../js/messages.js";
import ImageZoom from "../../components/image-zoom/image-zoom.vue";

export default {
	...chatPageOptions,
	components: { ImageZoom },
};
</script>
<script module="emojiFx" lang="renderjs">
// emoji-mart 5 是 Web Component（依赖 document / IntersectionObserver / matchMedia），
// App 端逻辑层（v8）没有 DOM，必须放到视图层 webview 跑。
// browser.js 是 IIFE，挂 window.EmojiMart；这里用 script 标签动态注入并轮询就绪。
export default {
	data() {
		return {
			_ready: false,
			_loading: false,
			_picker: null,
		};
	},
	methods: {
		// 逻辑层指令：{ open: true/false, theme: 'light'|'dark' }
		// change: 回调第二参是 ownerInstance（App/H5 均可用），用它回传逻辑层
		onCmd(cmd, owner) {
			if (owner) this._owner = owner;
			if (!cmd || typeof cmd.open === "undefined") return;
			if (!cmd.open) {
				this.destroyPicker();
				return;
			}
			this.ensureLoaded(() => this.mountPicker(cmd.theme));
		},
		// 注入 browser.js（本地静态资源，无外网依赖）
		ensureLoaded(done) {
			if (this._ready && window.EmojiMart) return done();
			if (this._loading) {
				this._waitQueue = this._waitQueue || [];
				this._waitQueue.push(done);
				return;
			}
			this._loading = true;
			const src = "/static/emoji-mart/browser.js";
			const old = document.querySelector('script[data-emoji-mart]');
			if (old) old.remove();
			const s = document.createElement("script");
			s.src = src;
			s.setAttribute("data-emoji-mart", "1");
			s.onload = () => {
				this._ready = !!window.EmojiMart;
				this._loading = false;
				if (this._ready) {
					if (this._waitQueue) this._waitQueue.forEach((f) => f());
					this._waitQueue = [];
				}
			};
			s.onerror = () => {
				this._loading = false;
				if (this._owner) this._owner.callMethod("onEmojiError");
			};
			(document.head || document.documentElement).appendChild(s);
			if (this._ready) done();
			else {
				this._waitQueue = this._waitQueue || [];
				this._waitQueue.push(done);
			}
		},
		// 拉取本地 data 并实例化 picker
		mountPicker(theme) {
			if (!window.EmojiMart) return;
			const host = document.getElementById("emoji-mart-host");
			if (!host) return;
			const build = (data) => {
				if (!data || this._picker) return;
				const owner = this.$ownerInstance || this._owner;
				this._picker = new window.EmojiMart.Picker({
					data,
					// native 集用系统 emoji 字体渲染（如 😀），零图片请求、完全离线；
					// 若用 apple/google 等集会去 CDN 拉 spritesheet，App 端离线会破图。
					set: "native",
					theme: theme === "dark" ? "dark" : "light",
					locale: "zh",
					previewPosition: "none",
					skinTonePosition: "none",
					maxFrequentRows: 0,
					perLine: 8,
					emojiSize: 22,
					emojiButtonSize: 34,
					dynamicWidth: true,
					onEmojiSelect: (emoji) => {
						if (owner && owner.callMethod) owner.callMethod("onEmojiPick", emoji.native || "");
					},
				});
				host.innerHTML = "";
				host.appendChild(this._picker);
			};
			if (this._data) return build(this._data);
			fetch("/static/emoji-mart/native.json")
				.then((r) => r.json())
				.then((d) => {
					this._data = d;
					build(d);
				})
				.catch(() => {
					if (this.$ownerInstance) this.$ownerInstance.callMethod("onEmojiError");
				});
		},
		destroyPicker() {
			if (this._picker) {
				try { this._picker.remove(); } catch (e) {}
				this._picker = null;
			}
			const host = document.getElementById("emoji-mart-host");
			if (host) host.innerHTML = "";
		},
	},
};
</script>
