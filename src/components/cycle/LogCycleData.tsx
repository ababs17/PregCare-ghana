
import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Plus } from 'lucide-react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useCycleEntries, useAddCycleEntry } from '@/hooks/useCycleEntries';

const LOG_TYPES = ['period', 'symptoms', 'mood', 'temperature'] as const;
type LogType = (typeof LOG_TYPES)[number];

const LOG_TYPE_EMOJI: Record<LogType, string> = {
  period: '🩸',
  symptoms: '💊',
  mood: '😊',
  temperature: '🌡️',
};

const SYMPTOM_OPTIONS = [
  'cramps', 'headache', 'bloating', 'breast_tenderness',
  'back_pain', 'fatigue', 'mood_swings', 'acne',
];

const MOOD_OPTIONS = [
  { value: 'happy', emoji: '😊', labelKey: 'cycle.moodHappy' },
  { value: 'neutral', emoji: '😐', labelKey: 'cycle.moodNeutral' },
  { value: 'sad', emoji: '😢', labelKey: 'cycle.moodSad' },
  { value: 'irritable', emoji: '😤', labelKey: 'cycle.moodIrritable' },
];

const LogCycleData = () => {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [logType, setLogType] = useState<LogType>('period');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [flow, setFlow] = useState('medium');
  const [mood, setMood] = useState('neutral');
  const [temperature, setTemperature] = useState('');
  const [notes, setNotes] = useState('');

  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: entries = [] } = useCycleEntries();
  const addEntry = useAddCycleEntry();

  const logTypeLabels: Record<LogType, string> = {
    period: t('cycle.period'),
    symptoms: t('cycle.symptoms'),
    mood: t('cycle.mood'),
    temperature: t('cycle.temperature'),
  };

  const toggleSymptom = (symptom: string) => {
    setSymptoms(prev =>
      prev.includes(symptom)
        ? prev.filter(s => s !== symptom)
        : [...prev, symptom]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast({
        title: t('common.error'),
        description: t('cycle.signInRequired'),
        variant: 'destructive',
      });
      return;
    }

    if (!selectedDate) return;

    let temperatureValue: number | null = null;
    if (logType === 'temperature') {
      const num = parseFloat(temperature);
      if (!Number.isFinite(num) || num < 30 || num > 45) {
        toast({
          title: t('common.error'),
          description: t('health.invalidValues'),
          variant: 'destructive',
        });
        return;
      }
      temperatureValue = num;
    }

    try {
      await addEntry.mutateAsync({
        entry_date: format(selectedDate, 'yyyy-MM-dd'),
        entry_type: logType,
        flow: logType === 'period' ? flow : null,
        symptoms: (logType === 'symptoms' || logType === 'period') ? symptoms : null,
        mood: (logType === 'mood' || logType === 'symptoms') ? mood : null,
        temperature: temperatureValue,
        notes: notes || null,
      });
      toast({ title: t('cycle.entrySaved'), description: t('cycle.entrySavedDesc') });
      setSymptoms([]);
      setNotes('');
      setTemperature('');
    } catch {
      toast({
        title: t('common.error'),
        description: t('cycle.entrySaveError'),
        variant: 'destructive',
      });
    }
  };

  const describeEntry = (entry: (typeof entries)[number]): string => {
    switch (entry.entry_type) {
      case 'period':
        return `${t('cycle.flowLabel')}: ${t(`cycle.flow${(entry.flow ?? 'medium').charAt(0).toUpperCase()}${(entry.flow ?? 'medium').slice(1)}`, { defaultValue: entry.flow ?? '' })}`;
      case 'symptoms':
        return `${t('cycle.symptomsLabel')}: ${(entry.symptoms ?? [])
          .map(s => t(`cycle.symptomOptions.${s}`, { defaultValue: s.replace('_', ' ') }))
          .join(', ')}`;
      case 'mood': {
        const moodOption = MOOD_OPTIONS.find(m => m.value === entry.mood);
        return `${t('cycle.moodLabel')}: ${moodOption ? t(moodOption.labelKey) : entry.mood ?? ''}`;
      }
      case 'temperature':
        return `${t('cycle.temperatureShort')}: ${entry.temperature} °C`;
      default:
        return '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Log Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Plus className="w-5 h-5 mr-2" />
            {t('cycle.logTitle')}
          </CardTitle>
          <CardDescription>{t('cycle.logSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Date Selection */}
            <div>
              <Label className="text-sm font-medium">{t('cycle.date')}</Label>
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                className="rounded-md border mt-2"
              />
            </div>

            {/* Log Type */}
            <div>
              <Label className="text-sm font-medium mb-3 block">{t('cycle.whatLogging')}</Label>
              <div className="grid grid-cols-2 gap-2">
                {LOG_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setLogType(type)}
                    className={`p-3 rounded-lg border-2 text-sm transition-colors ${
                      logType === type
                        ? 'border-pink-400 bg-pink-50 text-pink-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {LOG_TYPE_EMOJI[type]}
                    <span className="ml-2">{logTypeLabels[type]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Period Flow */}
            {logType === 'period' && (
              <div>
                <Label className="text-sm font-medium mb-3 block">{t('cycle.flowIntensity')}</Label>
                <div className="flex space-x-2">
                  {(['light', 'medium', 'heavy'] as const).map((flowType) => (
                    <button
                      key={flowType}
                      type="button"
                      onClick={() => setFlow(flowType)}
                      className={`flex-1 p-2 rounded-lg border-2 text-sm ${
                        flow === flowType
                          ? 'border-red-400 bg-red-50 text-red-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {t(`cycle.flow${flowType.charAt(0).toUpperCase()}${flowType.slice(1)}`)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Symptoms */}
            {(logType === 'symptoms' || logType === 'period') && (
              <div>
                <Label className="text-sm font-medium mb-3 block">{t('cycle.symptoms')}</Label>
                <div className="grid grid-cols-2 gap-2">
                  {SYMPTOM_OPTIONS.map((symptom) => (
                    <button
                      key={symptom}
                      type="button"
                      onClick={() => toggleSymptom(symptom)}
                      className={`p-2 rounded-lg border text-xs transition-colors ${
                        symptoms.includes(symptom)
                          ? 'border-purple-400 bg-purple-50 text-purple-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {t(`cycle.symptomOptions.${symptom}`)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mood */}
            {(logType === 'mood' || logType === 'symptoms') && (
              <div>
                <Label className="text-sm font-medium mb-3 block">{t('cycle.mood')}</Label>
                <div className="flex space-x-2">
                  {MOOD_OPTIONS.map((moodOption) => (
                    <button
                      key={moodOption.value}
                      type="button"
                      onClick={() => setMood(moodOption.value)}
                      className={`flex-1 p-3 rounded-lg border-2 text-center ${
                        mood === moodOption.value
                          ? 'border-yellow-400 bg-yellow-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="text-2xl">{moodOption.emoji}</div>
                      <div className="text-xs mt-1">{t(moodOption.labelKey)}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Temperature */}
            {logType === 'temperature' && (
              <div>
                <Label htmlFor="temperature" className="text-sm font-medium">{t('cycle.temperatureLabel')}</Label>
                <Input
                  id="temperature"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  placeholder="36.6"
                  className="mt-2"
                />
              </div>
            )}

            {/* Notes */}
            <div>
              <Label htmlFor="notes" className="text-sm font-medium">{t('cycle.notes')}</Label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('cycle.notesPlaceholder')}
                className="mt-2"
              />
            </div>

            <Button
              type="submit"
              disabled={addEntry.isPending}
              className="w-full bg-pink-500 hover:bg-pink-600"
            >
              {addEntry.isPending ? t('cycle.saving') : t('cycle.saveEntry')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Recent Entries */}
      <Card>
        <CardHeader>
          <CardTitle>📝 {t('cycle.recentEntries')}</CardTitle>
          <CardDescription>{t('cycle.recentEntriesSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {entries.length === 0 && (
              <p className="text-sm text-gray-600">{t('cycle.noEntries')}</p>
            )}
            {entries.slice(0, 8).map((entry) => (
              <div key={entry.id} className="border rounded-lg p-3">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-sm font-medium">{entry.entry_date}</span>
                  <Badge variant="outline">
                    {logTypeLabels[entry.entry_type as LogType] ?? entry.entry_type}
                  </Badge>
                </div>
                <div className="text-sm text-gray-600">
                  {describeEntry(entry)}
                </div>
                {entry.notes && (
                  <div className="text-xs text-gray-500 mt-1">{entry.notes}</div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default LogCycleData;
