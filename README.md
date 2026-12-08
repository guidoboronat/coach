# Entreno

App de gym y comidas para Guido. Se abre en el teléfono, no tiene cuenta y no manda nada a un servidor. Los números de las comidas viven en `data/comidas.json`: si cambia la lista, se reemplaza ese archivo.

La carne del plato va de 130 a 150 g crudos. Hay 1 scoop de proteína por día (junto con la creatina). El objetivo sigue cerca de 170 g de proteína, con piso de 140 g, y las calorías en 2.700 / 2.450.

Lunes, miércoles y viernes. Semana 1 es A-B-A y la semana 2 es B-A-B, contando desde el lunes 7 de diciembre de 2026. En Hoy se puede cambiar la rutina del día.

## Cómo correrla

Hace falta un servidor estático. Desde la carpeta del proyecto:

```bash
python3 -m http.server 8642 --bind 127.0.0.1
```

Abrí [http://127.0.0.1:8642](http://127.0.0.1:8642). En el teléfono, desde el navegador, se puede agregar a la pantalla de inicio.

## Qué guarda

Todo queda en el navegador, en `localStorage`, con la clave `coach-entreno-v1`. En Plan se exporta un JSON y se vuelve a importar. Si el archivo viene de una versión anterior, se migran las sesiones y el peso y el original queda en `legacy`.

## Tests

```bash
npm install
npm test
BASE_URL=http://127.0.0.1:8642 npm run test:e2e
```

El de punta a punta usa Chrome. Anota una sesión completa, recarga, y el viernes siguiente tiene que aparecer la sugerencia de subir el peso.
