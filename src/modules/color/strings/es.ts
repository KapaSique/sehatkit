import type { Dict } from '../../../core/types';

const es: Dict = {
  title: 'Visión de colores',
  blurb: 'Descubre si ves los colores de forma diferente (daltonismo).',
  'intro.heading': '¿Ves los colores como la mayoría?',
  'intro.why':
    'Alrededor de 1 de cada 12 niños y hombres, y 1 de cada 200 niñas y mujeres, ven algunos colores de forma diferente. Muchos nunca lo saben. Saberlo ayuda en la escuela, en el trabajo y para la seguridad. Un cambio en la visión de colores también puede ser una señal temprana de enfermedad de los ojos o de diabetes.',
  'intro.how': 'Verás unas 9 imágenes hechas de puntos de colores. Cada imagen esconde un número. Toca el número que ves.',
  'intro.sampleAria': 'Imagen de ejemplo hecha de puntos, con el número 5',
  calibration:
    'Las pantallas de los teléfonos no tienen los colores ajustados, así que esta prueba solo da una pista. Un trabajador de salud puede confirmarlo con láminas impresas.',
  'setup.heading': 'Prepárate',
  'setup.bright': 'Sube el brillo de la pantalla al máximo.',
  'setup.night': 'Apaga el modo noche, el filtro de luz azul o el modo lectura. Cambian los colores.',
  'setup.light': 'Siéntate con luz de día o en una habitación con mucha luz. Sin luces de colores.',
  'setup.glasses': 'Ponte tus gafas si las usas.',
  'setup.distance': 'Sostén el teléfono con el brazo estirado, justo delante de ti.',
  'setup.answer': 'Toca el número que ves. Si no ves ningún número, toca «No veo ningún número». No adivines.',
  'setup.go': 'Empezar la prueba',
  'plate.count': 'Imagen {n} de {total}',
  'plate.aria': 'Imagen de puntos {n}',
  'plate.ask': '¿Qué número ves?',
  'plate.digit': 'Número {d}',
  'plate.none': 'No veo ningún número',
  'result.heading': 'Tu resultado',
  'result.normal': 'Leíste suficientes imágenes de colores. Tu visión de colores parece normal.',
  'result.protan': 'Fallaste varias imágenes rojo-verde. Podrías tener daltonismo rojo-verde (tipo rojo débil, «protán»).',
  'result.deutan': 'Fallaste varias imágenes rojo-verde. Podrías tener daltonismo rojo-verde (tipo verde débil, «deután»).',
  'result.rg': 'Fallaste varias imágenes rojo-verde. Podrías tener daltonismo rojo-verde.',
  'result.tritan':
    'Fallaste las imágenes azul-amarillo. Puede ser señal de un problema en los ojos. Por favor, ve a un trabajador de salud.',
  'result.both': 'Fallaste imágenes rojo-verde y azul-amarillo. Ve a un trabajador de salud para revisar tus ojos.',
  'result.inconclusive':
    'No pudiste leer la primera imagen, que casi todo el mundo ve. Puede ser un problema de la pantalla o de la luz.',
  'advice.normal': 'No hace falta hacer nada. Puedes repetir la prueba cuando quieras.',
  'advice.calibration':
    'Las pantallas de los teléfonos no tienen los colores ajustados: este resultado es solo una pista, no un diagnóstico.',
  'advice.rgCommon':
    'El daltonismo rojo-verde es frecuente y suele estar presente desde el nacimiento. No empeora y no es una enfermedad. No tiene cura, pero se vive bien con él.',
  'advice.rgSchool': 'Díselo al maestro. Usa etiquetas o dibujos, no solo colores (mapas, gráficos, lápices de colores).',
  'advice.rgSafety': 'Aprende el semáforo por la posición: el rojo está arriba y el verde abajo.',
  'advice.rgCareers':
    'Algunos trabajos exigen ver bien todos los colores (piloto, electricista, algunos trabajos de conducción y del ejército). Infórmate antes de elegir una formación.',
  'advice.confirm': 'Un trabajador de salud o una clínica de ojos puede confirmarlo con una prueba impresa.',
  'advice.tritanRefer': 'Ve a un trabajador de salud o a una clínica de ojos en las próximas semanas para revisar tus ojos.',
  'advice.tritanCauses':
    'En adultos, los problemas azul-amarillo pueden venir de la diabetes, el glaucoma, las cataratas o algunos medicamentos. Algunos tienen tratamiento.',
  'advice.screen': 'Sube el brillo, apaga el modo noche y usa buena luz de día.',
  'advice.retry': 'Luego repite la prueba.',
  'rv.rg': 'Imágenes rojo-verde: {n} de {total} falladas',
  'rv.by': 'Imágenes azul-amarillo: {n} de {total} falladas',
  'rv.byMissed': 'Imágenes azul-amarillo falladas: {n}',
  'rv.type.p': 'Patrón: rojo débil (protán)',
  'rv.type.d': 'Patrón: verde débil (deután)',
  'rv.type.t': 'Patrón: azul-amarillo (tritán)',
  'rv.notDone': 'Prueba no completada: no se pudo leer la primera imagen.',
  'metric.ty': 'Visión de colores',
  'metric.ty.n': 'normal',
  'metric.ty.p': 'tendencia protán (rojo débil)',
  'metric.ty.d': 'tendencia deután (verde débil)',
  'metric.ty.t': 'tendencia tritán (azul-amarillo)',
  'metric.e': 'Láminas rojo-verde falladas',
  'metric.e.unit': '{v} de 6',
  'metric.t': 'Láminas azul-amarillo falladas',
};

export default es;
