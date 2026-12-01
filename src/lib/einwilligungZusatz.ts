import type { ZweckText } from './einwilligungTexte';

/**
 * Zusatz-Texte für Einwilligung Fassung 2 (01.12.2026): Zweck „Marketing“, die einmalige Nachfrage
 * für Besucher mit Fassung 1, Namen zusätzlicher Dienste. Entwurf, der Anwalt prüft mit.
 * Schwedisch und Norwegisch sind nicht muttersprachlich gegengelesen.
 */
export interface ZusatzTexte {
  marketing: ZweckText;
  nachfrage: { titel: string; text: string; ja: string; nein: string; einstellungen: string };
  dienste: { ga4: string; clarity: string; linkedin: string; googleAds: string; meta: string; umfragen: string };
  /** Satzanfang für zusätzliche Dienste in der ersten Frage. */
  ausserdem: string;
}

const DE: ZusatzTexte = {
  ausserdem: 'Mit Ihrer Zustimmung außerdem:',
  marketing: {
    name: 'Marketing', text: 'LinkedIn und Werbenetze messen, welche Beiträge und Anzeigen zu Ihnen führen',
    dienst: '', zweck: 'Reichweite unserer Beiträge und Anzeigen messen; Auswertung nur als Anteile', dauer: 'bis zu 6 Monate',
  },
  nachfrage: {
    titel: 'Eine Frage noch',
    text: 'Wir möchten zusätzlich messen, welche LinkedIn-Beiträge und Anzeigen Besucher zu Matchunt führen. Dürfen wir dafür „Marketing“ nutzen? Ihre übrige Auswahl bleibt, wie sie ist.',
    ja: 'Erlauben', nein: 'Nicht erlauben', einstellungen: 'Einstellungen',
  },
  dienste: {
    ga4: 'Google Analytics 4 (Google, USA)', clarity: 'Microsoft Clarity (Microsoft, USA)', linkedin: 'LinkedIn Insight Tag (LinkedIn, Irland/USA)',
    googleAds: 'Google Ads (Google, USA)', meta: 'Meta Pixel (Meta, Irland/USA)', umfragen: 'kurze Umfragen und Chat',
  },
};

const EN: ZusatzTexte = {
  ausserdem: 'With your consent also:',
  marketing: {
    name: 'Marketing', text: 'LinkedIn and ad networks measure which posts and ads bring you to us',
    dienst: '', zweck: 'Measure the reach of our posts and ads; reported only as shares', dauer: 'up to 6 months',
  },
  nachfrage: {
    titel: 'One more question',
    text: 'We would also like to measure which LinkedIn posts and ads bring visitors to Matchunt. May we use “Marketing” for this? Your other choices stay as they are.',
    ja: 'Allow', nein: 'Don’t allow', einstellungen: 'Settings',
  },
  dienste: {
    ga4: 'Google Analytics 4 (Google, USA)', clarity: 'Microsoft Clarity (Microsoft, USA)', linkedin: 'LinkedIn Insight Tag (LinkedIn, Ireland/USA)',
    googleAds: 'Google Ads (Google, USA)', meta: 'Meta Pixel (Meta, Ireland/USA)', umfragen: 'short surveys and chat',
  },
};

const SV: ZusatzTexte = {
  ausserdem: 'Med ditt samtycke även:',
  marketing: {
    name: 'Marknadsföring', text: 'LinkedIn och annonsnätverk mäter vilka inlägg och annonser som leder dig till oss',
    dienst: '', zweck: 'Mäta räckvidden för våra inlägg och annonser; endast som andelar', dauer: 'upp till 6 månader',
  },
  nachfrage: {
    titel: 'En fråga till',
    text: 'Vi vill också mäta vilka LinkedIn-inlägg och annonser som leder besökare till Matchunt. Får vi använda ”Marknadsföring” för detta? Dina övriga val förblir oförändrade.',
    ja: 'Tillåt', nein: 'Tillåt inte', einstellungen: 'Inställningar',
  },
  dienste: {
    ga4: 'Google Analytics 4 (Google, USA)', clarity: 'Microsoft Clarity (Microsoft, USA)', linkedin: 'LinkedIn Insight Tag (LinkedIn, Irland/USA)',
    googleAds: 'Google Ads (Google, USA)', meta: 'Meta Pixel (Meta, Irland/USA)', umfragen: 'korta enkäter och chatt',
  },
};

const NB: ZusatzTexte = {
  ausserdem: 'Med ditt samtykke også:',
  marketing: {
    name: 'Markedsføring', text: 'LinkedIn og annonsenettverk måler hvilke innlegg og annonser som fører deg til oss',
    dienst: '', zweck: 'Måle rekkevidden til innleggene og annonsene våre; kun som andeler', dauer: 'opptil 6 måneder',
  },
  nachfrage: {
    titel: 'Ett spørsmål til',
    text: 'Vi vil også måle hvilke LinkedIn-innlegg og annonser som fører besøkende til Matchunt. Kan vi bruke «Markedsføring» til dette? De andre valgene dine forblir som de er.',
    ja: 'Tillat', nein: 'Ikke tillat', einstellungen: 'Innstillinger',
  },
  dienste: {
    ga4: 'Google Analytics 4 (Google, USA)', clarity: 'Microsoft Clarity (Microsoft, USA)', linkedin: 'LinkedIn Insight Tag (LinkedIn, Irland/USA)',
    googleAds: 'Google Ads (Google, USA)', meta: 'Meta Pixel (Meta, Irland/USA)', umfragen: 'korte undersøkelser og chat',
  },
};

export const ZUSATZ_TEXTE = { de: DE, en: EN, sv: SV, nb: NB } as const;
