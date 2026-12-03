/**
 * Texte der Einwilligung (01.12.2026). Grundlage: Labor-Texte vom 24.11., angepasst:
 * nur PostHog mit Servern in Frankfurt, keine Werbung, gilt für Website und Aufnahme.
 * Schwedisch und Norwegisch sind nicht muttersprachlich gegengelesen.
 */

export interface ZweckText { name: string; text: string; dienst: string; zweck: string; dauer: string }

export interface EinwilligungTexte {
  e1: { titel: string; text: string; ablehnen: string; einstellungen: string; akzeptieren: string; danke: string };
  zentrale: {
    titel: string; intro: string; notwendig: string; notwendigText: string; immerAn: string;
    zwecke: { statistik: ZweckText; verbessern: ZweckText };
    dienst: string; zweck: string; dauer: string; empfaenger: string; empfaengerWert: string;
    /** {id} {zeit} {f} */
    idZeile: string; nochKeine: string; speichern: string; ablehnen: string; akzeptieren: string;
    schliessen: string; mehr: string; details: string;
  };
  impressum: string; datenschutz: string;
}

const DE: EinwilligungTexte = {
  e1: {
    titel: 'Helfen Sie uns, Matchunt besser zu machen',
    text: 'Wir möchten verstehen, wie Sie Website und Aufnahme nutzen und wo es hakt. Dafür nutzen wir PostHog mit Servern in Frankfurt; Eingaben und Texte werden immer geschwärzt. Sie entscheiden – jederzeit änderbar unter „Cookie-Einstellungen“ unten auf jeder Seite.',
    ablehnen: 'Nein, danke', einstellungen: 'Einstellungen', akzeptieren: 'Ja, gern helfen', danke: 'Danke, das hilft uns.',
  },
  zentrale: {
    titel: 'Ihre Datenschutz-Einstellungen',
    intro: 'Wählen Sie, was wir nutzen dürfen. Notwendiges ist immer an.',
    notwendig: 'Notwendig', notwendigText: 'Ihre Sprache und diese Auswahl merken', immerAn: 'immer an',
    zwecke: {
      statistik: {
        name: 'Statistik', text: 'Besuche, Seiten und Klicks zählen',
        dienst: 'PostHog, Server in Frankfurt (EU)', zweck: 'Besuche zählen, Wege und Absprünge verstehen', dauer: '12 Monate',
      },
      verbessern: {
        name: 'Seite verbessern', text: 'Heatmaps und Sitzungs-Aufzeichnungen, Eingaben und Texte geschwärzt',
        dienst: 'PostHog, Server in Frankfurt (EU)', zweck: 'sehen, wo die Seite hakt: Klicks, Mausbewegung, Scrollen, Ablauf', dauer: 'Aufzeichnungen 30 Tage, Heatmap-Daten 12 Monate',
      },
    },
    dienst: 'Dienst', zweck: 'Zweck', dauer: 'Speicherdauer', empfaenger: 'Empfänger', empfaengerWert: 'PostHog (Auftragsverarbeiter)',
    idZeile: 'Einwilligungs-ID {id} · gespeichert am {zeit} · Fassung {f}', nochKeine: 'Noch keine Auswahl gespeichert.',
    speichern: 'Auswahl speichern', ablehnen: 'Alle ablehnen', akzeptieren: 'Alle akzeptieren',
    schliessen: 'Schließen', mehr: 'Mehr dazu in der Datenschutzerklärung', details: 'Details',
  },
  impressum: 'Impressum', datenschutz: 'Datenschutz',
};

const EN: EinwilligungTexte = {
  e1: {
    titel: 'Help us make Matchunt better',
    text: "We'd like to understand how you use our website and intake and where things get stuck. For this we use PostHog with servers in Frankfurt; inputs and texts are always masked. It's your choice – you can change it any time under “Cookie settings” at the bottom of every page.",
    ablehnen: 'No, thanks', einstellungen: 'Settings', akzeptieren: 'Yes, happy to help', danke: 'Thank you, that helps us.',
  },
  zentrale: {
    titel: 'Your privacy settings',
    intro: 'Choose what we may use. Essentials are always on.',
    notwendig: 'Essential', notwendigText: 'Remember your language and this choice', immerAn: 'always on',
    zwecke: {
      statistik: {
        name: 'Statistics', text: 'Count visits, pages and clicks',
        dienst: 'PostHog, servers in Frankfurt (EU)', zweck: 'Count visits, understand paths and drop-offs', dauer: '12 months',
      },
      verbessern: {
        name: 'Improve the site', text: 'Heatmaps and session recordings, inputs and texts masked',
        dienst: 'PostHog, servers in Frankfurt (EU)', zweck: 'See where the site gets in the way: clicks, mouse movement, scrolling, flow', dauer: 'Recordings 30 days, heatmap data 12 months',
      },
    },
    dienst: 'Service', zweck: 'Purpose', dauer: 'Retention', empfaenger: 'Recipient', empfaengerWert: 'PostHog (processor)',
    idZeile: 'Consent ID {id} · saved on {zeit} · version {f}', nochKeine: 'No choice saved yet.',
    speichern: 'Save selection', ablehnen: 'Reject all', akzeptieren: 'Accept all',
    schliessen: 'Close', mehr: 'More in our privacy policy', details: 'Details',
  },
  impressum: 'Imprint', datenschutz: 'Privacy',
};

const SV: EinwilligungTexte = {
  e1: {
    titel: 'Hjälp oss att göra Matchunt bättre',
    text: 'Vi vill förstå hur du använder webbplatsen och registreringen och var det tar stopp. Till det använder vi PostHog med servrar i Frankfurt; inmatningar och texter maskeras alltid. Du bestämmer – och kan ändra när som helst under ”Cookie-inställningar” längst ned på varje sida.',
    ablehnen: 'Nej tack', einstellungen: 'Inställningar', akzeptieren: 'Ja, gärna', danke: 'Tack, det hjälper oss.',
  },
  zentrale: {
    titel: 'Dina integritetsinställningar',
    intro: 'Välj vad vi får använda. Det nödvändiga är alltid på.',
    notwendig: 'Nödvändigt', notwendigText: 'Komma ihåg ditt språk och detta val', immerAn: 'alltid på',
    zwecke: {
      statistik: {
        name: 'Statistik', text: 'Räkna besök, sidor och klick',
        dienst: 'PostHog, servrar i Frankfurt (EU)', zweck: 'Räkna besök, förstå vägar och avhopp', dauer: '12 månader',
      },
      verbessern: {
        name: 'Förbättra sidan', text: 'Värmekartor och sessionsinspelningar, inmatningar och texter maskerade',
        dienst: 'PostHog, servrar i Frankfurt (EU)', zweck: 'Se var sidan krånglar: klick, musrörelser, scrollning, flöde', dauer: 'Inspelningar 30 dagar, värmekartsdata 12 månader',
      },
    },
    dienst: 'Tjänst', zweck: 'Syfte', dauer: 'Lagringstid', empfaenger: 'Mottagare', empfaengerWert: 'PostHog (personuppgiftsbiträde)',
    idZeile: 'Samtyckes-ID {id} · sparat {zeit} · version {f}', nochKeine: 'Inget val sparat ännu.',
    speichern: 'Spara val', ablehnen: 'Avvisa alla', akzeptieren: 'Godkänn alla',
    schliessen: 'Stäng', mehr: 'Mer i integritetspolicyn', details: 'Detaljer',
  },
  impressum: 'Impressum', datenschutz: 'Integritet',
};

const NB: EinwilligungTexte = {
  e1: {
    titel: 'Hjelp oss å gjøre Matchunt bedre',
    text: 'Vi vil forstå hvordan du bruker nettstedet og registreringen, og hvor det stopper opp. Til dette bruker vi PostHog med servere i Frankfurt; inndata og tekster maskeres alltid. Du bestemmer – og kan endre det når som helst under «Cookie-innstillinger» nederst på hver side.',
    ablehnen: 'Nei takk', einstellungen: 'Innstillinger', akzeptieren: 'Ja, gjerne', danke: 'Takk, det hjelper oss.',
  },
  zentrale: {
    titel: 'Dine personverninnstillinger',
    intro: 'Velg hva vi får bruke. Det nødvendige er alltid på.',
    notwendig: 'Nødvendig', notwendigText: 'Huske språket ditt og dette valget', immerAn: 'alltid på',
    zwecke: {
      statistik: {
        name: 'Statistikk', text: 'Telle besøk, sider og klikk',
        dienst: 'PostHog, servere i Frankfurt (EU)', zweck: 'Telle besøk, forstå veier og frafall', dauer: '12 måneder',
      },
      verbessern: {
        name: 'Forbedre siden', text: 'Varmekart og øktopptak, inndata og tekster maskert',
        dienst: 'PostHog, servere i Frankfurt (EU)', zweck: 'Se hvor siden hakker: klikk, musebevegelser, rulling, flyt', dauer: 'Opptak 30 dager, varmekartdata 12 måneder',
      },
    },
    dienst: 'Tjeneste', zweck: 'Formål', dauer: 'Lagringstid', empfaenger: 'Mottaker', empfaengerWert: 'PostHog (databehandler)',
    idZeile: 'Samtykke-ID {id} · lagret {zeit} · versjon {f}', nochKeine: 'Ingen valg lagret ennå.',
    speichern: 'Lagre valg', ablehnen: 'Avvis alle', akzeptieren: 'Godta alle',
    schliessen: 'Lukk', mehr: 'Mer i personvernerklæringen', details: 'Detaljer',
  },
  impressum: 'Impressum', datenschutz: 'Personvern',
};

export const EINWILLIGUNG_TEXTE = { de: DE, en: EN, sv: SV, nb: NB } as const;

export const fuellen = (vorlage: string, werte: Record<string, string | number>) =>
  vorlage.replace(/\{(\w+)\}/g, (_m, k: string) => String(werte[k] ?? ''));
