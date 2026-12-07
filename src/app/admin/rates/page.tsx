import { requireOwner } from "@/lib/auth";
import {
  EnsureRatesForm,
  ProbationRateForm,
  RatesForm,
  autoEnsureMonthRates,
  getMonthlyRates,
  getProbationRate,
} from "@/features/rates";
import { MonthPicker } from "@/shared/components/month-picker";
import { currentMonth, formatMonthLabel, isValidMonth, previousMonth } from "@/shared/utils/month";

export default async function AdminRatesPage({ searchParams }: PageProps<"/admin/rates">) {
  await requireOwner();
  const { month: monthParam } = await searchParams;
  const month = isValidMonth(monthParam) ? monthParam : currentMonth();
  await autoEnsureMonthRates(month);
  const [{ shifts, rows }, probationRate] = await Promise.all([getMonthlyRates(month), getProbationRate(month)]);

  const missing = rows.filter((r) => shifts.some((s) => r.rates[s.id] === undefined)).length;
  const noStaff = rows.length === 0;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="page-title">Mức lương</h1>
        <MonthPicker basePath="/admin/rates" month={month} />
      </div>

      {noStaff ? (
        <div className="card text-center text-sm text-stone-500">
          Chưa có nhân viên đang làm. Hãy thêm nhân viên ở mục Nhân viên.
        </div>
      ) : (
        <>
          {(missing > 0 || probationRate === null) && (
            <EnsureRatesForm
              month={month}
              message={
                missing === rows.length
                  ? `${formatMonthLabel(month)} chưa có mức lương. Hệ thống sẽ chép từ ${formatMonthLabel(previousMonth(month)).toLowerCase()}, người chưa có thì dùng lương mặc định của nhân viên hoặc của ca.`
                  : missing > 0
                    ? `${missing} nhân viên chưa có mức lương của tháng này.`
                    : "Tháng này chưa có mức thử việc."
              }
              buttonText={missing === rows.length ? "Tạo mức lương tháng này" : "Tạo mức còn thiếu"}
            />
          )}
          <ProbationRateForm key={`probation-${month}`} month={month} probationRate={probationRate} />
          <RatesForm key={month} month={month} shifts={shifts} rows={rows} />
        </>
      )}
    </main>
  );
}
