import { describe, expect, it } from 'vitest';
import {
  agruparPorDia,
  APERTURA_MIN,
  layoutDia,
  minutosATexto,
  SLOT_MIN,
  textoAMinutos,
} from './layoutSemana';
import type { BloqueHorario } from '../../types/models';

const h = (hhmm: string) => textoAMinutos(hhmm);
const bloque = (id: string, ini: string, fin: string, dia: BloqueHorario['dia'] = 'lunes'): BloqueHorario => ({
  id,
  materiaId: null,
  titulo: id,
  icono: null,
  dia,
  horaInicioMin: h(ini),
  horaFinMin: h(fin),
  color: '#000000',
});

describe('layoutDia (interval partitioning)', () => {
  it('día vacío: lista vacía', () => {
    expect(layoutDia([])).toEqual([]);
  });

  it('un solo bloque ocupa todo el ancho', () => {
    const [b] = layoutDia([bloque('a', '09:00', '11:00')]);
    expect(b).toMatchObject({ carril: 0, totalCarriles: 1, anchoPct: 100, offsetPct: 0 });
  });

  it('calcula fila de inicio y alto en slots de 30 min desde las 07:00', () => {
    const [b] = layoutDia([bloque('a', '09:00', '11:00')]);
    expect(b.filaInicio).toBe((h('09:00') - APERTURA_MIN) / SLOT_MIN + 1); // 5
    expect(b.filaSpan).toBe(4);
  });

  it('un bloque de menos de 30 minutos igual ocupa 1 slot', () => {
    expect(layoutDia([bloque('a', '09:00', '09:10')])[0].filaSpan).toBe(1);
  });

  it('bloques consecutivos (uno termina cuando empieza el otro) comparten carril', () => {
    const r = layoutDia([bloque('a', '09:00', '10:00'), bloque('b', '10:00', '11:00')]);
    expect(r.map((b) => b.carril)).toEqual([0, 0]);
    expect(r.every((b) => b.totalCarriles === 1)).toBe(true);
  });

  it('dos bloques que se pisan: dos carriles de 50%', () => {
    const r = layoutDia([bloque('a', '09:00', '11:00'), bloque('b', '10:00', '12:00')]);
    const a = r.find((x) => x.id === 'a')!;
    const b = r.find((x) => x.id === 'b')!;
    expect([a.carril, b.carril]).toEqual([0, 1]);
    expect(a.anchoPct).toBe(50);
    expect(b.offsetPct).toBe(50);
  });

  it('un tercer bloque reutiliza el carril que ya se liberó', () => {
    const r = layoutDia([
      bloque('a', '09:00', '10:00'),
      bloque('b', '09:30', '11:00'),
      bloque('c', '10:00', '12:00'), // a ya terminó → vuelve al carril 0
    ]);
    expect(r.find((x) => x.id === 'c')!.carril).toBe(0);
    expect(r[0].totalCarriles).toBe(2);
  });

  it('tres bloques simultáneos: tres carriles de 33,33%', () => {
    const r = layoutDia([bloque('a', '09:00', '12:00'), bloque('b', '09:00', '12:00'), bloque('c', '09:00', '12:00')]);
    expect(new Set(r.map((b) => b.carril))).toEqual(new Set([0, 1, 2]));
    expect(r[0].anchoPct).toBeCloseTo(100 / 3);
  });

  it('no depende del orden de entrada', () => {
    const entrada = [bloque('b', '10:00', '12:00'), bloque('a', '09:00', '11:00')];
    const r = layoutDia(entrada);
    expect(r.find((x) => x.id === 'a')!.carril).toBe(0);
    expect(r.find((x) => x.id === 'b')!.carril).toBe(1);
  });

  it('no muta los bloques de entrada', () => {
    const entrada = [bloque('a', '09:00', '11:00')];
    layoutDia(entrada);
    expect(entrada[0]).not.toHaveProperty('carril');
  });
});

describe('agruparPorDia', () => {
  it('siempre devuelve los 7 días, incluso vacíos', () => {
    const g = agruparPorDia([bloque('a', '09:00', '10:00', 'miercoles')]);
    expect(Object.keys(g)).toHaveLength(7);
    expect(g.miercoles).toHaveLength(1);
    expect(g.domingo).toEqual([]);
  });
});

describe('minutosATexto / textoAMinutos', () => {
  it('formatea con ceros a la izquierda', () => {
    expect(minutosATexto(0)).toBe('00:00');
    expect(minutosATexto(9 * 60 + 5)).toBe('09:05');
    expect(minutosATexto(23 * 60 + 59)).toBe('23:59');
  });
  it('son inversas entre sí', () => {
    for (const min of [0, 30, 420, 545, 1380]) expect(textoAMinutos(minutosATexto(min))).toBe(min);
  });
});
