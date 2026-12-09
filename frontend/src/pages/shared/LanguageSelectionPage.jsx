import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Globe } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card } from '../../components/ui/Primitives';

const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', subtitle: 'Default application language' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', subtitle: 'తెలంగాణ మరియు ఆంధ్రప్రదేశ్' },
  { code: 'hi', name: 'Hindi', native: 'हिंदी', subtitle: 'हिंदी भाषा में उपयोग करें' },
];

export default function LanguageSelectionPage() {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(i18n.language || 'en');

  const handleContinue = () => {
    i18n.changeLanguage(selected);
    window.localStorage.setItem('blupant_lang', selected);
    window.localStorage.setItem('blupant_lang_chosen', '1');
    navigate('/login');
  };

  return (
    <AppShell header={<AppBar title="Blupant" />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-xl gap-xl">
        <div className="flex flex-col gap-lg">
          <div className="flex items-center gap-sm text-primary">
            <Globe className="w-6 h-6" aria-hidden="true" />
            <span className="font-caption text-caption uppercase tracking-wide font-semibold">Language Setup</span>
          </div>
          <div className="flex flex-col gap-xs">
            <h2 className="font-heading text-heading text-text">{t('chooseLanguage')}</h2>
            <p className="font-body text-body text-text-secondary">
              You can change this anytime in Settings.
            </p>
          </div>

          <div className="flex flex-col gap-md" role="radiogroup" aria-label="Language selection">
            {LANGUAGES.map((lang) => {
              const isSelected = selected === lang.code;
              return (
                <Card
                  key={lang.code}
                  selected={isSelected}
                  onClick={() => setSelected(lang.code)}
                  role="radio"
                  aria-checked={isSelected}
                  className="flex items-center justify-between gap-md min-h-[76px]"
                >
                  <div className="flex flex-col gap-xs">
                    <span className="font-section text-section text-text">{lang.native}</span>
                    <span className="font-caption text-caption text-text-secondary">
                      {lang.name} • {lang.subtitle}
                    </span>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-pill flex items-center justify-center border ${
                      isSelected ? 'bg-primary border-primary text-on-primary' : 'border-control-border'
                    }`}
                  >
                    {isSelected && <CheckCircle2 className="w-4 h-4" />}
                  </span>
                </Card>
              );
            })}
          </div>
        </div>

        <Button onClick={handleContinue} className="w-full">
          {t('continue')}
        </Button>
      </div>
    </AppShell>
  );
}

