import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { LogOut, Calendar, Shield } from 'lucide-react';
import MonthView from './MonthView';
import YearlySummary from './YearlySummary';

const MONTHS = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
];

interface DashboardProps {
  onAdminView?: () => void;
  overrideEmployee?: any;
}

export default function Dashboard({ onAdminView, overrideEmployee }: DashboardProps) {
  const { employee: authEmployee, signOut } = useAuth();
  const employee = overrideEmployee || authEmployee;
  const [activeTab, setActiveTab] = useState<number | 'year'>(new Date().getMonth());
  const currentYear = 2026;

  if (!employee) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Lädt...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{employee.full_name}</h1>
              <p className="text-sm text-gray-600">{employee.email}</p>
            </div>
            <div className="flex gap-3">
              {authEmployee?.is_admin && onAdminView && (
                <button
                  onClick={onAdminView}
                  className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Shield className="w-4 h-4" />
                  {overrideEmployee ? 'Zurück' : 'Admin-Bereich'}
                </button>
              )}
              {!overrideEmployee && (
                <button
                  onClick={() => signOut()}
                  className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Abmelden
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
            {MONTHS.map((month, index) => (
              <button
                key={index}
                onClick={() => setActiveTab(index)}
                className={`px-4 py-2 rounded-lg whitespace-nowrap font-medium transition-colors ${
                  activeTab === index
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {month}
              </button>
            ))}
            <button
              onClick={() => setActiveTab('year')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap font-medium transition-colors ${
                activeTab === 'year'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Jahresresümee
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === 'year' ? (
          <YearlySummary employee={employee} year={currentYear} />
        ) : (
          <MonthView
            employee={employee}
            year={currentYear}
            month={activeTab + 1}
            monthName={MONTHS[activeTab]}
          />
        )}
      </div>
    </div>
  );
}
