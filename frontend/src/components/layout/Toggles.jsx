import { Languages, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { useTheme } from '@/hooks/useTheme.js';

export function Toggles() {
  const { t, i18n } = useTranslation();
  const { theme, toggle } = useTheme();
  const hindi = i18n.resolvedLanguage === 'hi';
  return (
    <>
      <Button variant="ghost" size="sm" className="h-11" onClick={() => i18n.changeLanguage(hindi ? 'en' : 'hi')} aria-label={t('common.language')}>
        <Languages />{/* System font: one label should not download the Hindi web font. */}
        <span lang={hindi ? 'en' : 'hi'} className="font-[system-ui]">{hindi ? 'EN' : 'हिं'}</span>
      </Button>
      <Button variant="ghost" size="icon" onClick={toggle} aria-label={t(theme === 'dark' ? 'common.toLight' : 'common.toDark')}>
        {theme === 'dark' ? <Sun /> : <Moon />}
      </Button>
    </>
  );
}
