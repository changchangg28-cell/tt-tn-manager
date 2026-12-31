import JSZip from "jszip";
import * as XLSX from "xlsx";
import {
  CaiDat,
  DiemThanhVienHD,
  DotBaoCao,
  GiangVien,
  LuotBaoCao,
  NhomDeTai,
  SinhVien,
  ThanhVienHoiDong,
  TieuBan,
  VAI_TRO_HD_LABEL,
  formatGVName,
} from "@/types";
import { computeLuotResult, formatScore } from "./scoring";
import { buildScoreboardWorkbook } from "./excelIO";

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function p(text: string, opts?: { bold?: boolean; italic?: boolean; align?: "left" | "center" | "right"; size?: number; spaceAfter?: number }): string {
  const jc = opts?.align ? `<w:jc w:val="${opts.align}"/>` : "";
  const after = opts?.spaceAfter !== undefined ? `<w:spacing w:after="${opts.spaceAfter}"/>` : `<w:spacing w:after="100"/>`;
  const rPr = `<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${
    opts?.bold ? "<w:b/>" : ""
  }${opts?.italic ? "<w:i/>" : ""}<w:sz w:val="${(opts?.size ?? 12) * 2}"/><w:szCs w:val="${
    (opts?.size ?? 12) * 2
  }"/></w:rPr>`;
  return `<w:p><w:pPr>${jc}${after}</w:pPr><w:r>${rPr}<w:t xml:space="preserve">${escXml(text)}</w:t></w:r></w:p>`;
}

function table(headers: string[], rows: string[][]): string {
  const cellXml = (text: string, isHeader = false) =>
    `<w:tc><w:tcPr><w:tcBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/></w:tcBorders>${
      isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="E2E8F0"/>' : ""
    }</w:tcPr>${p(text, { bold: isHeader, align: isHeader ? "center" : "left", size: 10, spaceAfter: 40 })}</w:tc>`;

  const hdr = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${headers
    .map((h) => cellXml(h, true))
    .join("")}</w:tr>`;
  const body = rows
    .map(
      (r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((c) => cellXml(c, false)).join("")}</w:tr>`
    )
    .join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="9500" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>${hdr}${body}</w:tbl>`;
}

async function buildMinimalDocxBlob(bodyXml: string): Promise<Blob> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1417"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );
  return zip.generateAsync({ type: "blob" });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function buildQDHeaderXml(dot: DotBaoCao, soQD: string, ngayKy: string): string {
  const tt = dot.snapshot_cai_dat.the_thuc_qd;
  const d = ngayKy ? new Date(ngayKy) : new Date();
  const dateStr = `${tt.dia_danh}, ngày ${String(d.getDate()).padStart(2, "0")} tháng ${String(
    d.getMonth() + 1
  ).padStart(2, "0")} năm ${d.getFullYear()}`;
  return [
    p(tt.co_quan_chu_quan, { align: "center", size: 11, spaceAfter: 20 }),
    p(tt.ten_truong, { bold: true, align: "center", size: 12, spaceAfter: 40 }),
    p("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", { bold: true, align: "center", size: 11, spaceAfter: 20 }),
    p("Độc lập - Tự do - Hạnh phúc", { bold: true, align: "center", size: 11, spaceAfter: 60 }),
    p(`Số: ${soQD || ".../QĐ-..."}     |     ${dateStr}`, { italic: true, align: "center", size: 11, spaceAfter: 160 }),
  ].join("");
}

export async function buildQDHoiDongBlob(
  dot: DotBaoCao,
  nhoms: NhomDeTai[],
  luots: LuotBaoCao[],
  students: SinhVien[],
  lecturers: GiangVien[],
  tieuBans: TieuBan[],
  thanhViens: ThanhVienHoiDong[]
): Promise<Blob> {
  const svMap = new Map(students.map((s) => [s.mssv, s]));
  const gvMap = new Map(lecturers.map((g) => [g.id, g]));
  const nhomMap = new Map(nhoms.map((n) => [n.id, n]));
  const tbMap = new Map(tieuBans.map((t) => [t.id, t]));
  const mode = dot.snapshot_cai_dat.dac_cach_hien_trong_qd_hd;
  const hpText = dot.hoc_phan === "TN" ? "Tốt nghiệp" : "Thực tập";

  const parts: string[] = [
    buildQDHeaderXml(dot, dot.so_qd_hoi_dong || "", dot.ngay_qd_hoi_dong || ""),
    p("QUYẾT ĐỊNH", { bold: true, align: "center", size: 14, spaceAfter: 40 }),
    p(`Về việc thành lập Hội đồng chấm ${hpText} - ${dot.ten_dot}`, { bold: true, align: "center", size: 12, spaceAfter: 120 }),
    ...dot.snapshot_cai_dat.the_thuc_qd.can_cu_mac_dinh.map((c) => p(c, { italic: true, size: 11 })),
    p(`Theo đề nghị của Trưởng ${dot.snapshot_cai_dat.the_thuc_qd.ten_khoa},`, { italic: true, size: 11, spaceAfter: 120 }),
    p("QUYẾT ĐỊNH:", { bold: true, align: "center", size: 12, spaceAfter: 80 }),
    p(`Điều 1. Thành lập Hội đồng chấm ${hpText} (${dot.ma_mon}) - ${dot.ten_dot} gồm các tiểu ban sau:`, { bold: true, size: 11 }),
  ];

  const batchTBs = tieuBans.filter((t) => t.dot_id === dot.id).sort((a, b) => a.thu_tu - b.thu_tu);
  for (const tb of batchTBs) {
    parts.push(p(`${tb.ten_tieu_ban} (Phòng: ${tb.phong || "..."} | Ngày: ${tb.ngay_bao_ve || "..."} | Giờ: ${tb.gio_bat_dau || ""} - ${tb.gio_ket_thuc || ""})`, { bold: true, size: 11, spaceAfter: 40 }));
    const mems = thanhViens.filter((m) => m.tieu_ban_id === tb.id);
    parts.push(
      table(
        ["STT", "Học vị", "Họ và tên", "Chức vụ", "Vai trò trong HĐ"],
        mems.map((m, i) => [
          String(i + 1),
          m.snapshot_hoc_vi,
          m.snapshot_ho_ten,
          m.snapshot_chuc_vu,
          VAI_TRO_HD_LABEL[m.vai_tro],
        ])
      )
    );
  }

  const batchLuots = luots.filter((l) => l.dot_id === dot.id && l.trang_thai_du_thi !== "hoan_rut");
  const mainList =
    mode === "chung_co_ghi_chu"
      ? batchLuots
      : batchLuots.filter((l) => l.trang_thai_du_thi !== "dac_cach");
  const exemptList = batchLuots.filter((l) => l.trang_thai_du_thi === "dac_cach");

  parts.push(p("Điều 2. Danh sách sinh viên bảo vệ theo nhóm đề tài:", { bold: true, size: 11, spaceAfter: 60 }));
  parts.push(
    table(
      ["STT", "Nhóm", "MSSV", "Họ tên", "Lớp", "Tiểu ban", "Tên đề tài", "GVHD", "Ghi chú"],
      mainList.map((l, i) => {
        const sv = svMap.get(l.sinh_vien_mssv);
        const nhom = l.nhom_de_tai_id ? nhomMap.get(l.nhom_de_tai_id) : undefined;
        const tb = l.tieu_ban_id ? tbMap.get(l.tieu_ban_id) : undefined;
        const gv = l.gvhd_id ? gvMap.get(l.gvhd_id) : undefined;
        const note = l.trang_thai_du_thi === "dac_cach" ? `Đặc cách theo QĐ số ${l.dac_cach_so_qd || "..."}` : "";
        return [
          String(i + 1),
          nhom?.ma_nhom || "",
          l.sinh_vien_mssv,
          sv ? `${sv.ho_dem} ${sv.ten}` : "",
          sv?.lop || "",
          tb?.ten_tieu_ban || "",
          nhom?.ten_de_tai || l.ten_de_tai,
          formatGVName(gv),
          note,
        ];
      })
    )
  );

  if (mode === "tach_muc_rieng" && exemptList.length > 0) {
    parts.push(p("Danh sách sinh viên được đặc cách:", { bold: true, size: 11, spaceAfter: 60 }));
    parts.push(
      table(
        ["STT", "MSSV", "Họ tên", "Lớp", "Tên đề tài", "Số QĐ đặc cách"],
        exemptList.map((l, i) => {
          const sv = svMap.get(l.sinh_vien_mssv);
          return [
            String(i + 1),
            l.sinh_vien_mssv,
            sv ? `${sv.ho_dem} ${sv.ten}` : "",
            sv?.lop || "",
            l.ten_de_tai,
            l.dac_cach_so_qd || "",
          ];
        })
      )
    );
  }

  parts.push(p(dot.snapshot_cai_dat.the_thuc_qd.chuc_vu_nguoi_ky, { bold: true, align: "right", size: 11, spaceAfter: 300 }));
  parts.push(p(dot.snapshot_cai_dat.the_thuc_qd.ho_ten_nguoi_ky, { bold: true, align: "right", size: 11 }));

  return buildMinimalDocxBlob(parts.join(""));
}

export async function buildQDCongNhanBlob(
  dot: DotBaoCao,
  nhoms: NhomDeTai[],
  luots: LuotBaoCao[],
  students: SinhVien[],
  lecturers: GiangVien[],
  memberScores: DiemThanhVienHD[],
  settings: CaiDat
): Promise<Blob> {
  const svMap = new Map(students.map((s) => [s.mssv, s]));
  const gvMap = new Map(lecturers.map((g) => [g.id, g]));
  const nhomMap = new Map(nhoms.map((n) => [n.id, n]));
  const hpText = dot.hoc_phan === "TN" ? "Tốt nghiệp" : "Thực tập";
  const batchLuots = luots.filter((l) => l.dot_id === dot.id && l.trang_thai_du_thi !== "hoan_rut");
  const hasExempt = batchLuots.some((l) => l.trang_thai_du_thi === "dac_cach");

  const parts: string[] = [
    buildQDHeaderXml(dot, dot.so_qd_cong_nhan || "", dot.ngay_qd_cong_nhan || ""),
    p("QUYẾT ĐỊNH", { bold: true, align: "center", size: 14, spaceAfter: 40 }),
    p(`Về việc công nhận điểm học phần ${hpText} - ${dot.ten_dot}`, { bold: true, align: "center", size: 12, spaceAfter: 120 }),
    ...dot.snapshot_cai_dat.the_thuc_qd.can_cu_mac_dinh.map((c) => p(c, { italic: true, size: 11 })),
    p(`Căn cứ Quyết định số ${dot.so_qd_hoi_dong || "..."} ngày ${dot.ngay_qd_hoi_dong || "..."} về việc thành lập Hội đồng chấm;`, { italic: true, size: 11 }),
  ];

  if (hasExempt) {
    parts.push(p(`Căn cứ Tờ trình đặc cách số ${dot.so_to_trinh_dac_cach || "..."} ngày ${dot.ngay_to_trinh || "..."} của Khoa;`, { italic: true, size: 11 }));
  }
  parts.push(p("Căn cứ chức năng, quyền hạn và đề nghị của Trưởng Khoa;", { italic: true, size: 11, spaceAfter: 120 }));
  parts.push(p("QUYẾT ĐỊNH:", { bold: true, align: "center", size: 12, spaceAfter: 80 }));
  parts.push(p(`Điều 1. Công nhận kết quả học phần ${hpText} (${dot.ma_mon}, trọng số GVHD ${dot.trong_so_gvhd}% / Hội đồng ${dot.trong_so_hd}%) cho ${batchLuots.length} sinh viên:`, { bold: true, size: 11 }));

  parts.push(
    table(
      ["STT", "Nhóm", "MSSV", "Họ và tên", "Lớp", "GVHD", "Điểm GVHD", "Điểm HĐ", "Điểm tổng", "Kết quả", "Ghi chú"],
      batchLuots.map((l, i) => {
        const sv = svMap.get(l.sinh_vien_mssv);
        const nhom = l.nhom_de_tai_id ? nhomMap.get(l.nhom_de_tai_id) : undefined;
        const gv = l.gvhd_id ? gvMap.get(l.gvhd_id) : undefined;
        const res = computeLuotResult(l, dot, memberScores, settings);
        const note =
          l.trang_thai_du_thi === "dac_cach"
            ? `Đặc cách theo QĐ số ${l.dac_cach_so_qd || "..."}`
            : l.trang_thai_du_thi === "vang"
            ? "Vắng mặt"
            : "";
        return [
          String(i + 1),
          nhom?.ma_nhom || "",
          l.sinh_vien_mssv,
          sv ? `${sv.ho_dem} ${sv.ten}` : "",
          sv?.lop || "",
          formatGVName(gv),
          formatScore(l.diem_gvhd, 1),
          formatScore(res.diem_hd_exact, 2),
          formatScore(res.diem_tong, 1),
          res.ket_qua === "dat" ? "Đạt" : res.ket_qua === "khong_dat" ? "Không đạt" : "Chưa có",
          note,
        ];
      })
    )
  );

  parts.push(p(dot.snapshot_cai_dat.the_thuc_qd.chuc_vu_nguoi_ky, { bold: true, align: "right", size: 11, spaceAfter: 300 }));
  parts.push(p(dot.snapshot_cai_dat.the_thuc_qd.ho_ten_nguoi_ky, { bold: true, align: "right", size: 11 }));

  return buildMinimalDocxBlob(parts.join(""));
}

export async function generateQDHoiDongDocx(...args: Parameters<typeof buildQDHoiDongBlob>) {
  const blob = await buildQDHoiDongBlob(...args);
  const dot = args[0];
  triggerDownload(blob, `QD_Hoi_Dong_${dot.hoc_phan}_${String(dot.thang).padStart(2, "0")}_${dot.nam}.docx`);
}

export async function generateQDCongNhanDocx(...args: Parameters<typeof buildQDCongNhanBlob>) {
  const blob = await buildQDCongNhanBlob(...args);
  const dot = args[0];
  triggerDownload(blob, `QD_Cong_Nhan_Diem_${dot.hoc_phan}_${String(dot.thang).padStart(2, "0")}_${dot.nam}.docx`);
}

export async function generateBienBanDocx(
  dot: DotBaoCao,
  nhom: NhomDeTai,
  members: LuotBaoCao[],
  students: SinhVien[],
  tieuBan: TieuBan | undefined,
  thanhViens: ThanhVienHoiDong[],
  memberScores: DiemThanhVienHD[],
  settings: CaiDat,
  qaNotes: string
) {
  const svMap = new Map(students.map((s) => [s.mssv, s]));
  const parts: string[] = [
    p(dot.snapshot_cai_dat.the_thuc_qd.ten_truong, { bold: true, align: "center", size: 11 }),
    p(`BIÊN BẢN BẢO VỆ ${dot.hoc_phan === "TN" ? "TỐT NGHIỆP" : "THỰC TẬP"}`, { bold: true, align: "center", size: 14, spaceAfter: 60 }),
    p(`Nhóm / Đề tài: ${nhom.ma_nhom} — ${nhom.ten_de_tai}`, { bold: true, size: 11 }),
    p(`Tiểu ban: ${tieuBan?.ten_tieu_ban || "—"} | Phòng: ${tieuBan?.phong || "—"} | Ngày: ${tieuBan?.ngay_bao_ve || "—"}`, { size: 11 }),
    p("1. Thành phần Hội đồng:", { bold: true, size: 11 }),
    ...thanhViens.map((m) => p(`- ${m.snapshot_hoc_vi ? m.snapshot_hoc_vi + ". " : ""}${m.snapshot_ho_ten} (${VAI_TRO_HD_LABEL[m.vai_tro]})`, { size: 11, spaceAfter: 40 })),
    p("2. Ghi chú đọc trước & Nội dung hỏi - đáp:", { bold: true, size: 11 }),
    p(nhom.ghi_chu_doc_truoc ? `Câu hỏi chuẩn bị trước: ${nhom.ghi_chu_doc_truoc}` : "Câu hỏi chuẩn bị trước: (không có)", { italic: true, size: 11 }),
    p(qaNotes || "(Chưa ghi nhận nội dung hỏi đáp)", { size: 11, spaceAfter: 120 }),
    p("3. Kết quả đánh giá:", { bold: true, size: 11 }),
    table(
      ["MSSV", "Họ và tên", "GVHD", "Điểm HĐ", "Điểm tổng", "Kết quả"],
      members.map((l) => {
        const sv = svMap.get(l.sinh_vien_mssv);
        const res = computeLuotResult(l, dot, memberScores, settings);
        return [
          l.sinh_vien_mssv,
          sv ? `${sv.ho_dem} ${sv.ten}` : "",
          formatScore(l.diem_gvhd, 1),
          formatScore(res.diem_hd_exact, 2),
          formatScore(res.diem_tong, 1),
          res.ket_qua === "dat" ? "Đạt" : res.ket_qua === "khong_dat" ? "Không đạt" : "Chưa có",
        ];
      })
    ),
  ];
  const blob = await buildMinimalDocxBlob(parts.join(""));
  triggerDownload(blob, `Bien_Ban_${nhom.ma_nhom}_${dot.hoc_phan}.docx`);
}

export async function downloadDefensePackZip(
  dot: DotBaoCao,
  nhoms: NhomDeTai[],
  luots: LuotBaoCao[],
  students: SinhVien[],
  lecturers: GiangVien[],
  tieuBans: TieuBan[],
  thanhViens: ThanhVienHoiDong[],
  memberScores: DiemThanhVienHD[],
  settings: CaiDat
) {
  const zip = new JSZip();
  const qdHD = await buildQDHoiDongBlob(dot, nhoms, luots, students, lecturers, tieuBans, thanhViens);
  const qdCN = await buildQDCongNhanBlob(dot, nhoms, luots, students, lecturers, memberScores, settings);
  const wb = buildScoreboardWorkbook(dot, nhoms, luots, students, lecturers, tieuBans, thanhViens, memberScores, settings);
  const xlsxArray = XLSX.write(wb, { bookType: "xlsx", type: "array" });

  zip.file(`01_QD_Hoi_Dong_${dot.hoc_phan}.docx`, qdHD);
  zip.file(`02_QD_Cong_Nhan_Diem_${dot.hoc_phan}.docx`, qdCN);
  zip.file(`03_Bang_Diem_va_Ho_So_Drive_${dot.hoc_phan}.xlsx`, xlsxArray);

  const blob = await zip.generateAsync({ type: "blob" });
  triggerDownload(blob, `Tron_Bo_Ho_So_${dot.hoc_phan}_${String(dot.thang).padStart(2, "0")}_${dot.nam}.zip`);
}
