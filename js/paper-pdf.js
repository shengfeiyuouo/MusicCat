// ============================================================
// 极简 PDF 生成（renderjs / 浏览器视图层专用）
// 把一张 JPEG（DCTDecode）封装成单页 A4 PDF，字节级精确 xref。
// 用途：「空白五线谱」打印——App 端生成 PDF 后用系统查看器打开，
// 从查看器调起系统打印；H5 直接走 iframe window.print()，不经此文件。
// 输入输出都是 base64 字符串（逻辑层 writeAsBinary 直接收 base64）。
// ============================================================

const PAGE_W = 595.28; // A4 宽（pt）
const PAGE_H = 841.89; // A4 高（pt）

/**
 * JPEG base64 → 单页 A4 PDF base64
 * @param jpegB64 canvas.toDataURL("image/jpeg") 去掉前缀的 base64
 * @param imgW  图像像素宽（写进 XObject，与打印质量无关）
 * @param imgH  图像像素高
 */
export function jpegB64ToPdfB64(jpegB64, imgW, imgH) {
	if (!jpegB64) return "";
	const jpeg = atob(jpegB64);
	let out = "%PDF-1.4\n";
	const offsets = [];
	const obj = (body) => {
		offsets.push(out.length);
		out += body;
	};

	obj("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
	obj("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
	obj(
		`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
			`/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
	);
	obj(
		`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} ` +
			`/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
	);
	out += jpeg + "\nendstream\nendobj\n";

	const content = `q ${PAGE_W} 0 0 ${PAGE_H} 0 0 cm /Im0 Do Q`;
	obj(
		`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`,
	);

	const xrefPos = out.length;
	let xref = "xref\n0 6\n0000000000 65535 f \n";
	offsets.forEach((o) => {
		xref += String(o).padStart(10, "0") + " 00000 n \n";
	});
	xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
	out += xref;

	return btoa(out);
}
