-- PregCareGh: complete database setup for a NEW Supabase project.
-- Paste this whole file into the Supabase Dashboard SQL Editor and Run once.
-- (It is the concatenation of all migrations in supabase/migrations/, in order.)

-- ============================================================
-- From: 20250614210418-93d91731-3c04-4822-971a-90e1a69997b0.sql
-- ============================================================
-- Create a profiles table to store additional user information
CREATE TABLE public.profiles (
  id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Create policies for profiles table
CREATE POLICY "Users can view their own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to automatically create profile when user signs up
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- From: 20250614214723-27bead19-65c0-4e0b-9557-f5396b879f33.sql
-- ============================================================
-- Add the missing columns to the profiles table
ALTER TABLE public.profiles 
ADD COLUMN phone TEXT,
ADD COLUMN age INTEGER,
ADD COLUMN location TEXT,
ADD COLUMN emergency_contact TEXT,
ADD COLUMN medical_conditions TEXT;

-- ============================================================
-- From: 20250614225056-542d6978-e393-46f9-aee8-770eeaceed20.sql
-- ============================================================
-- Create table for healthcare facilities
CREATE TABLE public.healthcare_facilities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- 'hospital', 'clinic', 'pharmacy', 'maternity_center'
  address TEXT NOT NULL,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  phone TEXT,
  email TEXT,
  emergency_phone TEXT,
  services TEXT[], -- array of services offered
  operating_hours JSONB, -- operating hours by day
  rating DECIMAL(2, 1) DEFAULT 0,
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for healthcare professionals
CREATE TABLE public.healthcare_professionals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  name TEXT NOT NULL,
  specialization TEXT NOT NULL,
  license_number TEXT,
  facility_id UUID REFERENCES public.healthcare_facilities(id),
  phone TEXT NOT NULL,
  email TEXT,
  emergency_phone TEXT,
  notes TEXT,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for emergency contacts (personal)
CREATE TABLE public.emergency_contacts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT,
  is_primary BOOLEAN DEFAULT false,
  priority INTEGER DEFAULT 1, -- 1 = highest priority
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for risk alerts and notifications
CREATE TABLE public.risk_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  alert_type TEXT NOT NULL, -- 'blood_pressure', 'heart_rate', 'temperature', 'medication', 'emergency'
  severity TEXT NOT NULL, -- 'low', 'medium', 'high', 'critical'
  title TEXT NOT NULL,
  description TEXT,
  data JSONB, -- additional alert data
  triggered_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  acknowledged_at TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE,
  notifications_sent BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for notification logs
CREATE TABLE public.notification_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  alert_id UUID REFERENCES public.risk_alerts(id) NOT NULL,
  recipient_type TEXT NOT NULL, -- 'healthcare_professional', 'emergency_contact', 'facility'
  recipient_id UUID NOT NULL, -- references the specific recipient
  method TEXT NOT NULL, -- 'sms', 'email', 'push', 'call'
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'sent', 'delivered', 'failed'
  sent_at TIMESTAMP WITH TIME ZONE,
  delivered_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add Row Level Security
ALTER TABLE public.healthcare_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.healthcare_professionals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risk_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for healthcare_facilities (public read access for proximity search)
CREATE POLICY "Anyone can view healthcare facilities" 
  ON public.healthcare_facilities 
  FOR SELECT 
  USING (true);

-- RLS Policies for healthcare_professionals
CREATE POLICY "Users can view their own healthcare professionals" 
  ON public.healthcare_professionals 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own healthcare professionals" 
  ON public.healthcare_professionals 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own healthcare professionals" 
  ON public.healthcare_professionals 
  FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own healthcare professionals" 
  ON public.healthcare_professionals 
  FOR DELETE 
  USING (auth.uid() = user_id);

-- RLS Policies for emergency_contacts
CREATE POLICY "Users can view their own emergency contacts" 
  ON public.emergency_contacts 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own emergency contacts" 
  ON public.emergency_contacts 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own emergency contacts" 
  ON public.emergency_contacts 
  FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own emergency contacts" 
  ON public.emergency_contacts 
  FOR DELETE 
  USING (auth.uid() = user_id);

-- RLS Policies for risk_alerts
CREATE POLICY "Users can view their own risk alerts" 
  ON public.risk_alerts 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own risk alerts" 
  ON public.risk_alerts 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own risk alerts" 
  ON public.risk_alerts 
  FOR UPDATE 
  USING (auth.uid() = user_id);

-- RLS Policies for notification_logs
CREATE POLICY "Users can view notification logs for their alerts" 
  ON public.notification_logs 
  FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM public.risk_alerts 
      WHERE risk_alerts.id = notification_logs.alert_id 
      AND risk_alerts.user_id = auth.uid()
    )
  );

-- Insert some sample healthcare facilities in Ghana
INSERT INTO public.healthcare_facilities (name, type, address, latitude, longitude, phone, emergency_phone, services, operating_hours, verified) VALUES
('Korle Bu Teaching Hospital', 'hospital', 'Guggisberg Ave, Korle Bu, Accra', 5.5474, -0.2316, '+233302665401', '+233302665401', ARRAY['emergency', 'maternity', 'surgery', 'cardiology'], '{"monday": "24/7", "tuesday": "24/7", "wednesday": "24/7", "thursday": "24/7", "friday": "24/7", "saturday": "24/7", "sunday": "24/7"}', true),
('37 Military Hospital', 'hospital', '37 Station, Accra', 5.5701, -0.1870, '+233302776111', '+233302776111', ARRAY['emergency', 'maternity', 'surgery'], '{"monday": "24/7", "tuesday": "24/7", "wednesday": "24/7", "thursday": "24/7", "friday": "24/7", "saturday": "24/7", "sunday": "24/7"}', true),
('Legon Hospital', 'hospital', 'University of Ghana, Legon', 5.6508, -0.1870, '+233302500381', '+233302500381', ARRAY['emergency', 'maternity', 'outpatient'], '{"monday": "6:00-22:00", "tuesday": "6:00-22:00", "wednesday": "6:00-22:00", "thursday": "6:00-22:00", "friday": "6:00-22:00", "saturday": "8:00-20:00", "sunday": "8:00-20:00"}', true),
('Ridge Hospital', 'hospital', 'Castle Rd, Ridge, Accra', 5.5701, -0.1957, '+233302776111', '+233302776111', ARRAY['emergency', 'maternity', 'pediatrics'], '{"monday": "24/7", "tuesday": "24/7", "wednesday": "24/7", "thursday": "24/7", "friday": "24/7", "saturday": "24/7", "sunday": "24/7"}', true),
('Marie Stopes Clinic', 'clinic', 'Osu, Accra', 5.5515, -0.1774, '+233302761641', '+233302761641', ARRAY['maternity', 'family_planning', 'reproductive_health'], '{"monday": "8:00-17:00", "tuesday": "8:00-17:00", "wednesday": "8:00-17:00", "thursday": "8:00-17:00", "friday": "8:00-17:00", "saturday": "8:00-14:00", "sunday": "closed"}', true);

-- Create function to calculate distance between two points
CREATE OR REPLACE FUNCTION public.calculate_distance(lat1 decimal, lon1 decimal, lat2 decimal, lon2 decimal)
RETURNS decimal
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT (
    6371 * acos(
      cos(radians(lat1)) * cos(radians(lat2)) * cos(radians(lon2) - radians(lon1)) +
      sin(radians(lat1)) * sin(radians(lat2))
    )
  )::decimal(10,2);
$$;

-- Create function to get nearby healthcare facilities
CREATE OR REPLACE FUNCTION public.get_nearby_facilities(user_lat decimal, user_lon decimal, radius_km decimal DEFAULT 10)
RETURNS TABLE (
  id uuid,
  name text,
  type text,
  address text,
  phone text,
  emergency_phone text,
  services text[],
  distance_km decimal
)
LANGUAGE sql
STABLE
AS $$
  SELECT 
    f.id,
    f.name,
    f.type,
    f.address,
    f.phone,
    f.emergency_phone,
    f.services,
    public.calculate_distance(user_lat, user_lon, f.latitude, f.longitude) as distance_km
  FROM public.healthcare_facilities f
  WHERE f.latitude IS NOT NULL AND f.longitude IS NOT NULL
    AND public.calculate_distance(user_lat, user_lon, f.latitude, f.longitude) <= radius_km
  ORDER BY distance_km ASC;
$$;

-- ============================================================
-- From: 20250615002500-security-fixes.sql
-- ============================================================
-- Security Fix: Add missing WITH CHECK clauses to RLS policies for user-owned data

-- Fix profiles table policies
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" ON public.profiles
  FOR INSERT 
  WITH CHECK (auth.uid() = id);

-- Add RLS policies for emergency_contacts table
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own emergency contacts" ON public.emergency_contacts;
CREATE POLICY "Users can view their own emergency contacts" ON public.emergency_contacts
  FOR SELECT 
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own emergency contacts" ON public.emergency_contacts;
CREATE POLICY "Users can insert their own emergency contacts" ON public.emergency_contacts
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own emergency contacts" ON public.emergency_contacts;
CREATE POLICY "Users can update their own emergency contacts" ON public.emergency_contacts
  FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own emergency contacts" ON public.emergency_contacts;
CREATE POLICY "Users can delete their own emergency contacts" ON public.emergency_contacts
  FOR DELETE 
  USING (auth.uid() = user_id);

-- Add RLS policies for healthcare_professionals table
ALTER TABLE public.healthcare_professionals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own healthcare professionals" ON public.healthcare_professionals;
CREATE POLICY "Users can view their own healthcare professionals" ON public.healthcare_professionals
  FOR SELECT 
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own healthcare professionals" ON public.healthcare_professionals;
CREATE POLICY "Users can insert their own healthcare professionals" ON public.healthcare_professionals
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own healthcare professionals" ON public.healthcare_professionals;
CREATE POLICY "Users can update their own healthcare professionals" ON public.healthcare_professionals
  FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own healthcare professionals" ON public.healthcare_professionals;
CREATE POLICY "Users can delete their own healthcare professionals" ON public.healthcare_professionals
  FOR DELETE 
  USING (auth.uid() = user_id);

-- Add RLS policies for risk_alerts table
ALTER TABLE public.risk_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own risk alerts" ON public.risk_alerts;
CREATE POLICY "Users can view their own risk alerts" ON public.risk_alerts
  FOR SELECT 
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own risk alerts" ON public.risk_alerts;
CREATE POLICY "Users can insert their own risk alerts" ON public.risk_alerts
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own risk alerts" ON public.risk_alerts;
CREATE POLICY "Users can update their own risk alerts" ON public.risk_alerts
  FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Add RLS policies for notification_logs table
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own notification logs" ON public.notification_logs;
CREATE POLICY "Users can view their own notification logs" ON public.notification_logs
  FOR SELECT 
  USING (auth.uid() = recipient_id);

DROP POLICY IF EXISTS "Users can insert their own notification logs" ON public.notification_logs;
CREATE POLICY "Users can insert their own notification logs" ON public.notification_logs
  FOR INSERT 
  WITH CHECK (auth.uid() = recipient_id);

-- Make healthcare_facilities publicly readable (no user restrictions needed)
ALTER TABLE public.healthcare_facilities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view healthcare facilities" ON public.healthcare_facilities;
CREATE POLICY "Anyone can view healthcare facilities" ON public.healthcare_facilities
  FOR SELECT 
  USING (true);

-- ============================================================
-- From: 20260712090000-health-cycle-pregnancy-tracking.sql
-- ============================================================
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
