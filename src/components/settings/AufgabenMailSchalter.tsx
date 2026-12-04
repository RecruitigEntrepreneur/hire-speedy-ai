import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';

// Aufgaben-Mail (04.12.2026): Standard an. Keine Zeile in task_mail_settings = an.
type Row = { enabled: boolean } | null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (t: string) => any };

export function AufgabenMailSchalter({ du = false }: { du?: boolean }) {
  const { t } = useTranslation('common');
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(true);
  const [ready, setReady] = useState(false);
  const db = supabase as unknown as Db;

  useEffect(() => {
    if (!user?.id) return;
    let live = true;
    void db.from('task_mail_settings').select('enabled').eq('user_id', user.id).maybeSingle()
      .then(({ data }: { data: Row }) => { if (live) { setEnabled(data?.enabled !== false); setReady(true); } });
    return () => { live = false; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = async (v: boolean) => {
    if (!user?.id) return;
    setEnabled(v);
    const { error } = await db.from('task_mail_settings').upsert({ user_id: user.id, enabled: v, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) { setEnabled(!v); toast.error(t('taskMail.saveFailed')); }
  };

  return (
    <div className="flex items-start justify-between gap-4">
      <Label htmlFor="task_mail" className="font-normal leading-6">
        {t('taskMail.label')}
        <span className="block text-xs text-muted-foreground">{t(du ? 'taskMail.hintDu' : 'taskMail.hintSie')}</span>
      </Label>
      <Switch id="task_mail" checked={enabled} disabled={!ready} onCheckedChange={(v) => void change(v)} />
    </div>
  );
}
