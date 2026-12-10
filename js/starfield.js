const COLORES = ['#eef4ff', '#c4d7ff', '#ded1ff'];
const VELOCIDAD_FUGAZ_X = -410;
const VELOCIDAD_FUGAZ_Y = 150;

export function iniciarCampoEstelar(canvas) {
  const contexto = canvas.getContext('2d');
  if (!contexto) return;

  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  let ancho, alto, centroX, centroY, estrellas;
  let tiempo = 0;
  let fotograma;
  let anterior;
  let fugaz;
  let siguienteFugaz = 2;

  function ajustarTamaño() {
    ancho = canvas.clientWidth;
    alto = canvas.clientHeight;
    const escala = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(ancho * escala);
    canvas.height = Math.round(alto * escala);
    contexto.setTransform(escala, 0, 0, escala, 0, 0);

    // Los extremos de la órbita quedan debajo del área visible.
    centroX = ancho * 0.56;
    centroY = alto + Math.min(ancho, alto) * 0.18;
    const radioMaximo = Math.hypot(centroX, centroY);
    const area = (Math.PI * radioMaximo ** 2) / 2;
    const cantidad = Math.min(1600, Math.round(area / 2900));

    estrellas = Array.from({ length: cantidad }, () => {
      const escalaEstrella = Math.random() ** 3;
      return {
        angulo: Math.random() * Math.PI,
        radio: Math.sqrt(Math.random()) * radioMaximo,
        velocidad: 0.007 + Math.random() * 0.008,
        tamaño: 0.35 + escalaEstrella * 1.05,
        brillo: 0.32 + escalaEstrella * 0.39,
        fase: Math.random() * 2 * Math.PI,
        color: COLORES[Math.floor(Math.random() * COLORES.length)],
      };
    });

    fugaz = undefined;
    dibujar();
  }

  function dibujar() {
    contexto.clearRect(0, 0, ancho, alto);

    for (const estrella of estrellas) {
      const angulo = Math.PI + ((estrella.angulo + tiempo * estrella.velocidad) % Math.PI);
      const x = centroX + Math.cos(angulo) * estrella.radio;
      const y = centroY + Math.sin(angulo) * estrella.radio;
      if (x < -2 || x > ancho + 2 || y < -2 || y > alto + 2) continue;

      contexto.fillStyle = estrella.color;
      contexto.globalAlpha = estrella.brillo + 0.16 * Math.sin(tiempo * 1.6 + estrella.fase);
      contexto.beginPath();
      contexto.arc(x, y, estrella.tamaño, 0, Math.PI * 2);
      contexto.fill();
    }

    contexto.globalAlpha = 1;
    if (fugaz) dibujarFugaz();
  }

  function dibujarFugaz() {
    const edad = tiempo - fugaz.inicio;
    const x = fugaz.x + VELOCIDAD_FUGAZ_X * edad;
    const y = fugaz.y + VELOCIDAD_FUGAZ_Y * edad;
    const colaX = x - VELOCIDAD_FUGAZ_X * 0.28;
    const colaY = y - VELOCIDAD_FUGAZ_Y * 0.28;
    const estela = contexto.createLinearGradient(x, y, colaX, colaY);
    estela.addColorStop(0, '#f5f8ff');
    estela.addColorStop(0.23, '#adc8ff');
    estela.addColorStop(1, 'transparent');

    contexto.globalAlpha = Math.min(edad * 8, 1, (1 - edad) * 3);
    contexto.strokeStyle = estela;
    contexto.lineWidth = 1.5;
    contexto.beginPath();
    contexto.moveTo(x, y);
    contexto.lineTo(colaX, colaY);
    contexto.stroke();
    contexto.globalAlpha = 1;
  }

  function animar(ahora) {
    if (anterior !== undefined) tiempo += Math.min(ahora - anterior, 50) / 1000;
    anterior = ahora;

    if (tiempo >= siguienteFugaz) {
      fugaz = {
        x: ancho * (0.36 + Math.random() * 0.53),
        y: alto * (0.02 + Math.random() * 0.1),
        inicio: tiempo,
      };
      siguienteFugaz = tiempo + 8 + Math.random() * 8;
    }
    if (fugaz && tiempo - fugaz.inicio >= 1) fugaz = undefined;

    dibujar();
    fotograma = window.requestAnimationFrame(animar);
  }

  function actualizarMovimiento() {
    window.cancelAnimationFrame(fotograma);
    anterior = undefined;

    if (movimientoReducido.matches) {
      fugaz = undefined;
      dibujar();
      return;
    }

    if (!document.hidden) fotograma = window.requestAnimationFrame(animar);
  }

  ajustarTamaño();
  actualizarMovimiento();
  window.addEventListener('resize', ajustarTamaño);
  document.addEventListener('visibilitychange', actualizarMovimiento);
  movimientoReducido.addEventListener('change', actualizarMovimiento);
}
