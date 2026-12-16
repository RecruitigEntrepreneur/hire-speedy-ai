import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Check, Edit2, RefreshCw, Send, Mail, Eye, Loader2, Play } from "lucide-react";
import { useOutreachEmails, useApproveEmail, useRejectEmail, useUpdateEmail, useProcessQueue, useOutreachStats } from "@/hooks/useOutreach";
import { useState } from "react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { useRueckfrage } from "@/components/admin/Rueckfrage";

export function EmailWorkflow() {
  const { data: emails, isLoading, isError, refetch } = useOutreachEmails();
  const { data: stats } = useOutreachStats();
  const frage = useRueckfrage();
  const approveMutation = useApproveEmail();
  const rejectMutation = useRejectEmail();
  const updateMutation = useUpdateEmail();
  const processQueue = useProcessQueue();
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState<{ subject: string; body: string }>({ subject: '', body: '' });

  const pendingEmails = emails?.filter(e => e.status === 'draft' || e.status === 'pending_review' || e.status === 'review') || [];
  const sentEmails = emails?.filter(e => e.status === 'sent' || e.status === 'delivered') || [];

  const handleStartEdit = (email: any) => {
    setEditingId(email.id);
    setEditedContent({ subject: email.subject || '', body: email.body || '' });
  };

  const handleSave = async (emailId: string) => {
    await updateMutation.mutateAsync({
      id: emailId,
      subject: editedContent.subject,
      body: editedContent.body
    });
    setEditingId(null);
  };

  const handleApprove = (emailId: string) => {
    approveMutation.mutate(emailId);
  };

  return (
    <div className="space-y-8">
      {/* Queue Status Bar */}
      {(stats?.queuePending || 0) > 0 && (
        <Card className="p-4 bg-primary/5 border-primary/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="text-primary border-primary">
                {stats?.queuePending} in Queue
              </Badge>
              <span className="text-sm text-muted-foreground">
                E-Mails warten auf Versand
              </span>
            </div>
            <Button
              size="sm"
              onClick={() => {
                const anzahl = stats?.queuePending || 0;
                frage.stelle({
                  titel: 'E-Mails jetzt senden?',
                  text: anzahl === 1
                    ? '1 E-Mail wartet in der Warteschlange. Sie geht jetzt raus, sofern ihr Sendezeitpunkt erreicht ist.'
                    : `${anzahl} E-Mails warten in der Warteschlange. Sie gehen jetzt raus – bis zu 50 auf einmal, sofern ihr Sendezeitpunkt erreicht ist und die Tageslimits es zulassen.`,
                  knopf: 'Jetzt senden',
                  los: () => processQueue.mutate(),
                });
              }}
              disabled={processQueue.isPending}
            >
              {processQueue.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Sende...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Jetzt senden
                </>
              )}
            </Button>
          </div>
        </Card>
      )}

      {/* Pending Emails */}
      <div>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Edit2 className="h-5 w-5" />
          Zu reviewen ({pendingEmails.length})
        </h2>

        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Laden...</div>
        ) : isError ? (
          <Card className="p-8 text-center">
            <p className="text-destructive">Die E-Mails konnten nicht geladen werden.</p>
            <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>Erneut versuchen</Button>
          </Card>
        ) : pendingEmails.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">
            Keine E-Mails zum Reviewen.
            <br />
            <span className="text-sm">Generiere E-Mails im Unternehmen-Tab.</span>
          </Card>
        ) : (
          <div className="space-y-4">
            {pendingEmails.map((email) => (
              <Card key={email.id} className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="font-medium">
                      An: {email.lead?.first_name || email.lead?.contact_name} {email.lead?.last_name || ''}
                      {email.lead?.contact_role && (
                        <span className="text-muted-foreground ml-2">
                          ({email.lead.contact_role} @ {email.lead?.company_name || 'Unbekannt'})
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">{email.lead?.contact_email}</div>
                  </div>
                  <Badge variant="outline">
                    {email.trigger_type || 'Manuell'}
                  </Badge>
                </div>

                {editingId === email.id ? (
                  <div className="space-y-3">
                    <Input
                      value={editedContent.subject}
                      onChange={(e) => setEditedContent(prev => ({ ...prev, subject: e.target.value }))}
                      placeholder="Betreff"
                    />
                    <Textarea
                      value={editedContent.body}
                      onChange={(e) => setEditedContent(prev => ({ ...prev, body: e.target.value }))}
                      rows={8}
                      className="font-mono text-sm"
                    />
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        onClick={() => handleSave(email.id)}
                        disabled={updateMutation.isPending}
                      >
                        {updateMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4 mr-2" />
                        )}
                        Speichern
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        Abbrechen
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="border rounded-lg p-3 bg-muted/30">
                      <div className="font-medium text-sm mb-2">
                        Betreff: {email.subject}
                      </div>
                      <div className="text-sm whitespace-pre-wrap">
                        {email.body?.slice(0, 300)}
                        {(email.body?.length || 0) > 300 && '...'}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-4">
                      <div className="text-xs text-muted-foreground">
                        Confidence: {email.trigger_confidence || email.confidence_level || 'N/A'}
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleStartEdit(email)}
                        >
                          <Edit2 className="h-4 w-4 mr-2" />
                          Bearbeiten
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => rejectMutation.mutate(email.id)}
                          disabled={rejectMutation.isPending}
                        >
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Neu generieren
                        </Button>
                        <Button 
                          size="sm"
                          onClick={() => handleApprove(email.id)}
                          disabled={approveMutation.isPending}
                        >
                          <Send className="h-4 w-4 mr-2" />
                          Absenden
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Sent Today */}
      <div>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Mail className="h-5 w-5" />
          Gesendet ({sentEmails.length})
        </h2>

        {isError ? (
          <Card className="p-6 text-center text-destructive">
            Die gesendeten E-Mails konnten nicht geladen werden.
          </Card>
        ) : sentEmails.length === 0 ? (
          <Card className="p-6 text-center text-muted-foreground">
            Noch keine E-Mails gesendet
          </Card>
        ) : (
          <div className="space-y-2">
            {sentEmails.slice(0, 10).map((email) => (
              <Card key={email.id} className="p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div>
                      <span className="font-medium">
                        {email.lead?.first_name || email.lead?.contact_name} {email.lead?.last_name || ''}
                      </span>
                      <span className="text-muted-foreground ml-2">
                        ({email.lead?.company_name || 'Unbekannt'})
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {email.opened_at ? (
                      <Badge variant="outline" className="text-green-600 border-green-600">
                        <Eye className="h-3 w-3 mr-1" />
                        Geöffnet
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">
                        Nicht geöffnet
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {email.sent_at && format(new Date(email.sent_at), 'dd.MM. HH:mm', { locale: de })}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
      {frage.dialog}
    </div>
  );
}
