import { describe, expect, it } from 'vitest';
import LZString from 'lz-string';
import { cabeEnQr, codificarEventoParaQr, decodificarPayloadQr, TECHO_BASE64_QR } from './qrPayload';
import type { EventoCompartido } from '@/types/models';

const evento: EventoCompartido = {
  id: 'local-que-no-viaja',
  nombre: 'Viaje a Bariloche',
  participantes: [
    { id: 'p1', nombre: 'Ana' },
    { id: 'p2', nombre: 'Beto' },
  ],
  gastos: [{ id: 'g1', descripcion: 'Nafta ⛽', monto: 12345.67, pagadoPor: ['p1'], participantes: ['p1', 'p2'] }],
};

const comprimir = (obj: unknown) => LZString.compressToBase64(JSON.stringify(obj));

describe('payload del QR', () => {
  it('ida y vuelta: lo que se codifica es lo que se decodifica (incluyendo tildes, emojis y centavos)', () => {
    const { evento: e, v, tipo } = decodificarPayloadQr(codificarEventoParaQr(evento));
    expect(v).toBe(1);
    expect(tipo).toBe('evento-compartido');
    expect(e.nombre).toBe('Viaje a Bariloche');
    expect(e.participantes).toEqual(evento.participantes);
    expect(e.gastos).toEqual(evento.gastos);
  });

  it('no filtra el id local del evento hacia afuera', () => {
    expect(LZString.decompressFromBase64(codificarEventoParaQr(evento))).not.toContain('local-que-no-viaja');
  });

  it('rechaza basura que no es base64/LZ', () => {
    expect(() => decodificarPayloadQr('esto no es un evento')).toThrow('no contiene un evento de Frakta');
  });

  it('rechaza una cadena vacía', () => {
    expect(() => decodificarPayloadQr('')).toThrow();
  });

  it('rechaza contenido comprimido que no es JSON', () => {
    expect(() => decodificarPayloadQr(LZString.compressToBase64('<html>'))).toThrow('JSON válido');
  });

  it.each([
    ['otra versión del payload', { v: 2, tipo: 'evento-compartido', evento: { nombre: 'x', participantes: [], gastos: [] } }],
    ['otro tipo de payload', { v: 1, tipo: 'backup', evento: { nombre: 'x', participantes: [], gastos: [] } }],
    ['evento sin nombre', { v: 1, tipo: 'evento-compartido', evento: { nombre: '', participantes: [], gastos: [] } }],
    ['gasto malformado', { v: 1, tipo: 'evento-compartido', evento: { nombre: 'x', participantes: [], gastos: [{ monto: 'mucho' }] } }],
  ])('rechaza JSON válido con forma incorrecta: %s', (_n, payload) => {
    expect(() => decodificarPayloadQr(comprimir(payload))).toThrow('formato esperado');
  });
});

describe('cabeEnQr', () => {
  it('un evento chico entra', () => {
    expect(cabeEnQr(codificarEventoParaQr(evento))).toBe(true);
  });

  it('el límite es inclusivo', () => {
    expect(cabeEnQr('a'.repeat(TECHO_BASE64_QR))).toBe(true);
    expect(cabeEnQr('a'.repeat(TECHO_BASE64_QR + 1))).toBe(false);
  });

  it('un evento enorme no entra y hay que usar el archivo de respaldo', () => {
    const grande: EventoCompartido = {
      ...evento,
      gastos: Array.from({ length: 400 }, (_, i) => ({
        id: `g${i}`,
        descripcion: `gasto número ${i} ${Math.random().toString(36)}`,
        monto: Math.round(Math.random() * 1e6) / 100,
        pagadoPor: ['p1'],
        participantes: ['p1', 'p2'],
      })),
    };
    expect(cabeEnQr(codificarEventoParaQr(grande))).toBe(false);
  });
});
