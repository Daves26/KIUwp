import { formatearCiudad, formatearFecha } from './formatter.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extraerSegmentos(texto, airlineCode) {
  const segmentos = [];
  const code = escapeRegex(airlineCode || '9R');

  const patronBloque = /\*\s*KIU\s*AVAILABILITY\s*\*/i;
  const bloquesKIU = texto.split(patronBloque);

  for (let b = 1; b < bloquesKIU.length; b++) {
    const bloque = bloquesKIU[b];

    const fechaMatch = bloque.match(/(MON|TUE|WED|THU|FRI|SAT|SUN)\s+(\d{2})([A-Z]{3})(\d{2})/);
    if (!fechaMatch) continue;

    const diaStr = fechaMatch[2];
    const mes = fechaMatch[3];
    const anioCorto = parseInt(fechaMatch[4]);
    const anio = 2000 + anioCorto;
    const fechaBase = { dia: diaStr, mes, anio };

    const rutasStdRegex = new RegExp(
      `(?:^|\\n)\\s*(?:\\d+\\s+)?${code}\\s+\\d+\\s+[^\\n]+\\s+([A-Z]{3})\\s+([A-Z]{3})\\s+\\d{2}:\\d{2}\\s+\\d{2}:\\d{2}`,
      'gm',
    );
    const todasRutas = bloque.match(rutasStdRegex);

    const rutasSS1Regex = new RegExp(
      `^\\s*\\d+\\s+${code}[A-Z0-9]+\\s+(\\d{1,2})([A-Z]{3})\\s+[A-Z]{2}\\s+([A-Z]{3})([A-Z]{3})\\s+SS\\d+\\s+(\\d{4})\\s+(\\d{4})`,
      'gm',
    );
    const seleccionados = [...bloque.matchAll(rutasSS1Regex)];

    if (seleccionados.length) {
      for (const [, diaSS, mesSS, origen, destino, salida, llegada] of seleccionados) {
        const anioSS = mes === 'DEC' && mesSS === 'JAN' ? anio + 1 : anio;
        agregarSegmento(
          segmentos,
          origen,
          destino,
          salida.slice(0, 2) + ':' + salida.slice(2),
          llegada.slice(0, 2) + ':' + llegada.slice(2),
          fechaBase,
          { dia: diaSS, mes: mesSS, anio: anioSS },
        );
      }
    } else if (todasRutas) {
      const rutaMatchRegex = new RegExp(
        `(?:^|\\n)\\s*\\d+\\s+${code}\\s+\\d+\\s+[^\\n]+\\s+([A-Z]{3})\\s+([A-Z]{3})\\s+(\\d{2}:\\d{2})\\s+(\\d{2}:\\d{2})`,
      );
      for (const ruta of todasRutas) {
        const match = ruta.match(rutaMatchRegex);
        if (match && /^[A-Z]{3}$/.test(match[1]) && /^[A-Z]{3}$/.test(match[2])) {
          agregarSegmento(segmentos, match[1], match[2], match[3], match[4], fechaBase);
        }
      }
    }
  }

  return segmentos;
}

function agregarSegmento(
  segmentos,
  origen,
  destino,
  salida,
  llegada,
  fechaBase,
  fechaVuelo = fechaBase,
) {
  const { dia, mes, anio } = fechaVuelo;
  const seg = {
    origen,
    destino,
    origenCiudad: formatearCiudad(origen),
    destinoCiudad: formatearCiudad(destino),
    fecha: formatearFecha(dia.padStart(2, '0'), mes, anio - 2000),
    fechaDisponibilidad: formatearFecha(fechaBase.dia, fechaBase.mes, fechaBase.anio - 2000),
    dia: Number(dia),
    mes,
    anio,
    salida,
    llegada,
  };

  const existe = segmentos.some(
    (s) =>
      s.origen === seg.origen &&
      s.destino === seg.destino &&
      s.salida === seg.salida &&
      s.llegada === seg.llegada &&
      s.fecha === seg.fecha,
  );

  if (!existe) {
    segmentos.push(seg);
  }
}

export function detectarTipo(segmentos) {
  if (segmentos.length <= 1) return 'unico';

  // Los vuelos de una misma disponibilidad pueden continuar después de medianoche.
  const fechaBase = (s) => s.fechaDisponibilidad ?? `${s.dia}-${s.mes}-${s.anio}`;
  if (segmentos.some((s) => fechaBase(s) !== fechaBase(segmentos[0]))) return 'tramos';

  for (let i = 0; i < segmentos.length - 1; i++) {
    if (segmentos[i].destino !== segmentos[i + 1].origen) {
      return 'tramos';
    }
  }

  return 'conexion';
}

export function extraerEquipaje(texto) {
  const todosEquipajes = texto.match(/(\d+)P\s+UP TO\s+([\d.]+)(KG|K)/gi);

  if (!todosEquipajes || todosEquipajes.length === 0) {
    return { menorPeso: null, todos: [] };
  }

  const pesos = [];
  for (const e of todosEquipajes) {
    const match = e.match(/(\d+)P\s+UP TO\s+([\d.]+)/);
    if (match) {
      pesos.push(parseFloat(match[2]));
    }
  }

  return {
    menorPeso: pesos.length > 0 ? Math.min(...pesos) : null,
    todos: pesos,
  };
}

export function extraerTotal(texto) {
  const totalMatch = texto.match(/TOTALS\s+\d+\s+(\d+)\s+(\d+)\s+\d+\s+(\d+)/);
  if (!totalMatch) return 0;
  return parseInt(totalMatch[3]);
}

export function extraerPasajeros(texto) {
  const ssMatch = texto.match(/SS(\d+)/);
  if (ssMatch) {
    return parseInt(ssMatch[1]);
  }
  const noNameMatch = texto.match(/NO NAME\s*\(\s*(\d+)\s*\)/);
  if (noNameMatch) {
    return parseInt(noNameMatch[1]);
  }
  const totalsMatch = texto.match(/TOTALS\s+(\d+)/);
  if (totalsMatch) {
    return parseInt(totalsMatch[1]);
  }
  return 1;
}
