import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Employee } from '../../lib/types';
import { X } from 'lucide-react';

interface EmployeeFormProps {
  employee: Employee | null;
  onClose: () => void;
}

export default function EmployeeForm({ employee, onClose }: EmployeeFormProps) {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: '',
    daily_target_hours: 8.0,
    vacation_days_current_year: 25.0,
    vacation_days_carryover: 0.0,
    hours_carryover: 0.0,
    is_admin: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (employee) {
      setFormData({
        email: employee.email,
        password: '',
        full_name: employee.full_name,
        daily_target_hours: employee.daily_target_hours,
        vacation_days_current_year: employee.vacation_days_current_year,
        vacation_days_carryover: employee.vacation_days_carryover,
        hours_carryover: employee.hours_carryover,
        is_admin: employee.is_admin,
      });
    }
  }, [employee]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (employee) {
        const { error: updateError } = await supabase
          .from('employees')
          .update({
            full_name: formData.full_name,
            daily_target_hours: formData.daily_target_hours,
            vacation_days_current_year: formData.vacation_days_current_year,
            vacation_days_carryover: formData.vacation_days_carryover,
            hours_carryover: formData.hours_carryover,
            is_admin: formData.is_admin,
          })
          .eq('id', employee.id);

        if (updateError) throw updateError;
      } else {
        if (!formData.password) {
          setError('Passwort ist erforderlich für neue Mitarbeiter');
          setLoading(false);
          return;
        }

        const { data: authData, error: authError } = await supabase.auth.signUp({
          email: formData.email,
          password: formData.password,
        });

        if (authError) throw authError;
        if (!authData.user) throw new Error('User creation failed');

        const { error: insertError } = await supabase.from('employees').insert({
          user_id: authData.user.id,
          email: formData.email,
          full_name: formData.full_name,
          daily_target_hours: formData.daily_target_hours,
          vacation_days_current_year: formData.vacation_days_current_year,
          vacation_days_carryover: formData.vacation_days_carryover,
          hours_carryover: formData.hours_carryover,
          is_admin: formData.is_admin,
        });

        if (insertError) throw insertError;
      }

      onClose();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Ein Fehler ist aufgetreten';
      setError(errorMessage);
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">
            {employee ? 'Mitarbeiter bearbeiten' : 'Neuer Mitarbeiter'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Vollständiger Name
              </label>
              <input
                type="text"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                E-Mail
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={!!employee}
                required
              />
            </div>

            {!employee && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Passwort
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sollarbeitszeit pro Tag (Stunden)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.daily_target_hours}
                onChange={(e) => setFormData({ ...formData, daily_target_hours: parseFloat(e.target.value) })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Urlaubsanspruch aktuelles Jahr (Tage)
              </label>
              <input
                type="number"
                step="0.1"
                value={formData.vacation_days_current_year}
                onChange={(e) => setFormData({ ...formData, vacation_days_current_year: parseFloat(e.target.value) })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Urlaubsübertrag aus Vorjahr (Tage)
              </label>
              <input
                type="number"
                step="0.1"
                value={formData.vacation_days_carryover}
                onChange={(e) => setFormData({ ...formData, vacation_days_carryover: parseFloat(e.target.value) })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Stundenübertrag aus Vorjahr (+/-)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.hours_carryover}
                onChange={(e) => setFormData({ ...formData, hours_carryover: parseFloat(e.target.value) })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_admin}
                  onChange={(e) => setFormData({ ...formData, is_admin: e.target.checked })}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-sm font-medium text-gray-700">
                  Administrator-Rechte
                </span>
              </label>
            </div>
          </div>

          <div className="flex gap-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Speichern...' : 'Speichern'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
