import ciudades from './airports.js';

export function formatearCiudad(codigo) {
  const datos = ciudades[codigo];
  return datos ? `${datos.ciudad} (${codigo})` : codigo;
}

const meses = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const minutosPorDia = 24 * 60;

function fechaUTC(dia, mes, anio) {
  const indice = meses.indexOf(mes);
  const fecha = new Date(Date.UTC(anio, indice, Number(dia)));
  return indice >= 0 && fecha.getUTCDate() === Number(dia) ? fecha : null;
}

export function formatearFechaCompleta(dia, mes, anio) {
  const fecha = fechaUTC(dia, mes, anio);
  if (!fecha) return 'Fecha por confirmar';
  return fecha.toLocaleDateString('es-CO', {
    timeZone: 'UTC',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function minutosDelDia(hora) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return NaN;
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

export function calcularDuracionVuelo(salida, llegada) {
  const minutos = (minutosDelDia(llegada) - minutosDelDia(salida) + minutosPorDia) % minutosPorDia;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;

  if (h > 0 && m > 0) return `${h}h ${m}min`;
  if (h > 0) return `${h}h`;
  return `${m}min`;
}

function horarioSegmento(seg) {
  const fecha = fechaUTC(seg.dia, seg.mes, seg.anio);
  const inicioDia = fecha ? fecha.getTime() / 60000 : NaN;
  const salida = minutosDelDia(seg.salida);
  const llegada = minutosDelDia(seg.llegada);
  const llegaAlDiaSiguiente = llegada < salida;
  return {
    salida: inicioDia + salida,
    llegada: inicioDia + llegada + (llegaAlDiaSiguiente ? minutosPorDia : 0),
    llegaAlDiaSiguiente,
  };
}

function duracionConexion(minutos) {
  if (!Number.isFinite(minutos) || minutos < 0) return '';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (!horas) return `${resto} min`;
  return resto ? `${horas} h ${String(resto).padStart(2, '0')} min` : `${horas} h`;
}

function totalConexion(horarios) {
  for (let i = 0; i < horarios.length; i++) {
    const { salida, llegada } = horarios[i];
    if (!Number.isFinite(salida) || !Number.isFinite(llegada)) return '';
    if (i > 0 && salida < horarios[i - 1].llegada) return '';
  }
  return duracionConexion(horarios.at(-1).llegada - horarios[0].salida);
}

export function calcularDuracionTotal(segmentos) {
  return totalConexion(segmentos.map(horarioSegmento));
}

export function generarMensaje({ segmentos, tipo, equipaje, totalConTA, pasajeros }) {
  const formatoCOP = new Intl.NumberFormat('es-CO');
  const total = formatoCOP.format(totalConTA);
  const cantTxt = pasajeros === 1 ? 'por persona' : `para ${pasajeros} pasajeros`;
  let msg = '';

  if (tipo === 'unico' && segmentos.length === 1) {
    const seg = segmentos[0];
    msg = `✈️ *COTIZACIÓN DE VUELO*\n\n`;
    msg += `📍 *Ruta:* ${formatearCiudad(seg.origen)} → ${formatearCiudad(seg.destino)}\n`;
    msg += `📅 *Fecha:* ${formatearFechaCompleta(seg.dia, seg.mes, seg.anio)}\n\n`;
    msg += `🕐 *Horario*\n`;
    msg += `• Sale: ${seg.salida} (${seg.origen})\n`;
    msg += `• Llega: ${seg.llegada} (${seg.destino})\n`;
    msg += `• Duración: ${calcularDuracionVuelo(seg.salida, seg.llegada)} — vuelo directo\n\n`;
    msg += `🧳 *Equipaje incluido*\n`;
    if (equipaje.menorPeso) {
      msg += `• Bodega: hasta ${equipaje.menorPeso} kg\n`;
    }
    msg += `• Artículo personal: hasta 5 kg\n\n`;
    msg += `💰 *Valor total ${cantTxt}*\n`;
    msg += `*$${total} COP*\n`;
    msg += `_(incluye tasas e impuestos)_\n\n`;
    msg += `⚠️ _Tarifa sujeta a cambios y disponibilidad al momento de emitir._\n\n`;
    msg += `¿Confirmas la reserva?`;
  } else if (tipo === 'conexion') {
    const primer = segmentos[0];
    const ultimo = segmentos[segmentos.length - 1];

    msg = `✈️ *COTIZACIÓN DE VUELO*\n\n`;
    msg += `📍 *Ruta:* ${formatearCiudad(primer.origen)} → ${formatearCiudad(ultimo.destino)}\n`;
    msg += `📅 *Fecha:* ${formatearFechaCompleta(primer.dia, primer.mes, primer.anio)}\n\n`;
    msg += `🕐 *Horario*\n`;
    const horarios = segmentos.map(horarioSegmento);
    segmentos.forEach((seg, i) => {
      const origen = formatearCiudad(seg.origen);
      if (i > 0) {
        const anterior = segmentos[i - 1];
        const espera = duracionConexion(horarios[i].salida - horarios[i - 1].llegada);
        msg += `🕐 *Escala en ${origen}${espera ? ': ' + espera : ''}*\n`;
        if (seg.dia !== anterior.dia || seg.mes !== anterior.mes || seg.anio !== anterior.anio) {
          msg += `📅 ${formatearFechaCompleta(seg.dia, seg.mes, seg.anio)}\n`;
        }
      }
      const diaLlegada = horarios[i].llegaAlDiaSiguiente ? ' (+1 día)' : '';
      msg += `${seg.salida} – ${seg.llegada}${diaLlegada} | ${origen} → ${formatearCiudad(seg.destino)}\n`;
    });
    const duracionTotal = totalConexion(horarios);
    if (duracionTotal) msg += `*Duración total: ${duracionTotal}*\n`;
    msg += '\n';
    msg += `🧳 *Equipaje incluido*\n`;
    if (equipaje.menorPeso) {
      msg += `• Bodega: hasta ${equipaje.menorPeso} kg\n`;
    }
    msg += `• Artículo personal: hasta 5 kg\n\n`;
    msg += `💰 *Total ${cantTxt}*\n`;
    msg += `*$${total} COP*\n`;
    msg += `_(incluye tasas e impuestos)_\n\n`;
    msg += `⚠️ _Tarifa sujeta a cambios y disponibilidad al momento de emitir._\n\n`;
    msg += `¿Confirmas la reserva?`;
  } else if (tipo === 'tramos') {
    msg = `✈️ *COTIZACIÓN DE VUELO*\n\n`;
    segmentos.forEach((seg, i) => {
      msg += `📍 *Tramo ${i + 1}:* ${formatearCiudad(seg.origen)} → ${formatearCiudad(seg.destino)}\n`;
      msg += `📅 *Fecha:* ${formatearFechaCompleta(seg.dia, seg.mes, seg.anio)}\n`;
      msg += `🕐 ${seg.salida} - ${seg.llegada} (${calcularDuracionVuelo(seg.salida, seg.llegada)})\n\n`;
    });
    msg += `🧳 *Equipaje incluido*\n`;
    if (equipaje.menorPeso) {
      msg += `• Bodega: hasta ${equipaje.menorPeso} kg\n`;
    }
    msg += `• Artículo personal: hasta 5 kg\n\n`;
    msg += `💰 *Total ${cantTxt}*\n`;
    msg += `*$${total} COP*\n`;
    msg += `_(incluye tasas e impuestos)_\n\n`;
    msg += `⚠️ _Tarifa sujeta a cambios y disponibilidad al momento de emitir._\n\n`;
    msg += `¿Confirmas la reserva?`;
  }

  return msg;
}
