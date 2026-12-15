-- ============================================================================
-- Rahmenvertrag für das ganze Firmenteam sichtbar (30.11.2026)
-- ============================================================================
-- Live-Test: Eine zweite Person derselben Firma unterschreibt den Rahmenvertrag
-- und sieht ihn danach nicht („Noch kein Rahmenvertrag“). Lesen durften bisher
-- nur das eingetragene Kundenkonto und der Inhaber der Firma. Jetzt jedes aktive
-- Mitglied der Firma (is_org_member) -- wer zum Team gehört, sieht den Vertrag,
-- unter dem er Stellen beauftragt. Mit der Gegenzeichnung kommt der
-- Unterzeichner ins Team (framework-activate.ts, unterzeichnerInsTeam).
-- ============================================================================

DROP POLICY IF EXISTS "Clients read own framework agreement" ON public.client_framework_agreements;
CREATE POLICY "Clients read own framework agreement"
  ON public.client_framework_agreements FOR SELECT TO authenticated
  USING (client_user_id = auth.uid()
         OR (organization_id IS NOT NULL AND (
               organization_id IN (SELECT o.id FROM public.organizations o WHERE o.owner_id = auth.uid())
               OR public.is_org_member(organization_id, auth.uid()))));
