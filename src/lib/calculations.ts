import { TimeEntry, DayCalculation, MonthSummary } from './types';
import { isAustrianHoliday } from './austrianHolidays';

export function parseTime(timeStr: string | null): number {
  if (!timeStr) return 0;
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours + minutes / 60;
}

export function formatDecimalHours(hours: number): string {
  return hours.toFixed(2);
}

export function calculateDayData(
  date: string,
  entry: TimeEntry | null,
  targetHours: number
): DayCalculation {
  const dateObj = new Date(date + 'T12:00:00');
  const dayOfWeek = dateObj.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const holiday = isAustrianHoliday(date);
  const isHoliday = holiday.isHoliday;

  const status = entry?.status || 'work';
  const timeFrom = entry?.time_from || null;
  const timeTo = entry?.time_to || null;
  const breakHours = entry?.break_hours || 0;

  let grossHours = 0;
  let netHours = 0;
  let actualTargetHours = targetHours;
  let actualHours = 0;
  let mehrleistung = 0;
  let overtime50 = 0;
  let overtime100 = 0;

  const weeklyFullTime = 7.7;

  if (isWeekend || isHoliday) {
    actualTargetHours = 0;
  }

  if (status === 'sick' || status === 'vacation' || status === 'care_leave') {
    actualTargetHours = 0;
    actualHours = 0;
  } else if (timeFrom && timeTo) {
    const fromHours = parseTime(timeFrom);
    const toHours = parseTime(timeTo);

    grossHours = toHours >= fromHours ? toHours - fromHours : (24 - fromHours) + toHours;
    netHours = Math.max(0, grossHours - breakHours);
    actualHours = netHours;

    if (isWeekend || isHoliday) {
      overtime100 = netHours;
    } else {
      const extraHours = Math.max(0, netHours - actualTargetHours);

      let nightHours = 0;
      const totalHoursToCount = grossHours;

      for (let i = 0; i < totalHoursToCount * 60; i++) {
        const minuteInHours = i / 60;
        const effectiveHour = (fromHours + minuteInHours) % 24;

        if (effectiveHour >= 20 || effectiveHour < 6) {
          nightHours += 1/60;
        }
      }

      nightHours = Math.max(0, nightHours - breakHours);

      if (targetHours < weeklyFullTime) {
        const mehrleistungThreshold = weeklyFullTime;
        const hoursUpToFullTime = Math.min(netHours, mehrleistungThreshold);
        mehrleistung = Math.max(0, hoursUpToFullTime - actualTargetHours);

        const remainingExtraHours = Math.max(0, netHours - mehrleistungThreshold);

        if (nightHours > 0) {
          overtime100 = Math.min(remainingExtraHours, nightHours);
          overtime50 = Math.max(0, remainingExtraHours - overtime100);
        } else {
          overtime50 = remainingExtraHours;
          overtime100 = 0;
        }
      } else {
        if (nightHours > 0) {
          overtime100 = Math.min(extraHours, nightHours);
          overtime50 = Math.max(0, extraHours - overtime100);
        } else {
          overtime50 = extraHours;
          overtime100 = 0;
        }
      }
    }
  }

  const balance = actualHours - actualTargetHours;

  return {
    date,
    dayOfWeek,
    isWeekend,
    isHoliday,
    holidayName: holiday.name,
    timeFrom,
    timeTo,
    breakHours,
    status,
    grossHours,
    netHours,
    targetHours: actualTargetHours,
    actualHours,
    mehrleistung,
    overtime50,
    overtime100,
    balance,
  };
}

export function calculateMonthSummary(
  year: number,
  month: number,
  entries: TimeEntry[],
  targetHours: number,
  dayCalculations?: DayCalculation[],
  hoursCarryover?: number,
  previousMonthBalance?: number
): MonthSummary {
  let calculations: DayCalculation[];

  if (dayCalculations) {
    calculations = dayCalculations;
  } else {
    const daysInMonth = new Date(year, month, 0).getDate();
    calculations = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const entry = entries.find((e) => e.entry_date === dateStr);
      calculations.push(calculateDayData(dateStr, entry || null, targetHours));
    }
  }

  const summary: MonthSummary = {
    month,
    year,
    totalGrossHours: 0,
    totalNetHours: 0,
    totalTargetHours: 0,
    totalActualHours: 0,
    totalMehrleistung: 0,
    totalOvertime50: 0,
    totalOvertime100: 0,
    totalBalance: 0,
    vacationDaysTaken: 0,
    sickDays: 0,
    careLeaveDays: 0,
    homeofficeDays: 0,
    workDays: 0,
    holidays: 0,
    totalOnCallHours: 0,
  };

  calculations.forEach((day) => {
    summary.totalGrossHours += day.grossHours;
    summary.totalNetHours += day.netHours;
    summary.totalTargetHours += day.targetHours;
    summary.totalActualHours += day.actualHours;
    summary.totalMehrleistung += day.mehrleistung;
    summary.totalOvertime50 += day.overtime50;
    summary.totalOvertime100 += day.overtime100;
    summary.totalOnCallHours += day.totalOnCallHours || 0;

    if (day.status === 'vacation') summary.vacationDaysTaken += 1;
    if (day.status === 'sick') summary.sickDays += 1;
    if (day.status === 'care_leave') summary.careLeaveDays += 1;
    if (day.status === 'homeoffice') summary.homeofficeDays += 1;
    if (day.status === 'work' && (day.timeFrom || day.timeTo)) summary.workDays += 1;
    if (day.isHoliday) summary.holidays += 1;
  });

  summary.totalBalance = summary.totalActualHours - summary.totalTargetHours;

  if (month === 1 && hoursCarryover !== undefined) {
    summary.totalBalance += hoursCarryover;
  } else if (month > 1 && previousMonthBalance !== undefined) {
    summary.totalBalance += previousMonthBalance;
  }

  return summary;
}

export function calculateAutomaticBreak(timeFrom: string, timeTo: string, isWeekendOrHoliday: boolean): number {
  if (isWeekendOrHoliday) return 0;

  const fromHours = parseTime(timeFrom);
  const toHours = parseTime(timeTo);
  const grossHours = toHours >= fromHours ? toHours - fromHours : (24 - fromHours) + toHours;

  return grossHours > 6 ? 0.5 : 0;
}

