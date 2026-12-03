/**
 * Sinh tệp Chứng chỉ hoàn thành khóa học định dạng PDF 1.4 chuẩn khổ ngang A4 (842 x 595)
 */
const toAsciiSafe = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

const generateCertificatePdfBuffer = ({
  certificateCode,
  studentName,
  courseTitle,
  courseCode,
  teacherName,
  issuedDate,
  finalScore,
  verifyUrl,
}) => {
  const safeStudent = toAsciiSafe(studentName).toUpperCase();
  const safeCourse = toAsciiSafe(courseTitle);
  const safeCode = toAsciiSafe(courseCode);
  const safeTeacher = toAsciiSafe(teacherName);
  const safeCertId = toAsciiSafe(certificateCode);
  const safeDate = toAsciiSafe(issuedDate);
  const safeVerify = toAsciiSafe(verifyUrl || `/api/certificates/verify/${certificateCode}`);
  const scoreLine =
    finalScore !== null && finalScore !== undefined
      ? `Diem tong ket khoa hoc: ${finalScore} / 10`
      : 'Hoan thanh 100% chuong trinh hoc tap truc tuyen';

  const contentOps = [
    // Viền ngoài màu xanh Indigo đậm
    '0.19 0.25 0.68 RG',
    '3 w',
    '28 28 786 539 re S',
    // Viền trong mảnh màu vàng đồng
    '0.78 0.58 0.16 RG',
    '1.2 w',
    '38 38 766 519 re S',
    // Thanh trang trí phía trên
    '0.19 0.25 0.68 rg',
    '38 515 766 42 re f',
    // Chữ trên thanh tiêu đề
    '1 1 1 rg',
    'BT /F2 14 Tf 255 531 Td (HE THONG LOP HOC TRUC TUYEN EDUCLASS) Tj ET',
    // Tiêu đề chính
    '0.12 0.16 0.35 rg',
    'BT /F2 28 Tf 185 450 Td (CHUNG NHAN HOAN THANH KHOA HOC) Tj ET',
    '0.40 0.45 0.55 rg',
    'BT /F1 13 Tf 285 422 Td (CERTIFICATE OF COURSE COMPLETION) Tj ET',
    // Lời chứng nhận
    '0.20 0.24 0.30 rg',
    'BT /F1 13 Tf 295 378 Td (Tran trong chung nhan Sinh vien:) Tj ET',
    // Tên Sinh viên nổi bật
    '0.19 0.25 0.68 rg',
    `BT /F2 26 Tf 220 338 Td (${safeStudent}) Tj ET`,
    // Khóa học
    '0.20 0.24 0.30 rg',
    'BT /F1 13 Tf 235 296 Td (Da hoan thanh xuat sac chuong trinh dao tao khoa hoc:) Tj ET',
    '0.07 0.09 0.15 rg',
    `BT /F2 18 Tf 120 262 Td ([${safeCode}] ${safeCourse.slice(0, 62)}) Tj ET`,
    // Điểm số / Tiến độ
    '0.05 0.48 0.34 rg',
    `BT /F2 13 Tf 265 226 Td (${toAsciiSafe(scoreLine)}) Tj ET`,
    // Đường kẻ chân chữ ký
    '0.65 0.70 0.78 RG',
    '0.8 w',
    '100 120 m 310 120 l S',
    '530 120 m 740 120 l S',
    // Cột trái: Mã chứng chỉ & Ngày cấp
    '0.20 0.24 0.30 rg',
    `BT /F2 11 Tf 100 140 Td (Ma chung chi: ${safeCertId}) Tj ET`,
    `BT /F1 11 Tf 100 100 Td (Ngay cap: ${safeDate}) Tj ET`,
    `BT /F1 9 Tf 100 82 Td (Xac thuc tai: ${safeVerify.slice(0, 58)}) Tj ET`,
    // Cột phải: Giảng viên phụ trách
    `BT /F2 12 Tf 545 140 Td (${safeTeacher}) Tj ET`,
    'BT /F1 11 Tf 565 100 Td (Giang vien phu trach khoa hoc) Tj ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentOps, 'utf8')} >>\nstream\n${contentOps}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
};

module.exports = { generateCertificatePdfBuffer };
