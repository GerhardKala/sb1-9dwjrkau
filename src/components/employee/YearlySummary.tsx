import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Employee, TimeEntry, MonthSummary, OnCallDuty, DayCalculation } from '../../lib/types';
import { calculateMonthSummary, calculateDayData } from '../../lib/calculations';
import { Download, TrendingUp, TrendingDown, Calendar, Clock } from 'lucide-react';

interface YearlySummaryProps {
  employee: Employee;
  year: number;
}

const MONTH_NAMES = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
];

export default function YearlySummary({ employee, year }: YearlySummaryProps) {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [onCallDuties, setOnCallDuties] = useState<OnCallDuty[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthSummaries, setMonthSummaries] = useState<MonthSummary[]>([]);

  useEffect(() => {
    loadYearData();
  }, [employee.id, year]);

  async function loadYearData() {
    try {
      const { data, error } = await supabase
        .from('time_entries')
        .select('*')
        .eq('employee_id', employee.id)
        .gte('entry_date', `${year}-01-01`)
        .lte('entry_date', `${year}-12-31`)
        .order('entry_date');

      if (error) throw error;
      setEntries(data || []);

      const { data: onCallData, error: onCallError } = await supabase
        .from('on_call_duties')
        .select('*')
        .eq('employee_id', employee.id)
        .gte('date', `${year}-01-01`)
        .lte('date', `${year}-12-31`)
        .order('date');

      if (onCallError) throw onCallError;
      setOnCallDuties(onCallData || []);

      const summaries: MonthSummary[] = [];
      for (let month = 1; month <= 12; month++) {
        const monthEntries = (data || []).filter(e => {
          const entryMonth = parseInt(e.entry_date.split('-')[1]);
          return entryMonth === month;
        });

        const monthOnCallDuties = (onCallData || []).filter(d => {
          const dutyMonth = parseInt(d.date.split('-')[1]);
          return dutyMonth === month;
        });

        const daysInMonth = new Date(year, month, 0).getDate();
        const dayCalculations: DayCalculation[] = [];

        for (let day = 1; day <= daysInMonth; day++) {
          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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

        const previousMonthBalance = month > 1 ? summaries[month - 2].totalBalance : 0;
        summaries.push(calculateMonthSummary(year, month, monthEntries, employee.daily_target_hours, dayCalculations, employee.hours_carryover, previousMonthBalance));
      }
      setMonthSummaries(summaries);
    } catch (error) {
      console.error('Error loading year data:', error);
    } finally {
      setLoading(false);
    }
  }

  function exportYearToCSV() {
    const headers = [
      'Monat',
      'Brutto (h)',
      'Netto (h)',
      'Soll (h)',
      'Ist (h)',
      'Mehrleistung (h)',
      'ÜZ 50% (h)',
      'ÜZ 100% (h)',
      'Saldo (h)',
      'Urlaubstage',
      'Krankheitstage',
      'Arbeitstage'
    ];

    const rows = monthSummaries.map((summary, index) => [
      MONTH_NAMES[index],
      summary.totalGrossHours.toFixed(2),
      summary.totalNetHours.toFixed(2),
      summary.totalTargetHours.toFixed(2),
      summary.totalActualHours.toFixed(2),
      summary.totalMehrleistung.toFixed(2),
      summary.totalOvertime50.toFixed(2),
      summary.totalOvertime100.toFixed(2),
      summary.totalBalance.toFixed(2),
      summary.vacationDaysTaken,
      summary.sickDays,
      summary.workDays
    ]);

    const yearTotals = monthSummaries.reduce((acc, summary) => ({
      grossHours: acc.grossHours + summary.totalGrossHours,
      netHours: acc.netHours + summary.totalNetHours,
      targetHours: acc.targetHours + summary.totalTargetHours,
      actualHours: acc.actualHours + summary.totalActualHours,
      mehrleistung: acc.mehrleistung + summary.totalMehrleistung,
      overtime50: acc.overtime50 + summary.totalOvertime50,
      overtime100: acc.overtime100 + summary.totalOvertime100,
      balance: acc.balance + summary.totalBalance,
      vacationDays: acc.vacationDays + summary.vacationDaysTaken,
      sickDays: acc.sickDays + summary.sickDays,
      workDays: acc.workDays + summary.workDays,
      onCallHours: acc.onCallHours + summary.totalOnCallHours
    }), {
      grossHours: 0, netHours: 0, targetHours: 0, actualHours: 0,
      mehrleistung: 0, overtime50: 0, overtime100: 0, balance: 0,
      vacationDays: 0, sickDays: 0, workDays: 0, onCallHours: 0
    });

    const totalsRow = [
      'GESAMT',
      yearTotals.grossHours.toFixed(2),
      yearTotals.netHours.toFixed(2),
      yearTotals.targetHours.toFixed(2),
      yearTotals.actualHours.toFixed(2),
      yearTotals.mehrleistung.toFixed(2),
      yearTotals.overtime50.toFixed(2),
      yearTotals.overtime100.toFixed(2),
      yearTotals.balance.toFixed(2),
      yearTotals.vacationDays,
      yearTotals.sickDays,
      yearTotals.workDays
    ];

    const csvContent = [
      `${employee.full_name} - Jahresübersicht ${year}`,
      '',
      headers.join(','),
      ...rows.map(row => row.join(',')),
      '',
      totalsRow.join(',')
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${employee.full_name}_Jahresübersicht_${year}.csv`;
    link.click();
  }

  if (loading) {
    return <div className="text-center py-8 text-gray-600">Lädt...</div>;
  }

  const yearTotals = monthSummaries.reduce((acc, summary) => ({
    grossHours: acc.grossHours + summary.totalGrossHours,
    netHours: acc.netHours + summary.totalNetHours,
    targetHours: acc.targetHours + summary.totalTargetHours,
    actualHours: acc.actualHours + summary.totalActualHours,
    mehrleistung: acc.mehrleistung + summary.totalMehrleistung,
    overtime50: acc.overtime50 + summary.totalOvertime50,
    overtime100: acc.overtime100 + summary.totalOvertime100,
    balance: acc.balance + summary.totalBalance,
    vacationDays: acc.vacationDays + summary.vacationDaysTaken,
    sickDays: acc.sickDays + summary.sickDays,
    workDays: acc.workDays + summary.workDays,
    onCallHours: acc.onCallHours + summary.totalOnCallHours
  }), {
    grossHours: 0, netHours: 0, targetHours: 0, actualHours: 0,
    mehrleistung: 0, overtime50: 0, overtime100: 0, balance: 0,
    vacationDays: 0, sickDays: 0, workDays: 0, onCallHours: 0
  });

  const totalBalance = yearTotals.balance + employee.hours_carryover;
  const totalVacationEntitlement = employee.vacation_days_current_year + employee.vacation_days_carryover;
  const vacationRemaining = totalVacationEntitlement - yearTotals.vacationDays;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900">Jahresresümee {year}</h2>
        <button
          onClick={exportYearToCSV}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
        >
          <Download className="w-4 h-4" />
          Jahres-CSV Export
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white p-6 rounded-xl shadow-lg">
          <div className="flex items-center gap-3 mb-2">
            <Clock className="w-8 h-8" />
            <div className="text-sm opacity-90">Netto-Stunden</div>
          </div>
          <div className="text-3xl font-bold">{yearTotals.netHours.toFixed(2)}h</div>
          <div className="text-sm opacity-75 mt-1">Soll: {yearTotals.targetHours.toFixed(2)}h</div>
        </div>

        <div className={`bg-gradient-to-br ${totalBalance >= 0 ? 'from-green-500 to-green-600' : 'from-red-500 to-red-600'} text-white p-6 rounded-xl shadow-lg`}>
          <div className="flex items-center gap-3 mb-2">
            {totalBalance >= 0 ? <TrendingUp className="w-8 h-8" /> : <TrendingDown className="w-8 h-8" />}
            <div className="text-sm opacity-90">Gesamtsaldo</div>
          </div>
          <div className="text-3xl font-bold">
            {totalBalance >= 0 ? '+' : ''}{totalBalance.toFixed(2)}h
          </div>
          <div className="text-sm opacity-75 mt-1">
            Übertrag: {employee.hours_carryover >= 0 ? '+' : ''}{employee.hours_carryover.toFixed(2)}h
          </div>
        </div>

        <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white p-6 rounded-xl shadow-lg">
          <div className="flex items-center gap-3 mb-2">
            <Calendar className="w-8 h-8" />
            <div className="text-sm opacity-90">Resturlaub</div>
          </div>
          <div className="text-3xl font-bold">{vacationRemaining.toFixed(1)} Tage</div>
          <div className="text-sm opacity-75 mt-1">Verbraucht: {yearTotals.vacationDays} Tage</div>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white p-6 rounded-xl shadow-lg">
          <div className="flex items-center gap-3 mb-2">
            <TrendingUp className="w-8 h-8" />
            <div className="text-sm opacity-90">Überstunden</div>
          </div>
          <div className="text-3xl font-bold">
            {(yearTotals.overtime50 + yearTotals.overtime100).toFixed(2)}h
          </div>
          <div className="text-sm opacity-75 mt-1">
            50%: {yearTotals.overtime50.toFixed(2)}h | 100%: {yearTotals.overtime100.toFixed(2)}h
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 w-32">Monat</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-24">Netto (h)</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-24">Soll (h)</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-24">Saldo (h)</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-teal-700 w-24">ML (h)</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-24">ÜZ 50%</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-24">ÜZ 100%</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-28">Bereitschaft</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-24">Urlaub</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-24">Krank</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 w-28">Arbeitstage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {monthSummaries.map((summary, index) => (
                <tr key={index} className="hover:bg-gray-50">
                  <td className="px-6 py-3 text-sm font-medium text-gray-900 w-32">{MONTH_NAMES[index]}</td>
                  <td className="px-6 py-3 text-sm text-right text-gray-900 w-24">{summary.totalNetHours.toFixed(2)}</td>
                  <td className="px-6 py-3 text-sm text-right text-gray-600 w-24">{summary.totalTargetHours.toFixed(2)}</td>
                  <td className={`px-6 py-3 text-sm text-right font-medium w-24 ${
                    summary.totalBalance >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {summary.totalBalance >= 0 ? '+' : ''}{summary.totalBalance.toFixed(2)}
                  </td>
                  <td className="px-6 py-3 text-sm text-right text-teal-600 w-24">{summary.totalMehrleistung.toFixed(2)}</td>
                  <td className="px-6 py-3 text-sm text-right text-blue-600 w-24">{summary.totalOvertime50.toFixed(2)}</td>
                  <td className="px-6 py-3 text-sm text-right text-rose-600 w-24">{summary.totalOvertime100.toFixed(2)}</td>
                  <td className="px-6 py-3 text-sm text-right text-orange-600 w-28">{summary.totalOnCallHours.toFixed(2)}</td>
                  <td className="px-6 py-3 text-sm text-right text-amber-600 w-24">{summary.vacationDaysTaken}</td>
                  <td className="px-6 py-3 text-sm text-right text-red-600 w-24">{summary.sickDays}</td>
                  <td className="px-6 py-3 text-sm text-right text-gray-900 w-28">{summary.workDays}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50 border-t-2 border-gray-300">
              <tr className="font-bold">
                <td className="px-6 py-4 text-sm text-gray-900 w-32">GESAMT</td>
                <td className="px-6 py-4 text-sm text-right text-gray-900 w-24">{yearTotals.netHours.toFixed(2)}</td>
                <td className="px-6 py-4 text-sm text-right text-gray-900 w-24">{yearTotals.targetHours.toFixed(2)}</td>
                <td className={`px-6 py-4 text-sm text-right w-24 ${
                  yearTotals.balance >= 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {yearTotals.balance >= 0 ? '+' : ''}{yearTotals.balance.toFixed(2)}
                </td>
                <td className="px-6 py-4 text-sm text-right text-teal-600 w-24">{yearTotals.mehrleistung.toFixed(2)}</td>
                <td className="px-6 py-4 text-sm text-right text-blue-600 w-24">{yearTotals.overtime50.toFixed(2)}</td>
                <td className="px-6 py-4 text-sm text-right text-rose-600 w-24">{yearTotals.overtime100.toFixed(2)}</td>
                <td className="px-6 py-4 text-sm text-right text-orange-600 w-28">{yearTotals.onCallHours.toFixed(2)}</td>
                <td className="px-6 py-4 text-sm text-right text-amber-600 w-24">{yearTotals.vacationDays}</td>
                <td className="px-6 py-4 text-sm text-right text-red-600 w-24">{yearTotals.sickDays}</td>
                <td className="px-6 py-4 text-sm text-right text-gray-900 w-28">{yearTotals.workDays}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
