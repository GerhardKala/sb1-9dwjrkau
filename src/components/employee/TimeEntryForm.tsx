import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { TimeEntry, DayCalculation } from '../../lib/types';
import { calculateAutomaticBreak } from '../../lib/calculations';
import OnCallManager from './OnCallManager';
import { Upload, FileText, X } from 'lucide-react';

interface TimeEntryFormProps {
  day: DayCalculation;
  entry: TimeEntry | null;
  employeeId: string;
  onUpdate: () => void;
  isLocked?: boolean;
}

const STATUS_LABELS = {
  work: 'Arbeit',
  vacation: 'Urlaub',
  sick: 'Krank',
  homeoffice: 'Homeoffice',
  care_leave: 'Pflegefreistellung'
};

export default function TimeEntryForm({ day, entry, employeeId, onUpdate, isLocked = false }: TimeEntryFormProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    time_from: '',
    time_to: '',
    break_hours: 0,
    status: 'work' as 'work' | 'vacation' | 'sick' | 'homeoffice' | 'care_leave',
    document_url: null as string | null
  });
  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    if (entry) {
      setFormData({
        time_from: entry.time_from || '',
        time_to: entry.time_to || '',
        break_hours: entry.break_hours,
        status: entry.status,
        document_url: entry.document_url
      });
    } else {
      setFormData({
        time_from: '',
        time_to: '',
        break_hours: 0,
        status: 'work',
        document_url: null
      });
    }
    setSelectedFile(null);
  }, [entry]);

  useEffect(() => {
    if (formData.time_from && formData.time_to && formData.status === 'work') {
      const autoBreak = calculateAutomaticBreak(
        formData.time_from,
        formData.time_to,
        day.isWeekend || day.isHoliday
      );
      if (autoBreak > 0 && formData.break_hours === 0) {
        setFormData(prev => ({ ...prev, break_hours: autoBreak }));
      }
    }
  }, [formData.time_from, formData.time_to, formData.status, day.isWeekend, day.isHoliday]);

  async function handleFileUpload(file: File): Promise<string | null> {
    try {
      setUploadingFile(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Nicht angemeldet');

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${day.date}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('time-entry-documents')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('time-entry-documents')
        .getPublicUrl(fileName);

      return fileName;
    } catch (error) {
      console.error('Error uploading file:', error);
      alert('Fehler beim Hochladen der Datei');
      return null;
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      let documentUrl = formData.document_url;

      if (selectedFile) {
        documentUrl = await handleFileUpload(selectedFile);
        if (!documentUrl && (formData.status === 'sick' || formData.status === 'care_leave')) {
          alert('Bitte laden Sie ein Bestätigungsdokument hoch');
          setSaving(false);
          return;
        }
      }

      const entryData = {
        employee_id: employeeId,
        entry_date: day.date,
        time_from: formData.time_from || null,
        time_to: formData.time_to || null,
        break_hours: formData.break_hours,
        status: formData.status,
        document_url: documentUrl
      };

      if (entry) {
        const { error } = await supabase
          .from('time_entries')
          .update(entryData)
          .eq('id', entry.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('time_entries')
          .insert(entryData);
        if (error) throw error;
      }

      setIsEditing(false);
      onUpdate();
    } catch (error) {
      console.error('Error saving entry:', error);
      alert('Fehler beim Speichern');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!entry) return;
    if (!confirm('Eintrag löschen?')) return;

    try {
      if (entry.document_url) {
        await supabase.storage
          .from('time-entry-documents')
          .remove([entry.document_url]);
      }

      const { error } = await supabase
        .from('time_entries')
        .delete()
        .eq('id', entry.id);
      if (error) throw error;
      onUpdate();
    } catch (error) {
      console.error('Error deleting entry:', error);
      alert('Fehler beim Löschen');
    }
  }

  async function handleRemoveDocument() {
    if (!formData.document_url) return;

    try {
      await supabase.storage
        .from('time-entry-documents')
        .remove([formData.document_url]);

      setFormData({ ...formData, document_url: null });
      setSelectedFile(null);
    } catch (error) {
      console.error('Error removing document:', error);
      alert('Fehler beim Entfernen des Dokuments');
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      const maxSize = 5 * 1024 * 1024;
      if (file.size > maxSize) {
        alert('Die Datei ist zu groß. Maximum 5MB');
        return;
      }
      setSelectedFile(file);
    }
  }

  const dayNames = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const dateObj = new Date(day.date + 'T12:00:00');
  const dayNum = dateObj.getDate();

  const rowClass = day.isWeekend || day.isHoliday
    ? 'bg-blue-50 hover:bg-blue-100'
    : 'hover:bg-gray-50';

  if (isEditing && !isLocked) {
    return (
      <tr className={rowClass}>
        <td className="px-3 py-2 text-sm w-28">
          <div className="font-medium">{String(dayNum).padStart(2, '0')}</div>
          {day.holidayName && <div className="text-xs text-blue-600">{day.holidayName}</div>}
        </td>
        <td className="px-2 py-2 text-sm w-14">
          <span className={day.isWeekend || day.isHoliday ? 'font-bold text-blue-600' : ''}>
            {dayNames[day.dayOfWeek]}
          </span>
        </td>
        <td className="px-2 py-2 w-20">
          <input
            type="time"
            value={formData.time_from}
            onChange={(e) => setFormData({ ...formData, time_from: e.target.value })}
            className="w-full px-1.5 py-1 text-xs border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </td>
        <td className="px-2 py-2 w-20">
          <input
            type="time"
            value={formData.time_to}
            onChange={(e) => setFormData({ ...formData, time_to: e.target.value })}
            className="w-full px-1.5 py-1 text-xs border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </td>
        <td className="px-2 py-2 w-20">
          <input
            type="number"
            step="0.01"
            value={formData.break_hours}
            onChange={(e) => setFormData({ ...formData, break_hours: parseFloat(e.target.value) || 0 })}
            className="w-full px-1.5 py-1 text-xs text-center border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </td>
        <td className="px-2 py-2 w-32">
          <select
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
            className="w-full px-1.5 py-1 text-xs border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="work">Arbeit</option>
            <option value="vacation">Urlaub</option>
            <option value="sick">Krank</option>
            <option value="homeoffice">Homeoffice</option>
            <option value="care_leave">Pflegefreistellung</option>
          </select>
        </td>
        <td colSpan={6} className="px-2 py-2">
          <div className="space-y-3">
            {(formData.status === 'sick' || formData.status === 'care_leave') && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <div className="text-xs font-medium text-gray-700 mb-2">
                  Bestätigungsdokument hochladen
                </div>
                {!formData.document_url && !selectedFile ? (
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-300 text-gray-700 text-xs rounded cursor-pointer hover:bg-gray-50">
                      <Upload className="w-3.5 h-3.5" />
                      Datei auswählen
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                    </label>
                    <span className="text-xs text-gray-500">PDF, JPG, PNG (max. 5MB)</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 bg-white border border-gray-300 rounded px-3 py-1.5">
                    <FileText className="w-4 h-4 text-blue-600" />
                    <span className="text-xs flex-1">
                      {selectedFile ? selectedFile.name : 'Dokument hochgeladen'}
                    </span>
                    <button
                      onClick={handleRemoveDocument}
                      className="text-red-600 hover:text-red-700"
                      type="button"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving || uploadingFile}
                className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 disabled:opacity-50"
              >
                {saving || uploadingFile ? 'Speichert...' : 'Speichern'}
              </button>
              <button
                onClick={() => setIsEditing(false)}
                className="px-3 py-1 bg-gray-300 text-gray-700 text-xs rounded hover:bg-gray-400"
              >
                Abbrechen
              </button>
              {entry && (
                <button
                  onClick={handleDelete}
                  className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                >
                  Löschen
                </button>
              )}
            </div>
            <div className="border-t pt-2">
              <div className="text-xs font-medium text-gray-700 mb-1">Bereitschaftszeiten</div>
              <OnCallManager
                employeeId={employeeId}
                date={day.date}
                onUpdate={onUpdate}
              />
            </div>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr
      className={`${rowClass} ${isLocked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
      onClick={() => !isLocked && setIsEditing(true)}
    >
      <td className="px-3 py-2 text-sm w-28">
        <div className="font-medium">{String(dayNum).padStart(2, '0')}</div>
        {day.holidayName && <div className="text-xs text-blue-600">{day.holidayName}</div>}
      </td>
      <td className="px-2 py-2 text-sm w-14">
        <span className={day.isWeekend || day.isHoliday ? 'font-bold text-blue-600' : ''}>
          {dayNames[day.dayOfWeek]}
        </span>
      </td>
      <td className="px-2 py-2 text-xs w-20">
        <div className="leading-tight">{day.timeFrom || '-'}</div>
        {day.onCallDuties && day.onCallDuties.map((duty, idx) => (
          <div key={duty.id} className="text-orange-600 mt-0.5 leading-tight">
            {duty.start_time}
          </div>
        ))}
      </td>
      <td className="px-2 py-2 text-xs w-20">
        <div className="leading-tight">{day.timeTo || '-'}</div>
        {day.onCallDuties && day.onCallDuties.map((duty, idx) => (
          <div key={duty.id} className="text-orange-600 mt-0.5 leading-tight">
            {duty.end_time}
          </div>
        ))}
      </td>
      <td className="px-2 py-2 text-xs text-center w-20">
        <div className="leading-tight">{day.breakHours > 0 ? day.breakHours.toFixed(2) : '-'}</div>
        {day.onCallDuties && day.onCallDuties.map((duty, idx) => (
          <div key={duty.id} className="leading-tight mt-0.5">-</div>
        ))}
      </td>
      <td className="px-2 py-2 text-xs w-32">
        <div className="flex flex-col gap-1">
          {entry ? (
            <div className="flex flex-col gap-1">
              <span className={`inline-flex items-center justify-center px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                day.status === 'vacation' ? 'bg-orange-100 text-orange-800' :
                day.status === 'sick' ? 'bg-red-100 text-red-800' :
                day.status === 'homeoffice' ? 'bg-green-100 text-green-800' :
                day.status === 'care_leave' ? 'bg-purple-100 text-purple-800' :
                'bg-gray-100 text-gray-800'
              }`}>
                {STATUS_LABELS[day.status]}
              </span>
              {entry.document_url && (
                <a
                  href={supabase.storage.from('time-entry-documents').getPublicUrl(entry.document_url).data.publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 text-xs text-blue-600 hover:text-blue-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  <FileText className="w-3 h-3" />
                  Dokument
                </a>
              )}
            </div>
          ) : (
            <span className="text-gray-400">-</span>
          )}
          {day.onCallDuties && day.onCallDuties.length > 0 && (
            <span className="inline-flex items-center justify-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800 whitespace-nowrap">
              {day.onCallDuties.length}x Bereitschaft
            </span>
          )}
        </div>
      </td>
      <td className="px-2 py-2 text-xs text-right w-20">
        <div className="font-medium leading-tight">{day.netHours > 0 ? `${day.netHours.toFixed(2)}h` : '-'}</div>
        {day.totalOnCallHours > 0 && (
          <div className="text-orange-600 mt-0.5 leading-tight">
            +{day.totalOnCallHours.toFixed(2)}h
          </div>
        )}
      </td>
      <td className="px-2 py-2 text-xs text-right w-20">
        {day.targetHours > 0 ? `${day.targetHours.toFixed(2)}h` : '-'}
      </td>
      <td className={`px-2 py-2 text-xs text-right font-medium w-20 ${
        day.balance > 0 ? 'text-green-600' : day.balance < 0 ? 'text-red-600' : 'text-gray-900'
      }`}>
        {day.balance !== 0 ? `${day.balance > 0 ? '+' : ''}${day.balance.toFixed(2)}h` : '-'}
      </td>
      <td className="px-2 py-2 text-xs text-right text-teal-600 w-20">
        {day.mehrleistung > 0 ? `${day.mehrleistung.toFixed(2)}h` : '-'}
      </td>
      <td className="px-2 py-2 text-xs text-right text-blue-600 w-20">
        {day.overtime50 > 0 ? `${day.overtime50.toFixed(2)}h` : '-'}
      </td>
      <td className="px-2 py-2 text-xs text-right text-rose-600 w-20">
        {day.overtime100 > 0 ? `${day.overtime100.toFixed(2)}h` : '-'}
      </td>
    </tr>
  );
}
