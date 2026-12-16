import Breadcrumbs from '../../components/Breadcrumbs';
import PageHeader from '../../components/PageHeader';
import { ActionButton, LoadingBlock, Notice } from '../../components/admin/ui';
import { listOwnerUsage, type OwnerUsageRow } from '../../lib/admin';
import { useAsync } from '../../lib/useAsync';

function hours(seconds: number): string {
  const value = seconds / 3600;
  if (value < 0.1 && seconds > 0) return `${Math.round(seconds / 60)} د`;
  return `${value.toFixed(value >= 10 ? 0 : 1)} س`;
}

function date(value: string | null): string {
  if (!value) return 'لم يدخل بعد';
  return new Intl.DateTimeFormat('ar-SA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function roleLabel(role: OwnerUsageRow['role']): string {
  return role === 'owner' ? 'المالك' : role === 'admin' ? 'مشرف' : 'طالب';
}

export default function OwnerUsageAdmin() {
  const usage = useAsync(listOwnerUsage, 'owner-usage');
  const rows = usage.data ?? [];
  const totalMonth = rows.reduce((sum, row) => sum + row.monthSeconds, 0);
  const totalWeek = rows.reduce((sum, row) => sum + row.weekSeconds, 0);
  const activeThisMonth = rows.filter((row) => row.monthSeconds > 0).length;

  return (
    <>
      <Breadcrumbs items={[{ label: 'الإدارة', to: '/admin' }, { label: 'تحليلات المالك' }]} />
      <PageHeader
        title="تحليلات استخدام MED26"
        description="صفحة خاصة بالمالك فقط. المدة تُحسب من جلسات الدخول الفعلية، وتُقفل تلقائيًا عند توقف النبضات حتى لا تُحسب التبويبات المهجورة."
      />

      {usage.loading && <LoadingBlock label="جارٍ تحميل بيانات الاستخدام…" />}
      {usage.error && (
        <Notice tone="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>تعذّر تحميل تحليلات المستخدمين.</span>
            <ActionButton size="sm" onClick={usage.reload}>إعادة المحاولة</ActionButton>
          </div>
        </Notice>
      )}

      {usage.data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="إجمالي المسجلين" value={String(rows.length)} detail="كل الحسابات الموجودة" />
            <Metric label="نشط هذا الشهر" value={String(activeThisMonth)} detail="لديه مدة استخدام" />
            <Metric label="ساعات هذا الأسبوع" value={hours(totalWeek)} detail="مجموع كل المستخدمين" />
            <Metric label="ساعات هذا الشهر" value={hours(totalMonth)} detail="مجموع كل المستخدمين" />
          </div>

          <section className="overflow-hidden rounded-3xl border border-border bg-surface/70 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="font-semibold">المستخدمون ومدة الاستخدام</h2>
                <p className="mt-1 text-xs text-muted">الأسبوع الحالي والشهر الحالي والإجمالي منذ إطلاق التتبع.</p>
              </div>
              <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">{rows.length} مستخدم</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-right text-sm">
                <thead className="bg-bg/60 text-xs text-muted">
                  <tr>
                    <th className="px-5 py-3 font-medium">المستخدم</th>
                    <th className="px-5 py-3 font-medium">الدور</th>
                    <th className="px-5 py-3 font-medium">هذا الأسبوع</th>
                    <th className="px-5 py-3 font-medium">هذا الشهر</th>
                    <th className="px-5 py-3 font-medium">الإجمالي</th>
                    <th className="px-5 py-3 font-medium">آخر دخول</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.userId} className="transition hover:bg-accent/[0.04]">
                      <td className="max-w-[270px] px-5 py-4">
                        <p className="truncate font-semibold">{row.fullName || row.email || 'مستخدم بلا اسم'}</p>
                        {row.fullName && row.email && <p className="truncate text-xs text-muted" dir="ltr">{row.email}</p>}
                      </td>
                      <td className="px-5 py-4"><span className="rounded-full bg-accent/10 px-2.5 py-1 text-xs text-accent">{roleLabel(row.role)}</span></td>
                      <td className="px-5 py-4 font-semibold">{hours(row.weekSeconds)}</td>
                      <td className="px-5 py-4 font-semibold">{hours(row.monthSeconds)}</td>
                      <td className="px-5 py-4 text-muted">{hours(row.totalSeconds)}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-muted">{date(row.lastSeenAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">لا توجد حسابات مسجلة حتى الآن.</p>}
          </section>
        </div>
      )}
    </>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-3xl border border-border bg-surface/70 p-5 shadow-sm">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-accent">{value}</p>
      <p className="mt-1 text-xs text-muted">{detail}</p>
    </div>
  );
}
