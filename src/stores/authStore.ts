import { create } from 'zustand';
import { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { Profile } from '@/types';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  setSession: (session: Session | null) => void;
  fetchProfile: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  profile: null,
  loading: true,

  setSession: (session) => {
    set({ session, loading: false });
    if (session) get().fetchProfile();
  },

  fetchProfile: async () => {
    const { session } = get();
    if (!session) return;

    // Apply decay on every session load
    await supabase.rpc('apply_point_decay', { p_user_id: session.user.id });

    const { data } = await supabase
      .from('profiles')
      .select('*, neighborhood:neighborhoods(*)')
      .eq('id', session.user.id)
      .single();

    if (data) set({ profile: data as Profile });
  },

  updateProfile: async (updates) => {
    const { session } = get();
    if (!session) return;

    const { data } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', session.user.id)
      .select('*, neighborhood:neighborhoods(*)')
      .single();

    if (data) set({ profile: data as Profile });
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, profile: null });
  },
}));
