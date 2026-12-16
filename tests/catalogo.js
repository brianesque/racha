// Copia del catálogo cargado en Supabase el 16/12/2026 (id, nombre, medida, sinónimos).
const R = 'Repeticiones', T = 'Tiempo';
export const CATALOGO = [
  [1, 'Escápula (colgado en barra)', R, ['escápula', 'escapula', 'colgado']], [2, 'Flexiones', R, ['flexión', 'flexion', 'lagartijas']],
  [3, 'Plancha', T, []], [4, 'Abdominales bajos', R, []], [5, 'Sentadilla isométrica', T, ['isométrica']], [6, 'Trote', T, ['correr', 'trotar']],
  [7, 'Dominadas', R, ['dominada', 'pull-ups']], [8, 'Chin-ups', R, ['chin-up', 'chin up']], [9, 'Flexiones en pared', R, []],
  [10, 'Flexiones diamante', R, []], [11, 'Fondos en paralelas', R, []], [12, 'Empuje en máquina', R, []], [13, 'Mariposa', R, []],
  [14, 'Aperturas', R, []], [15, 'Press de hombros', R, []], [16, 'Vuelos', R, []], [17, 'Tríceps en polea', R, []],
  [18, 'Patada de tríceps', R, []], [19, 'Dominadas agarre ancho', R, []], [20, 'Dominadas agarre frontal', R, []],
  [21, 'Dominadas negativas', R, []], [22, 'Dominadas con banda', R, []], [23, 'Remo invertido', R, []], [24, 'Jalón al pecho', R, []],
  [25, 'Dorsalera', R, []], [26, 'Remo bajo', R, []], [27, 'Remo T', R, []], [28, 'Curl de bíceps con barra', R, []],
  [29, 'Curl de bíceps con mancuernas', R, []], [30, 'Bíceps en polea', R, []], [31, 'Sentadillas', R, ['sentadilla', 'sentadillas']],
  [32, 'Zancadas', R, ['estocada', 'estocadas']], [33, 'Step-ups', R, []], [34, 'Puente de glúteos', R, []], [35, 'Peso muerto', R, []],
  [36, 'Sillón de cuádriceps', R, []], [37, 'Sillón femoral', R, []], [38, 'Pierna', R, []], [39, 'Abdominales', R, ['abdominales', 'abdos']],
  [40, 'Elevación de piernas colgado', R, []], [41, 'L-sit adaptado', T, []], [42, 'Mountain climbers', R, []], [43, 'Giros rusos', R, []],
  [44, 'Bicicleta', T, []], [45, 'Cinta', T, []], [46, 'Equilibrio sobre una pierna', T, []], [47, 'Caminata talón-punta', R, []],
  [48, 'Equilibrio dinámico', R, []], [49, 'Elongación general', T, []], [50, 'Estiramiento de cuádriceps', T, []],
  [51, 'Estiramiento de isquiotibiales', T, []], [52, 'Estiramiento de gemelos', T, []], [53, 'Apertura de cadera', T, []],
  [54, 'Posición de mariposa', T, []],
].map(([id, nombre, medida, sinonimos]) => ({ id, nombre, medida, sinonimos }));
