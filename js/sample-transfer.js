// ============================================================
// 采样搬运（逻辑层专用）：App 端把 _www 里的钢琴采样读成 base64，
// 经桥发给 renderjs 解码。为什么这么绕：
//   - 逻辑层（v8）有 plus.io 但没有 AudioContext，读到了也没法解码；
//   - 视图层（renderjs）有 AudioContext，但可能没有 plus，fetch 又不支持
//     file:// 协议——所以由逻辑层读文件、视图层解码，各出各的力。
// base64 用手写编码表：App 逻辑层没有 btoa（那是浏览器 API）。
// ============================================================

const B64_TABLE =
	"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function bufToB64(buf) {
	const bytes = new Uint8Array(buf);
	let out = "";
	const len = bytes.length;
	// 每 3 字节编 4 字符，最后不足补 =
	for (let i = 0; i < len; i += 3) {
		const b0 = bytes[i];
		const b1 = i + 1 < len ? bytes[i + 1] : 0;
		const b2 = i + 2 < len ? bytes[i + 2] : 0;
		out += B64_TABLE[b0 >> 2];
		out += B64_TABLE[((b0 & 3) << 4) | (b1 >> 4)];
		out += i + 1 < len ? B64_TABLE[((b1 & 15) << 2) | (b2 >> 6)] : "=";
		out += i + 2 < len ? B64_TABLE[b2 & 63] : "=";
	}
	return out;
}

/** 读一个采样文件并转 base64；失败返回空串 */
export function readSampleB64(name) {
	return new Promise((resolve) => {
		try {
			if (typeof plus === "undefined" || !plus.io) return resolve("");
			plus.io.resolveLocalFileSystemURL(
				"_www/static/audio/piano/" + name + ".mp3",
				(entry) => {
					entry.file((file) => {
						const reader = new plus.io.FileReader();
						reader.onloadend = (e) => {
							const buf = e.target && e.target.result;
							resolve(buf ? bufToB64(buf) : "");
						};
						reader.onerror = () => resolve("");
						reader.readAsArrayBuffer(file);
					}, () => resolve(""));
				},
				() => resolve(""),
			);
		} catch (e) {
			resolve("");
		}
	});
}
