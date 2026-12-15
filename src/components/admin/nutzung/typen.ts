export type Reiter = 'uebersicht' | 'weg' | 'kunden' | 'headhunter' | 'seiten' | 'personen' | 'aufzeichnungen' | 'technik' | 'mails' | 'steuern';

/** Wechselt den Reiter und setzt optional Adress-Parameter (z. B. { kunde: id }). */
export type Springe = (reiter: Reiter, extra?: Record<string, string>) => void;
