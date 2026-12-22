import { beforeEach, describe, expect, it } from 'vitest';
import { DURACION_DESCANSO_SEG, DURACION_TRABAJO_SEG, usePomodoroStore } from './pomodoroStore';

const store = () => usePomodoroStore.getState();

beforeEach(() => {
  store().cerrar();
});

describe('pomodoroStore', () => {
  it('arranca en modo trabajo, detenido, con 25 minutos', () => {
    expect(store()).toMatchObject({ modo: 'trabajo', corriendo: false, segundosRestantes: DURACION_TRABAJO_SEG });
  });

  it('enfocarTarea deja el timer listo (pero sin correr) para esa tarea', () => {
    store().saltarAModo('descanso');
    store().enfocarTarea('t1', 'Estudiar análisis');
    expect(store()).toMatchObject({
      tareaActivaId: 't1',
      tituloTareaActiva: 'Estudiar análisis',
      modo: 'trabajo',
      corriendo: false,
      segundosRestantes: DURACION_TRABAJO_SEG,
    });
  });

  it('tick descuenta de a un segundo', () => {
    store().tick();
    store().tick();
    expect(store().segundosRestantes).toBe(DURACION_TRABAJO_SEG - 2);
  });

  it('tick nunca baja de cero', () => {
    store().saltarAModo('descanso');
    for (let i = 0; i < DURACION_DESCANSO_SEG + 50; i++) store().tick();
    expect(store().segundosRestantes).toBe(0);
  });

  it('reiniciar vuelve a la duración del modo actual y pausa', () => {
    store().saltarAModo('descanso');
    store().iniciar();
    store().tick();
    store().reiniciar();
    expect(store()).toMatchObject({ segundosRestantes: DURACION_DESCANSO_SEG, corriendo: false, modo: 'descanso' });
  });

  it('saltarAModo carga la duración que corresponde a cada modo', () => {
    store().saltarAModo('descanso');
    expect(store().segundosRestantes).toBe(5 * 60);
    store().saltarAModo('trabajo');
    expect(store().segundosRestantes).toBe(25 * 60);
  });

  it('cerrar limpia la tarea y resetea todo', () => {
    store().enfocarTarea('t1', 'x');
    store().iniciar();
    store().tick();
    store().cerrar();
    expect(store()).toMatchObject({ tareaActivaId: null, tituloTareaActiva: null, corriendo: false, segundosRestantes: DURACION_TRABAJO_SEG });
  });
});
