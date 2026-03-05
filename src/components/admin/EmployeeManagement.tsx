import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Employee } from '../../lib/types';
import { UserPlus, CreditCard as Edit2, Trash2, LogOut, Clock, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import EmployeeForm from './EmployeeForm';
import Dashboard from '../employee/Dashboard';
import EmployeeReport from './EmployeeReport';

export default function EmployeeManagement() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [showTimeView, setShowTimeView] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const { signOut, employee: currentAdmin } = useAuth();

  useEffect(() => {
    loadEmployees();
  }, []);

  async function loadEmployees() {
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('*')
        .order('full_name');

      if (error) {
        console.error('Error loading employees:', error);
        throw error;
      }

      console.log('Loaded employees:', data);
      setEmployees(data || []);
    } catch (error: any) {
      console.error('Error loading employees:', error);
      alert(`Fehler beim Laden der Mitarbeiter: ${error.message || 'Unbekannter Fehler'}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Möchten Sie diesen Mitarbeiter wirklich löschen?')) return;

    try {
      const { error } = await supabase.from('employees').delete().eq('id', id);
      if (error) throw error;
      loadEmployees();
    } catch (error) {
      console.error('Error deleting employee:', error);
      alert('Fehler beim Löschen des Mitarbeiters');
    }
  }

  function handleEdit(employee: Employee) {
    setEditingEmployee(employee);
    setShowForm(true);
  }

  function handleFormClose() {
    setShowForm(false);
    setEditingEmployee(null);
    loadEmployees();
  }


  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Lädt...</div>
      </div>
    );
  }

  if (showReport) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="mb-6">
            <button
              onClick={() => setShowReport(false)}
              className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Zurück zur Verwaltung
            </button>
          </div>
          <EmployeeReport />
        </div>
      </div>
    );
  }

  if (showTimeView && selectedEmployee) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Stundenansicht für:</h2>
                <select
                  value={selectedEmployee.id}
                  onChange={(e) => {
                    const emp = employees.find(emp => emp.id === e.target.value);
                    if (emp) setSelectedEmployee(emp);
                  }}
                  className="mt-2 block w-full max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.email})
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={() => {
                  setShowTimeView(false);
                  setSelectedEmployee(null);
                }}
                className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
              >
                Zurück zur Verwaltung
              </button>
            </div>
          </div>
        </div>
        <Dashboard onAdminView={() => {
          setShowTimeView(false);
          setSelectedEmployee(null);
        }} overrideEmployee={selectedEmployee} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Mitarbeiterverwaltung</h1>
            <p className="text-gray-600 mt-1">Administrator-Bereich</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowReport(true)}
              className="flex items-center gap-2 bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 transition-colors"
            >
              <FileText className="w-5 h-5" />
              Mitarbeiter-Report
            </button>
            <button
              onClick={() => {
                if (currentAdmin) {
                  setSelectedEmployee(currentAdmin);
                  setShowTimeView(true);
                }
              }}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
            >
              <Clock className="w-5 h-5" />
              Meine Stundenansicht
            </button>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <UserPlus className="w-5 h-5" />
              Mitarbeiter hinzufügen
            </button>
            <button
              onClick={() => signOut()}
              className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
            >
              <LogOut className="w-5 h-5" />
              Abmelden
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Name</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">E-Mail</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Soll/Tag</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Urlaub Jahr</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Urlaub Übertrag</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Stunden Übertrag</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Admin</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {employees.map((employee) => (
                  <tr key={employee.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{employee.full_name}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{employee.email}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{employee.daily_target_hours}h</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{employee.vacation_days_current_year} Tage</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{employee.vacation_days_carryover} Tage</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{employee.hours_carryover}h</td>
                    <td className="px-6 py-4 text-sm">
                      {employee.is_admin ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          User
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedEmployee(employee);
                            setShowTimeView(true);
                          }}
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Stundenansicht"
                        >
                          <Clock className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(employee)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Bearbeiten"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(employee.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {employees.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                Keine Mitarbeiter vorhanden. Fügen Sie den ersten Mitarbeiter hinzu.
              </div>
            )}
          </div>
        </div>
      </div>

      {showForm && (
        <EmployeeForm
          employee={editingEmployee}
          onClose={handleFormClose}
        />
      )}
    </div>
  );
}
