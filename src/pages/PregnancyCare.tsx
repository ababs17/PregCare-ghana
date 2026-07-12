
import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Baby, ArrowLeft, Calendar, BookOpen, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { differenceInDays, format } from 'date-fns';
import HealthChatbot from '@/components/HealthChatbot';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const PREGNANCY_DURATION_DAYS = 280; // 40 weeks

const PregnancyCare = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dueDateInput, setDueDateInput] = useState('');
  const [saving, setSaving] = useState(false);

  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    supabase
      .from('profiles')
      .select('due_date')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data?.due_date) {
          setDueDate(data.due_date);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const currentWeek = (() => {
    if (!dueDate) return null;
    const daysUntilDue = differenceInDays(new Date(dueDate), new Date());
    const daysPregnant = PREGNANCY_DURATION_DAYS - daysUntilDue;
    if (daysPregnant < 0) return null;
    return Math.min(40, Math.max(1, Math.floor(daysPregnant / 7) + 1));
  })();

  const trimesterLabel = (() => {
    if (!currentWeek) return null;
    if (currentWeek <= 13) return t('pregnancy.trimester1');
    if (currentWeek <= 27) return t('pregnancy.trimester2');
    return t('pregnancy.trimester3');
  })();

  const saveDueDate = async () => {
    if (!user) {
      toast({
        title: t('common.error'),
        description: t('health.signInRequired'),
        variant: 'destructive',
      });
      return;
    }
    if (!dueDateInput) return;

    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ due_date: dueDateInput })
      .eq('id', user.id);
    setSaving(false);

    if (error) {
      toast({
        title: t('common.error'),
        description: t('pregnancy.dueDateSaveError'),
        variant: 'destructive',
      });
      return;
    }

    setDueDate(dueDateInput);
    setDialogOpen(false);
    toast({
      title: t('pregnancy.dueDateSaved'),
      description: t('pregnancy.dueDateSavedDesc'),
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-rose-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b-4 border-pink-400">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-4 group">
              <Button variant="ghost" size="sm" className="p-2">
                <ArrowLeft className="w-5 h-5 text-gray-600 group-hover:text-pink-600" />
              </Button>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-br from-pink-400 via-purple-500 to-rose-600 rounded-full flex items-center justify-center shadow-lg">
                  <Baby className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-800">{t('pregnancy.pageTitle')}</h1>
                  <p className="text-xs text-gray-600">{t('pregnancy.pageSubtitle')}</p>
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
            onClick={() => setActiveTab('overview')}
            className={`flex-1 min-w-max py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'overview' ? 'bg-pink-500 text-white' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <Baby className="w-4 h-4 inline mr-2" />
            {t('pregnancy.tabOverview')}
          </button>
          <button
            onClick={() => setActiveTab('weekly')}
            className={`flex-1 min-w-max py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'weekly' ? 'bg-pink-500 text-white' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <Calendar className="w-4 h-4 inline mr-2" />
            {t('pregnancy.tabWeekly')}
          </button>
          <button
            onClick={() => setActiveTab('appointments')}
            className={`flex-1 min-w-max py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'appointments' ? 'bg-pink-500 text-white' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <Stethoscope className="w-4 h-4 inline mr-2" />
            {t('pregnancy.tabAppointments')}
          </button>
          <button
            onClick={() => setActiveTab('education')}
            className={`flex-1 min-w-max py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'education' ? 'bg-pink-500 text-white' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <BookOpen className="w-4 h-4 inline mr-2" />
            {t('pregnancy.tabEducation')}
          </button>
        </div>

        {/* Tab Content */}
        <div className="space-y-6">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="border-2 border-pink-200">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Baby className="w-5 h-5 mr-2 text-pink-600" />
                    {t('pregnancy.pregnancyStatus')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">
                      {t('pregnancy.currentWeek')}: {currentWeek
                        ? `${t('pregnancy.weekOf40', { week: currentWeek })} — ${trimesterLabel}`
                        : t('common.notSet')}
                    </p>
                    <p className="text-sm text-gray-600">
                      {t('pregnancy.dueDate')}: {dueDate
                        ? format(new Date(dueDate), 'PPP')
                        : t('common.notSet')}
                    </p>
                    <Button
                      className="bg-pink-600 hover:bg-pink-700 mt-4"
                      onClick={() => {
                        setDueDateInput(dueDate ?? '');
                        setDialogOpen(true);
                      }}
                    >
                      {t('pregnancy.updateInfo')}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-2 border-purple-200">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    🤱🏿 {t('pregnancy.babyDevelopment')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">{t('pregnancy.babyDevelopmentDesc')}</p>
                    <Button
                      className="bg-purple-600 hover:bg-purple-700 mt-4"
                      onClick={() => setActiveTab('weekly')}
                    >
                      {t('pregnancy.viewDevelopment')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'weekly' && (
            <Card>
              <CardHeader>
                <CardTitle>{t('pregnancy.weeklyGuideTitle')}</CardTitle>
                <CardDescription>{t('pregnancy.weeklyGuideDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-gray-600">{t('pregnancy.weeklyGuideHint')}</p>
                  {currentWeek && (
                    <p className="text-pink-700 font-semibold">
                      {t('pregnancy.weekOf40', { week: currentWeek })} — {trimesterLabel}
                    </p>
                  )}
                  <Link to="/cycle-tracking">
                    <Button className="bg-pink-600 hover:bg-pink-700">{t('pregnancy.viewCurrentWeek')}</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'appointments' && (
            <Card>
              <CardHeader>
                <CardTitle>{t('pregnancy.appointmentsTitle')}</CardTitle>
                <CardDescription>{t('pregnancy.appointmentsDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-gray-600">{t('pregnancy.appointmentsHint')}</p>
                  <Link to="/emergency-contacts">
                    <Button className="bg-pink-600 hover:bg-pink-700">{t('pregnancy.addAppointment')}</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'education' && (
            <Card>
              <CardHeader>
                <CardTitle>{t('pregnancy.educationTitle')}</CardTitle>
                <CardDescription>{t('pregnancy.educationDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-gray-600">{t('pregnancy.educationHint')}</p>
                  <Link to="/communities">
                    <Button className="bg-pink-600 hover:bg-pink-700">{t('pregnancy.exploreResources')}</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Due date dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('pregnancy.setDueDate')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="due-date">{t('pregnancy.dueDate')}</Label>
            <Input
              id="due-date"
              type="date"
              value={dueDateInput}
              onChange={(e) => setDueDateInput(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              className="bg-pink-600 hover:bg-pink-700"
              onClick={saveDueDate}
              disabled={saving || !dueDateInput}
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

export default PregnancyCare;
