import { describe, expect, it } from 'vitest';
import { es } from '../es';
import { en } from '../en';
import { formatClock, formatSigned, LOCALES, translate } from '../index';

describe('los dos idiomas', () => {
  it('el ingles cubre todas las claves del espanol', () => {
    const missing = Object.keys(es).filter((k) => !(k in en));
    expect(missing, `faltan traducciones al ingles: ${missing.join(', ')}`).toEqual([]);
  });

  it('el espanol no tiene claves de menos', () => {
    const extra = Object.keys(en).filter((k) => !(k in es));
    expect(extra, `claves que sobran en ingles: ${extra.join(', ')}`).toEqual([]);
  });

  it('ningun texto esta vacio', () => {
    for (const locale of LOCALES) {
      const dict = locale === 'es' ? (es as Record<string, string>) : (en as Record<string, string>);
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('las variables {x} de cada texto coinciden en los dos idiomas', () => {
    const vars = (s: string) => (s.match(/\{(\w+)\}/g) ?? []).sort().join(',');
    for (const key of Object.keys(es) as (keyof typeof es)[]) {
      expect(vars(en[key]), `variables distintas en ${key}`).toBe(vars(es[key]));
    }
  });
});

describe('interpolacion', () => {
  it('sustituye las variables', () => {
    expect(translate('es', 'free.remaining', { n: 7 })).toBe('Quedan 7');
    expect(translate('en', 'free.remaining', { n: 7 })).toBe('7 left');
  });

  it('deja la variable tal cual si no se le pasa valor', () => {
    expect(translate('es', 'free.remaining')).toContain('{n}');
  });

  it('formatea numeros con signo, tambien negativos', () => {
    // El separador de miles lo pone Intl segun el idioma (1.500 en es, 1,500 en
    // en), y depende de los datos de locale que traiga el entorno. Lo que se
    // comprueba aqui es el signo, que es lo que hace este helper: un balance
    // negativo tiene que verse como negativo.
    expect(formatSigned('es', 1500)).toMatch(/^\+1[.,]?500$/);
    expect(formatSigned('es', -1500)).toMatch(/^-1[.,]?500$/);
    expect(formatSigned('es', 0)).toBe('0');
  });

  it('el reloj de la recarga cuenta en mm:ss', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65_000)).toBe('1:05');
    // A partir de una hora entran las horas: la boveda diaria espera 20.
    expect(formatClock(3_600_000)).toBe('1:00:00');
    expect(formatClock(20 * 3_600_000)).toBe('20:00:00');
    expect(formatClock(300_000)).toBe('5:00');
  });
});
