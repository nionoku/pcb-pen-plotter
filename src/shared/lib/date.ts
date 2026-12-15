/**
 * @fileoverview Форматирование дат для интерфейса.
 */

const DATE_TIME_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function getDateTimeFormatter(locale: string): Intl.DateTimeFormat {
  let formatter = DATE_TIME_FORMATTERS.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    DATE_TIME_FORMATTERS.set(locale, formatter);
  }
  return formatter;
}

export function formatDateTime(isoDate: string, locale = 'ru'): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return getDateTimeFormatter(locale).format(date);
}
