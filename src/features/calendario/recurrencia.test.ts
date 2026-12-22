import { describe, expect, it } from 'vitest';
import { ocurrenciaEnMes, proximaOcurrencia } from './recurrencia';
import type { FechaImportante } from '@/types/models';

const base: FechaImportante = {
  id: 'f1',
  nombre: 'Prueba',
  icono: null,
  tipoRecurrencia: 'unica',
  fechaUnica: null,
  diaAnual: null,
  mesAnual: null,
  diaMensual: null,
  diaMesesEspecificos: null,
  mesesEspecificos: null,
  notas: null,
};

const unica = (fechaUnica: string | null): FechaImportante => ({ ...base, tipoRecurrencia: 'unica', fechaUnica });
const anual = (dia: number, mes: number): FechaImportante => ({ ...base, tipoRecurrencia: 'anual', diaAnual: dia, mesAnual: mes });
const mensual = (dia: number): FechaImportante => ({ ...base, tipoRecurrencia: 'mensual', diaMensual: dia });
const meses = (dia: number, lista: number[]): FechaImportante => ({
  ...base,
  tipoRecurrencia: 'meses_especificos',
  diaMesesEspecificos: dia,
  mesesEspecificos: lista,
});

// Mes de referencia: se usa el día 1 (como hace la grilla mensual). Fechas locales, sin 'Z'.
const mes = (anio: number, m: number) => new Date(anio, m - 1, 1);
const dia = (anio: number, m: number, d: number) => new Date(anio, m - 1, d);

describe('ocurrenciaEnMes', () => {
  it("'unica': solo cae en su propio mes y año", () => {
    const f = unica('2026-09-17');
    expect(ocurrenciaEnMes(f, mes(2026, 9))).toBe(17);
    expect(ocurrenciaEnMes(f, mes(2026, 8))).toBeNull();
    expect(ocurrenciaEnMes(f, mes(2027, 9))).toBeNull(); // mismo mes, otro año
  });

  it("'unica' sin fecha cargada: null en vez de explotar", () => {
    expect(ocurrenciaEnMes(unica(null), mes(2026, 9))).toBeNull();
  });

  it("'anual': solo en su mes, todos los años", () => {
    const f = anual(20, 3);
    expect(ocurrenciaEnMes(f, mes(2026, 3))).toBe(20);
    expect(ocurrenciaEnMes(f, mes(2031, 3))).toBe(20);
    expect(ocurrenciaEnMes(f, mes(2026, 4))).toBeNull();
  });

  it("'anual' el 29 de febrero: en años no bisiestos cae el 28", () => {
    const f = anual(29, 2);
    expect(ocurrenciaEnMes(f, mes(2028, 2))).toBe(29); // bisiesto
    expect(ocurrenciaEnMes(f, mes(2027, 2))).toBe(28);
  });

  it("'mensual' el 31: se recorta al último día de cada mes", () => {
    const f = mensual(31);
    expect(ocurrenciaEnMes(f, mes(2026, 1))).toBe(31);
    expect(ocurrenciaEnMes(f, mes(2026, 2))).toBe(28);
    expect(ocurrenciaEnMes(f, mes(2028, 2))).toBe(29);
    expect(ocurrenciaEnMes(f, mes(2026, 4))).toBe(30);
  });

  it("'meses_especificos': solo en los meses elegidos", () => {
    const f = meses(15, [3, 7, 11]);
    expect(ocurrenciaEnMes(f, mes(2026, 7))).toBe(15);
    expect(ocurrenciaEnMes(f, mes(2026, 8))).toBeNull();
  });

  it("'meses_especificos' con día 31 en un mes de 30 días: se recorta", () => {
    expect(ocurrenciaEnMes(meses(31, [4, 5]), mes(2026, 4))).toBe(30);
  });

  it("'meses_especificos' con la lista vacía o sin día: nunca ocurre", () => {
    expect(ocurrenciaEnMes(meses(10, []), mes(2026, 1))).toBeNull();
    expect(ocurrenciaEnMes({ ...meses(10, [1]), diaMesesEspecificos: null }, mes(2026, 1))).toBeNull();
  });

  it('datos incompletos de otras ramas no rompen (campos null)', () => {
    expect(ocurrenciaEnMes({ ...base, tipoRecurrencia: 'anual' }, mes(2026, 1))).toBeNull();
    expect(ocurrenciaEnMes({ ...base, tipoRecurrencia: 'mensual' }, mes(2026, 1))).toBeNull();
  });
});

describe('proximaOcurrencia', () => {
  it("'unica' futura: devuelve esa fecha", () => {
    expect(proximaOcurrencia(unica('2026-12-30'), dia(2026, 12, 22))).toEqual(dia(2026, 12, 30));
  });

  it("'unica' pasada: null (deja de ser 'próxima' pero no se borra)", () => {
    expect(proximaOcurrencia(unica('2026-01-10'), dia(2026, 12, 22))).toBeNull();
  });

  it("'unica' es inclusiva: si es hoy, es la próxima", () => {
    expect(proximaOcurrencia(unica('2026-12-22'), dia(2026, 12, 22))).toEqual(dia(2026, 12, 22));
  });

  it('es inclusiva aunque "ahora" tenga hora (23:59 del mismo día)', () => {
    const hoyTarde = new Date(2026, 11, 22, 23, 59);
    expect(proximaOcurrencia(anual(22, 12), hoyTarde)).toEqual(dia(2026, 12, 22));
  });

  it("'anual' que ya pasó este año: salta al año que viene", () => {
    expect(proximaOcurrencia(anual(20, 3), dia(2026, 12, 22))).toEqual(dia(2027, 3, 20));
  });

  it("'anual' que todavía no llegó: es este año", () => {
    expect(proximaOcurrencia(anual(25, 12), dia(2026, 12, 22))).toEqual(dia(2026, 12, 25));
  });

  it("'anual' cruzando fin de año: el 1/1 desde el 31/12", () => {
    expect(proximaOcurrencia(anual(1, 1), dia(2026, 12, 31))).toEqual(dia(2027, 1, 1));
  });

  it("'anual' el 29/2: cae el 29 en años bisiestos y el 28 en los comunes", () => {
    // 2028 es bisiesto → 29/2/2028. Desde 1/3/2027 la próxima es esa.
    expect(proximaOcurrencia(anual(29, 2), dia(2027, 3, 1))).toEqual(dia(2028, 2, 29));
    // y desde 1/3/2028 la próxima es el 28/2/2029 (año común)
    expect(proximaOcurrencia(anual(29, 2), dia(2028, 3, 1))).toEqual(dia(2029, 2, 28));
  });

  it("'mensual' el 31 desde el 15 de febrero: cae el 28 (no se salta a marzo)", () => {
    expect(proximaOcurrencia(mensual(31), dia(2026, 2, 15))).toEqual(dia(2026, 2, 28));
  });

  it("'mensual' pasado el día: pasa al mes siguiente", () => {
    expect(proximaOcurrencia(mensual(10), dia(2026, 12, 22))).toEqual(dia(2027, 1, 10));
  });

  it("'meses_especificos': salta los meses que no están en la lista", () => {
    expect(proximaOcurrencia(meses(15, [3, 7, 11]), dia(2026, 8, 1))).toEqual(dia(2026, 11, 15));
  });

  it("'meses_especificos': si este mes ya pasó el día, busca el siguiente mes elegido", () => {
    expect(proximaOcurrencia(meses(15, [11]), dia(2026, 11, 20))).toEqual(dia(2027, 11, 15));
  });

  it("'meses_especificos' con un solo mes lejano: lo encuentra dentro de la ventana de 24 meses", () => {
    expect(proximaOcurrencia(meses(5, [1]), dia(2026, 2, 6))).toEqual(dia(2027, 1, 5));
  });

  it("'meses_especificos' sin meses: null (no loopea para siempre)", () => {
    expect(proximaOcurrencia(meses(5, []), dia(2026, 2, 6))).toBeNull();
  });
});
