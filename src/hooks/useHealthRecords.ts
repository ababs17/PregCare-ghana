import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Database } from '@/integrations/supabase/types';

export type HealthRecord = Database['public']['Tables']['health_records']['Row'];

export type NewHealthRecord = Omit<
  Database['public']['Tables']['health_records']['Insert'],
  'user_id' | 'id' | 'created_at'
>;

export const useHealthRecords = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['health-records', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<HealthRecord[]> => {
      const { data, error } = await supabase
        .from('health_records')
        .select('*')
        .order('recorded_at', { ascending: false })
        .limit(200);

      if (error) throw error;
      return data ?? [];
    },
  });
};

export const useAddHealthRecord = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (record: NewHealthRecord) => {
      if (!user) throw new Error('not-authenticated');

      const { data, error } = await supabase
        .from('health_records')
        .insert({ ...record, user_id: user.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['health-records', user?.id] });
    },
  });
};
