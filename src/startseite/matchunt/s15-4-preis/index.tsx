// Sektion 15.4 (25.11.2026): wie 15.3, dazu die Essenz aus Sektion 68 – die blaue Säule trägt „erfolgsbasiert“.
import { PreisGeschwaerzt } from "../s15-3-preis/PreisGeschwaerzt";
import "./s154.css";

// 13.12.2026 (Marko): auf der Startseite hält die Seite beim Hereinscrollen an, bis die Animation fertig ist.
export default function PreisErfolgsbasiert() { return <PreisGeschwaerzt erfolg halten />; }
