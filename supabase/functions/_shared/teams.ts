/**
 * Nachricht in einen Teams-Kanal (01.12.2026).
 * Webhook aus Teams › Kanal › Workflows › „Beim Empfang einer Webhook-Anforderung posten“,
 * hinterlegt als Secret TEAMS_WEBHOOK_URL. Ohne Secret passiert nichts.
 * Nie E-Mail-Adressen oder Telefonnummern senden: nur Firma, Stelle, Schritt, Kanal.
 */
export async function teamsMelden(titel: string, zeilen: string[], link?: { label: string; url: string }): Promise<boolean> {
  const ziel = Deno.env.get('TEAMS_WEBHOOK_URL');
  if (!ziel) return false;
  const body = [
    { type: 'TextBlock', text: titel, weight: 'Bolder', size: 'Medium', wrap: true },
    ...zeilen.map((z) => ({ type: 'TextBlock', text: z, wrap: true, spacing: 'Small' })),
  ];
  const karte = {
    type: 'message',
    attachments: [{
      contentType: 'application/vnd.microsoft.card.adaptive',
      content: {
        $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
        type: 'AdaptiveCard',
        version: '1.4',
        body,
        actions: link ? [{ type: 'Action.OpenUrl', title: link.label, url: link.url }] : [],
      },
    }],
  };
  try {
    const r = await fetch(ziel, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(karte) });
    return r.ok;
  } catch (e) {
    console.warn('[teams] nicht gesendet:', e instanceof Error ? e.message : e);
    return false;
  }
}
