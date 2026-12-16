// Akademie B, Sektion 1 „Einstieg“ (15.12.2026, Marko: „Akademie B“ aus Wireframe B). Die Übungskarte mit Herrn Brandt
// aus AK16, unverändert; nur die Texte links sind neu: Markos gewählte Überschrift „Headhunting ist ein Handwerk.
// Hier lernst du es.“, kein „sechs Wochen“, Knopf „Akademie starten“ und ein Sprung zu den Paketen.
// ⚠ Knopf führt bis zur Klärung in die Anmeldung der Akademie-App.
import AnrufProbieren, { type AnrufTexte } from "../ak16-anruf-probieren";

const TEXTE: AnrufTexte = {
  plaette: "Matchunt Akademie",
  titel: "Headhunting ist ein Handwerk.",
  farbwort: "Hier lernst du es.",
  satz: "Probier es gleich aus: Herr Brandt ist Vertriebsleiter und hat wenig Zeit. Was sagst du ihm?",
  knopf: "Akademie starten",
  link: "Pakete ansehen",
  linkZiel: "#pakete",
  eigeneZeile: true,
  ende: "Das ganze Gespräch übst du in der Akademie.",
};

export default function AkademieBEinstieg() {
  return <AnrufProbieren texte={TEXTE} />;
}
