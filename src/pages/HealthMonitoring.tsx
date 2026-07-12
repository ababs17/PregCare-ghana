
import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Heart, ArrowLeft, Activity, Thermometer, Scale, BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import HealthChatbot from '@/components/HealthChatbot';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useHealthRecords, useAddHealthRecord } from '@/hooks/useHealthRecords';

type VitalType = 'blood_pressure' | 'temperature' | 'weight';

const SYMPTOM_KEYS = [
  'nausea', 'headache', 'fatigue', 'dizziness',
  'swelling', 'back_pain', 'cramps', 'insomnia',
] as const;

const HealthMonitoring = () => {
  const [activeTab, setActiveTab] = useState('vitals');
  const [openDialog, setOpenDialog] = useState<VitalType | null>(null);
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [value, setValue] = useState('');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: records = [], isLoading } = useHealthRecords();
  const addRecord = useAddHealthRecord();

  const resetForm = () => {
    setSystolic('');
    setDiastolic('');
    setValue('');
    setNotes('');
    setSelectedSymptoms([]);
  };

  const requireAuth = (): boolean => {
    if (!user) {
      toast({
        title: t('common.error'),
        description: t('health.signInRequired'),
        variant: 'destructive',
      });
      return false;
    }
    return true;
  };

  const saveVital = async () => {
    if (!requireAuth() || !openDialog) return;

    let payload;
    if (openDialog === 'blood_pressure') {
      const sys = parseInt(systolic, 10);
      const dia = parseInt(diastolic, 10);
      if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys < 50 || sys > 300 || dia < 30 || dia > 200) {
        toast({ title: t('common.error'), description: t('health.invalidValues'), variant: 'destructive' });
        return;
      }
      payload = { record_type: openDialog, systolic: sys, diastolic: dia, unit: 'mmHg', notes: notes || null };
    } else {
      const num = parseFloat(value);
      const valid = openDialog === 'temperature'
        ? num >= 30 && num <= 45
        : num > 20 && num < 300;
      if (!Number.isFinite(num) || !valid) {
        toast({ title: t('common.error'), description: t('health.invalidValues'), variant: 'destructive' });
        return;
      }
      payload = {
        record_type: openDialog,
        value: num,
        unit: openDialog === 'temperature' ? '°C' : 'kg',
        notes: notes || null,
      };
    }

    try {
      await addRecord.mutateAsync(payload);
      const isHighBp = openDialog === 'blood_pressure' &&
        (parseInt(systolic, 10) >= 140 || parseInt(diastolic, 10) >= 90);
      toast({
        title: t('health.recordSaved'),
        description: isHighBp ? t('health.highBpWarning') : t('health.recordSavedDesc'),
        variant: isHighBp ? 'destructive' : 'default',
      });
      setOpenDialog(null);
      resetForm();
    } catch {
      toast({ title: t('common.error'), description: t('health.recordSaveError'), variant: 'destructive' });
    }
  };

  const saveSymptoms = async () => {
    if (!requireAuth()) return;
    if (selectedSymptoms.length === 0 && !notes.trim()) {
      toast({ title: t('common.error'), description: t('health.invalidValues'), variant: 'destructive' });
      return;
    }

    try {
      await addRecord.mutateAsync({
        record_type: 'symptom',
        symptoms: selectedSymptoms,
        notes: notes || null,
      });
      toast({ title: t('health.recordSaved'), description: t('health.recordSavedDesc') });
      resetForm();
    } catch {
      toast({ title: t('common.error'), description: t('health.recordSaveError'), variant: 'destructive' });
    }
  };

  const toggleSymptom = (symptom: string) => {
    setSelectedSymptoms(prev =>
      prev.includes(symptom) ? prev.filter(s => s !== symptom) : [...prev, symptom]
    );
  };

  const weightData = useMemo(
    () => records
      .filter(r => r.record_type === 'weight' && r.value != null)
      .map(r => ({ date: new Date(r.recorded_at).toLocaleDateString(), value: r.value }))
      .reverse(),
    [records]
  );

  const bpData = useMemo(
    () => records
      .filter(r => r.record_type === 'blood_pressure' && r.systolic != null)
      .map(r => ({
        date: new Date(r.recorded_at).toLocaleDateString(),
        systolic: r.systolic,
        diastolic: r.diastolic,
      }))
      .reverse(),
    [records]
  );

  const describeRecord = (record: (typeof records)[number]): string => {
    switch (record.record_type) {
      case 'blood_pressure':
        return `${record.systolic}/${record.diastolic} mmHg`;
      case 'temperature':
        return `${record.value} °C`;
      case 'weight':
        return `${record.value} kg`;
      case 'symptom':
        return (record.symptoms ?? [])
          .map(s => t(`cycle.symptomOptions.${s}`, { defaultValue: s.replace('_', ' ') }))
          .join(', ');
      default:
        return '';
    }
  };

  const dialogTitles: Record<VitalType, string> = {
    blood_pressure: t('health.logReading'),
    temperature: t('health.logTemperature'),
    weight: t('health.logWeight'),
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-teal-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b-4 border-green-400">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-4 group">
              <Button variant="ghost" size="sm" className="p-2">
                <ArrowLeft className="w-5 h-5 text-gray-600 group-hover:text-green-600" />
              </Button>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-br from-green-400 via-blue-500 to-teal-600 rounded-full flex items-center justify-center shadow-lg">
                  <Heart className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-800">{t('health.pageTitle')}</h1>
                  <p className="text-xs text-gray-600">{t('health.pageSubtitle')}</p>
                </div>
              </div>
            </Link>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex flex-wrap space-x-1 bg-white rounded-lg p-1 shadow-sm mb-6 overflow-x-auto">
          <button
            onClick={() => setActiveTab('vitals')}
            className={`flex-1 min-w-max py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'vitals' ? 'bg-green-500 text-white' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <Activity className="w-4 h-4 inline mr-2" />
            {t('health.tabVitals')}
          </button>
          <button
            onClick={() => setActiveTab('symptoms')}
            className={`flex-1 min-w-max py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'symptoms' ? 'bg-green-500 text-white' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            🤒 {t('health.tabSymptoms')}
          </button>
          <button
            onClick={() => setActiveTab('metrics')}
            className={`flex-1 min-w-max py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'metrics' ? 'bg-green-500 text-white' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <BarChart3 className="w-4 h-4 inline mr-2" />
            {t('health.tabMetrics')}
          </button>
        </div>

        {/* Tab Content */}
        <div className="space-y-6">
          {activeTab === 'vitals' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card className="border-2 border-red-200 hover:border-red-400 transition-colors">
                <CardHeader className="text-center">
                  <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Heart className="w-6 h-6 text-red-600" />
                  </div>
                  <CardTitle className="text-lg">{t('health.bloodPressure')}</CardTitle>
                  <CardDescription>{t('health.bloodPressureDesc')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full bg-red-600 hover:bg-red-700" onClick={() => setOpenDialog('blood_pressure')}>
                    {t('health.logReading')}
                  </Button>
                </CardContent>
              </Card>

              <Card className="border-2 border-blue-200 hover:border-blue-400 transition-colors">
                <CardHeader className="text-center">
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Thermometer className="w-6 h-6 text-blue-600" />
                  </div>
                  <CardTitle className="text-lg">{t('health.temperature')}</CardTitle>
                  <CardDescription>{t('health.temperatureDesc')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={() => setOpenDialog('temperature')}>
                    {t('health.logTemperature')}
                  </Button>
                </CardContent>
              </Card>

              <Card className="border-2 border-purple-200 hover:border-purple-400 transition-colors">
                <CardHeader className="text-center">
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Scale className="w-6 h-6 text-purple-600" />
                  </div>
                  <CardTitle className="text-lg">{t('health.weight')}</CardTitle>
                  <CardDescription>{t('health.weightDesc')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full bg-purple-600 hover:bg-purple-700" onClick={() => setOpenDialog('weight')}>
                    {t('health.logWeight')}
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'symptoms' && (
            <Card>
              <CardHeader>
                <CardTitle>{t('health.symptomTracker')}</CardTitle>
                <CardDescription>{t('health.symptomTrackerDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-gray-600">{t('health.symptomHint')}</p>
                  <div>
                    <Label className="text-sm font-medium mb-3 block">{t('health.selectSymptoms')}</Label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {SYMPTOM_KEYS.map((symptom) => (
                        <button
                          key={symptom}
                          type="button"
                          onClick={() => toggleSymptom(symptom)}
                          className={`p-2 rounded-lg border text-sm transition-colors ${
                            selectedSymptoms.includes(symptom)
                              ? 'border-green-400 bg-green-50 text-green-700'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          {t(`cycle.symptomOptions.${symptom}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="symptom-notes" className="text-sm font-medium">{t('health.notes')}</Label>
                    <Input
                      id="symptom-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t('health.notesPlaceholder')}
                      className="mt-2"
                    />
                  </div>
                  <Button
                    className="bg-green-600 hover:bg-green-700"
                    onClick={saveSymptoms}
                    disabled={addRecord.isPending}
                  >
                    {t('health.addSymptom')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'metrics' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t('health.healthAnalytics')}</CardTitle>
                  <CardDescription>{t('health.healthAnalyticsDesc')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <p className="text-gray-600">...</p>
                  ) : records.length === 0 ? (
                    <p className="text-gray-600">{t('health.noRecords')}</p>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {weightData.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-gray-700 mb-2">{t('health.weightTrend')}</h4>
                          <ResponsiveContainer width="100%" height={240}>
                            <LineChart data={weightData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="date" fontSize={12} />
                              <YAxis fontSize={12} domain={['auto', 'auto']} />
                              <Tooltip />
                              <Line type="monotone" dataKey="value" name="kg" stroke="#9333ea" strokeWidth={2} />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                      {bpData.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-gray-700 mb-2">{t('health.bloodPressureTrend')}</h4>
                          <ResponsiveContainer width="100%" height={240}>
                            <LineChart data={bpData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="date" fontSize={12} />
                              <YAxis fontSize={12} domain={['auto', 'auto']} />
                              <Tooltip />
                              <Legend />
                              <Line type="monotone" dataKey="systolic" stroke="#dc2626" strokeWidth={2} />
                              <Line type="monotone" dataKey="diastolic" stroke="#2563eb" strokeWidth={2} />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {records.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t('health.recentRecords')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {records.slice(0, 10).map((record) => (
                        <div key={record.id} className="border rounded-lg p-3 flex items-center justify-between">
                          <div>
                            <Badge variant="outline" className="mb-1">
                              {t(`health.${record.record_type === 'blood_pressure' ? 'bloodPressure' : record.record_type === 'symptom' ? 'tabSymptoms' : record.record_type}`)}
                            </Badge>
                            <p className="text-sm text-gray-700">{describeRecord(record)}</p>
                            {record.notes && <p className="text-xs text-gray-500">{record.notes}</p>}
                          </div>
                          <span className="text-xs text-gray-500">
                            {new Date(record.recorded_at).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Vital logging dialog */}
      <Dialog open={openDialog !== null} onOpenChange={(open) => { if (!open) { setOpenDialog(null); resetForm(); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{openDialog ? dialogTitles[openDialog] : ''}</DialogTitle>
            <DialogDescription>{t('health.pageSubtitle')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {openDialog === 'blood_pressure' ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="systolic">{t('health.systolic')}</Label>
                  <Input
                    id="systolic"
                    type="number"
                    inputMode="numeric"
                    value={systolic}
                    onChange={(e) => setSystolic(e.target.value)}
                    placeholder="120"
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label htmlFor="diastolic">{t('health.diastolic')}</Label>
                  <Input
                    id="diastolic"
                    type="number"
                    inputMode="numeric"
                    value={diastolic}
                    onChange={(e) => setDiastolic(e.target.value)}
                    placeholder="80"
                    className="mt-2"
                  />
                </div>
              </div>
            ) : (
              <div>
                <Label htmlFor="vital-value">
                  {openDialog === 'temperature' ? t('health.temperatureC') : t('health.weightKg')}
                </Label>
                <Input
                  id="vital-value"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={openDialog === 'temperature' ? '36.8' : '65'}
                  className="mt-2"
                />
              </div>
            )}
            <div>
              <Label htmlFor="vital-notes">{t('health.notes')}</Label>
              <Input
                id="vital-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('health.notesPlaceholder')}
                className="mt-2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpenDialog(null); resetForm(); }}>
              {t('common.cancel')}
            </Button>
            <Button
              className="bg-green-600 hover:bg-green-700"
              onClick={saveVital}
              disabled={addRecord.isPending}
            >
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <HealthChatbot />
    </div>
  );
};

export default HealthMonitoring;
