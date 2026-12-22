import { describe, expect, it } from 'vitest';
import { calcularNotaNecesaria } from './notaNecesaria';
import type { Materia } from '../../types/models';

function materia(parciales: Materia['parciales'], pesoFinal: number): Materia {
  return {
    id: 'm1',
    nombre: 'Análisis I',
    anioCursado: 1,
    cargaHoraria: { semanal: 6, total: 96 },
    estado: 'Cursando',
    nota: null,
    parciales,
    pesoFinal,
    correlativas: [],
    creadoEn: '2026-01-01T00:00:00.000Z',
    actualizadoEn: '2026-01-01T00:00:00.000Z',
  };
}

const parcial = (nombre: string, peso: number, nota: number | null) => ({ nombre, peso, nota });

describe('calcularNotaNecesaria', () => {
  it('sin final (peso 0): no hay nada que calcular', () => {
    expect(calcularNotaNecesaria(materia([parcial('P1', 1, 8)], 0), 7, 10)).toEqual({ tipo: 'sin_final' });
  });

  it('caso base: parciales 60% con nota 6 → para llegar a 7 hace falta un 10 en el final del 40%', () => {
    const r = calcularNotaNecesaria(materia([parcial('P1', 0.3, 6), parcial('P2', 0.3, 6)], 0.4), 7, 10);
    expect(r.tipo).toBe('alcanzable');
    if (r.tipo === 'alcanzable') expect(r.notaNecesariaFinal).toBeCloseTo((7 - 3.6) / 0.4);
  });

  it('ya asegurado: los parciales solos ya alcanzan el objetivo', () => {
    expect(calcularNotaNecesaria(materia([parcial('P1', 0.6, 10)], 0.4), 5, 10)).toEqual({ tipo: 'ya_asegurado' });
  });

  it('límite exacto: necesitar justo el máximo de la escala sigue siendo alcanzable', () => {
    // 0.5×4 = 2; (7 − 2)/0.5 = 10
    const r = calcularNotaNecesaria(materia([parcial('P1', 0.5, 4)], 0.5), 7, 10);
    expect(r.tipo).toBe('alcanzable');
    if (r.tipo === 'alcanzable') expect(r.notaNecesariaFinal).toBeCloseTo(10);
  });

  it('imposible: ni con el máximo en el final llega, y no hay parcial pendiente', () => {
    expect(calcularNotaNecesaria(materia([parcial('P1', 0.5, 2)], 0.5), 9, 10)).toEqual({ tipo: 'imposible' });
  });

  it('con parcial pendiente: ofrece qué nota se necesita en ese parcial si saca el máximo en el final', () => {
    // P1 0.3×8 = 2.4; P2 (0.3) pendiente; final 0.4. Objetivo 8.
    // Final solo: (8 − 2.4)/0.4 = 14 > 10 → no alcanza. Con 10 en el final: 4.0 → (8 − 2.4 − 4)/0.3 = 5.33
    const r = calcularNotaNecesaria(
      materia([parcial('P1', 0.3, 8), parcial('P2', 0.3, null)], 0.4),
      8,
      10,
    );
    expect(r.tipo).toBe('posible_con_pendiente');
    if (r.tipo === 'posible_con_pendiente') {
      expect(r.parcialNombre).toBe('P2');
      expect(r.notaNecesariaPendiente).toBeCloseTo(1.6 / 0.3);
    }
  });

  it('con parcial pendiente pero igual imposible: sigue siendo imposible', () => {
    const r = calcularNotaNecesaria(
      materia([parcial('P1', 0.1, 1), parcial('P2', 0.1, null)], 0.8),
      10,
      10,
    );
    expect(r).toEqual({ tipo: 'imposible' });
  });

  it('un parcial pendiente con peso 0 no cuenta como salvavidas', () => {
    const r = calcularNotaNecesaria(
      materia([parcial('P1', 0.5, 1), parcial('P2', 0, null)], 0.5),
      9,
      10,
    );
    expect(r).toEqual({ tipo: 'imposible' });
  });

  it('escala 0-100: funciona igual con otro máximo', () => {
    const r = calcularNotaNecesaria(materia([parcial('P1', 0.5, 60)], 0.5), 70, 100);
    expect(r.tipo).toBe('alcanzable');
    if (r.tipo === 'alcanzable') expect(r.notaNecesariaFinal).toBeCloseTo(80);
  });

  it('sin parciales cargados: todo el peso recae en el final', () => {
    const r = calcularNotaNecesaria(materia([], 1), 6, 10);
    expect(r.tipo).toBe('alcanzable');
    if (r.tipo === 'alcanzable') expect(r.notaNecesariaFinal).toBeCloseTo(6);
  });
});
