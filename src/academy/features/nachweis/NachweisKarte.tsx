import { MatchuntLogo } from '@/components/ui/MatchuntLogo';
import { monatJahr } from '../zulassung/zeit';

// Karte des Abschlusses (weiße Karte, wie für „Deine Zertifikate“ im Partnerstatus festgelegt).
// ◆ Später: QR-Code zur Prüfseite und ein Abzeichen im Open-Badges-Format.
export function NachweisKarte({ jahr, name, nummer, gueltigBis }: { jahr: number; name: string; nummer: string; gueltigBis: string }) {
  return (
    <div className="nw-karte">
      <div className="flex items-center gap-2">
        <MatchuntLogo size={24} />
        <span className="font-semibold">Matchunt Akademie</span>
      </div>
      <p className="nw-karte-titel mt-8 mb-0">Abschluss {jahr}</p>
      <p className="nw-karte-name mt-2 mb-0">{name}</p>
      <p className="ak-klein ak-zahl mt-6 mb-0">Nr. {nummer} · gültig bis {monatJahr(gueltigBis)}</p>
      <p className="ak-klein mt-1 mb-0">Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.</p>
    </div>
  );
}
