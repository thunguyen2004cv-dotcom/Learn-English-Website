import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, Search, CheckCircle2, ShieldAlert } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { formatDate } from '../../utils/helpers';

const SAMPLE_CODES = ['CERT-DSC202-A8F920', 'CERT-WEB301-B7C310'];

const VerifyCertificatePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get('code') || '';

  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const verifyCode = async (targetCode) => {
    const clean = String(targetCode || '').trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await axiosClient.get(`/enrollments/verify-certificate/${clean}`);
      setResult(res.data);
      setSearchParams({ code: clean });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      verifyCode(initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xl">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Award className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
            Cổng Xác thực Chứng chỉ Điện tử EduClass
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Nhập mã số trên chứng chỉ hoàn thành khóa học để kiểm tra tính hợp lệ trực tuyến
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            verifyCode(code);
          }}
          className="mt-6 flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="VD: CERT-DSC202-A8F920"
            className="flex-1 rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm font-bold uppercase focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Đang tra cứu...' : 'Kiểm tra'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Mã chứng chỉ mẫu:</span>
          {SAMPLE_CODES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCode(c);
                verifyCode(c);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono font-bold text-indigo-700 hover:bg-indigo-50"
            >
              {c}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <ShieldAlert className="h-6 w-6 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Chứng chỉ không hợp lệ</p>
              <p className="text-xs mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {result && (
          <div className="mt-6 rounded-2xl border-2 border-emerald-500 bg-emerald-50/50 p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
              <span className="text-sm font-extrabold uppercase tracking-wide">
                Chứng chỉ hợp lệ — Đã xác thực bởi EduClass
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 pt-2 text-sm">
              <div>
                <p className="text-xs text-slate-500">Họ và tên Học viên</p>
                <p className="font-extrabold text-slate-900">{result.studentName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Mã Chứng chỉ</p>
                <p className="font-mono font-extrabold text-indigo-700">
                  {result.certificateCode}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Khóa học đã hoàn thành (100%)</p>
                <p className="font-bold text-slate-900">
                  [{result.courseCode}] {result.courseTitle}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Giảng viên phụ trách</p>
                <p className="font-semibold text-slate-800">{result.teacherName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Ngày cấp chứng nhận</p>
                <p className="font-semibold text-slate-800">{formatDate(result.issuedAt)}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VerifyCertificatePage;
