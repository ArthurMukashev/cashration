import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

/**
 * Каркас i18n (по ТЗ v1 — русский язык, структура готова к добавлению языков).
 * Ключи используются в навигации и общих действиях; контентные тексты
 * приложения написаны на русском согласно локализации v1.
 */
const resources = {
  ru: {
    translation: {
      app: {
        name: 'ДэйлиЛимит',
        tagline: 'Дневной лимит и реальный баланс',
      },
      nav: {
        today: 'Сегодня',
        calendar: 'Календарь',
        savings: 'Копилка',
        incomes: 'Доходы',
        settings: 'Настройки',
      },
      common: {
        add: 'Добавить',
        cancel: 'Отмена',
        save: 'Сохранить',
        delete: 'Удалить',
        edit: 'Изменить',
        close: 'Закрыть',
        back: 'Назад',
        loading: 'Загрузка…',
        retry: 'Повторить',
        logout: 'Выйти',
      },
    },
  },
};

void i18n.use(initReactI18next).init({
  resources,
  lng: 'ru',
  fallbackLng: 'ru',
  interpolation: { escapeValue: false },
});

export default i18n;
