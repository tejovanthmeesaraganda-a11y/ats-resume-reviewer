import { useState, useEffect } from 'react';
import { Database, History, User, LogIn, ChevronDown } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';

interface SupabaseStatusBadgeProps {
  onOpenSettings: () => void;
  onOpenHistory: () => void;
}

export function SupabaseStatusBadge({ onOpenSettings, onOpenHistory }: SupabaseStatusBadgeProps) {
  const { user, isConfigured } = useAuth();
  const [configured, setConfigured] = useState(isConfigured);

  useEffect(() => {
    setConfigured(isSupabaseConfigured());
  }, [isConfigured]);

  return (
    <div className="flex items-center gap-2">
      {/* Saved History Button */}
      <button
        onClick={onOpenHistory}
        className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-all shadow-sm"
        title="View Saved Analyses & Screenings"
      >
        <History className="h-3.5 w-3.5 text-sky-400" />
        <span>History</span>
      </button>

      {/* Supabase Status & Settings Button */}
      <button
        onClick={onOpenSettings}
        className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all shadow-sm ${
          configured
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
            : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <Database className="h-3.5 w-3.5 text-emerald-400" />
          <span className="flex h-2 w-2 relative">
            <span
              className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                configured ? 'animate-ping bg-emerald-400' : 'bg-slate-500'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                configured ? 'bg-emerald-500' : 'bg-slate-500'
              }`}
            />
          </span>
          <span className="hidden sm:inline">
            {configured ? (user ? user.email?.split('@')[0] : 'Supabase') : 'Connect Supabase'}
          </span>
        </div>
      </button>
    </div>
  );
}
