# 🎲 Colección de Juegos de Mesa

Una aplicación web interactiva para explorar, filtrar y gestionar una colección personal de juegos de mesa. Diseñada con un enfoque en usabilidad móvil y visualización intuitiva de datos.

## 📋 Descripción

Este proyecto es un catálogo visual de juegos de mesa que permite a los usuarios explorar información detallada sobre cada juego, incluyendo:

- **Ranking** en BoardGameGeek
- **Complejidad** del juego (escala 1-5)
- **Número de jugadores** (mínimo, máximo y recomendado)
- **Tiempo de partida** estimado
- **Categorías** y mecánicas del juego
- **Descripción** resumida de cada juego
- **Estado de conocimiento** (si el usuario sabe jugarlo o no)

## 🎯 Objetivo

Facilitar la selección de juegos de mesa según las necesidades del momento:
- ¿Cuántos jugadores somos?
- ¿Cuánto tiempo tenemos?
- ¿Qué nivel de complejidad buscamos?
- ¿Qué tipo de juego queremos?

## ✨ Características

### 🔍 Sistema de Filtros Avanzados
- "¿Cuántos somos?" muestra los juegos que admiten ese número y marca con ★ aquellos donde es el recomendado
- "¿Cuánto tiempo tenemos?" muestra los juegos cuya partida más larga cabe en ese tiempo
- Complejidad y rank con operadores configurables (≥, ≤, =)
- Búsqueda por nombre (sin importar acentos ni mayúsculas) y opción "Solo los que sé jugar"
- "Elegir al azar" escoge un juego entre los que pasan los filtros; las expansiones se marcan como tales y no salen al azar
- Sliders intuitivos para ajustar valores
- Filtro por categoría de juego
- Botón para limpiar todos los filtros

### 📊 Tabla Interactiva
- **Ordenamiento**: Clic en cualquier columna para ordenar ascendente/descendente
- **Encabezado fijo**: la tabla se desplaza en su propia área y los títulos quedan a la vista
- **Columnas personalizables**: Oculta/muestra las columnas que necesites
- **Congelación de columnas**: Fija columnas a la izquierda para facilitar el scroll horizontal
- **Código de colores**: Visualización por gradiente (verde → amarillo → rojo) según métricas

### 🎨 Sistema de Colores
| Métrica | Verde (Mejor) | Rojo (Peor) |
|---------|---------------|-------------|
| Rank | Menor número | Mayor número |
| Complejidad | Más simple | Más complejo |
| Calificación | Mayor puntuación | Menor puntuación |
| Tiempo | Partidas cortas | Partidas largas |

### 📱 Diseño Responsivo
- En teléfonos, cada juego es una tarjeta; tócala para ver la descripción, las categorías, el ranking y enlaces para aprender a jugar
- En pantallas anchas, tabla completa
- Modo oscuro por defecto
- Interfaz táctil amigable
- Contador de resultados (o resumen de la colección) y botón para volver arriba
- Cada juego enlaza a su página en BoardGameGeek (el nombre en la tabla, un botón en la tarjeta)

### ℹ️ Información Adicional
- Tooltips con descripción de categorías
- Panel de instrucciones integrado
- Indicador visual de "Sé jugarlo" (verde = sí, rojo = no)

## 🛠️ Tecnologías Utilizadas

- **HTML5** - Estructura semántica
- **CSS3** - Estilos y animaciones (variables CSS, flexbox, grid)
- **JavaScript Vanilla** - Lógica de la aplicación (sin dependencias externas)

## 📁 Estructura del Proyecto

```
├── index.html      # Estructura principal de la página
├── src/
│   ├── css/
│   │   └── styles.css      # Estilos y diseño responsivo
│   └── js/
│       ├── filters.js      # Lógica de filtros y orden (también la usan las pruebas)
│       ├── data-status.js  # Aviso de datos viejos, en actualización o nuevos
│       └── app.js          # Interfaz: tabla, tarjetas y controles
├── scripts/
│   ├── check-data.js       # Revisión de los datos
│   └── update-bgg.js       # Actualización desde BoardGameGeek
├── tests/                  # Pruebas (node --test)
├── data/
│   ├── games.json             # Base de datos de juegos (array JSON)
│   ├── categories.json        # Descripciones de categorías
│   └── bgg-status.json        # Fecha de la última consulta a BGG
├── README.md       # Documentación del proyecto
└── LICENSE         # Licencia del proyecto
```

## 🚀 Uso

1. Visita la página desplegada en GitHub Pages
2. Para probarla en local, levanta un servidor web en la carpeta del proyecto y abre http://localhost:8000:

```bash
python3 -m http.server 8000
```

Abrir `index.html` con doble clic no funciona, porque el navegador no permite leer los archivos de `data/`.

### Cómo usar los filtros:
1. Elige cuántos son y cuánto tiempo tienen
2. En complejidad y rank, cambia el operador de comparación (≥, ≤, =) haciendo clic en el botón
3. Selecciona una categoría del menú desplegable
   - En teléfonos, complejidad, rank y categoría están en **Más filtros**
4. Los resultados se actualizan automáticamente

### Cómo personalizar la vista (pantallas anchas):
1. Clic en **⚙️ Columnas** para mostrar/ocultar columnas
2. Clic en **❄️ Congelar** para fijar columnas al hacer scroll
3. Clic en cualquier encabezado con ↕ para ordenar

## 📝 Agregar Nuevos Juegos

Para agregar juegos, edita el archivo `data/games.json` siguiendo esta estructura:

```javascript
{
    "juego": "Nombre del Juego",
    "bgg_id": "Número en la dirección de su página en BGG, o N/A",
    "imagen": "URL de la imagen (150x150 recomendado)",
    "rank": "Posición en BGG",
    "complejidad": "1.000 - 5.000",
    "trata": "Descripción breve del juego",
    "calificacion": "Puntuación en BGG",
    "recomm_players": "Número de jugadores recomendado",
    "maxplayers": "Máximo de jugadores",
    "minplaytime": "Tiempo mínimo en minutos",
    "maxplaytime": "Tiempo máximo en minutos",
    "minplayers": "Mínimo de jugadores",
    "categoria": "Categoría principal",
    "categoria2": "Categoría secundaria",
    "categoria3": "Categoría terciaria",
    "se_jugar": "Sí / No",
    "expansion_de": "Solo en expansiones: nombre exacto del juego base"
}
```

El `bgg_id` es el número que aparece en la dirección de la página del juego: en `boardgamegeek.com/boardgame/266192/wingspan` es `266192`.

Las descripciones de las categorías están en `data/categories.json`. Las columnas de la tabla se definen en `COLUMNS`, al inicio de `src/js/app.js`.

## 🔄 Actualización desde BoardGameGeek

`rank`, `complejidad` y `calificacion` vienen de BoardGameGeek. No hay horario: cuando los datos tienen más de 30 días, la página lo avisa a quien la visita, con un enlace para actualizarlos que solo funciona para el dueño del repositorio. Si nadie la visita, no se actualiza nada.

1. Toca **Actualizar (solo el dueño)** en la página y, en GitHub, **Run workflow**
2. Mientras corre, la página muestra que se están actualizando los datos, también a otros visitantes
3. Cuando los datos nuevos ya están publicados, aparece el botón **Recargar**

GitHub Actions (`.github/workflows/update-bgg.yml`) consulta BoardGameGeek, guarda los cambios y la fecha (`data/bgg-status.json`) en un commit a tu nombre y vuelve a publicar la página. Los demás campos no se tocan. Para un juego nuevo basta poner su `bgg_id`, dejar esos tres campos como `""` (la revisión los marcará hasta que corra la actualización) y correr el workflow sin esperar el aviso.

Para activarlo, una sola vez:

1. Registra una aplicación no comercial en https://boardgamegeek.com/applications y espera a que la aprueben
2. En esa misma página, crea un token para la aplicación y cópialo
3. Abre https://github.com/Erickln/Erickln.github.io/settings/secrets/actions, toca **New repository secret**, pon `BGG_TOKEN` en *Name*, pega el token en *Secret* y toca **Add secret**. No lo pongas en ningún archivo del repositorio
4. Para probarlo: abre https://github.com/Erickln/Erickln.github.io/actions/workflows/update-bgg.yml, toca **Run workflow**, deja la rama `main` y confirma con **Run workflow**

Para ver si funcionó, abre la ejecución, luego el trabajo **update** y el paso **Consultar BoardGameGeek**. Al final dice cuántos juegos consultó y cuántos cambiaron. Las líneas con `?` son nombres que en BGG se escriben distinto: revisa que sean el mismo juego.

Si algo falla:

| Mensaje | Qué hacer |
|---|---|
| "Falta el secreto BGG_TOKEN" | Revisa que el secreto se llame exactamente `BGG_TOKEN` |
| "BGG rechazó el token" | Crea un token nuevo y reemplaza el secreto |
| "No se pudo consultar BGG" | BGG está ocupado; vuelve a correrlo más tarde |
| Falla **Revisar datos y pruebas** | El mensaje dice qué dato de `games.json` corregir |
| Falla **Publicar la página** | Los datos ya se guardaron; haz cualquier push a `main` para publicarlos |

Los commits de la actualización llegan a GitHub, así que corre `git pull` antes de editar en tu computadora.

Sin el secreto, el proceso termina sin hacer nada. BoardGameGeek pide que las páginas públicas que usan su API muestren el logo "Powered by BGG" enlazado a su sitio; todavía falta agregarlo.

## ✅ Revisar los datos

Con Node 20 o más reciente, desde la carpeta del proyecto:

```bash
node scripts/check-data.js   # revisa games.json y categories.json
node --test                  # pruebas de filtros, orden y revisión de datos
```

GitHub Actions corre ambos comandos en cada push (ver `.github/workflows/check.yml`). Un fallo aparece con una ✗ roja en GitHub, pero no detiene la publicación de la página.

La revisión marca nombres repetidos o casi iguales, imágenes o `bgg_id` repetidos, rangos imposibles de jugadores o tiempo, valores mal escritos, categorías repetidas o sin descripción y expansiones sin juego base.

## 🎮 Categorías Disponibles

- **Estrategia** - Juegos que requieren planificación a largo plazo
- **Cooperativo** - Todos los jugadores trabajan juntos
- **Colocación de Decks** - Construye tu mazo durante la partida
- **Deducción Social** - Roles ocultos y engaño
- **Familiar** - Accesibles para toda la familia
- **Fiesta** - Juegos sociales y divertidos
- **Dados** - Mecánica principal de dados
- Y muchas más...

## 🌐 Demo

Este proyecto está desplegado en GitHub Pages y puede ser visitado directamente desde el repositorio.

## 📄 Licencia

Este proyecto está bajo la licencia incluida en el archivo [LICENSE](LICENSE).

## 🤝 Contribuciones

¡Las contribuciones son bienvenidas! Si tienes sugerencias para mejorar esta aplicación:

1. Haz fork del repositorio
2. Crea una rama para tu feature (`git checkout -b feature/nueva-funcionalidad`)
3. Commit tus cambios (`git commit -m 'Agregar nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Abre un Pull Request

---

Hecho con ❤️ para los amantes de los juegos de mesa