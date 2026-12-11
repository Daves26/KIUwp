import { cotizar } from './cotizador.js';
import { iniciarCampoEstelar } from './starfield.js';
import { cargarConfiguracion, guardarConfiguracion, cerrarConfiguracion } from './config.js';

const CLASES_RESULTADO = { vacia: 'placeholder', valida: 'success', error: 'error' };
const MENSAJES_ERROR = {
  'sin-texto': 'Por favor pega el texto de KIU primero',
  'sin-vuelos': 'No se pudieron detectar vuelos en el texto. Verifica que copiaste desde KIU.',
  'sin-total': 'No se pudo extraer el total. Verifica que el texto incluya la línea de TOTALS.',
  'total-invalido':
    'No se pudo calcular el total. Revisa la tarifa administrativa y los pasajeros.',
};
const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

let resultadoActual = { estado: 'vacia' };
let versionLimpieza = 0;
let animacionAltura;

function actualizarBotonCopiar() {
  const boton = document.getElementById('btnCopiar');
  boton.textContent = 'Copiar';
  boton.disabled = resultadoActual.estado !== 'valida';
}

function mostrarResultado(resultado) {
  const salida = document.getElementById('resultado');
  const animar = !movimientoReducido.matches && typeof salida.animate === 'function';
  const alturaAnterior = animar ? salida.offsetHeight : 0;
  animacionAltura?.cancel();

  resultadoActual = resultado;
  salida.className = `sh-result ${CLASES_RESULTADO[resultado.estado]}`;
  salida.textContent = resultado.mensaje ?? MENSAJES_ERROR[resultado.motivo] ?? '';

  document.getElementById('estadoCopia').textContent = '';
  actualizarBotonCopiar();

  if (!animar) return;
  const alturaNueva = salida.offsetHeight;
  if (alturaAnterior === alturaNueva) return;

  animacionAltura = salida.animate(
    [
      { height: `${alturaAnterior}px`, overflowY: 'hidden' },
      { height: `${alturaNueva}px`, overflowY: 'hidden' },
    ],
    { duration: 220, easing: 'ease-out' },
  );
}

function invalidarCotizacion() {
  if (resultadoActual.estado !== 'vacia') mostrarResultado({ estado: 'vacia' });
}

function generarCotizacion() {
  const texto = document.getElementById('inputKIU').value;
  mostrarResultado(cotizar(texto, cargarConfiguracion()));
}

async function copiarTexto() {
  const resultado = resultadoActual;
  const boton = document.getElementById('btnCopiar');
  if (resultado.estado !== 'valida' || boton.disabled) return;

  const estadoCopia = document.getElementById('estadoCopia');
  estadoCopia.textContent = '';
  boton.disabled = true;

  try {
    await navigator.clipboard.writeText(resultado.mensaje);
  } catch {
    if (resultado === resultadoActual) {
      estadoCopia.textContent = 'No se pudo copiar automáticamente. Selecciona y copia el mensaje.';
      actualizarBotonCopiar();
    }
    return;
  }

  if (resultado !== resultadoActual) return;
  boton.textContent = '¡Copiado!';
  setTimeout(() => {
    if (resultado === resultadoActual) actualizarBotonCopiar();
  }, 1800);
}

async function pegarTexto(evento) {
  const boton = evento.currentTarget;
  const entrada = document.getElementById('inputKIU');
  const estado = document.getElementById('estadoPortapapeles');
  const version = versionLimpieza;
  boton.disabled = true;
  estado.textContent = '';

  try {
    const texto = await navigator.clipboard.readText();
    if (version !== versionLimpieza) return;
    if (!texto.trim()) {
      estado.textContent = 'El portapapeles no contiene texto.';
      return;
    }

    entrada.value = texto;
    entrada.setSelectionRange(entrada.value.length, entrada.value.length);
    invalidarCotizacion();
  } catch {
    if (version === versionLimpieza) {
      estado.textContent =
        'No se pudo leer el portapapeles. Pega el texto directamente en el campo.';
    }
  } finally {
    boton.disabled = false;
    if (version === versionLimpieza) entrada.focus();
  }
}

function limpiarTexto() {
  versionLimpieza += 1;
  document.getElementById('inputKIU').value = '';
  document.getElementById('estadoPortapapeles').textContent = '';
  mostrarResultado({ estado: 'vacia' });
  document.getElementById('inputKIU').focus();
}

function toggleAyudaTeclado() {
  const help = document.getElementById('keyboardHelp');
  const isActive = help.classList.contains('active');
  if (isActive) {
    help.classList.remove('active');
  } else {
    help.classList.add('active');
    document.getElementById('btnCerrarAyuda').focus();
  }
}

function toggleDarkMode() {
  const tema = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  aplicarTema(tema);
  localStorage.setItem('kiuwpTheme', tema);
}

function aplicarTema(tema) {
  document.documentElement.dataset.theme = tema;
  document.querySelector('meta[name="theme-color"]').content =
    tema === 'light' ? '#edf1fa' : '#050710';
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btnCerrarConfig').addEventListener('click', cerrarConfiguracion);
  document.getElementById('btnGuardarConfig').addEventListener('click', () => {
    guardarConfiguracion();
    const texto = document.getElementById('inputKIU').value.trim();
    if (texto) {
      generarCotizacion();
    }
  });
  document.getElementById('configModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('configModal')) {
      cerrarConfiguracion();
    }
  });

  document.getElementById('btnPegar').addEventListener('click', pegarTexto);
  document.getElementById('inputKIU').addEventListener('input', () => {
    document.getElementById('estadoPortapapeles').textContent = '';
    invalidarCotizacion();
  });
  document.getElementById('btnGenerar').addEventListener('click', generarCotizacion);
  document.getElementById('btnLimpiar').addEventListener('click', limpiarTexto);
  document.getElementById('btnCopiar').addEventListener('click', copiarTexto);
  document.getElementById('btnAyuda').addEventListener('click', toggleAyudaTeclado);
  document.getElementById('btnCerrarAyuda').addEventListener('click', toggleAyudaTeclado);
  document.getElementById('keyboardHelp').addEventListener('click', (e) => {
    if (e.target === document.getElementById('keyboardHelp')) {
      toggleAyudaTeclado();
    }
  });

  document.addEventListener('keydown', (e) => {
    const modal = document.getElementById('configModal');
    const helpModal = document.getElementById('keyboardHelp');
    const textarea = document.getElementById('inputKIU');
    const target = e.target;
    const mod = e.ctrlKey || e.metaKey;

    if (e.key === 'Escape') {
      if (modal.classList.contains('active')) {
        cerrarConfiguracion();
        return;
      }
      if (helpModal.classList.contains('active')) {
        toggleAyudaTeclado();
        return;
      }
      if (target === textarea) {
        textarea.blur();
      }
      return;
    }

    if (modal.classList.contains('active') || helpModal.classList.contains('active')) {
      return;
    }

    if (mod && e.key === 'Enter') {
      e.preventDefault();
      generarCotizacion();
      return;
    }

    if (mod && e.shiftKey && (e.key === 'X' || e.key === 'x')) {
      e.preventDefault();
      limpiarTexto();
      return;
    }

    if (e.key === '?' && !mod && !e.altKey) {
      if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
        e.preventDefault();
        toggleAyudaTeclado();
        return;
      }
    }

    if (e.key === '/' && !mod && !e.altKey) {
      if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
        e.preventDefault();
        textarea.focus();
        return;
      }
    }
  });

  document.getElementById('btnDarkMode').addEventListener('click', toggleDarkMode);

  const temaGuardado = localStorage.getItem('kiuwpTheme');
  aplicarTema(temaGuardado === 'light' ? 'light' : 'dark');
  iniciarCampoEstelar(document.getElementById('starfield'));
});

window.generarCotizacion = generarCotizacion;
window.copiarTexto = copiarTexto;
window.limpiarTexto = limpiarTexto;
window.toggleAyudaTeclado = toggleAyudaTeclado;
