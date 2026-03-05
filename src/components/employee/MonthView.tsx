import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Employee, TimeEntry, DayCalculation, OnCallDuty } from '../../lib/types';
import { calculateDayData, calculateMonthSummary, calculateVacationRemaining } from '../../lib/calculations';
import { Download, Lock, Unlock } from 'lucide-react';
import TimeEntryForm from './TimeEntryForm';
import { useAuth } from '../../context/AuthContext';

interface MonthViewProps {
  employee: Employee;
  year: number;
  month: number;
  monthName: string;
}

export default function MonthView({ employee, year, month, monthName }: MonthViewProps) {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [onCallDuties, setOnCallDuties] = useState<OnCallDuty[]>([]);
  const [loading, setLoading] = useState(true);
  const [dayCalculations, setDayCalculations] = useState<DayCalculation[]>([]);
  const [monthClosure, setMonthClosure] = useState<any>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [previousMonthBalance, setPreviousMonthBalance] = useState<number>(0);
  const [previousMonthsVacationDays, setPreviousMonthsVacationDays] = useState<number>(0);
  const { user } = useAuth();

  useEffect(() => {
    loadEntries();
    loadMonthClosure();
    loadPreviousMonthBalance();
    loadPreviousMonthsVacationDays();
  }, [employee.id, year, month]);

  useEffect(() => {
    calculateDays();
  }, [entries, onCallDuties, year, month]);

  async function loadEntries() {
    try {
      const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
      const endDate = `${year}-${String(month).padStart(2, '0')}-${new Date(year, month, 0).getDate()}`;

      const { data, error } = await supabase
        .from('time_entries')
        .select('*')
        .eq('employee_id', employee.id)
        .gte('entry_date', startDate)
        .lte('entry_date', endDate)
        .order('entry_date');

      if (error) throw error;
      setEntries(data || []);

      const { data: onCallData, error: onCallError } = await supabase
        .from('on_call_duties')
        .select('*')
        .eq('employee_id', employee.id)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date');

      if (onCallError) throw onCallError;
      setOnCallDuties(onCallData || []);
    } catch (error) {
      console.error('Error loading entries:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadMonthClosure() {
    try {
      const { data, error } = await supabase
        .from('month_closures')
        .select('*')
        .eq('employee_id', employee.id)
        .eq('year', year)
        .eq('month', month)
        .maybeSingle();

      if (error) throw error;
      setMonthClosure(data);
    } catch (error) {
      console.error('Error loading month closure:', error);
    }
  }

  async function loadPreviousMonthBalance() {
    if (month === 1) {
      setPreviousMonthBalance(0);
      return;
    }

    try {
      const prevMonth = month - 1;
      const prevYear = year;

      const startDate = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`;
      const endDate = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${new Date(prevYear, prevMonth, 0).getDate()}`;

      const { data, error } = await supabase
        .from('time_entries')
        .select('*')
        .eq('employee_id', employee.id)
        .gte('entry_date', startDate)
        .lte('entry_date', endDate);

      if (error) throw error;

      const { data: onCallData, error: onCallError } = await supabase
        .from('on_call_duties')
        .select('*')
        .eq('employee_id', employee.id)
        .gte('date', startDate)
        .lte('date', endDate);

      if (onCallError) throw onCallError;

      const prevDayCalculations: DayCalculation[] = [];
      const daysInMonth = new Date(prevYear, prevMonth, 0).getDate();

      for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const entry = data?.find((e) => e.entry_date === dateStr);
        const dayCalc = calculateDayData(dateStr, entry || null, employee.daily_target_hours);

        const dayOnCallDuties = onCallData?.filter(d => d.date === dateStr) || [];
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

        prevDayCalculations.push(dayCalc);
      }

      const prevSummary = calculateMonthSummary(prevYear, prevMonth, data || [], employee.daily_target_hours, prevDayCalculations, employee.hours_carryover);
      setPreviousMonthBalance(prevSummary.totalBalance);
    } catch (error) {
      console.error('Error loading previous month balance:', error);
      setPreviousMonthBalance(0);
    }
  }

  async function loadPreviousMonthsVacationDays() {
    if (month === 1) {
      setPreviousMonthsVacationDays(0);
      return;
    }

    try {
      const startDate = `${year}-01-01`;
      const endDate = `${year}-${String(month - 1).padStart(2, '0')}-${new Date(year, month - 1, 0).getDate()}`;

      const { data, error } = await supabase
        .from('time_entries')
        .select('*')
        .eq('employee_id', employee.id)
        .eq('status', 'vacation')
        .gte('entry_date', startDate)
        .lte('entry_date', endDate);

      if (error) throw error;
      setPreviousMonthsVacationDays(data?.length || 0);
    } catch (error) {
      console.error('Error loading previous months vacation days:', error);
      setPreviousMonthsVacationDays(0);
    }
  }

  async function closeMonth() {
    if (!confirm('Möchten Sie die Zeiterfassung für diesen Monat wirklich abschließen? Nach dem Abschluss können Sie keine Änderungen mehr vornehmen.')) {
      return;
    }

    setIsClosing(true);
    try {
      const { error } = await supabase
        .from('month_closures')
        .insert({
          employee_id: employee.id,
          year,
          month,
          closed_by: user?.id,
          is_locked: true
        });

      if (error) throw error;
      await loadMonthClosure();
      alert('Monat erfolgreich abgeschlossen!');
    } catch (error: any) {
      console.error('Error closing month:', error);
      alert(`Fehler beim Abschließen: ${error.message}`);
    } finally {
      setIsClosing(false);
    }
  }

  async function unlockMonth() {
    if (!confirm('Möchten Sie die Sperre für diesen Monat wirklich aufheben?')) {
      return;
    }

    setIsClosing(true);
    try {
      const { error } = await supabase
        .from('month_closures')
        .update({
          is_locked: false,
          unlocked_at: new Date().toISOString(),
          unlocked_by: user?.id
        })
        .eq('id', monthClosure.id);

      if (error) throw error;
      await loadMonthClosure();
      alert('Sperre erfolgreich aufgehoben!');
    } catch (error: any) {
      console.error('Error unlocking month:', error);
      alert(`Fehler beim Entsperren: ${error.message}`);
    } finally {
      setIsClosing(false);
    }
  }

  function calculateDays() {
    const daysInMonth = new Date(year, month, 0).getDate();
    const calculations: DayCalculation[] = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const entry = entries.find((e) => e.entry_date === dateStr);
      const dayOnCallDuties = onCallDuties.filter((d) => d.date === dateStr);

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

      calculations.push(dayCalc);
    }

    setDayCalculations(calculations);
  }

  function exportToCSV() {
    const summary = calculateMonthSummary(year, month, entries, employee.daily_target_hours, dayCalculations, employee.hours_carryover, previousMonthBalance);

    const headers = [
      'Datum',
      'Tag',
      'Von',
      'Bis',
      'Pause (h)',
      'Status',
      'Brutto (h)',
      'Netto (h)',
      'Bereitschaft (h)',
      'Soll (h)',
      'Ist (h)',
      'Mehrleistung (h)',
      'ÜZ 50%',
      'ÜZ 100%',
      'Saldo (h)'
    ];

    const rows = dayCalculations.map(day => [
      day.date,
      ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][day.dayOfWeek],
      day.timeFrom || '-',
      day.timeTo || '-',
      day.breakHours.toFixed(2),
      day.status === 'work' ? 'Arbeit' :
        day.status === 'vacation' ? 'Urlaub' :
        day.status === 'sick' ? 'Krank' :
        day.status === 'homeoffice' ? 'Homeoffice' : 'Pflegefreistellung',
      day.grossHours.toFixed(2),
      day.netHours.toFixed(2),
      day.totalOnCallHours.toFixed(2),
      day.targetHours.toFixed(2),
      day.actualHours.toFixed(2),
      day.mehrleistung.toFixed(2),
      day.overtime50.toFixed(2),
      day.overtime100.toFixed(2),
      day.balance.toFixed(2)
    ]);

    const summaryRow = [
      'SUMME',
      '',
      '',
      '',
      '',
      '',
      summary.totalGrossHours.toFixed(2),
      summary.totalNetHours.toFixed(2),
      summary.totalOnCallHours.toFixed(2),
      summary.totalTargetHours.toFixed(2),
      summary.totalActualHours.toFixed(2),
      summary.totalMehrleistung.toFixed(2),
      summary.totalOvertime50.toFixed(2),
      summary.totalOvertime100.toFixed(2),
      summary.totalBalance.toFixed(2)
    ];

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(',')),'',
      summaryRow.join(',')
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${employee.full_name}_${monthName}_${year}.csv`;
    link.click();
  }

  const summary = calculateMonthSummary(year, month, entries, employee.daily_target_hours, dayCalculations, employee.hours_carryover, previousMonthBalance);

  const totalVacationDaysUsed = previousMonthsVacationDays + summary.vacationDaysTaken;
  const totalVacationEntitlement = employee.vacation_days_current_year + employee.vacation_days_carryover;
  const vacationRemaining = totalVacationEntitlement - totalVacationDaysUsed;

  // Calculate work days, holidays, and homeoffice days
  const workDaysInMonth = dayCalculations.filter(day => !day.isWeekend && !day.isHoliday).length;
  const holidaysInMonth = dayCalculations.filter(day => day.isHoliday).length;
  const homeofficeDays = dayCalculations.filter(day => day.status === 'homeoffice').length;

  if (loading) {
    return <div className="text-center py-8 text-gray-600">Lädt...</div>;
  }

  const isLocked = monthClosure?.is_locked === true;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{monthName} {year}</h2>
          {isLocked && (
            <div className="flex items-center gap-2 mt-2 text-red-600">
              <Lock className="w-4 h-4" />
              <span className="text-sm font-semibold">Monat abgeschlossen - keine Änderungen möglich</span>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            CSV Export
          </button>
          {!isLocked ? (
            <button
              onClick={closeMonth}
              disabled={isClosing}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Lock className="w-4 h-4" />
              {isClosing ? 'Wird abgeschlossen...' : 'Monat abschließen'}
            </button>
          ) : employee.is_admin && (
            <button
              onClick={unlockMonth}
              disabled={isClosing}
              className="flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Unlock className="w-4 h-4" />
              {isClosing ? 'Wird entsperrt...' : 'Sperre aufheben'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Arbeitstage</div>
          <div className="text-2xl font-bold text-gray-900">{workDaysInMonth}</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Feiertage</div>
          <div className="text-2xl font-bold text-purple-600">{holidaysInMonth}</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Homeoffice</div>
          <div className="text-2xl font-bold text-indigo-600">{homeofficeDays} Tage</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Netto-Stunden</div>
          <div className="text-2xl font-bold text-gray-900">{summary.totalNetHours.toFixed(2)}h</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Soll-Stunden</div>
          <div className="text-2xl font-bold text-gray-900">{summary.totalTargetHours.toFixed(2)}h</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Saldo</div>
          <div className={`text-2xl font-bold ${summary.totalBalance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {summary.totalBalance >= 0 ? '+' : ''}{summary.totalBalance.toFixed(2)}h
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Mehrleistung</div>
          <div className="text-2xl font-bold text-teal-600">{summary.totalMehrleistung.toFixed(2)}h</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">ÜZ 50%</div>
          <div className="text-2xl font-bold text-blue-600">{summary.totalOvertime50.toFixed(2)}h</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">ÜZ 100%</div>
          <div className="text-2xl font-bold text-rose-600">{summary.totalOvertime100.toFixed(2)}h</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Bereitschaft</div>
          <div className="text-2xl font-bold text-orange-600">{summary.totalOnCallHours.toFixed(2)}h</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-sm text-gray-600">Resturlaub</div>
          <div className="text-2xl font-bold text-amber-600">{vacationRemaining.toFixed(1)} Tage</div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px]">
            <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-3 text-left text-xs font-semibold text-gray-900 w-28">Datum</th>
                <th className="px-2 py-3 text-left text-xs font-semibold text-gray-900 w-14">Tag</th>
                <th className="px-2 py-3 text-left text-xs font-semibold text-gray-900 w-20">Von</th>
                <th className="px-2 py-3 text-left text-xs font-semibold text-gray-900 w-20">Bis</th>
                <th className="px-2 py-3 text-center text-xs font-semibold text-gray-900 w-20">Pause</th>
                <th className="px-2 py-3 text-left text-xs font-semibold text-gray-900 w-32">Status</th>
                <th className="px-2 py-3 text-right text-xs font-semibold text-gray-900 w-20">Netto</th>
                <th className="px-2 py-3 text-right text-xs font-semibold text-gray-900 w-20">Soll</th>
                <th className="px-2 py-3 text-right text-xs font-semibold text-gray-900 w-20">Saldo</th>
                <th className="px-2 py-3 text-right text-xs font-semibold text-teal-700 w-20">ML</th>
                <th className="px-2 py-3 text-right text-xs font-semibold text-gray-900 w-20">ÜZ 50%</th>
                <th className="px-2 py-3 text-right text-xs font-semibold text-gray-900 w-20">ÜZ 100%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {dayCalculations.map((day) => {
                const entry = entries.find(e => e.entry_date === day.date);
                return (
                  <TimeEntryForm
                    key={day.date}
                    day={day}
                    entry={entry || null}
                    employeeId={employee.id}
                    onUpdate={loadEntries}
                    isLocked={isLocked}
                  />
                );
              })}
            </tbody>
            <tfoot className="bg-gray-50 border-t-2 border-gray-300 sticky bottom-0 z-10">
              <tr className="font-bold">
                <td colSpan={6} className="px-3 py-3 text-sm text-gray-900">SUMME</td>
                <td className="px-2 py-3 text-sm text-right text-gray-900">
                  <div>{summary.totalNetHours.toFixed(2)}h</div>
                  {summary.totalOnCallHours > 0 && (
                    <div className="text-xs text-orange-600 font-bold mt-1">
                      +{summary.totalOnCallHours.toFixed(2)}h Bereitschaft
                    </div>
                  )}
                </td>
                <td className="px-2 py-3 text-sm text-right text-gray-900">{summary.totalTargetHours.toFixed(2)}h</td>
                <td className={`px-2 py-3 text-sm text-right ${summary.totalBalance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {summary.totalBalance >= 0 ? '+' : ''}{summary.totalBalance.toFixed(2)}h
                </td>
                <td className="px-2 py-3 text-sm text-right text-teal-600">{summary.totalMehrleistung.toFixed(2)}h</td>
                <td className="px-2 py-3 text-sm text-right text-blue-600">{summary.totalOvertime50.toFixed(2)}h</td>
                <td className="px-2 py-3 text-sm text-right text-rose-600">{summary.totalOvertime100.toFixed(2)}h</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
