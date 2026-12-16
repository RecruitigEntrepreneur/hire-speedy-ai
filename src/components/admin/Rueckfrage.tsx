import { useState, type ReactNode } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

/**
 * Rückfrage vor Aktionen, die etwas verschicken, buchen oder für viele gelten (10.12.2026).
 * Gebrauch: const frage = useRueckfrage(); … onClick={() => frage.stelle({ titel, text, knopf, los })} … {frage.dialog}
 */
export interface Frage { titel: string; text: ReactNode; knopf: string; los: () => void }

export function useRueckfrage() {
  const [frage, setFrage] = useState<Frage | null>(null);
  const dialog = (
    <AlertDialog open={!!frage} onOpenChange={(o) => !o && setFrage(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{frage?.titel}</AlertDialogTitle>
          <AlertDialogDescription>{frage?.text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction onClick={() => { const f = frage; setFrage(null); f?.los(); }}>{frage?.knopf}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { stelle: setFrage, dialog };
}
