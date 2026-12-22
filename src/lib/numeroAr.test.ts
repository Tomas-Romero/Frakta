import { describe, expect, it } from 'vitest';
import { formatNumeroAr, parseNumeroAr } from './numeroAr';

describe('parseNumeroAr (formato Argentina)', () => {
  it('coma decimal', () => expect(parseNumeroAr('7,5')).toBe(7.5));
  it('punto como separador de miles', () => expect(parseNumeroAr('1.234,56')).toBe(1234.56));
  it('varios separadores de miles', () => expect(parseNumeroAr('1.234.567')).toBe(1234567));
  it('entero simple', () => expect(parseNumeroAr('42')).toBe(42));
  it('ignora espacios alrededor', () => expect(parseNumeroAr('  3,25 ')).toBe(3.25));
  it('negativos', () => expect(parseNumeroAr('-1.500,5')).toBe(-1500.5));
  it('texto que no es número: tira un error con el texto original', () => {
    expect(() => parseNumeroAr('abc')).toThrow('"abc" no es un número válido');
  });
  it('cadena vacía: hoy se interpreta como 0 (los llamadores validan vacío antes)', () => {
    expect(parseNumeroAr('')).toBe(0);
  });
});

describe('formatNumeroAr', () => {
  it('usa coma decimal', () => expect(formatNumeroAr(7.5)).toBe('7,5'));
  it('enteros quedan igual', () => expect(formatNumeroAr(10)).toBe('10'));
  it('ida y vuelta con parseNumeroAr', () => {
    for (const n of [0, 1, -3.25, 99.99, 1234.5]) expect(parseNumeroAr(formatNumeroAr(n))).toBe(n);
  });
});

// Trampa conocida del formato AR: el punto SIEMPRE es separador de miles, así
// que un decimal "estilo EE.UU." se interpreta mal. Es una decisión de diseño
// (ver el comentario de numeroAr.ts) pero conviene dejarla documentada.
describe('parseNumeroAr — límites del formato', () => {
  it('"1.5" se lee como 15 (el punto es de miles, no decimal)', () => {
    expect(parseNumeroAr('1.5')).toBe(15);
  });
});
