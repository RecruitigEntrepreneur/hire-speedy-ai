// W24 · Themen auf dem Gerät speichern (IndexedDB, kleine eigene Hilfsfunktion ohne Bibliothek).
// Gespeichert werden nur Kursinhalte (Titel, Lesetext, Vorlage), keine Notizen und keine Antworten.
// Die Einträge tragen die Nutzer-ID, damit auf einem geteilten Gerät jede Person nur ihre sieht.
import { useCallback, useEffect, useState } from 'react';

const DB_NAME = 'matchunt-akademie-unterwegs';
const STORE = 'themen';
const EREIGNIS = 'ak-unterwegs-geaendert';

export interface Gespeichert {
  id: string;
  user_id: string;
  nummer: string | null;
  titel: string;
  body: string;
  vorlage_title: string | null;
  vorlage_body: string | null;
  gespeichert_am: string;
  bytes: number;
}

let offen: Promise<IDBDatabase> | null = null;

function datenbank(): Promise<IDBDatabase> {
  if (offen) return offen;
  offen = new Promise((ok, fehler) => {
    if (typeof indexedDB === 'undefined') { fehler(new Error('Dieser Browser kann nichts auf dem Gerät speichern.')); return; }
    const anfrage = indexedDB.open(DB_NAME, 1);
    anfrage.onupgradeneeded = () => {
      const db = anfrage.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }).createIndex('user_id', 'user_id');
    };
    anfrage.onsuccess = () => ok(anfrage.result);
    anfrage.onerror = () => { offen = null; fehler(anfrage.error ?? new Error('Speicher auf dem Gerät nicht erreichbar.')); };
  });
  return offen;
}

function warte<T>(anfrage: IDBRequest<T>): Promise<T> {
  return new Promise((ok, fehler) => {
    anfrage.onsuccess = () => ok(anfrage.result);
    anfrage.onerror = () => fehler(anfrage.error);
  });
}

async function laden(userId: string): Promise<Gespeichert[]> {
  const db = await datenbank();
  const alle = await warte<Gespeichert[]>(db.transaction(STORE, 'readonly').objectStore(STORE).index('user_id').getAll(userId));
  return alle.sort((a, b) => (a.nummer ?? '').localeCompare(b.nummer ?? '', 'de', { numeric: true }));
}

export async function speichern(eintrag: Omit<Gespeichert, 'bytes' | 'gespeichert_am'>) {
  const voll: Gespeichert = { ...eintrag, gespeichert_am: new Date().toISOString(), bytes: 0 };
  voll.bytes = new Blob([JSON.stringify(voll)]).size;
  const db = await datenbank();
  await warte(db.transaction(STORE, 'readwrite').objectStore(STORE).put(voll));
  window.dispatchEvent(new Event(EREIGNIS));
}

export async function entfernen(id: string) {
  const db = await datenbank();
  await warte(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id));
  window.dispatchEvent(new Event(EREIGNIS));
}

/** Alle gespeicherten Themen der Person; aktualisiert sich, wenn irgendwo gespeichert oder entfernt wird. */
export function useGespeichert(userId: string | undefined) {
  const [liste, setListe] = useState<Gespeichert[] | null>(null);
  const [fehler, setFehler] = useState('');
  const neu = useCallback(() => {
    if (!userId) return;
    laden(userId).then(setListe).catch((e: Error) => { setFehler(e.message); setListe([]); });
  }, [userId]);
  useEffect(() => {
    neu();
    window.addEventListener(EREIGNIS, neu);
    return () => window.removeEventListener(EREIGNIS, neu);
  }, [neu]);
  return { liste, fehler };
}

export const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('de-DE')} KB`;
