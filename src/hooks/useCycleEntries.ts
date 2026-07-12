import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Database } from '@/integrations/supabase/types';

export type CycleEntry = Database['public']['Tables']['cycle_entries']['Row'];

export type NewCycleEntry = Omit<
  Database['public']['Tables']['cycle_entries']['Insert'],
  'user_id' | 'id' | 'created_at'
>;

export const useCycleEntries = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['cycle-entries', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<CycleEntry[]> => {
      const { data, error } = await supabase
        .from('cycle_entries')
        .select('*')
        .order('entry_date', { ascending: false })
        .limit(100);

      if (error) throw error;
      return data ?? [];
    },
  });
};

export const useAddCycleEntry = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (entry: NewCycleEntry) => {
      if (!user) throw new Error('not-authenticated');

      const { data, error } = await supabase
        .from('cycle_entries')
        .insert({ ...entry, user_id: user.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cycle-entries', user?.id] });
    },
  });
};
