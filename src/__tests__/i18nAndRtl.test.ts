import { describe, it, expect } from 'vitest';
import { translations, Language } from '../i18n/translations';

describe('Internationalization (i18n) and RTL Support', () => {
  const translate = (lang: Language, section: string, key: string): string => {
    const item = translations[section]?.[key];
    if (item && typeof item === 'object' && item[lang]) {
      return item[lang];
    }
    return `${section}.${key}`;
  };

  it('should have common translation keys with Arabic and English', () => {
    expect(translations.common).toBeDefined();
    expect(translations.common.appName).toBeDefined();

    const arName = translate('ar', 'common', 'appName');
    const enName = translate('en', 'common', 'appName');

    expect(arName).toContain('نور');
    expect(enName).toContain('Noor');
  });

  it('should have login translations for auth and roles', () => {
    expect(translations.login).toBeDefined();
    expect(translations.login.loginSuccess).toBeDefined();

    const arLogin = translate('ar', 'login', 'loginSuccess');
    const enLogin = translate('en', 'login', 'loginSuccess');

    expect(arLogin).toBe('تم تسجيل الدخول بنجاح');
    expect(enLogin).toBe('Login Successful');
  });

  it('should fallback to section.key format for non-existent keys', () => {
    const fallback = translate('ar', 'unknownSection', 'unknownKey');
    expect(fallback).toBe('unknownSection.unknownKey');
  });

  it('should determine RTL layout direction based on language', () => {
    const getDirection = (lang: Language): 'rtl' | 'ltr' => {
      return lang === 'ar' ? 'rtl' : 'ltr';
    };

    expect(getDirection('ar')).toBe('rtl');
    expect(getDirection('en')).toBe('ltr');
  });

  it('should include all required top-level application sections', () => {
    const expectedSections = ['common', 'home', 'dashboard', 'userManagement', 'profile', 'login'];
    expectedSections.forEach(sec => {
      expect(translations[sec]).toBeDefined();
    });
  });
});
