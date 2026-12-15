// Sektion 15.5 (13.12.2026, Marko: „zeig uns B, 3 Sekunden“): wie 15.4 mit Anhalten, aber Ablauf B in 3 s – der Satz
// „Über Geld spricht man nicht.“ steht gleich an seinem Platz oben links, die Fläche daneben ist leer, dann kommt der
// Rest als Antwort. Zum Vergleich mit 15.4 (Ablauf A, 2,5 s, Satz erst groß in der Mitte).
import { PreisGeschwaerzt } from "../s15-3-preis/PreisGeschwaerzt";
import "../s15-4-preis/s154.css";
import "./s155.css";

export default function PreisAblaufB() { return <PreisGeschwaerzt erfolg halten ablauf="b" />; }
