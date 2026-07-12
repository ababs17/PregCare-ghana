
-- Health records for vital signs and symptom tracking
CREATE TABLE public.health_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL CHECK (record_type IN ('blood_pressure', 'temperature', 'weight', 'symptom')),
  systolic INTEGER CHECK (systolic IS NULL OR (systolic BETWEEN 50 AND 300)),
  diastolic INTEGER CHECK (diastolic IS NULL OR (diastolic BETWEEN 30 AND 200)),
  value NUMERIC,
  unit TEXT,
  symptoms TEXT[],
  notes TEXT,
  recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

ALTER TABLE public.health_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own health records" ON public.health_records
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own health records" ON public.health_records
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own health records" ON public.health_records
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own health records" ON public.health_records
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_health_records_user_recorded
  ON public.health_records (user_id, recorded_at DESC);

-- Daily cycle log entries (period, symptoms, mood, temperature)
CREATE TABLE public.cycle_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('period', 'symptoms', 'mood', 'temperature')),
  flow TEXT CHECK (flow IS NULL OR flow IN ('light', 'medium', 'heavy')),
  symptoms TEXT[],
  mood TEXT,
  temperature NUMERIC CHECK (temperature IS NULL OR (temperature BETWEEN 30 AND 45)),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

ALTER TABLE public.cycle_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own cycle entries" ON public.cycle_entries
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own cycle entries" ON public.cycle_entries
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own cycle entries" ON public.cycle_entries
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own cycle entries" ON public.cycle_entries
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_cycle_entries_user_date
  ON public.cycle_entries (user_id, entry_date DESC);

-- Pregnancy tracking fields on the user profile
ALTER TABLE public.profiles
  ADD COLUMN due_date DATE,
  ADD COLUMN pregnancy_start_date DATE,
  ADD COLUMN preferred_language TEXT DEFAULT 'en' CHECK (preferred_language IN ('en', 'tw', 'fr'));
