import { useEffect, useState } from "react";
import { aufCookieEinstellungen, setCookieBannerOpen } from "@/lib/cookieBanner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useConsent, ConsentType } from "@/hooks/useConsent";
import { Cookie, Settings, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { aktuelle } from "@/lib/einwilligung";

export function CookieConsentBanner() {
  const { hasConsented, consents, updateConsent, acceptAll, rejectAll } = useConsent();
  const { t } = useTranslation("privacy");
  const [showSettings, setShowSettings] = useState(false);
  const [isVisible, setIsVisible] = useState(!hasConsented);
  // Wer auf Website oder Aufnahme schon entschieden hat (mu_einwilligung), wird hier nicht noch einmal gefragt.
  const schonEntschieden = typeof document !== 'undefined' && aktuelle() !== null;
  // Aus dem Fuß wieder geöffnet („Cookie-Einstellungen“): zeigen, auch wenn schon zugestimmt wurde.
  const [wiederGeoeffnet, setWiederGeoeffnet] = useState(false);
  const shown = isVisible && ((!hasConsented && !schonEntschieden) || wiederGeoeffnet);
  useEffect(() => aufCookieEinstellungen(() => {
    setWiederGeoeffnet(true);
    setShowSettings(true);
    setIsVisible(true);
  }), []);
  const schliessen = () => {
    setIsVisible(false);
    setWiederGeoeffnet(false);
    setShowSettings(false);
  };
  // Der Rundgang wartet, solange der Hinweis offen ist (lib/cookieBanner.ts).
  useEffect(() => {
    setCookieBannerOpen(shown);
    return () => setCookieBannerOpen(false);
  }, [shown]);

  if (!shown) return null;

  const handleAcceptAll = () => {
    acceptAll();
    schliessen();
  };

  const handleRejectAll = () => {
    rejectAll();
    schliessen();
  };

  const handleSaveSettings = () => {
    schliessen();
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-background/80 backdrop-blur-sm border-t">
      <Card className="max-w-4xl mx-auto p-6">
        <div className="flex items-start gap-4">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Cookie className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-lg">{t("banner.title")}</h3>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={schliessen}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            {!showSettings ? (
              <>
                <p className="text-muted-foreground text-sm mb-4">
                  {t("banner.text")}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={handleAcceptAll}>{t("banner.acceptAll")}</Button>
                  <Button variant="outline" onClick={handleRejectAll}>
                    {t("banner.necessaryOnly")}
                  </Button>
                  <Button variant="ghost" onClick={() => setShowSettings(true)}>
                    <Settings className="h-4 w-4 mr-2" />
                    {t("banner.settings")}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-4 mb-4">
                  <ConsentOption
                    id="functional"
                    label={t("consent.functional")}
                    description={t("banner.functionalText")}
                    checked={true}
                    disabled
                  />
                  <ConsentOption
                    id="analytics"
                    label={t("consent.analytics")}
                    description={t("banner.analyticsText")}
                    checked={consents.analytics}
                    onChange={(checked) => updateConsent("analytics", checked)}
                  />
                  <ConsentOption
                    id="marketing"
                    label={t("consent.marketing")}
                    description={t("banner.marketingText")}
                    checked={consents.marketing}
                    onChange={(checked) => updateConsent("marketing", checked)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={handleSaveSettings}>{t("banner.save")}</Button>
                  <Button variant="outline" onClick={() => setShowSettings(false)}>
                    {t("banner.back")}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

interface ConsentOptionProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}

function ConsentOption({ id, label, description, checked, disabled, onChange }: ConsentOptionProps) {
  return (
    <div className="flex items-center justify-between gap-4 p-3 rounded-lg border bg-muted/30">
      <div className="space-y-0.5">
        <Label htmlFor={id} className={cn("font-medium", disabled && "text-muted-foreground")}>
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  );
}
