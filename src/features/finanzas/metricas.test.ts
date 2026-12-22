import { describe, expect, it } from 'vitest';
import {
  gastoPorCategoria,
  presupuestoVsReal,
  proximosVencimientos,
  resumenMes,
  totalMensualSuscripciones,
} from './metricas';
import type { MovimientoFinanciero, SuscripcionRecurrente } from '../../types/models';

let n = 0;
const mov = (tipo: 'gasto' | 'ingreso', monto: number, fecha: string, categoria = 'Otros'): MovimientoFinanciero => ({
  id: `m${n++}`,
  tipo,
  monto,
  fecha,
  categoria,
  descripcion: '',
});
const sus = (nombre: string, diaDelMes: number, monto = 100, activa = true): SuscripcionRecurrente => ({
  id: nombre,
  nombre,
  diaDelMes,
  monto,
  activa,
  categoria: 'Servicios',
});

const sep2026 = new Date(2026, 8, 15);

describe('resumenMes', () => {
  it('sin movimientos: todo en cero', () => {
    expect(resumenMes([], sep2026)).toEqual({ ingresos: 0, gastos: 0, balance: 0 });
  });

  it('solo cuenta el mes pedido (no se mezcla con el mes anterior ni con el mismo mes de otro año)', () => {
    const movs = [
      mov('ingreso', 1000, '2026-09-01'),
      mov('gasto', 300, '2026-09-30'),
      mov('gasto', 999, '2026-08-31'),
      mov('gasto', 999, '2025-09-15'),
      mov('ingreso', 999, '2026-10-01'),
    ];
    expect(resumenMes(movs, sep2026)).toEqual({ ingresos: 1000, gastos: 300, balance: 700 });
  });

  it('balance negativo cuando se gasta más de lo que entra', () => {
    expect(resumenMes([mov('gasto', 50, '2026-09-10')], sep2026).balance).toBe(-50);
  });

  it('el 1° y el último día del mes entran, sin corrimientos por zona horaria', () => {
    const r = resumenMes([mov('gasto', 1, '2026-09-01'), mov('gasto', 2, '2026-09-30')], sep2026);
    expect(r.gastos).toBe(3);
  });
});

describe('gastoPorCategoria', () => {
  it('agrupa, suma y ordena de mayor a menor; ignora ingresos', () => {
    const movs = [
      mov('gasto', 10, '2026-09-02', 'Ocio'),
      mov('gasto', 50, '2026-09-03', 'Comida'),
      mov('gasto', 15, '2026-09-04', 'Ocio'),
      mov('ingreso', 500, '2026-09-05', 'Sueldo'),
    ];
    expect(gastoPorCategoria(movs, sep2026)).toEqual([
      { categoria: 'Comida', monto: 50 },
      { categoria: 'Ocio', monto: 25 },
    ]);
  });
});

describe('presupuestoVsReal', () => {
  it('une categorías con presupuesto sin gasto, y gasto sin presupuesto', () => {
    const r = presupuestoVsReal(
      [mov('gasto', 80, '2026-09-02', 'Comida'), mov('gasto', 20, '2026-09-03', 'Ocio')],
      [
        { categoria: 'Comida', montoMensual: 100 },
        { categoria: 'Transporte', montoMensual: 40 },
      ],
      sep2026,
    );
    expect(r).toEqual([
      { categoria: 'Comida', presupuestado: 100, real: 80 },
      { categoria: 'Ocio', presupuestado: 0, real: 20 },
      { categoria: 'Transporte', presupuestado: 40, real: 0 },
    ]);
  });
});

describe('proximosVencimientos', () => {
  it('solo suscripciones activas, dentro de la ventana, ordenadas por fecha', () => {
    const hoy = new Date(2026, 8, 10); // 10/9
    const r = proximosVencimientos(
      [sus('netflix', 20), sus('gym', 12), sus('vieja', 11, 100, false), sus('lejos', 28)],
      hoy,
      14,
    );
    expect(r.map((v) => v.suscripcion.nombre)).toEqual(['gym', 'netflix']);
    expect(r[0].fecha).toEqual(new Date(2026, 8, 12));
  });

  it('vence hoy: entra (ventana inclusiva en ambos extremos)', () => {
    const hoy = new Date(2026, 8, 10, 18, 30); // con hora
    expect(proximosVencimientos([sus('hoy', 10)], hoy, 0).map((v) => v.suscripcion.nombre)).toEqual(['hoy']);
  });

  it('último día de la ventana: entra; un día después: no', () => {
    const hoy = new Date(2026, 8, 10);
    expect(proximosVencimientos([sus('a', 17)], hoy, 7)).toHaveLength(1);
    expect(proximosVencimientos([sus('a', 18)], hoy, 7)).toHaveLength(0);
  });

  it('cruce de mes: día 5 visto desde el 28 → 5 del mes que viene', () => {
    const r = proximosVencimientos([sus('a', 5)], new Date(2026, 8, 28), 10);
    expect(r[0].fecha).toEqual(new Date(2026, 9, 5));
  });

  it('cruce de año: día 3 visto desde el 30 de diciembre → 3 de enero', () => {
    const r = proximosVencimientos([sus('a', 3)], new Date(2026, 11, 30), 10);
    expect(r[0].fecha).toEqual(new Date(2027, 0, 3));
  });

  it('día 31 en febrero: se recorta a 28 (29 en bisiesto)', () => {
    expect(proximosVencimientos([sus('a', 31)], new Date(2027, 1, 20), 20)[0].fecha).toEqual(new Date(2027, 1, 28));
    expect(proximosVencimientos([sus('a', 31)], new Date(2028, 1, 20), 20)[0].fecha).toEqual(new Date(2028, 1, 29));
  });

  it('día 30 visto desde el 31 de enero: el mes siguiente es febrero y se recorta al 28', () => {
    const r = proximosVencimientos([sus('a', 30)], new Date(2027, 0, 31), 40);
    expect(r[0].fecha).toEqual(new Date(2027, 1, 28));
  });

  it('sin suscripciones: lista vacía', () => {
    expect(proximosVencimientos([], new Date(2026, 8, 10), 30)).toEqual([]);
  });
});

describe('totalMensualSuscripciones', () => {
  it('suma solo las activas', () => {
    expect(totalMensualSuscripciones([sus('a', 1, 100), sus('b', 1, 50.5), sus('c', 1, 999, false)])).toBe(150.5);
  });
});
