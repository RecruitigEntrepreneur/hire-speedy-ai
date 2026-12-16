/**
 * Orte für „Website & Besucher › Besucher“ (16.12.2026): deutsche Namen und ungefähre Lage für die Karte.
 *
 * PostHog liefert Stadt und Region aus der IP-Adresse, auf Englisch („Munich“, „Bavaria“). Koordinaten und
 * Postleitzahl löscht PostHog bei uns schon beim Eingang (Datenschutz). Für die Karte nehmen wir deshalb die
 * Stadtmitte aus dieser Liste; fehlt eine Stadt, die Mitte ihrer Region, sonst die Mitte des Landes
 * („Lage ungefähr“). Die Liste lässt sich jederzeit ergänzen.
 */

export const LAND_NAME: Record<string, string> = {
  DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz', HR: 'Kroatien', NL: 'Niederlande', SE: 'Schweden', NO: 'Norwegen',
  DK: 'Dänemark', BE: 'Belgien', LU: 'Luxemburg', FR: 'Frankreich', IT: 'Italien', PL: 'Polen', CZ: 'Tschechien',
  SI: 'Slowenien', HU: 'Ungarn', RS: 'Serbien', BA: 'Bosnien und Herzegowina', GB: 'Großbritannien', IE: 'Irland',
  ES: 'Spanien', PT: 'Portugal', FI: 'Finnland', GR: 'Griechenland', RO: 'Rumänien', BG: 'Bulgarien', SK: 'Slowakei',
  UA: 'Ukraine', TR: 'Türkei', US: 'USA', CA: 'Kanada', IN: 'Indien', CN: 'China', AE: 'Emirate', SG: 'Singapur',
};

export const STADT_NAME: Record<string, string> = {
  Munich: 'München', Cologne: 'Köln', Vienna: 'Wien', Zurich: 'Zürich', Nuremberg: 'Nürnberg', Hanover: 'Hannover',
  Brunswick: 'Braunschweig', Geneva: 'Genf', Lucerne: 'Luzern', 'St Gallen': 'St. Gallen', Gothenburg: 'Göteborg',
  Copenhagen: 'Kopenhagen', Brussels: 'Brüssel', Antwerp: 'Antwerpen', Milan: 'Mailand', Rome: 'Rom', Warsaw: 'Warschau',
  Krakow: 'Krakau', Prague: 'Prag', Belgrade: 'Belgrad', 'The Hague': 'Den Haag', Malmo: 'Malmö', Varazdin: 'Varaždin',
  Moenchengladbach: 'Mönchengladbach', Muenster: 'Münster', Dusseldorf: 'Düsseldorf', Saarbrucken: 'Saarbrücken',
  Wurzburg: 'Würzburg', Osnabruck: 'Osnabrück', Gottingen: 'Göttingen', Lubeck: 'Lübeck', Furth: 'Fürth',
  Tubingen: 'Tübingen', Lisbon: 'Lissabon', Athens: 'Athen', Bucharest: 'Bukarest', Luxembourg: 'Luxemburg',
};

export const REGION_NAME: Record<string, string> = {
  Bavaria: 'Bayern', 'North Rhine-Westphalia': 'Nordrhein-Westfalen', 'Lower Saxony': 'Niedersachsen', Hesse: 'Hessen',
  'Baden-Wurttemberg': 'Baden-Württemberg', 'Rhineland-Palatinate': 'Rheinland-Pfalz', Saxony: 'Sachsen',
  'Saxony-Anhalt': 'Sachsen-Anhalt', Thuringia: 'Thüringen', 'Lower Austria': 'Niederösterreich',
  'Upper Austria': 'Oberösterreich', Styria: 'Steiermark', Tyrol: 'Tirol', Carinthia: 'Kärnten', Vienna: 'Wien',
  Zurich: 'Zürich', Geneva: 'Genf', 'Basel-City': 'Basel-Stadt', Vaud: 'Waadt', Lucerne: 'Luzern', Ticino: 'Tessin',
  'City of Zagreb': 'Grad Zagreb', 'Split-Dalmatia': 'Split-Dalmatien', Istria: 'Istrien',
  'Primorje-Gorski Kotar': 'Primorje-Gorski kotar', 'Osijek-Baranja': 'Osijek-Baranja', 'North Holland': 'Nordholland',
  'South Holland': 'Südholland', 'Stockholm County': 'Stockholm', 'Vastra Gotaland': 'Västra Götaland', 'Skane County': 'Schonen',
  England: 'England', 'Île-de-France': 'Île-de-France', Lombardy: 'Lombardei',
};

export const stadtName = (s: string) => STADT_NAME[s] ?? s;
export const regionName = (r: string | null | undefined) => (r ? REGION_NAME[r] ?? r : '');
export const landName = (code: string, fallback?: string) => LAND_NAME[code] ?? fallback ?? code;

type Punkt = [number, number]; // [Breite, Länge]

/** Stadtmitten; Schlüssel „Land|Stadt“ mit dem englischen Namen aus PostHog. */
const STADT: Record<string, Punkt> = {
  // Deutschland
  'DE|Berlin': [52.52, 13.405], 'DE|Hamburg': [53.551, 9.994], 'DE|Munich': [48.137, 11.575], 'DE|Cologne': [50.938, 6.96],
  'DE|Frankfurt am Main': [50.11, 8.682], 'DE|Frankfurt': [50.11, 8.682], 'DE|Stuttgart': [48.776, 9.183],
  'DE|Düsseldorf': [51.227, 6.774], 'DE|Dusseldorf': [51.227, 6.774], 'DE|Dortmund': [51.514, 7.466], 'DE|Essen': [51.456, 7.012],
  'DE|Leipzig': [51.34, 12.375], 'DE|Bremen': [53.079, 8.802], 'DE|Dresden': [51.05, 13.738], 'DE|Hanover': [52.376, 9.732],
  'DE|Nuremberg': [49.452, 11.077], 'DE|Duisburg': [51.435, 6.763], 'DE|Bochum': [51.482, 7.216], 'DE|Wuppertal': [51.256, 7.151],
  'DE|Bielefeld': [52.03, 8.532], 'DE|Bonn': [50.737, 7.098], 'DE|Münster': [51.961, 7.626], 'DE|Muenster': [51.961, 7.626],
  'DE|Mannheim': [49.487, 8.466], 'DE|Karlsruhe': [49.007, 8.404], 'DE|Augsburg': [48.371, 10.898], 'DE|Wiesbaden': [50.082, 8.24],
  'DE|Gelsenkirchen': [51.518, 7.086], 'DE|Mönchengladbach': [51.18, 6.443], 'DE|Moenchengladbach': [51.18, 6.443],
  'DE|Brunswick': [52.269, 10.521], 'DE|Braunschweig': [52.269, 10.521], 'DE|Kiel': [54.323, 10.123], 'DE|Chemnitz': [50.828, 12.921],
  'DE|Aachen': [50.775, 6.084], 'DE|Halle': [51.483, 11.97], 'DE|Halle (Saale)': [51.483, 11.97], 'DE|Magdeburg': [52.121, 11.628],
  'DE|Freiburg': [47.999, 7.842], 'DE|Freiburg im Breisgau': [47.999, 7.842], 'DE|Krefeld': [51.339, 6.586], 'DE|Mainz': [49.993, 8.247],
  'DE|Lübeck': [53.866, 10.686], 'DE|Lubeck': [53.866, 10.686], 'DE|Erfurt': [50.978, 11.029], 'DE|Oberhausen': [51.47, 6.852],
  'DE|Rostock': [54.092, 12.099], 'DE|Kassel': [51.312, 9.48], 'DE|Hagen': [51.367, 7.463], 'DE|Potsdam': [52.391, 13.064],
  'DE|Saarbrücken': [49.234, 6.997], 'DE|Saarbrucken': [49.234, 6.997], 'DE|Hamm': [51.681, 7.816], 'DE|Ludwigshafen': [49.477, 8.445],
  'DE|Oldenburg': [53.144, 8.214], 'DE|Mülheim': [51.427, 6.883], 'DE|Osnabrück': [52.279, 8.047], 'DE|Osnabruck': [52.279, 8.047],
  'DE|Leverkusen': [51.046, 6.984], 'DE|Heidelberg': [49.399, 8.672], 'DE|Darmstadt': [49.873, 8.651], 'DE|Solingen': [51.171, 7.083],
  'DE|Regensburg': [49.013, 12.102], 'DE|Herne': [51.539, 7.225], 'DE|Paderborn': [51.719, 8.754], 'DE|Neuss': [51.204, 6.687],
  'DE|Ingolstadt': [48.766, 11.426], 'DE|Offenbach': [50.096, 8.766], 'DE|Würzburg': [49.792, 9.953], 'DE|Wurzburg': [49.792, 9.953],
  'DE|Fürth': [49.477, 10.989], 'DE|Ulm': [48.401, 9.988], 'DE|Heilbronn': [49.142, 9.218], 'DE|Pforzheim': [48.892, 8.695],
  'DE|Wolfsburg': [52.423, 10.787], 'DE|Göttingen': [51.541, 9.916], 'DE|Gottingen': [51.541, 9.916], 'DE|Bottrop': [51.524, 6.929],
  'DE|Reutlingen': [48.491, 9.204], 'DE|Koblenz': [50.356, 7.594], 'DE|Bremerhaven': [53.54, 8.581], 'DE|Recklinghausen': [51.614, 7.197],
  'DE|Erlangen': [49.59, 11.004], 'DE|Bergisch Gladbach': [50.992, 7.128], 'DE|Trier': [49.75, 6.637], 'DE|Jena': [50.927, 11.589],
  'DE|Remscheid': [51.179, 7.189], 'DE|Siegen': [50.875, 8.024], 'DE|Gütersloh': [51.906, 8.379], 'DE|Hildesheim': [52.154, 9.951],
  'DE|Moers': [51.451, 6.627], 'DE|Cottbus': [51.756, 14.333], 'DE|Kaiserslautern': [49.444, 7.769], 'DE|Schwerin': [53.635, 11.401],
  'DE|Witten': [51.443, 7.335], 'DE|Esslingen': [48.739, 9.307], 'DE|Ludwigsburg': [48.897, 9.192], 'DE|Gera': [50.881, 12.082],
  'DE|Iserlohn': [51.375, 7.7], 'DE|Düren': [50.804, 6.492], 'DE|Tübingen': [48.521, 9.057], 'DE|Tubingen': [48.521, 9.057],
  'DE|Flensburg': [54.794, 9.437], 'DE|Zwickau': [50.719, 12.496], 'DE|Gießen': [50.584, 8.678], 'DE|Giessen': [50.584, 8.678],
  'DE|Ratingen': [51.297, 6.849], 'DE|Konstanz': [47.66, 9.175], 'DE|Marburg': [50.809, 8.771], 'DE|Wilhelmshaven': [53.53, 8.106],
  'DE|Rosenheim': [47.857, 12.118], 'DE|Passau': [48.575, 13.462], 'DE|Bamberg': [49.892, 10.887], 'DE|Bayreuth': [49.946, 11.578],
  'DE|Landshut': [48.537, 12.152], 'DE|Kempten': [47.727, 10.313], 'DE|Lüneburg': [53.25, 10.414], 'DE|Frankfurt (Oder)': [52.347, 14.55],
  'DE|Neu-Ulm': [48.392, 10.011], 'DE|Garching bei München': [48.249, 11.651], 'DE|Unterföhring': [48.192, 11.643],
  // Österreich
  'AT|Vienna': [48.208, 16.373], 'AT|Graz': [47.071, 15.439], 'AT|Linz': [48.306, 14.286], 'AT|Salzburg': [47.809, 13.055],
  'AT|Innsbruck': [47.269, 11.404], 'AT|Klagenfurt': [46.624, 14.308], 'AT|Klagenfurt am Woerthersee': [46.624, 14.308],
  'AT|Villach': [46.614, 13.846], 'AT|Wels': [48.157, 14.025], 'AT|Sankt Pölten': [48.204, 15.626], 'AT|Sankt Poelten': [48.204, 15.626],
  'AT|Dornbirn': [47.414, 9.742], 'AT|Bregenz': [47.503, 9.747],
  // Schweiz
  'CH|Zurich': [47.377, 8.541], 'CH|Geneva': [46.204, 6.143], 'CH|Basel': [47.56, 7.589], 'CH|Lausanne': [46.52, 6.633],
  'CH|Bern': [46.948, 7.447], 'CH|Winterthur': [47.5, 8.724], 'CH|Lucerne': [47.05, 8.309], 'CH|St Gallen': [47.424, 9.377],
  'CH|St. Gallen': [47.424, 9.377], 'CH|Lugano': [46.004, 8.951], 'CH|Zug': [47.166, 8.516],
  // Kroatien
  'HR|Zagreb': [45.815, 15.982], 'HR|Split': [43.508, 16.44], 'HR|Rijeka': [45.327, 14.442], 'HR|Osijek': [45.551, 18.694],
  'HR|Zadar': [44.119, 15.231], 'HR|Pula': [44.867, 13.85], 'HR|Dubrovnik': [42.65, 18.094], 'HR|Varazdin': [46.305, 16.336],
  'HR|Varaždin': [46.305, 16.336], 'HR|Slavonski Brod': [45.16, 18.016], 'HR|Karlovac': [45.487, 15.548],
  'HR|Sesvete': [45.828, 16.111], 'HR|Velika Gorica': [45.712, 16.076],
  // Weitere
  'NL|Amsterdam': [52.37, 4.895], 'NL|Rotterdam': [51.924, 4.478], 'NL|The Hague': [52.07, 4.3], 'NL|Utrecht': [52.091, 5.122],
  'NL|Eindhoven': [51.441, 5.47], 'SE|Stockholm': [59.329, 18.069], 'SE|Gothenburg': [57.709, 11.975], 'SE|Malmo': [55.605, 13.004],
  'SE|Malmö': [55.605, 13.004], 'NO|Oslo': [59.914, 10.752], 'NO|Bergen': [60.391, 5.322], 'NO|Trondheim': [63.43, 10.395],
  'DK|Copenhagen': [55.676, 12.568], 'BE|Brussels': [50.85, 4.352], 'BE|Antwerp': [51.219, 4.402], 'LU|Luxembourg': [49.612, 6.13],
  'FR|Paris': [48.857, 2.352], 'FR|Strasbourg': [48.573, 7.752], 'FR|Lyon': [45.764, 4.836], 'IT|Milan': [45.464, 9.19],
  'IT|Rome': [41.903, 12.496], 'PL|Warsaw': [52.23, 21.012], 'PL|Krakow': [50.065, 19.945], 'CZ|Prague': [50.076, 14.438],
  'SI|Ljubljana': [46.057, 14.506], 'HU|Budapest': [47.498, 19.04], 'RS|Belgrade': [44.787, 20.457], 'BA|Sarajevo': [43.856, 18.413],
  'GB|London': [51.507, -0.128], 'IE|Dublin': [53.35, -6.26], 'ES|Madrid': [40.417, -3.704], 'FI|Helsinki': [60.17, 24.938],
};

/** Mitte der Region (Bundesland, Kanton, Gespanschaft), wenn die Stadt fehlt. */
const REGION: Record<string, Punkt> = {
  'DE|Bavaria': [48.95, 11.4], 'DE|Baden-Württemberg': [48.54, 9.04], 'DE|Baden-Wurttemberg': [48.54, 9.04],
  'DE|North Rhine-Westphalia': [51.48, 7.55], 'DE|Lower Saxony': [52.64, 9.85], 'DE|Hesse': [50.65, 9.16],
  'DE|Rhineland-Palatinate': [49.91, 7.45], 'DE|Saxony': [51.05, 13.36], 'DE|Saxony-Anhalt': [51.95, 11.69],
  'DE|Thuringia': [50.9, 11.03], 'DE|Brandenburg': [52.41, 12.53], 'DE|Mecklenburg-Vorpommern': [53.61, 12.43],
  'DE|Schleswig-Holstein': [54.22, 9.7], 'DE|Hamburg': [53.55, 10.0], 'DE|Bremen': [53.08, 8.8], 'DE|Berlin': [52.52, 13.4],
  'DE|Saarland': [49.4, 6.95],
  'AT|Vienna': [48.21, 16.37], 'AT|Lower Austria': [48.2, 15.7], 'AT|Upper Austria': [48.1, 14.0], 'AT|Styria': [47.25, 15.0],
  'AT|Tyrol': [47.25, 11.4], 'AT|Carinthia': [46.75, 14.0], 'AT|Salzburg': [47.45, 13.2], 'AT|Vorarlberg': [47.25, 9.9],
  'AT|Burgenland': [47.5, 16.5],
  'CH|Zurich': [47.4, 8.65], 'CH|Bern': [46.8, 7.6], 'CH|Geneva': [46.2, 6.15], 'CH|Basel-City': [47.56, 7.59], 'CH|Vaud': [46.6, 6.55],
  'CH|Lucerne': [47.05, 8.2], 'CH|Ticino': [46.3, 8.85], 'CH|Aargau': [47.4, 8.15], 'CH|St. Gallen': [47.25, 9.25], 'CH|Zug': [47.16, 8.52],
  'HR|City of Zagreb': [45.81, 15.98], 'HR|Split-Dalmatia': [43.5, 16.6], 'HR|Primorje-Gorski Kotar': [45.3, 14.6],
  'HR|Istria': [45.2, 13.9], 'HR|Osijek-Baranja': [45.55, 18.6], 'HR|Zadar': [44.1, 15.4],
};

/** Mitte des Landes, wenn weder Stadt noch Region bekannt sind. */
const LAND: Record<string, Punkt> = {
  DE: [51.2, 10.4], AT: [47.6, 14.1], CH: [46.8, 8.2], HR: [45.1, 15.2], NL: [52.2, 5.3], SE: [59.5, 16.0], NO: [60.5, 9.0],
  DK: [56.0, 10.0], BE: [50.6, 4.6], LU: [49.8, 6.1], FR: [46.6, 2.4], IT: [42.8, 12.5], PL: [52.1, 19.4], CZ: [49.8, 15.5],
  SI: [46.1, 14.8], HU: [47.2, 19.5], RS: [44.0, 20.9], BA: [44.2, 17.8], GB: [53.0, -1.5], IE: [53.2, -8.0], ES: [40.3, -3.7],
  PT: [39.6, -8.0], FI: [62.5, 25.5], GR: [39.1, 22.0], RO: [45.9, 24.9], BG: [42.7, 25.3], SK: [48.7, 19.7],
};

/** Lage für die Karte: Stadtmitte (genau), sonst Region oder Land (ungefähr); null außerhalb Europas. */
export function lage(z: { stadt: string; region?: string | null; land: string }): { breite: number; laenge: number; genau: boolean } | null {
  const s = STADT[`${z.land}|${z.stadt}`];
  if (s) return { breite: s[0], laenge: s[1], genau: true };
  const r = z.region ? REGION[`${z.land}|${z.region}`] : undefined;
  if (r) return { breite: r[0], laenge: r[1], genau: false };
  const l = LAND[z.land];
  return l ? { breite: l[0], laenge: l[1], genau: false } : null;
}
