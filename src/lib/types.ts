export interface Employee {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  daily_target_hours: number;
  vacation_days_current_year: number;
  vacation_days_carryover: number;
  hours_carryover: number;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface TimeEntry {
  id: string;
  employee_id: string;
  entry_date: string;
  time_from: string | null;
  time_to: string | null;
  break_hours: number;
  status: 'work' | 'vacation' | 'sick' | 'homeoffice' | 'care_leave';
  document_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnCallDuty {
  id: string;
  employee_id: string;
  date: string;
  start_time: string;
  end_time: string;
  created_at: string;
  updated_at: string;
}

export interface DayCalculation {
  date: string;
  dayOfWeek: number;
  isWeekend: boolean;
  isHoliday: boolean;
  holidayName?: string;
  timeFrom: string | null;
  timeTo: string | null;
  breakHours: number;
  status: 'work' | 'vacation' | 'sick' | 'homeoffice' | 'care_leave';
  grossHours: number;
  netHours: number;
  targetHours: number;
  actualHours: number;
  mehrleistung: number;
  overtime50: number;
  overtime100: number;
  balance: number;
  onCallDuties?: Array<{
    id: string;
    start_time: string;
    end_time: string;
    hours: number;
  }>;
  totalOnCallHours: number;
}

export interface MonthSummary {
  month: number;
  year: number;
  totalGrossHours: number;
  totalNetHours: number;
  totalTargetHours: number;
  totalActualHours: number;
  totalMehrleistung: number;
  totalOvertime50: number;
  totalOvertime100: number;
  totalBalance: number;
  vacationDaysTaken: number;
  sickDays: number;
  careLeaveDays: number;
  homeofficeDays: number;
  workDays: number;
  holidays: number;
  totalOnCallHours: number;
}

export interface YearlySummary {
  year: number;
  totalGrossHours: number;
  totalNetHours: number;
  totalTargetHours: number;
  totalActualHours: number;
  totalMehrleistung: number;
  totalOvertime50: number;
  totalOvertime100: number;
  totalBalance: number;
  vacationDaysTaken: number;
  vacationDaysRemaining: number;
  sickDays: number;
  workDays: number;
  totalOnCallHours: number;
  monthSummaries: MonthSummary[];
}
