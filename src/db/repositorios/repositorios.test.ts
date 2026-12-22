import { beforeEach, describe, expect, it } from 'vitest';
import { actualizarConfig, db, obtenerConfig } from '../db';
import { reiniciarTodosLosDatos } from '../reiniciar';
import { crearMateria, eliminarMateria } from './materias';
import { crearTarea, incrementarPomodoro } from './tareas';
import { activarRutina, crearRutina } from './rutinas';
import { actualizarRegistroNutricion, obtenerRegistroNutricion } from './registrosNutricion';
import type { Materia } from '@/types/models';

beforeEach(async () => {
  await reiniciarTodosLosDatos();
});

const datosMateria: Omit<Materia, 'id' | 'creadoEn' | 'actualizadoEn'> = {
  nombre: 'Física I',
  anioCursado: 1,
  cargaHoraria: { semanal: 6, total: 96 },
  estado: 'Cursando',
  nota: null,
  parciales: [],
  pesoFinal: 0.5,
  correlativas: [],
};

describe('materias', () => {
  it('eliminar una materia borra en cascada SUS bloques de horario y no los de otras', async () => {
    const fisica = await crearMateria(datosMateria);
    const algebra = await crearMateria({ ...datosMateria, nombre: 'Álgebra' });
    const bloque = (id: string, materiaId: string | null) =>
      db.bloquesHorario.add({
        id,
        materiaId,
        titulo: null,
        icono: null,
        dia: 'lunes',
        horaInicioMin: 540,
        horaFinMin: 600,
        color: '#000',
      });
    await bloque('b1', fisica.id);
    await bloque('b2', fisica.id);
    await bloque('b3', algebra.id);
    await bloque('b4', null); // actividad libre

    await eliminarMateria(fisica.id);

    expect(await db.materias.get(fisica.id)).toBeUndefined();
    expect((await db.bloquesHorario.toArray()).map((b) => b.id).sort()).toEqual(['b3', 'b4']);
  });

  it('crearMateria asigna id y marcas de tiempo', async () => {
    const m = await crearMateria(datosMateria);
    expect(m.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(m.creadoEn).toBe(m.actualizadoEn);
  });
});

describe('tareas', () => {
  it('incrementarPomodoro suma de a uno, y sobre una tarea inexistente no hace nada', async () => {
    const t = await crearTarea({
      titulo: 'Estudiar',
      tipo: 'academica',
      proyectoId: null,
      estado: 'por_hacer',
      prioridad: 'media',
      fechaLimite: null,
      materiaId: null,
    });
    await incrementarPomodoro(t.id);
    await incrementarPomodoro(t.id);
    expect((await db.tareas.get(t.id))!.pomodorosCompletados).toBe(2);
    await expect(incrementarPomodoro('no-existe')).resolves.toBeUndefined();
    expect(await db.tareas.count()).toBe(1);
  });
});

describe('rutinas', () => {
  const base = { nombre: 'PPL', dias: [], activa: false };

  it('activarRutina deja exactamente UNA activa', async () => {
    const a = await crearRutina({ ...base, nombre: 'A', activa: true });
    const b = await crearRutina({ ...base, nombre: 'B' });
    const c = await crearRutina({ ...base, nombre: 'C' });

    await activarRutina(c.id);

    const activas = (await db.rutinas.toArray()).filter((r) => r.activa).map((r) => r.id);
    expect(activas).toEqual([c.id]);
    expect([a.id, b.id]).not.toContain(activas[0]);
  });

  it('activar la que ya estaba activa es idempotente', async () => {
    const a = await crearRutina({ ...base, activa: true });
    await activarRutina(a.id);
    expect((await db.rutinas.get(a.id))!.activa).toBe(true);
  });
});

describe('nutrición (un registro por día)', () => {
  it('la primera edición crea el registro con valores por defecto', async () => {
    await actualizarRegistroNutricion('2026-09-14', { proteinaLogradaG: 40 });
    expect(await obtenerRegistroNutricion('2026-09-14')).toEqual({
      fecha: '2026-09-14',
      proteinaObjetivoG: 0,
      proteinaLogradaG: 40,
      creatinaTomada: false,
    });
  });

  it('ediciones simultáneas de campos distintos no se pisan (checkbox de creatina + gramos)', async () => {
    await Promise.all([
      actualizarRegistroNutricion('2026-09-14', { creatinaTomada: true }),
      actualizarRegistroNutricion('2026-09-14', { proteinaLogradaG: 120 }),
      actualizarRegistroNutricion('2026-09-14', { proteinaObjetivoG: 150 }),
    ]);
    expect(await obtenerRegistroNutricion('2026-09-14')).toEqual({
      fecha: '2026-09-14',
      proteinaObjetivoG: 150,
      proteinaLogradaG: 120,
      creatinaTomada: true,
    });
  });

  it('los días son independientes', async () => {
    await actualizarRegistroNutricion('2026-09-14', { proteinaLogradaG: 10 });
    await actualizarRegistroNutricion('2026-09-15', { proteinaLogradaG: 20 });
    expect((await obtenerRegistroNutricion('2026-09-14'))!.proteinaLogradaG).toBe(10);
  });
});

describe('config', () => {
  it('sin nada guardado devuelve los valores por defecto', async () => {
    expect(await obtenerConfig()).toMatchObject({ tema: 'auto', paleta: 'default', escalaNotas: '1-10' });
  });

  // Es la race condition real que motivó envolver actualizarConfig en una transacción.
  it('dos toggles casi simultáneos no pierden ninguno de los dos cambios', async () => {
    await Promise.all([
      actualizarConfig({ tema: 'oscuro' }),
      actualizarConfig({ recordatoriosActivos: false }),
      actualizarConfig({ paleta: 'lila' }),
    ]);
    expect(await obtenerConfig()).toMatchObject({ tema: 'oscuro', recordatoriosActivos: false, paleta: 'lila' });
  });

  it('un registro viejo sin campos nuevos se completa con los defaults al leer', async () => {
    // Simula una config guardada antes de que existiera `paleta`.
    await db.config.put({ id: 'app', tema: 'claro', escalaNotas: '0-100', recordatoriosActivos: true, almacenamientoPersistenteActivo: true } as never);
    expect(await obtenerConfig()).toMatchObject({ tema: 'claro', escalaNotas: '0-100', paleta: 'default' });
  });
});

describe('reiniciarTodosLosDatos', () => {
  it('vacía todas las tablas, incluida la config', async () => {
    await crearMateria(datosMateria);
    await actualizarConfig({ tema: 'oscuro' });
    await reiniciarTodosLosDatos();
    for (const tabla of db.tables) expect(await tabla.count(), tabla.name).toBe(0);
    expect((await obtenerConfig()).tema).toBe('auto');
  });
});
