// Aufgaben des Kunden (23.10.2026): Liste je Kundenteam und die Antworten, die keine
// andere Function abdeckt (Frage beantworten/weitergeben, nachfassen lassen, Antritt,
// Rechnung). Logik in _shared/client-tasks.ts.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { json, preflight } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { InterviewError, authUser, defaultCtx, interviewFailure, must } from '../_shared/interview-service.ts';
import {
  answerQuestion, askFollowup, confirmStart, forwardQuestion, invoicePaid, invoiceQuestion, listClientTasks, logDone, questionColleagues, afterHire } from '../_shared/client-tasks.ts';
import { loadBillingSettings } from '../_shared/billing-config.ts';
import { AuftragFehler, positionAuftrag } from '../_shared/position-auftrag.ts';

serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    must(req.method === 'POST', 'Bitte POST verwenden.');
    const body = await req.json().catch(() => ({}));
    const user = await authUser(req);
    const ctx = defaultCtx(serviceClient());
    await loadBillingSettings(ctx.db);
    switch (body.action ?? 'list') {
      case 'list': return json(await listClientTasks(ctx, user, body));
      case 'log_done': return json(await logDone(ctx, user, body));
      case 'answer_question': return json(await answerQuestion(ctx, user, body));
      case 'forward_question': return json(await forwardQuestion(ctx, user, body));
      case 'question_colleagues': return json(await questionColleagues(ctx, user, body));
      case 'ask_followup': return json(await askFollowup(ctx, user, body));
      case 'confirm_start': return json(await confirmStart(ctx, user, body));
      case 'after_hire': return json(await afterHire(ctx, user, body));
      case 'invoice_paid': return json(await invoicePaid(ctx, user, body));
      case 'invoice_question': return json(await invoiceQuestion(ctx, user, body));
      // Auftrag einer Stelle aus dem Rahmenvertrag (05.12.2026): Vorschau und Anlegen bei der Freigabe, nur Admins
      case 'position_auftrag': return json(await positionAuftrag(ctx.db, user.id, body).catch((e) => {
        throw e instanceof AuftragFehler ? new InterviewError(e.reason, e.message) : e;
      }));
      default: must(false, 'Unbekannte Aktion.');
    }
  } catch (e) {
    return interviewFailure(e);
  }
});
