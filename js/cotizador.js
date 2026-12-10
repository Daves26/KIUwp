import {
  detectarTipo,
  extraerEquipaje,
  extraerPasajeros,
  extraerSegmentos,
  extraerTotal,
} from './parser.js';
import { generarMensaje } from './formatter.js';

export const TARIFAS_PREDETERMINADAS = Object.freeze({
  taOneWay: 30700,
  taRoundTrip: 49750,
});

export function cotizar(texto, tarifas = TARIFAS_PREDETERMINADAS) {
  if (!texto.trim()) return { estado: 'error', motivo: 'sin-texto' };

  const segmentos = extraerSegmentos(texto);
  if (!segmentos.length) return { estado: 'error', motivo: 'sin-vuelos' };

  const totalNeto = extraerTotal(texto);
  if (!Number.isFinite(totalNeto) || totalNeto <= 0) {
    return { estado: 'error', motivo: 'sin-total' };
  }

  const tipo = detectarTipo(segmentos);
  const equipaje = extraerEquipaje(texto);
  const pasajeros = extraerPasajeros(texto);
  const ta = tipo === 'tramos' ? tarifas.taRoundTrip : tarifas.taOneWay;
  const totalConTA = totalNeto + ta * pasajeros;
  if (!Number.isFinite(totalConTA)) return { estado: 'error', motivo: 'total-invalido' };

  const cotizacion = { segmentos, tipo, equipaje, pasajeros, totalNeto, totalConTA };
  return { estado: 'valida', ...cotizacion, mensaje: generarMensaje(cotizacion) };
}
