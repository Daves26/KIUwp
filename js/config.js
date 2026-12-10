import { TARIFAS_PREDETERMINADAS } from './cotizador.js';

const STORAGE_KEY = 'kiuwpConfig';

export function cargarConfiguracion() {
  try {
    const guardados = localStorage.getItem(STORAGE_KEY);
    if (guardados) {
      return { ...TARIFAS_PREDETERMINADAS, ...JSON.parse(guardados) };
    }
  } catch {
    // fall through to defaults
  }
  return { ...TARIFAS_PREDETERMINADAS };
}

export function guardarConfiguracion() {
  const taOneWay = parseInt(document.getElementById('taOneWay').value) || 0;
  const taRoundTrip = parseInt(document.getElementById('taRoundTrip').value) || 0;
  const config = { taOneWay, taRoundTrip };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  document.getElementById('configModal').classList.remove('active');
  return config;
}

export function abrirConfiguracion() {
  const config = cargarConfiguracion();
  document.getElementById('taOneWay').value = config.taOneWay;
  document.getElementById('taRoundTrip').value = config.taRoundTrip;
  document.getElementById('configModal').classList.add('active');
  setTimeout(() => document.getElementById('taOneWay').focus(), 100);
}

export function cerrarConfiguracion() {
  document.getElementById('configModal').classList.remove('active');
}
