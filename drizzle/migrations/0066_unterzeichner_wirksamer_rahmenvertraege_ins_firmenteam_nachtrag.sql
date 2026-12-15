-- Nachtrag zu 20261130170000: Verträge, die VOR dem Deploy von framework-activate.ts
-- gegengezeichnet wurden. Gleiche Regel wie unterzeichnerInsTeam(): Wer als Kunde
-- unterschrieben hat (customer_signer_email -> profiles), wird aktives Mitglied der
-- Vertragsfirma. Inhaber und bestehende Mitglieder bleiben unverändert.
INSERT INTO public.organization_members (organization_id, user_id, role, status, joined_at)
SELECT DISTINCT rv.organization_id, p.user_id, 'admin', 'active', now()
FROM public.client_framework_agreements rv
JOIN public.profiles p ON lower(p.email) = lower(trim(rv.customer_signer_email))
JOIN public.organizations o ON o.id = rv.organization_id
WHERE rv.status = 'active'
  AND rv.organization_id IS NOT NULL
  AND p.user_id <> o.owner_id
ON CONFLICT (organization_id, user_id) DO NOTHING;

-- Leeres Kundenkonto am Vertrag mit dem Unterzeichner füllen (nie überschreiben).
UPDATE public.client_framework_agreements rv
SET client_user_id = p.user_id
FROM public.profiles p
WHERE rv.status = 'active'
  AND rv.client_user_id IS NULL
  AND lower(p.email) = lower(trim(rv.customer_signer_email));