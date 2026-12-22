import { describe, expect, it } from 'vitest';
import { horasCompletadas, porcentajeAvance, promedioGeneral, promedioSinAplazos } from './metricas';
import type { EstadoMateria, Materia } from '../../types/models';

function m(nota: number | null, estado: EstadoMateria = 'Cursando', horas = 64): Materia {
  return {
    id: crypto.randomUUID(),
    nombre: 'x',
    anioCursado: 1,
    cargaHoraria: { semanal: 4, total: horas },
    estado,
    nota,
    parciales: [],
    pesoFinal: 1,
    correlativas: [],
    creadoEn: '2026-01-01T00:00:00.000Z',
    actualizadoEn: '2026-01-01T00:00:00.000Z',
  };
}

describe('promedioGeneral', () => {
  it('sin materias o sin notas: null (no 0, no NaN)', () => {
    expect(promedioGeneral([])).toBeNull();
    expect(promedioGeneral([m(null), m(null)])).toBeNull();
  });
  it('ignora las materias sin nota', () => {
    expect(promedioGeneral([m(8), m(null), m(6)])).toBe(7);
  });
  it('una nota de 0 cuenta (no se confunde con "sin nota")', () => {
    expect(promedioGeneral([m(0), m(10)])).toBe(5);
  });
});

describe('promedioSinAplazos', () => {
  it('escala 1-10: excluye lo que está por debajo de 4', () => {
    expect(promedioSinAplazos([m(2), m(4), m(10)], '1-10')).toBe(7);
  });
  it('escala 0-100: el umbral es 40', () => {
    expect(promedioSinAplazos([m(39), m(40), m(80)], '0-100')).toBe(60);
  });
  it('si todas están aplazadas: null', () => {
    expect(promedioSinAplazos([m(1), m(3)], '1-10')).toBeNull();
  });
});

describe('porcentajeAvance y horasCompletadas', () => {
  it('sin materias: 0% (sin dividir por cero)', () => {
    expect(porcentajeAvance([])).toBe(0);
    expect(horasCompletadas([])).toBe(0);
  });
  it('cuenta solo las Aprobadas, no las Regulares', () => {
    const materias = [m(8, 'Aprobado', 100), m(null, 'Regular', 50), m(null, 'Cursando'), m(9, 'Aprobado', 60)];
    expect(porcentajeAvance(materias)).toBe(50);
    expect(horasCompletadas(materias)).toBe(160);
  });
});
