import { describe, expect, it } from 'vitest';
import { proximaClase } from './proximaClase';
import { textoAMinutos } from './layoutSemana';
import type { BloqueHorario, DiaSemana } from '../../types/models';

const bloque = (id: string, dia: DiaSemana, inicio: string): BloqueHorario => ({
  id,
  materiaId: null,
  titulo: id,
  icono: null,
  dia,
  horaInicioMin: textoAMinutos(inicio),
  horaFinMin: textoAMinutos(inicio) + 60,
  color: '#000000',
});

// 2026-09-14 es lunes.
const lunes = (hh: number, mm = 0) => new Date(2026, 8, 14, hh, mm);

describe('proximaClase', () => {
  it('sin bloques: null', () => {
    expect(proximaClase([], lunes(10))).toBeNull();
  });

  it('una clase más tarde hoy: "Hoy HH:MM"', () => {
    const r = proximaClase([bloque('a', 'lunes', '14:00')], lunes(10));
    expect(r?.cuando).toBe('Hoy 14:00');
  });

  it('elige la primera clase del día que todavía no empezó', () => {
    const r = proximaClase([bloque('a', 'lunes', '08:00'), bloque('b', 'lunes', '16:00'), bloque('c', 'lunes', '12:00')], lunes(10));
    expect(r?.bloque.id).toBe('c');
  });

  it('una clase que arranca justo ahora ya no es la "próxima"', () => {
    const r = proximaClase([bloque('a', 'lunes', '10:00'), bloque('b', 'martes', '09:00')], lunes(10, 0));
    expect(r?.bloque.id).toBe('b');
  });

  it('mañana: "Mañana HH:MM"', () => {
    expect(proximaClase([bloque('a', 'martes', '09:00')], lunes(20))?.cuando).toBe('Mañana 09:00');
  });

  it('más adelante en la semana: usa el nombre del día capitalizado', () => {
    expect(proximaClase([bloque('a', 'jueves', '09:00')], lunes(20))?.cuando).toBe('Jueves 09:00');
  });

  it('cruza el fin de semana: desde el sábado a la noche, lo siguiente es el lunes', () => {
    const sabado = new Date(2026, 8, 19, 22, 0);
    expect(proximaClase([bloque('a', 'lunes', '08:00')], sabado)?.cuando).toBe('Lunes 08:00');
  });

  // Bug encontrado por los tests: si la única clase de la semana es hoy y ya
  // pasó (o es de hoy y ya empezó), la próxima ocurrencia es el mismo día de
  // la semana que viene — a 7 días, justo fuera del rango que recorre el bucle.
  it('la única clase es hoy y ya empezó: la próxima es dentro de una semana', () => {
    const r = proximaClase([bloque('a', 'lunes', '08:00')], lunes(10));
    expect(r?.bloque.id).toBe('a');
    expect(r?.cuando).toBe('Lunes 08:00');
  });
});
