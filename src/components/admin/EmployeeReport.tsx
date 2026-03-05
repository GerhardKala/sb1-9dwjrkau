import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Employee, TimeEntry, OnCallDuty, DayCalculation, MonthSummary } from '../../lib/types';
import { calculateMonthSummary, calculateDayData } from '../../lib/calculations';
import { Download, Calendar } from 'lucide-react';

const MONTH_NAMES = [
  'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
];

interface AbsencePeriod {
  type: 'vacation' | 'sick' | 'care_leave';
  startDate: string;
  endDate: string;
  days: number;
}

interface EmployeeReportData {
  employee: Employee;
  monthSummaries: MonthSummary[];
  absencePeriods: AbsencePeriod[];
}

export default function EmployeeReport() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | 'ytd'>('ytd');
  const [reportData, setReportData] = useState<EmployeeReportData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    if (employees.length > 0) {
      loadReportData();
    }
  }, [employees, selectedYear, selectedMonth]);

  async function loadEmployees() {
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('*')
        .order('full_name');

      if (error) throw error;
      setEmployees(data || []);
    } catch (error) {
      console.error('Error loading employees:', error);
    }
  }

  function calculateAbsencePeriods(entries: TimeEntry[]): AbsencePeriod[] {
    const periods: AbsencePeriod[] = [];
    const absenceTypes: ('vacation' | 'sick' | 'care_leave')[] = ['vacation', 'sick', 'care_leave'];

    absenceTypes.forEach(type => {
      const typeEntries = entries
        .filter(e => e.status === type)
        .sort((a, b) => a.entry_date.localeCompare(b.entry_date));

      if (typeEntries.length === 0) return;

      let currentPeriodStart = typeEntries[0].entry_date;
      let currentPeriodEnd = typeEntries[0].entry_date;
      let dayCount = 1;

      for (let i = 1; i < typeEntries.length; i++) {
        const prevDate = new Date(typeEntries[i - 1].entry_date);
        const currDate = new Date(typeEntries[i].entry_date);
        const dayDiff = Math.floor((currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));

        if (dayDiff === 1) {
          currentPeriodEnd = typeEntries[i].entry_date;
          dayCount++;
        } else {
          periods.push({
            type,
            startDate: currentPeriodStart,
            endDate: currentPeriodEnd,
            days: dayCount
          });
          currentPeriodStart = typeEntries[i].entry_date;
          currentPeriodEnd = typeEntries[i].entry_date;
          dayCount = 1;
        }
      }

      periods.push({
        type,
        startDate: currentPeriodStart,
        endDate: currentPeriodEnd,
        days: dayCount
      });
    });

    return periods.sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  async function loadReportData() {
    setLoading(true);
    try {
      const allReportData: EmployeeReportData[] = [];

      for (const employee of employees) {
        const { data: entries, error: entriesError } = await supabase
          .from('time_entries')
          .select('*')
          .eq('employee_id', employee.id)
          .gte('entry_date', `${selectedYear}-01-01`)
          .lte('entry_date', `${selectedYear}-12-31`)
          .order('entry_date');

        if (entriesError) throw entriesError;

        const absencePeriods = calculateAbsencePeriods(entries || []);

        const { data: onCallData, error: onCallError } = await supabase
          .from('on_call_duties')
          .select('*')
          .eq('employee_id', employee.id)
          .gte('date', `${selectedYear}-01-01`)
          .lte('date', `${selectedYear}-12-31`)
          .order('date');

        if (onCallError) throw onCallError;

        const monthSummaries: MonthSummary[] = [];

        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();

        const monthsToProcess = selectedMonth === 'ytd'
          ? Array.from({ length: selectedYear === currentYear ? currentMonth : 12 }, (_, i) => i + 1)
          : [selectedMonth as number];

        for (const month of monthsToProcess) {
          const monthEntries = (entries || []).filter(e => {
            const entryMonth = parseInt(e.entry_date.split('-')[1]);
            return entryMonth === month;
          });

          const monthOnCallDuties = (onCallData || []).filter(d => {
            const dutyMonth = parseInt(d.date.split('-')[1]);
            return dutyMonth === month;
          });

          const daysInMonth = new Date(selectedYear, month, 0).getDate();
          const dayCalculations: DayCalculation[] = [];

          for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${selectedYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const entry = monthEntries.find((e) => e.entry_date === dateStr);
            const dayOnCallDuties = monthOnCallDuties.filter((d) => d.date === dateStr);

            const dayCalc = calculateDayData(dateStr, entry || null, employee.daily_target_hours);

            if (dayOnCallDuties.length > 0) {
              dayCalc.onCallDuties = dayOnCallDuties.map(duty => {
                const startParts = duty.start_time.split(':');
                const endParts = duty.end_time.split(':');
                const startHours = parseInt(startParts[0]) + parseInt(startParts[1]) / 60;
                const endHours = parseInt(endParts[0]) + parseInt(endParts[1]) / 60;
                const hours = endHours > startHours ? endHours - startHours : (24 - startHours) + endHours;

                return {
                  id: duty.id,
                  start_time: duty.start_time,
                  end_time: duty.end_time,
                  hours
                };
              });
              dayCalc.totalOnCallHours = dayCalc.onCallDuties.reduce((sum, d) => sum + d.hours, 0);
            } else {
              dayCalc.totalOnCallHours = 0;
            }

            dayCalculations.push(dayCalc);
          }

          const previousMonthBalance = selectedMonth === 'ytd' && month > 1
            ? monthSummaries[month - 2].totalBalance
            : selectedMonth !== 'ytd' && selectedMonth > 1
            ? 0
            : 0;

          monthSummaries.push(
            calculateMonthSummary(
              selectedYear,
              month,
              monthEntries,
              employee.daily_target_hours,
              dayCalculations,
              employee.hours_carryover,
              previousMonthBalance
            )
          );
        }

        allReportData.push({
          employee,
          monthSummaries,
          absencePeriods
        });
      }

      setReportData(allReportData);
    } catch (error) {
      console.error('Error loading report data:', error);
    } finally {
      setLoading(false);
    }
  }

  function exportToCSV() {
    const headers = [
      'Name',
      'Monat',
      'Übernahme Urlaub Vorjahr',
      'Urlaubsanspruch aktuell',
      'Gesamturlaubsanspruch',
      'Bereitschaft (h)',
      'Mehrleistung (h)',
      'ÜZ 50% (h)',
      'ÜZ 100% (h)',
      'Urlaub verbraucht (Tage)',
      'Krankenstand (Tage)',
      'Pflegefreistellung (Tage)',
      'Arbeitstage',
      'Feiertage',
      'Homeoffice (Tage)'
    ];

    const rows: string[][] = [];

    reportData.forEach(({ employee, monthSummaries }) => {
      const totalVacationEntitlement = employee.vacation_days_current_year + employee.vacation_days_carryover;

      monthSummaries.forEach((summary) => {
        rows.push([
          employee.full_name,
          MONTH_NAMES[summary.month - 1],
          employee.vacation_days_carryover.toString(),
          employee.vacation_days_current_year.toString(),
          totalVacationEntitlement.toString(),
          summary.totalOnCallHours.toFixed(2),
          summary.totalMehrleistung.toFixed(2),
          summary.totalOvertime50.toFixed(2),
          summary.totalOvertime100.toFixed(2),
          summary.vacationDaysTaken.toString(),
          summary.sickDays.toString(),
          summary.careLeaveDays.toString(),
          summary.workDays.toString(),
          summary.holidays.toString(),
          summary.homeofficeDays.toString()
        ]);
      });
    });

    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    const lastMonth = selectedYear === currentYear ? currentMonth : 12;

    const reportTitle = selectedMonth === 'ytd'
      ? `Mitarbeiter-Report ${selectedYear} (Jänner - ${MONTH_NAMES[lastMonth - 1]})`
      : `Mitarbeiter-Report ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;

    const csvContent = [
      reportTitle,
      '',
      headers.join(','),
      ...rows.map(row => row.map(cell => {
        if (cell.includes(',') || cell.includes('"')) {
          return `"${cell.replace(/"/g, '""')}"`;
        }
        return cell;
      }).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const fileName = selectedMonth === 'ytd'
      ? `Mitarbeiter_Report_${selectedYear}_Jaenner-${MONTH_NAMES[lastMonth - 1]}.csv`
      : `Mitarbeiter_Report_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}.csv`;
    link.download = fileName;
    link.click();
  }

  if (loading) {
    return <div className="text-center py-8 text-gray-600">Lädt...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold text-gray-900">Mitarbeiter-Report</h2>
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-gray-600" />
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {[...Array(5)].map((_, i) => {
                const year = new Date().getFullYear() - 2 + i;
                return <option key={year} value={year}>{year}</option>;
              })}
            </select>
          </div>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value === 'ytd' ? 'ytd' : parseInt(e.target.value))}
            className="border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="ytd">Jahresanfang - aktueller Monat</option>
            {MONTH_NAMES.map((month, index) => (
              <option key={index} value={index + 1}>{month}</option>
            ))}
          </select>
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            CSV Export
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {reportData.map(({ employee, monthSummaries, absencePeriods }) => {
          const totalVacationEntitlement = employee.vacation_days_current_year + employee.vacation_days_carryover;

          return (
            <div key={employee.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">{employee.full_name}</h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-900">Monat</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-900">Übern. Urlaub VJ</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-900">Urlaub aktuell</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-900">Gesamt Urlaub</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-orange-700">Bereitschaft (h)</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-teal-700">Mehrleistung (h)</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-blue-700">ÜZ 50% (h)</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-rose-700">ÜZ 100% (h)</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-amber-700">Urlaub (Tage)</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-red-700">Krank (Tage)</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-purple-700">Pflege (Tage)</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-900">Arbeitstage</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-900">Feiertage</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-indigo-700">Homeoffice (Tage)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {monthSummaries.map((summary) => (
                      <tr key={`${employee.id}-${summary.month}`} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-sm text-gray-700">{MONTH_NAMES[summary.month - 1]}</td>
                        <td className="px-4 py-2 text-sm text-right text-gray-900">{employee.vacation_days_carryover}</td>
                        <td className="px-4 py-2 text-sm text-right text-gray-900">{employee.vacation_days_current_year}</td>
                        <td className="px-4 py-2 text-sm text-right font-medium text-gray-900">{totalVacationEntitlement}</td>
                        <td className="px-4 py-2 text-sm text-right text-orange-600">{summary.totalOnCallHours.toFixed(2)}</td>
                        <td className="px-4 py-2 text-sm text-right text-teal-600">{summary.totalMehrleistung.toFixed(2)}</td>
                        <td className="px-4 py-2 text-sm text-right text-blue-600">{summary.totalOvertime50.toFixed(2)}</td>
                        <td className="px-4 py-2 text-sm text-right text-rose-600">{summary.totalOvertime100.toFixed(2)}</td>
                        <td className="px-4 py-2 text-sm text-right text-amber-600">{summary.vacationDaysTaken}</td>
                        <td className="px-4 py-2 text-sm text-right text-red-600">{summary.sickDays}</td>
                        <td className="px-4 py-2 text-sm text-right text-purple-600">{summary.careLeaveDays}</td>
                        <td className="px-4 py-2 text-sm text-right text-gray-900">{summary.workDays}</td>
                        <td className="px-4 py-2 text-sm text-right text-gray-900">{summary.holidays}</td>
                        <td className="px-4 py-2 text-sm text-right text-indigo-600">{summary.homeofficeDays}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {absencePeriods.length > 0 && (
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
                  <h4 className="text-sm font-semibold text-gray-900 mb-3">Abwesenheitszeiträume</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {absencePeriods.map((period, idx) => {
                      const formatDate = (dateStr: string) => {
                        const date = new Date(dateStr + 'T12:00:00');
                        return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;
                      };

                      const label = period.type === 'vacation' ? 'Urlaub' : period.type === 'sick' ? 'Krankenstand' : 'Pflegefreistellung';
                      const colorClass = period.type === 'vacation' ? 'bg-amber-50 border-amber-200 text-amber-800' :
                                        period.type === 'sick' ? 'bg-red-50 border-red-200 text-red-800' :
                                        'bg-purple-50 border-purple-200 text-purple-800';

                      return (
                        <div key={idx} className={`border rounded-lg p-3 ${colorClass}`}>
                          <div className="text-xs font-semibold mb-1">{label}</div>
                          <div className="text-xs">
                            {period.startDate === period.endDate ? (
                              <span>{formatDate(period.startDate)} (1 Tag)</span>
                            ) : (
                              <span>{formatDate(period.startDate)} - {formatDate(period.endDate)} ({period.days} Tage)</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
