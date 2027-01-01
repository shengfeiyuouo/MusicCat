// 消息（私信）：消息列表页与对话页共用逻辑。
// 数据全部走本地 message-store（storage 持久化），无服务端 / 无对端账号：
// 会话管理、消息增删改查、撤回、未读、置顶/免打扰、搜索、草稿、分页历史均为本地真实能力。
import { themeMixin } from "./theme.js";
import APP_SVGS from "./app-svgs.js";
import { readAvatar } from "./profile.js";
import * as store from "./message-store.js";

// 系统通知头像（本地会话，非真实用户）
const SYSTEM_TONE = "pink";
const SYSTEM_ICON = "msg_speaker";

// 每页历史消息条数（向上加载更多）
const PAGE_SIZE = 20;

export const listPageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,
			conversations: [],
			searchKey: "",
			searching: false,
			// 会话长按菜单：{ id, left, top, up }
			menuId: null,
			menuPos: { left: 0, top: 0, up: false },
			_menuAt: 0,
			totalUnread: 0,
		};
	},
	computed: {
		// 搜索时按关键字过滤会话（含最近消息预览）
		shownConversations() {
			if (!this.searchKey) return this.conversations;
			return store.searchThreads(this.searchKey);
		},
		menuStyle() {
			const p = this.menuPos || {};
			return {
				left: (p.left || 0) + "px",
				top: (p.top || 0) + "px",
			};
		},
	},
	onLoad() {
		store.ensureSeed();
		this.refresh();
	},
	onShow() {
		// 从聊天页返回：未读 / 最后一条消息 / 置顶状态可能已变，重读
		this.refresh();
	},
	methods: {
		vibrate(ms = 8) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		refresh() {
			this.conversations = store.listThreads();
			this.totalUnread = store.totalUnread();
		},
		goBack() {
			this.vibrate();
			uni.navigateBack({
				fail: () => uni.reLaunch({ url: "/pages/index/index" }),
			});
		},
		openChat(c) {
			this.vibrate();
			uni.navigateTo({
				url: "/pages/messages/chat?id=" + c.id,
				fail: () => uni.showToast({ title: "打开失败，请重试", icon: "none" }),
			});
		},
		// 搜索框：输入即过滤会话
		onSearchInput(e) {
			this.searchKey = String((e && e.detail && e.detail.value) || "");
			this.searching = !!this.searchKey;
		},
		clearSearch() {
			this.searchKey = "";
			this.searching = false;
		},
		// 顶栏「清理」：清空所有本地消息（保留会话与置顶/免打扰设置）
		onClean() {
			this.vibrate();
			uni.showModal({
				title: "清理消息",
				content: "将清空本地全部聊天记录，此操作不可恢复。确定继续？",
				confirmText: "清空",
				confirmColor: "#e64340",
				success: (r) => {
					if (!r.confirm) return;
					store.clearAllMessages();
					this.refresh();
					uni.showToast({ title: "已清空消息", icon: "none" });
				},
			});
		},
		onMore() {
			this.vibrate();
			const total = store.readStore().messages.length;
			uni.showModal({
				title: "消息管理",
				content: "本地共 " + total + " 条消息，全部保存在本机，不会上传。",
				showCancel: false,
			});
		},
		// ---------- 会话长按菜单：置顶 / 免打扰 / 删除 ----------
		openMenu(c, e) {
			this.vibrate(10);
			this._menuAt = Date.now();
			this.menuId = c.id;
			const win = (uni.getSystemInfoSync && uni.getSystemInfoSync()) || {};
			const ww = win.windowWidth || 375;
			const menuW = ww * 0.36;
			const menuH = ww * 0.33;
			const t = (e && e.touches && e.touches[0]) || null;
			let left = ww * 0.04;
			let top = ww * 0.2;
			if (t) {
				left = Math.max(ww * 0.04, Math.min(ww * 0.96 - menuW, t.clientX - menuW / 2));
				top = Math.max(ww * 0.04, Math.min(ww * 1.3 - menuH, t.clientY - menuH / 2));
			}
			this.menuPos = { left, top, up: false };
		},
		closeMenu() {
			if (this.menuId != null) this.menuId = null;
		},
		menuTarget() {
			return this.conversations.find((c) => c.id === this.menuId) || null;
		},
		pinMenu() {
			if (Date.now() - this._menuAt < 260) return;
			const c = this.menuTarget();
			if (!c) return;
			this.menuId = null;
			store.updateThread(c.id, { pinned: !c.pinned });
			this.refresh();
			uni.showToast({ title: c.pinned ? "已取消置顶" : "已置顶", icon: "none" });
		},
		muteMenu() {
			if (Date.now() - this._menuAt < 260) return;
			const c = this.menuTarget();
			if (!c) return;
			this.menuId = null;
			store.updateThread(c.id, { muted: !c.muted });
			this.refresh();
			uni.showToast({ title: c.muted ? "已开启提醒" : "已免打扰", icon: "none" });
		},
		deleteMenu() {
			if (Date.now() - this._menuAt < 260) return;
			const c = this.menuTarget();
			if (!c) return;
			this.menuId = null;
			if (c.builtin) {
				uni.showToast({ title: "系统通知不可删除", icon: "none" });
				return;
			}
			uni.showModal({
				title: "删除会话",
				content: "删除「" + c.name + "」及其本地聊天记录？",
				confirmText: "删除",
				confirmColor: "#e64340",
				success: (r) => {
					if (!r.confirm) return;
					store.deleteThread(c.id);
					this.refresh();
					uni.showToast({ title: "已删除", icon: "none" });
				},
			});
		},
	},
};

export const chatPageOptions = {
	mixins: [themeMixin],
	data() {
		return {
			svgs: APP_SVGS,
			threadId: "system",
			title: "系统通知",
			avatarTone: SYSTEM_TONE,
			avatarIcon: SYSTEM_ICON,
			// 自己的真实头像（与首页/账号页同源，读 mb_avatar），用于右侧消息气泡
			myAvatar: readAvatar(),
			messages: [],
			// 分页：当前显示条数，向上加载更多
			visibleCount: PAGE_SIZE,
			hasMore: false,
			draft: "",
			// 表情面板展开状态 + 传给 renderjs 的指令（带主题，确保值变化触发 change:）
			emojiOpen: false,
			emojiCmd: null,
			// scroll-view 滚动位置：新消息进来后滚到底
			scrollTop: 0,
			// 长按气泡后展示操作条的消息 id（null 表示没展开）
			menuId: null,
			menuPos: { left: 0, top: 0, arrow: 0, up: false, origin: "0 0" },
			// 共享元素图片查看器：{ show, index, anchor, radius }
			imgViewer: { show: false, index: 0, anchor: null, radius: 0 },
		};
	},
	computed: {
		// 按分页截取显示（历史消息从旧到新，取最后 visibleCount 条）
		shownMessages() {
			const n = this.messages.length;
			return n > this.visibleCount ? this.messages.slice(n - this.visibleCount) : this.messages;
		},
		menuStyle() {
			const p = this.menuPos || {};
			const style = {
				left: (p.left || 0) + "px",
				top: (p.top || 0) + "px",
				transformOrigin: p.origin || "0 0",
			};
			if (p.width) style.width = p.width;
			return style;
		},
		menuTarget() {
			if (this.menuId == null) return null;
			return this.messages.find((x) => x.id === this.menuId) || null;
		},
		// 当前已渲染图片消息的路径（与 .ms-bubble--image 的 DOM 顺序一致，查看器左右切换靠它）
		imageUrls() {
			return this.shownMessages
				.filter((m) => m.type === "image" && m.src)
				.map((m) => m.src);
		},
	},
	onLoad(options) {
		this.threadId = (options && options.id) || "system";
		store.ensureSeed(); // 兜底：即使绕过列表页直接进入也有种子数据
		let t = store.getThread(this.threadId);
		// 会话不存在（非法 id / 会话已被删除）：回退到系统通知，避免把消息写进孤立会话
		if (!t) {
			this.threadId = "system";
			t = store.getThread("system");
		}
		if (t) {
			this.title = t.name;
			this.avatarTone = t.tone || SYSTEM_TONE;
			this.avatarIcon = t.icon || SYSTEM_ICON;
		}
		this.reload();
		// 草稿：退出前的输入内容恢复
		this.draft = store.getDraft(this.threadId);
	},
	onShow() {
		// 从装扮页返回时头像可能已变更，重新读取
		this.myAvatar = readAvatar();
	},
	onUnload() {
		this.emojiOpen = false;
		this.emojiCmd = null;
		if (this._loadMoreTimer) {
			clearTimeout(this._loadMoreTimer);
			this._loadMoreTimer = null;
		}
		// 离开时保存草稿
		store.setDraft(this.threadId, this.draft);
	},
	onHide() {
		// 切后台 / 跳页也保存草稿，避免丢失
		store.setDraft(this.threadId, this.draft);
	},
	methods: {
		vibrate(ms = 8) {
			try {
				if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
				else uni.vibrateShort({});
			} catch (e) {}
		},
		goBack() {
			this.vibrate();
			uni.navigateBack({
				fail: () => uni.reLaunch({ url: "/pages/index/index" }),
			});
		},
		// 从数据层重读消息；进会话清未读
		reload() {
			this.messages = store.getMessages(this.threadId);
			this.hasMore = this.messages.length > this.visibleCount;
			store.clearUnread(this.threadId);
			this.$nextTick(() => this.scrollToBottom());
		},
		// 向上加载更早消息：一次多显示 PAGE_SIZE 条。
		// scroll-view 的 scroll-top 从顶部算，内容变长后把视口下移新增高度，视觉上停留在原消息处。
		loadMore() {
			if (!this.hasMore || this._loadingMore) return;
			this._loadingMore = true;
			const oldLen = this.shownMessages.length;
			const token = (this._loadMoreToken = (this._loadMoreToken || 0) + 1);
			const unlock = () => {
				if (token !== this._loadMoreToken) return;
				this._loadingMore = false;
				if (this._loadMoreTimer) {
					clearTimeout(this._loadMoreTimer);
					this._loadMoreTimer = null;
				}
			};
			const q = uni.createSelectorQuery().in(this);
			q.select(".ms-chat-body")
				.boundingClientRect((rect) => {
					const oldHeight = rect ? rect.height : 0;
					this.visibleCount += PAGE_SIZE;
					this.hasMore = this.messages.length > this.visibleCount;
					this.$nextTick(() => {
						const q2 = uni.createSelectorQuery().in(this);
						q2.select(".ms-chat-body")
							.boundingClientRect((rect2) => {
								const delta = rect2 ? rect2.height - oldHeight : 0;
								this.scrollTop = (this.scrollTop || 0) + Math.max(0, delta);
								unlock();
							})
							.exec();
					});
				})
				.exec();
			// 兜底：createSelectorQuery 在个别端不回调时也要解锁，避免永久卡住；
			// 记录计时器并在正常完成后清掉，避免上一轮兜底提前解锁下一轮分页
			if (this._loadMoreTimer) clearTimeout(this._loadMoreTimer);
			this._loadMoreTimer = setTimeout(() => {
				this._loadMoreTimer = null;
				if (token === this._loadMoreToken) this._loadingMore = false;
			}, 600);
		},
		// 新消息后滚到底：给超出内容的大值，scroll-view 会自行夹到最大滚动距离。
		// 叠加消息数保证连续发送时 scroll-top 值每次都变化，否则 Vue 检测不到相同值不触发滚动。
		scrollToBottom() {
			this.$nextTick(() => {
				this.scrollTop = 999999 + this.shownMessages.length;
			});
		},
		// 展开/收起 emoji-mart 面板：指令带主题与新对象引用，确保每次都触发 change:
		onSmile() {
			this.vibrate();
			this.emojiOpen = !this.emojiOpen;
			this.menuId = null;
			this.emojiCmd = this.emojiOpen
				? { open: true, theme: this.themeDark ? "dark" : "light", seq: Date.now() }
				: { open: false, seq: Date.now() };
		},
		closeEmoji() {
			if (!this.emojiOpen) return;
			this.emojiOpen = false;
			this.emojiCmd = { open: false, seq: Date.now() };
		},
		onInputFocus() {
			// 聚焦输入框时收起面板，避免键盘 + 面板叠加挤压视口
			this.closeEmoji();
		},
		// 草稿随输入实时落盘（退出/切后台也兜底保存）
		onDraftInput(e) {
			this.draft = String((e && e.detail && e.detail.value) || "");
			store.setDraft(this.threadId, this.draft);
		},
		// renderjs 回传：选中的表情追加到草稿末尾（不自动发送，可继续编辑）
		onEmojiPick(native) {
			const e = String(native || "");
			if (!e) return;
			this.vibrate(5);
			this.draft = String(this.draft || "") + e;
			store.setDraft(this.threadId, this.draft);
		},
		// 本地 emoji-mart 资源加载失败：提示并收起空面板
		onEmojiError() {
			uni.showToast({ title: "表情面板加载失败", icon: "none" });
			this.closeEmoji();
		},
		// 选图发送：相册 / 拍照二选一，支持一次选多张（最多 9 张）。
		// 每张图先存到 App 永久目录（uni.saveFile），退出后仍在；持久化失败仍发出但标记状态。
		onPickImage() {
			if (this._picking) return; // 防重复点击：选图弹窗未关时忽略再次点击
			this._picking = true;
			this.vibrate();
			this.closeEmoji();
			this.menuId = null;
			uni.chooseImage({
				count: 9,
				sizeType: ["compressed"],
				sourceType: ["album", "camera"],
				success: (res) => {
					const paths = (res && res.tempFilePaths) || [];
					if (!paths.length) return;
					uni.showLoading({ title: "发送中" });
					let done = 0;
					let added = 0;
					paths.forEach((temp) => {
						if (!temp) {
							done++;
							return;
						}
						store.persistImage(temp, (src, ok) => {
							store.appendMessage(this.threadId, {
								side: "right",
								type: "image",
								src,
								localSrc: ok,
								status: ok ? "sent" : "failed",
							});
							added++;
							if (++done === paths.length) {
								uni.hideLoading();
								this.messages = store.getMessages(this.threadId);
								this.scrollToBottom();
								if (added) uni.showToast({ title: "已发送 " + added + " 张", icon: "none" });
							}
						});
					});
				},
				fail: () => {}, // 用户取消，静默
				complete: () => {
					this._picking = false;
				},
			});
		},
		// 量第 idx 张图片气泡的矩形（共享元素展开/回缩的原位锚点）
		measureImgAnchor(idx, done) {
			try {
				uni.createSelectorQuery()
					.in(this)
					.selectAll(".ms-bubble--image")
					.boundingClientRect((rects) => {
						const r = rects && rects[idx];
						if (!r || !r.width || !r.height) return done && done(null);
						done && done({ left: r.left, top: r.top, width: r.width, height: r.height });
					})
					.exec();
			} catch (e) {
				done && done(null);
			}
		},
		// 点击图片气泡：从气泡原位展开成完整画面，关闭时缩回原位
		previewImage(m) {
			if (!m || m.type !== "image" || !m.src) return;
			const imgs = this.shownMessages.filter((x) => x.type === "image" && x.src);
			let idx = -1;
			for (let i = 0; i < imgs.length; i++) {
				if (imgs[i].id === m.id) {
					idx = i;
					break;
				}
			}
			if (idx < 0) return;
			this.vibrate(5);
			this.menuId = null;
			this.measureImgAnchor(idx, (rect) => {
				if (!rect) return;
				const win = (uni.getSystemInfoSync && uni.getSystemInfoSync()) || {};
				const ww = win.windowWidth || 375;
				this.imgViewer = {
					show: true,
					index: idx,
					anchor: rect,
					radius: Math.min(20, ww * 0.034),
				};
			});
		},
		// 查看器内左右滑到第 idx 张：更新锚点，关闭时回到那张图的图片气泡
		onImgViewerChange(idx) {
			const n = Number(idx) || 0;
			this.imgViewer = Object.assign({}, this.imgViewer, { index: n });
			this.measureImgAnchor(n, (rect) => {
				if (!rect || !this.imgViewer.show) return;
				this.imgViewer = Object.assign({}, this.imgViewer, { anchor: rect });
			});
		},
		onImgViewerClosed() {
			this.imgViewer = { show: false, index: 0, anchor: null, radius: 0 };
		},
		// 长按菜单「保存图片」：下载到本地相册
		saveImage(m) {
			if (!m || m.type !== "image" || !m.src) return;
			this.vibrate(6);
			this.menuId = null;
			store.saveToAlbum(m.src, (ok, reason) => {
				if (ok) uni.showToast({ title: "已保存到相册", icon: "none" });
				else
					uni.showToast({
						title: reason === "auth" ? "请在设置中允许保存图片" : "保存失败",
						icon: "none",
					});
			});
		},
		// 图片加载失败：换成兜底提示，避免空白破图（用 $set 保证新增字段响应式）
		onImageError(m) {
			if (!m) return;
			store.patchMessage(this.threadId, m.id, { type: "text", text: "[图片加载失败]" });
			m.type = "text";
			m.text = "[图片加载失败]";
		},
		// 发送文字：真正落盘
		send() {
			const text = String(this.draft || "").trim();
			if (!text) return;
			this.vibrate(6);
			this.menuId = null;
			this.closeEmoji();
			const m = store.appendMessage(this.threadId, { side: "right", text });
			this.messages.push(m);
			this.draft = "";
			store.clearDraft(this.threadId);
			this.scrollToBottom();
		},
		// 重发失败消息：把 failed 状态清掉（图片已在本地，仅重试保存）
		resend(m) {
			if (!m || m.status !== "failed") return;
			this.vibrate(6);
			this.menuId = null;
			if (m.type === "image" && m.src) {
				store.persistImage(m.src, (src, ok) => {
					store.patchMessage(this.threadId, m.id, { src, status: ok ? "sent" : "failed" });
					this.messages = store.getMessages(this.threadId);
					uni.showToast({ title: ok ? "已重新发送" : "仍失败，请重试", icon: "none" });
				});
			} else {
				store.patchMessage(this.threadId, m.id, { status: "sent" });
				this.messages = store.getMessages(this.threadId);
				uni.showToast({ title: "已重新发送", icon: "none" });
			}
		},
		// ---------- 长按气泡操作条 ----------
		// 菜单是 fixed 浮层，贴着气泡下方（下方放不下时翻到气泡上方），不改变消息区布局。
		openMenu(m, e) {
			this.vibrate(10);
			this._menuAt = Date.now();
			this.menuId = m.id;
			const win = (uni.getSystemInfoSync && uni.getSystemInfoSync()) || {};
			const ww = win.windowWidth || 375;
			const wh = win.windowHeight || 667;
			// 自己发的消息多一项「撤回」，菜单项数不同 → 宽度不同
			const itemCount = m.side === "right" ? 3 : 2;
			const menuW = ww * (itemCount === 3 ? 0.62 : 0.468);
			const menuWStyle = menuW + "px";
			const menuH = ww * 0.116;
			const t = (e && e.touches && e.touches[0]) || null;
			let left = ww * 0.04;
			let top = wh * 0.45;
			if (t) {
				left = Math.max(ww * 0.04, Math.min(ww * 0.96 - menuW, t.clientX - menuW / 2));
				top = Math.max(ww * 0.04, Math.min(wh - ww * 0.04 - menuH, t.clientY + ww * 0.04));
			}
			this.menuPos = { left, top, arrow: ww * 0.06, up: false, origin: ww * 0.076 + "px 0px", width: menuWStyle };
			const q = uni.createSelectorQuery().in(this);
			q.select("#msb" + m.id).boundingClientRect((rect) => {
				if (!rect || this.menuId !== m.id) return;
				const gap = ww * 0.024;
				let l = m.side === "right" ? rect.right - menuW : rect.left;
				l = Math.max(ww * 0.04, Math.min(ww * 0.96 - menuW, l));
				let up = false;
				let tp = rect.bottom + gap;
				if (tp + menuH > wh - ww * 0.06) {
					up = true;
					tp = Math.max(ww * 0.04, rect.top - gap - menuH);
				}
				const center = (rect.left + rect.right) / 2;
				const ax = Math.max(ww * 0.04, Math.min(menuW - ww * 0.04 - ww * 3.2, center - l - ww * 1.6));
				const originX = ax + ww * 1.6;
				this.menuPos = { left: l, top: tp, arrow: ax, up, origin: originX + "px " + (up ? "100%" : "0px"), width: menuWStyle };
			}).exec();
		},
		closeMenu() {
			if (this.menuId != null) this.menuId = null;
		},
		copyMsg(m) {
			if (!m) return;
			this.vibrate(6);
			this.menuId = null;
			if (m.type === "image" || m.type === "system") {
				uni.showToast({ title: "该消息不支持复制", icon: "none" });
				return;
			}
			uni.setClipboardData({
				data: String(m.text || ""),
				success: () => uni.showToast({ title: "已复制", icon: "none" }),
				fail: () => uni.showToast({ title: "复制失败", icon: "none" }),
			});
		},
		deleteMsg(m) {
			if (!m) return;
			this.vibrate(6);
			this.menuId = null;
			store.removeMessage(this.threadId, m.id);
			this.messages = store.getMessages(this.threadId);
			this.hasMore = this.messages.length > this.visibleCount;
		},
		retractMsg(m) {
			if (!m || m.side !== "right") return;
			this.vibrate(6);
			this.menuId = null;
			const tip = store.retractMessage(this.threadId, m.id);
			if (!tip) return;
			this.messages = store.getMessages(this.threadId);
			uni.showToast({ title: "已撤回", icon: "none" });
		},
		// 菜单项点击：刚弹出的一小段时间内忽略（防长按松手误触）
		copyMenu() {
			if (Date.now() - (this._menuAt || 0) < 260) return;
			this.copyMsg(this.menuTarget);
		},
		saveMenu() {
			if (Date.now() - (this._menuAt || 0) < 260) return;
			this.saveImage(this.menuTarget);
		},
		retractMenu() {
			if (Date.now() - (this._menuAt || 0) < 260) return;
			this.retractMsg(this.menuTarget);
		},
		resendMenu() {
			if (Date.now() - (this._menuAt || 0) < 260) return;
			this.resend(this.menuTarget);
		},
		deleteMenu() {
			if (Date.now() - (this._menuAt || 0) < 260) return;
			this.deleteMsg(this.menuTarget);
		},
		// ---------- 时间分隔 ----------
		showTime(i) {
			const m = this.shownMessages[i];
			if (!m) return false;
			if (m.type === "system") return true;
			if (!m.ts) return false;
			if (i === 0) return true;
			const prev = this.shownMessages[i - 1];
			// 与上条间隔超过 5 分钟才显示，避免连续消息刷屏
			if (prev && prev.ts && m.ts - prev.ts > 5 * 60 * 1000) return true;
			if (prev && !prev.ts) return true;
			return false;
		},
		formatMsgTime(ts) {
			return store.formatMsgTime(ts);
		},
	},
};
