import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { OnCallDuty } from '../../lib/types';
import { Plus, Trash2 } from 'lucide-react';

interface OnCallManagerProps {
  employeeId: string;
  date: string;
  onUpdate: () => void;
}

export default function OnCallManager({ employeeId, date, onUpdate }: OnCallManagerProps) {
  const [duties, setDuties] = useState<OnCallDuty[]>([]);
  const [newDuty, setNewDuty] = useState({ start_time: '', end_time: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDuties();
  }, [employeeId, date]);

  async function loadDuties() {
    try {
      const { data, error } = await supabase
        .from('on_call_duties')
        .select('*')
        .eq('employee_id', employeeId)
        .eq('date', date)
        .order('start_time');

      if (error) throw error;
      setDuties(data || []);
    } catch (error) {
      console.error('Error loading on-call duties:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!newDuty.start_time || !newDuty.end_time) return;

    try {
      const { error } = await supabase
        .from('on_call_duties')
        .insert({
          employee_id: employeeId,
          date: date,
          start_time: newDuty.start_time,
          end_time: newDuty.end_time
        });

      if (error) throw error;
      setNewDuty({ start_time: '', end_time: '' });
      await loadDuties();
      onUpdate();
    } catch (error) {
      console.error('Error adding on-call duty:', error);
      alert('Fehler beim Hinzufügen');
    }
  }

  async function handleDelete(id: string) {
    try {
      const { error } = await supabase
        .from('on_call_duties')
        .delete()
        .eq('id', id);

      if (error) throw error;
      await loadDuties();
      onUpdate();
    } catch (error) {
      console.error('Error deleting on-call duty:', error);
      alert('Fehler beim Löschen');
    }
  }

  function calculateHours(start: string, end: string): number {
    const startParts = start.split(':');
    const endParts = end.split(':');
    const startHours = parseInt(startParts[0]) + parseInt(startParts[1]) / 60;
    const endHours = parseInt(endParts[0]) + parseInt(endParts[1]) / 60;
    return endHours > startHours ? endHours - startHours : (24 - startHours) + endHours;
  }

  if (loading) return <div className="text-xs text-gray-500">Lädt...</div>;

  return (
    <div className="space-y-2">
      {duties.length > 0 && (
        <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
          {duties.map((duty) => (
            <div key={duty.id} className="flex items-center gap-2 text-xs">
              <span className="text-orange-600 font-medium">
                {duty.start_time} - {duty.end_time}
              </span>
              <span className="text-gray-500">
                ({calculateHours(duty.start_time, duty.end_time).toFixed(2)}h)
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(duty.id);
                }}
                className="p-1 text-red-600 hover:bg-red-50 rounded"
                title="Löschen"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <input
          type="time"
          value={newDuty.start_time}
          onChange={(e) => setNewDuty({ ...newDuty, start_time: e.target.value })}
          onClick={(e) => e.stopPropagation()}
          className="px-2 py-1 text-xs border border-orange-300 rounded focus:ring-2 focus:ring-orange-500"
          placeholder="Von"
        />
        <span className="text-xs text-gray-500">-</span>
        <input
          type="time"
          value={newDuty.end_time}
          onChange={(e) => setNewDuty({ ...newDuty, end_time: e.target.value })}
          onClick={(e) => e.stopPropagation()}
          className="px-2 py-1 text-xs border border-orange-300 rounded focus:ring-2 focus:ring-orange-500"
          placeholder="Bis"
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleAdd();
          }}
          disabled={!newDuty.start_time || !newDuty.end_time}
          className="p-1 bg-orange-600 text-white rounded hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed"
          title="Bereitschaft hinzufügen"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
