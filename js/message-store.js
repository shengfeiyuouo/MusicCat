// 私信离线数据层：会话与消息全部落在本地 storage，退出 App 不丢失。
// 说明：本项目是单机个人应用，没有服务端/对端账号，因此这里只承载「本地真实可用」的能力——
// 会话管理、消息增删改查、撤回、未读、置顶/免打扰、搜索、草稿、分页历史、图片本地持久化。
// 不伪造网络收发、不伪造对端用户；系统通知是唯一的本地会话（种子数据）。

const STORE_KEY = "mb_messages_v1";

// 系统通知会话：唯一的内置会话，不可删除（删了就没入口了），但可置顶/免打扰/清未读。
const SYSTEM_THREAD = {
	id: "system",
	name: "系统通知",
	tone: "pink",
	icon: "msg_speaker",
	builtin: true,
};
const SYSTEM_SEED_TEXT =
	"亲爱的用户，欢迎来到乐理猫！这里有单音练习、听音训练、节奏训练和乐理工具，祝您练习愉快。";

// ---------- storage 读写（带容错，任何异常都退回默认结构，绝不抛错给页面） ----------

function emptyStore() {
	return { threads: [], messages: [], drafts: {}, seq: 1 };
}

function safeGet(key) {
	try {
		return uni.getStorageSync(key);
	} catch (e) {
		return "";
	}
}

function safeSet(key, value) {
	try {
		uni.setStorageSync(key, value);
		return true;
	} catch (e) {
		return false;
	}
}

function normalize(store) {
	const s = store && typeof store === "object" ? store : {};
	const out = emptyStore();
	if (Array.isArray(s.threads)) out.threads = s.threads.filter((t) => t && t.id);
	if (Array.isArray(s.messages)) out.messages = s.messages.filter((m) => m && m.id != null);
	if (s.drafts && typeof s.drafts === "object") out.drafts = s.drafts;
	out.seq = Number(s.seq) > 0 ? Number(s.seq) : 1;
	return out;
}

// 首次启动注入系统通知种子会话 + 一条欢迎消息（本地数据，可删除消息、可清未读）。
export function ensureSeed() {
	let s = readStore();
	let changed = false;
	if (!s.threads.some((t) => t.id === SYSTEM_THREAD.id)) {
		s.threads.push({
			...SYSTEM_THREAD,
			pinned: true,
			muted: false,
			unread: 1,
			createdAt: Date.now(),
		});
		changed = true;
	}
	if (!s.messages.some((m) => m.threadId === SYSTEM_THREAD.id)) {
		const now = Date.now();
		s.messages.push({
			id: s.seq++,
			threadId: SYSTEM_THREAD.id,
			side: "left",
			type: "text",
			text: SYSTEM_SEED_TEXT,
			ts: now,
			status: "sent",
		});
		changed = true;
	}
	if (changed) writeStore(s);
	return s;
}

export function readStore() {
	const raw = safeGet(STORE_KEY);
	if (!raw || typeof raw !== "object") return emptyStore();
	return normalize(raw);
}

export function writeStore(store) {
	safeSet(STORE_KEY, normalize(store));
}

// ---------- id 生成：单调递增，避免时间戳碰撞 ----------

function nextId(s) {
	const max = s.messages.reduce((a, m) => Math.max(a, Number(m.id) || 0), 0);
	const id = Math.max(s.seq || 1, max + 1);
	s.seq = id + 1;
	return id;
}

// 消息删除时同步清理 uni.saveFile 落盘的本地图片，避免已删消息的图片继续留在 _doc。
// H5 / 旧环境没有 removeSavedFile 时静默跳过。
function discardSavedFiles(msgs) {
	if (typeof uni === "undefined" || typeof uni.removeSavedFile !== "function") return;
	(msgs || []).forEach((m) => {
		if (!m || m.type !== "image" || !m.localSrc || !m.src) return;
		const path = String(m.src);
		if (!path) return;
		try {
			uni.removeSavedFile({ filePath: path, fail: () => {} });
		} catch (e) {}
	});
}

// ---------- 会话 ----------

export function getThread(id) {
	return readStore().threads.find((t) => t.id === id) || null;
}

// 会话列表：置顶优先，再按最后消息时间倒序；带上预览、时间、未读。
export function listThreads() {
	const s = readStore();
	return s.threads
		.map((t) => {
			const msgs = s.messages.filter((m) => m.threadId === t.id);
			const last = msgs.length ? msgs[msgs.length - 1] : null;
			return {
				...t,
				preview: last ? previewOf(last) : "暂无消息",
				ts: last ? last.ts : t.createdAt || 0,
				time: last ? formatListTime(last.ts) : "",
				count: msgs.length,
				unread: Number(t.unread) || 0,
			};
		})
		.sort((a, b) => {
			if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
			return (b.ts || 0) - (a.ts || 0);
		});
}

function previewOf(m) {
	if (m.type === "image") return "[图片]";
	if (m.status === "failed") return "[发送失败] " + String(m.text || "");
	return String(m.text || "").replace(/\s+/g, " ").slice(0, 60);
}

// 会话列表时间：今天显示 HH:mm，昨天显示「昨天」，更早显示 M月D日。
export function formatListTime(ts) {
	if (!ts) return "";
	const d = new Date(ts);
	const now = new Date();
	const pad = (n) => (n < 10 ? "0" + n : "" + n);
	const hm = pad(d.getHours()) + ":" + pad(d.getMinutes());
	const day = (x) => x.getFullYear() * 10000 + x.getMonth() * 100 + x.getDate();
	if (day(d) === day(now)) return hm;
	const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
	if (day(d) === day(yest)) return "昨天";
	return pad(d.getMonth() + 1) + "月" + pad(d.getDate()) + "日";
}

// 消息气泡上方的时间分隔文案。
export function formatMsgTime(ts) {
	if (!ts) return "";
	const d = new Date(ts);
	const now = new Date();
	const pad = (n) => (n < 10 ? "0" + n : "" + n);
	const hm = pad(d.getHours()) + ":" + pad(d.getMinutes());
	const day = (x) => x.getFullYear() * 10000 + x.getMonth() * 100 + x.getDate();
	if (day(d) === day(now)) return hm;
	const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
	if (day(d) === day(yest)) return "昨天 " + hm;
	return pad(d.getMonth() + 1) + "月" + pad(d.getDate()) + "日 " + hm;
}

export function updateThread(id, patch) {
	const s = readStore();
	const t = s.threads.find((x) => x.id === id);
	if (!t) return false;
	Object.assign(t, patch);
	writeStore(s);
	return true;
}

// 删除会话：内置系统通知不可删（删了无入口）；其余连同消息、草稿一起清掉。
export function deleteThread(id) {
	const s = readStore();
	const t = s.threads.find((x) => x.id === id);
	if (!t || t.builtin) return false;
	s.threads = s.threads.filter((x) => x.id !== id);
	discardSavedFiles(s.messages.filter((m) => m.threadId === id));
	s.messages = s.messages.filter((m) => m.threadId !== id);
	delete s.drafts[id];
	writeStore(s);
	return true;
}

export function clearUnread(id) {
	return updateThread(id, { unread: 0 });
}

export function totalUnread() {
	return readStore().threads.reduce((n, t) => n + (Number(t.unread) || 0), 0);
}

// ---------- 消息 ----------

export function getMessages(threadId) {
	return readStore().messages.filter((m) => m.threadId === threadId);
}

// 追加消息。传入的 msg 不含 id/ts/status 时由数据层补齐，保证有序与状态完整。
export function appendMessage(threadId, msg) {
	const s = readStore();
	const item = {
		id: nextId(s),
		threadId,
		side: msg.side === "left" ? "left" : "right",
		type: msg.type === "image" ? "image" : "text",
		ts: Number(msg.ts) || Date.now(),
		status: msg.status === "failed" ? "failed" : "sent",
	};
	if (item.type === "image") item.src = String(msg.src || "");
	else item.text = String(msg.text || "");
	if (msg.localSrc) item.localSrc = true;
	s.messages.push(item);
	writeStore(s);
	return item;
}

export function patchMessage(threadId, id, patch) {
	const s = readStore();
	const m = s.messages.find((x) => x.threadId === threadId && x.id === id);
	if (!m) return null;
	Object.assign(m, patch);
	writeStore(s);
	return m;
}

export function removeMessage(threadId, id) {
	const s = readStore();
	discardSavedFiles(s.messages.filter((m) => m.threadId === threadId && m.id === id));
	s.messages = s.messages.filter((m) => !(m.threadId === threadId && m.id === id));
	writeStore(s);
}

// 撤回：把消息替换为一条不可撤回的系统提示（保留时间线，符合常见 IM 行为）。
// 返回新的提示消息；源消息不存在或不是自己发的则返回 null。
export function retractMessage(threadId, id) {
	const s = readStore();
	const m = s.messages.find((x) => x.threadId === threadId && x.id === id);
	if (!m || m.side !== "right") return null;
	const tip = {
		id: nextId(s),
		threadId,
		side: "system",
		type: "system",
		text: "你撤回了一条消息",
		ts: Date.now(),
		status: "sent",
	};
	s.messages = s.messages.filter((x) => x.id !== id);
	s.messages.push(tip);
	writeStore(s);
	return tip;
}

// ---------- 草稿 ----------

export function getDraft(threadId) {
	const s = readStore();
	return String(s.drafts[threadId] || "");
}

export function setDraft(threadId, text) {
	const s = readStore();
	s.drafts[threadId] = String(text || "");
	writeStore(s);
}

export function clearDraft(threadId) {
	const s = readStore();
	delete s.drafts[threadId];
	writeStore(s);
}

// ---------- 搜索 ----------

// 在指定会话（或全部）里按关键字搜消息，返回命中的消息（含所在会话 id）。
export function searchMessages(keyword, threadId) {
	const kw = String(keyword || "").trim().toLowerCase();
	if (!kw) return [];
	const s = readStore();
	return s.messages
		.filter((m) => !threadId || m.threadId === threadId)
		.filter((m) => {
			if (m.type === "image") return false;
			return String(m.text || "").toLowerCase().indexOf(kw) >= 0;
		})
		.sort((a, b) => (b.ts || 0) - (a.ts || 0))
		.map((m) => ({ ...m }));
}

// 会话名 + 最近消息预览里搜会话。
export function searchThreads(keyword) {
	const kw = String(keyword || "").trim().toLowerCase();
	if (!kw) return listThreads();
	return listThreads().filter((t) => {
		return (
			String(t.name || "").toLowerCase().indexOf(kw) >= 0 ||
			String(t.preview || "").toLowerCase().indexOf(kw) >= 0
		);
	});
}

// ---------- 图片本地持久化 ----------

// 把临时图片保存到应用永久目录（App 端）：退出后仍在。
// 项目 profile.js 用 uni.saveFile 存自定义头像，这里复用同一机制，风格一致。
export function persistImage(tempPath, done) {
	const finish = (src, ok) => done(src, ok);
	if (typeof uni.saveFile === "function") {
		uni.saveFile({
			tempFilePath: tempPath,
			success: (res) => finish((res && res.savedFilePath) || tempPath, true),
			fail: () => finish(tempPath, false), // 持久化失败仍可发，但标记出来
		});
	} else {
		finish(tempPath, false);
	}
}

// 保存图片到相册（长按菜单用），保留授权失败指引。
export function saveToAlbum(filePath, done) {
	if (!filePath) return done(false, "no-src");
	uni.saveImageToPhotosAlbum({
		filePath,
		success: () => done(true, ""),
		fail: (err) => {
			const msg = err && /auth|deny|permission/i.test(String(err.errMsg || ""));
			done(false, msg ? "auth" : "fail");
		},
	});
}

// ---------- 清理（存储页「清理消息」可调用） ----------

export function clearAllMessages() {
	const s = readStore();
	discardSavedFiles(s.messages);
	s.messages = [];
	s.drafts = {};
	s.threads.forEach((t) => {
		t.unread = 0;
	});
	writeStore(s);
}
