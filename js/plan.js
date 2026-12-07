export const PLAN_START = "2026-12-07";
export const STORAGE_KEY = "coach-entreno-v1";

export const PHRASES = {
  ritual: "Lunes, miércoles y viernes, cuando cierro la compu a las 6:30, me pongo la ropa y salgo.",
  neverTwo: "Nunca faltar dos seguidos.",
  minimum: "Mínimo viable: ir y hacer un ejercicio cuenta.",
};

const upper = { load: "upper", increment: 2.5, restSec: 90 };
const legs = { load: "legs", increment: 5, restSec: 90 };

export const EXERCISES = {
  prensa: {
    id: "prensa",
    name: "Prensa de piernas",
    sets: 3,
    repMin: 10,
    repMax: 12,
    ...legs,
    cues: [
      "Pies al ancho de hombros.",
      "Bajá hasta que las rodillas se acerquen al pecho, sin despegar la cola.",
      "No trabes las rodillas arriba.",
    ],
  },
  "press-pecho": {
    id: "press-pecho",
    name: "Press de pecho en máquina",
    sets: 3,
    repMin: 8,
    repMax: 12,
    ...upper,
    cues: [
      "Omóplatos juntos y apoyados.",
      "Bajá en 2 segundos y empujá sin despegar la espalda.",
    ],
  },
  remo: {
    id: "remo",
    name: "Remo sentado en polea",
    sets: 3,
    repMin: 10,
    repMax: 12,
    ...upper,
    cues: [
      "Pecho alto.",
      "Llevá los codos hacia atrás hasta la panza, sin balancear el torso.",
    ],
  },
  hombros: {
    id: "hombros",
    name: "Press de hombros en máquina",
    sets: 3,
    repMin: 10,
    repMax: 12,
    ...upper,
    cues: ["Empujá hacia arriba sin arquear la espalda."],
  },
  rdl: {
    id: "rdl",
    name: "Peso muerto rumano con mancuernas",
    sets: 3,
    repMin: 10,
    repMax: 12,
    load: "legs",
    increment: 2.5,
    dumbbell: true,
    restSec: 90,
    cues: [
      "Rodillas apenas flexionadas y espalda recta.",
      "Tirá la cadera hacia atrás y bajá las mancuernas pegadas a las piernas, hasta sentir el estiramiento atrás del muslo.",
    ],
  },
  plancha: {
    id: "plancha",
    name: "Plancha",
    sets: 2,
    repMin: 30,
    repMax: 30,
    metric: "sec",
    restSec: 90,
    cues: ["Una línea recta de la cabeza a los talones."],
  },
  hack: {
    id: "hack",
    name: "Sentadilla en máquina hack",
    sets: 3,
    repMin: 8,
    repMax: 12,
    ...legs,
    cues: [
      "Pies al ancho de hombros.",
      "Bajá controlado hasta que los muslos queden paralelos al piso.",
    ],
  },
  "press-mancuernas": {
    id: "press-mancuernas",
    name: "Press de pecho con mancuernas",
    sets: 3,
    repMin: 8,
    repMax: 12,
    ...upper,
    dumbbell: true,
    cues: [
      "Mancuernas a la altura del pecho, codos a unos 45° del cuerpo.",
      "Empujá hacia arriba juntándolas.",
    ],
  },
  jalon: {
    id: "jalon",
    name: "Jalón al pecho",
    sets: 3,
    repMin: 8,
    repMax: 12,
    ...upper,
    cues: [
      "Agarre un poco más ancho que los hombros.",
      "Tirá la barra a la parte alta del pecho, llevando los codos hacia abajo.",
    ],
  },
  "hombros-mancuernas": {
    id: "hombros-mancuernas",
    name: "Press de hombros con mancuernas",
    sets: 3,
    repMin: 8,
    repMax: 12,
    ...upper,
    dumbbell: true,
    cues: ["Espalda apoyada. Bajá hasta la altura de las orejas y empujá sin arquear."],
  },
  laterales: {
    id: "laterales",
    name: "Elevaciones laterales",
    sets: 2,
    repMin: 12,
    repMax: 15,
    ...upper,
    dumbbell: true,
    cues: [
      "Mancuernas livianas.",
      "Subí los brazos hasta la altura de los hombros, con el codo apenas flexionado.",
    ],
  },
};

export const ROUTINES = {
  A: ["prensa", "press-pecho", "remo", "hombros", "rdl", "plancha"].map((id) => EXERCISES[id]),
  B: ["hack", "press-mancuernas", "jalon", "hombros-mancuernas", "rdl", "laterales"].map((id) => EXERCISES[id]),
};

export const RULES = [
  {
    lead: "Fijo",
    title: "8 a 12 semanas",
    detail: "Mismos ejercicios y mismas comidas. No cambia por una semana mala ni por aburrimiento. Cambia solo cuando los números lo piden.",
  },
  {
    lead: "Gym",
    title: "Un ejercicio trabado 3 sesiones",
    detail: "Ni más peso ni más repeticiones: bajá el peso 10% y volvé a subir con la doble progresión. Si se repite, cambiá la variante.",
  },
  {
    lead: "Gym",
    title: "Varios trabados, o dormís menos de 6 horas",
    detail: "Una semana de descarga: mismo peso, 2 series por ejercicio. Después seguís normal.",
  },
  {
    lead: "Gym",
    title: "Pasaron 8 a 12 semanas y todo subió",
    detail: "Sumá una serie a cada ejercicio principal (de 3 a 4). Si no entra en 45 minutos, sacá el accesorio.",
  },
  {
    lead: "Comida",
    title: "Cada 4 semanas el peso y la cintura no bajan",
    detail: "Sacá 200 kcal por día: 55 g menos de arroz crudo en la cena, o su equivalente.",
  },
  {
    lead: "Comida",
    title: "Bajás más de 0,5 kg por semana, 2 semanas",
    detail: "Sumá 200 kcal por día: 55 g más de arroz crudo en la cena.",
  },
  {
    lead: "Comida",
    title: "La balanza quieta, la cintura baja y las cargas suben",
    detail: "No cambies nada: es recomposición y está funcionando.",
  },
  {
    lead: "Siempre",
    title: "Una semana rara en la balanza",
    detail: "No cambies nada. Mirá el promedio de 3 o 4 semanas.",
  },
];

export const LOADING = [
  "Elegí un peso con el que hagas 12 repeticiones bien hechas y te queden 2 en reserva. La primera semana es para tantear.",
  "Entrada en calor: 10 minutos de bici y una serie liviana de 8 antes de cada ejercicio.",
  "Descansá 90 segundos entre series.",
  "Mismo peso hasta completar las series al tope del rango. Después subí 2,5 kg en el tren superior y 5 kg en prensa, hack y peso muerto rumano. En mancuernas, el siguiente par.",
];
