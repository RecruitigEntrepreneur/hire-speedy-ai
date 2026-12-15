import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { Kasten, Laden, Leer } from '@/components/admin/nutzung/teile';

/** Website & Besucher › Chat (Etappe D, 01.12.2026): Nachrichten von der Website beantworten. */
type Chat = {
  id: string; name: string | null; email: string | null; seite: string | null; sprache: string | null;
  status: 'offen' | 'erledigt'; created_at: string; letzte_at: string;
  nachrichten: { von: 'besucher' | 'team'; text: string; zeit: string; wer: string | null }[];
};

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

export function ChatsAdmin() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<'offen' | 'erledigt'>('offen');
  const chats = useQuery({
    queryKey: ['website-chats', status],
    queryFn: async () => { const { data, error } = await rpc('admin_website_chats', { p_status: status }); if (error) throw new Error(error.message); return (data ?? []) as Chat[]; },
    refetchInterval: 30_000,
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1 text-xs">
        {(['offen', 'erledigt'] as const).map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)}
            className={cn('rounded-md px-2 py-1', status === s ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {s === 'offen' ? 'Offen' : 'Erledigt'}
          </button>
        ))}
        <span className="ml-auto text-muted-foreground">Der Chat erscheint auf der Website, wenn er unter Nutzung &amp; Verhalten › Steuern an ist.</span>
      </div>
      {chats.isLoading ? <Laden /> : chats.error ? <Leer>Die Chats konnten nicht geladen werden (Migration noch nicht ausgeführt?).</Leer>
        : (chats.data ?? []).length === 0 ? <Leer>{status === 'offen' ? 'Keine offenen Nachrichten.' : 'Noch nichts erledigt.'}</Leer>
        : (chats.data ?? []).map((c) => <ChatKarte key={c.id} chat={c} neu={() => qc.invalidateQueries({ queryKey: ['website-chats'] })} />)}
    </div>
  );
}

function ChatKarte({ chat, neu }: { chat: Chat; neu: () => Promise<unknown> }) {
  const [antwort, setAntwort] = useState('');
  const [busy, setBusy] = useState(false);
  const antworten = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('website-chat', { body: { action: 'antworten', chat_id: chat.id, text: antwort.trim() } });
    setBusy(false);
    if (error) { toast.error('Antwort ging nicht (Function „website-chat“ ausgerollt?).'); return; }
    toast.success(data?.gemailt ? 'Antwort gesendet, auch per Mail.' : 'Antwort gesendet (erscheint im Chat auf der Website).');
    setAntwort('');
    await neu();
  };
  const status = async (s: 'offen' | 'erledigt') => {
    const { error } = await rpc('admin_website_chat_status', { p_chat: chat.id, p_status: s });
    if (error) toast.error(error.message); else await neu();
  };
  return (
    <Kasten titel={chat.name || 'Besucher'}
      rechts={<span className="text-xs text-muted-foreground">{chat.email ?? 'ohne E-Mail'} · {chat.seite ?? '/'} · {format(new Date(chat.letzte_at), 'dd.MM. HH:mm', { locale: de })}</span>}>
      <div className="space-y-2 text-sm">
        {chat.nachrichten.map((m, i) => (
          <div key={i} className={cn('rounded-lg px-3 py-2', m.von === 'team' ? 'ml-10 bg-muted' : 'mr-10 border')}>
            <p className="text-[11px] text-muted-foreground">{m.von === 'team' ? (m.wer ?? 'Matchunt') : 'Besucher'} · {format(new Date(m.zeit), 'dd.MM. HH:mm', { locale: de })}</p>
            <p className="whitespace-pre-wrap">{m.text}</p>
          </div>
        ))}
      </div>
      <Textarea value={antwort} onChange={(e) => setAntwort(e.target.value)} rows={2} className="mt-3" placeholder={chat.email ? 'Antwort (geht auch per Mail raus)' : 'Antwort (erscheint, wenn der Besucher den Chat wieder öffnet)'} />
      <div className="mt-2 flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={() => void status(chat.status === 'offen' ? 'erledigt' : 'offen')}>
          {chat.status === 'offen' ? 'Erledigt' : 'Wieder öffnen'}
        </Button>
        <Button size="sm" disabled={busy || !antwort.trim()} onClick={() => void antworten()}>Antworten</Button>
      </div>
    </Kasten>
  );
}
