import { describe, expect, it } from 'vitest';
import { nombresEjerciciosFuerza, prPorEjercicio, progresoPesoMaximo, recordPersonal, volumenPorSemana } from './metricas';
import type { RegistroEjercicio, SetRealizado } from '@/types/models';

let n = 0;
const fuerza = (fecha: string, nombre: string, sets: SetRealizado[]): RegistroEjercicio => ({
  id: `r${n++}`,
  fecha,
  tipo: 'fuerza',
  icono: null,
  nombreEjercicio: nombre,
  seriesRealizadas: sets,
  ejerciciosTriserie: null,
  duracionMin: null,
  distanciaKm: null,
  notas: null,
});
const cardio = (fecha: string): RegistroEjercicio => ({
  id: `r${n++}`,
  fecha,
  tipo: 'cardio',
  icono: null,
  nombreEjercicio: null,
  seriesRealizadas: null,
  ejerciciosTriserie: null,
  duracionMin: 30,
  distanciaKm: 5,
  notas: null,
});
const set = (repeticiones: number, pesoKg: number): SetRealizado => ({ repeticiones, pesoKg });

describe('nombresEjerciciosFuerza', () => {
  it('únicos y ordenados; ignora cardio y registros sin nombre', () => {
    const regs = [
      fuerza('2026-09-01', 'Sentadilla', [set(5, 100)]),
      fuerza('2026-09-02', 'Banca', [set(5, 60)]),
      fuerza('2026-09-03', 'Sentadilla', [set(5, 105)]),
      cardio('2026-09-04'),
    ];
    expect(nombresEjerciciosFuerza(regs)).toEqual(['Banca', 'Sentadilla']);
  });
  it('sin registros: vacío', () => expect(nombresEjerciciosFuerza([])).toEqual([]));
});

describe('progresoPesoMaximo / recordPersonal / prPorEjercicio', () => {
  // Caso real que motivó el rediseño: el peso cambia entre series de la misma sesión.
  const regs = [
    fuerza('2026-09-10', 'Banca', [set(10, 60), set(8, 65), set(6, 70)]),
    fuerza('2026-09-03', 'Banca', [set(10, 55), set(8, 60)]),
    fuerza('2026-09-17', 'Banca', [set(8, 65), set(6, 67.5)]),
    fuerza('2026-09-05', 'Sentadilla', [set(5, 100)]),
  ];

  it('toma el peso máximo de las series de cada sesión, ordenado por fecha', () => {
    expect(progresoPesoMaximo(regs, 'Banca')).toEqual([
      { fecha: '2026-09-03', pesoMaximo: 60 },
      { fecha: '2026-09-10', pesoMaximo: 70 },
      { fecha: '2026-09-17', pesoMaximo: 67.5 },
    ]);
  });

  it('ejercicio inexistente: sin puntos y sin récord', () => {
    expect(progresoPesoMaximo(regs, 'Remo')).toEqual([]);
    expect(recordPersonal(regs, 'Remo')).toBeNull();
  });

  it('el récord es el máximo histórico con su fecha, aunque la última sesión haya sido más liviana', () => {
    expect(recordPersonal(regs, 'Banca')).toEqual({ pesoKg: 70, fecha: '2026-09-10' });
  });

  it('empate de récord: se queda con la primera vez que se logró', () => {
    const r = [fuerza('2026-09-01', 'Banca', [set(5, 80)]), fuerza('2026-09-08', 'Banca', [set(5, 80)])];
    expect(recordPersonal(r, 'Banca')).toEqual({ pesoKg: 80, fecha: '2026-09-01' });
  });

  it('prPorEjercicio da el máximo de cada ejercicio', () => {
    expect([...prPorEjercicio(regs)]).toEqual(
      expect.arrayContaining([
        ['Banca', 70],
        ['Sentadilla', 100],
      ]),
    );
  });

  it('una sesión de fuerza con series vacías no rompe nada (peso máximo 0)', () => {
    const vacio = [fuerza('2026-09-01', 'Banca', [])];
    expect(progresoPesoMaximo(vacio, 'Banca')).toEqual([{ fecha: '2026-09-01', pesoMaximo: 0 }]);
  });
});

describe('volumenPorSemana', () => {
  it('suma reps × peso de cada serie (no un promedio) y cuenta sesiones de cualquier tipo', () => {
    // semana del lunes 2026-09-14
    const regs = [
      fuerza('2026-09-15', 'Banca', [set(10, 60), set(8, 65), set(6, 70)]), // 600+520+420 = 1540
      cardio('2026-09-17'),
    ];
    expect(volumenPorSemana(regs)).toEqual([{ semana: '14 sep', sesiones: 2, volumenKg: 1540 }]);
  });

  it('las semanas empiezan el lunes: lunes y domingo de la misma semana van juntos', () => {
    // Bug encontrado por los tests: las fechas 'yyyy-MM-dd' se parseaban como UTC
    // (new Date('2026-09-14') = lunes 00:00 UTC = domingo 21:00 en Argentina), así
    // que una sesión del lunes caía en la semana anterior.
    const regs = [fuerza('2026-09-14', 'Banca', [set(5, 100)]), fuerza('2026-09-20', 'Banca', [set(5, 100)])];
    expect(volumenPorSemana(regs)).toEqual([{ semana: '14 sep', sesiones: 2, volumenKg: 1000 }]);
  });

  it('el domingo cierra la semana y el lunes siguiente abre otra', () => {
    const regs = [cardio('2026-09-20'), cardio('2026-09-21')];
    expect(volumenPorSemana(regs).map((s) => s.semana)).toEqual(['14 sep', '21 sep']);
  });

  it('devuelve solo las últimas N semanas, en orden cronológico', () => {
    const regs = ['2026-08-03', '2026-08-10', '2026-08-17', '2026-08-24'].map(cardio);
    expect(volumenPorSemana(regs, 2).map((s) => s.semana)).toEqual(['17 ago', '24 ago']);
  });

  it('sin registros: lista vacía', () => expect(volumenPorSemana([])).toEqual([]));

  it('redondea el volumen a kg enteros', () => {
    expect(volumenPorSemana([fuerza('2026-09-15', 'Banca', [set(3, 22.5)])])[0].volumenKg).toBe(68); // 67.5
  });
});
