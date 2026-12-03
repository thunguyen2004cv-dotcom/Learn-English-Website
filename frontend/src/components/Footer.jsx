import { GraduationCap } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">
              EduClass — Hệ thống Lớp học Trực tuyến
            </p>
            <p className="text-xs text-slate-500">
              Học phần Phát triển ứng dụng web (MERN Stack) — GVHD: Trần Sơn Hải
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-500 text-center sm:text-right">
          Thực hiện:{' '}
          <span className="font-semibold text-slate-700">Phạm Công Minh (1822041514)</span> •{' '}
          <span className="font-semibold text-slate-700">Nguyễn Lê Anh Thư (1822040540)</span>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
