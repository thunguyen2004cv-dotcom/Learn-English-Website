import { Link } from 'react-router-dom';
import {
  BookOpen,
  Users,
  ClipboardList,
  ArrowRight,
  Star,
  KeyRound,
  HelpCircle,
} from 'lucide-react';
import { DEFAULT_COURSE_THUMBNAIL } from '../utils/helpers';

const CourseCard = ({ course, progressPercent, enrollmentStatus }) => {
  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:border-indigo-200 transition">
      <div className="relative h-44 w-full overflow-hidden bg-slate-100">
        <img
          src={course.thumbnail || DEFAULT_COURSE_THUMBNAIL}
          alt={course.title}
          onError={(e) => {
            e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
          }}
          className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
        />
        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-slate-900/80 backdrop-blur px-2.5 py-1 text-xs font-bold text-white">
            {course.code}
          </span>
          {course.category?.name && (
            <span className="max-w-[185px] truncate rounded-lg bg-white/95 backdrop-blur px-2.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm">
              {course.category.name}
            </span>
          )}
          {course.hasInviteCode && (
            <span
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500/95 px-2 py-1 text-[11px] font-bold text-white shadow-sm"
              title="Lớp học yêu cầu Mã tham gia"
            >
              <KeyRound className="h-3 w-3" />
              Mã lớp
            </span>
          )}
        </div>

        {course.averageRating > 0 && (
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 backdrop-blur px-2.5 py-1 text-xs font-bold text-amber-300">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {course.averageRating} ({course.reviewCount || 0})
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-bold text-slate-900 line-clamp-2 group-hover:text-indigo-600 transition">
          {course.title}
        </h3>
        <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
          {course.description}
        </p>

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
            {course.teacher?.fullName?.charAt(0)?.toUpperCase() || 'G'}
          </div>
          <span className="font-medium truncate">
            GV: {course.teacher?.fullName || 'Chưa cập nhật'}
          </span>
        </div>

        {enrollmentStatus === 'pending' ? (
          <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800">
            ⏳ Đang chờ giảng viên xét duyệt vào lớp
          </div>
        ) : (
          typeof progressPercent === 'number' && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-slate-600">Tiến độ hoàn thành</span>
                <span className="font-bold text-indigo-600">{progressPercent}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
              <span className="inline-flex items-center gap-1" title="Số học liệu">
                <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
                {course.materialsCount ?? course.materials?.length ?? 0} bài
              </span>
              <span className="inline-flex items-center gap-1" title="Số bài tập">
                <ClipboardList className="h-3.5 w-3.5 text-amber-500" />
                {course.assignmentCount ?? 0} BT
              </span>
              {(course.quizCount ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1" title="Đề trắc nghiệm">
                  <HelpCircle className="h-3.5 w-3.5 text-violet-500" />
                  {course.quizCount} Quiz
                </span>
              )}
              {typeof course.studentCount === 'number' && (
                <span className="inline-flex items-center gap-1" title="Sinh viên đã ghi danh">
                  <Users className="h-3.5 w-3.5 text-emerald-500" />
                  {course.studentCount}
                </span>
              )}
            </div>

            <Link
              to={
                typeof progressPercent === 'number' && enrollmentStatus !== 'pending'
                  ? `/student/courses/${course._id}`
                  : `/courses/${course._id}`
              }
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 font-bold text-indigo-600 hover:text-indigo-800"
            >
              {typeof progressPercent === 'number' && enrollmentStatus !== 'pending'
                ? 'Vào lớp'
                : 'Chi tiết'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseCard;
