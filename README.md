<p align="center">
  <img src="public/brand/mark-on-light-160.png" width="96" alt="Logo de Medusa Interviews: una cara serena con serpientes por cabello y una boca de barras de voz">
</p>

<h1 align="center">Medusa Interviews</h1>

<p align="center">
  <b>Practica entrevistas de trabajo en inglés, en voz alta, con una entrevistadora de IA.</b><br>
  Tú hablas, Medusa escucha, repregunta como en una entrevista real y al final te entrega un informe en español.
</p>

<p align="center">
  🔗 <b>Demo:</b> <i>(enlace pendiente)</i> &nbsp;·&nbsp; 🎥 <b>Video:</b> <i>(enlace pendiente)</i>
</p>

> **Beta.** Hecho para el reto **"AWS desde Cero"** de Código Facilito (Reto 5: Productividad laboral), del 11 al 14 de diciembre de 2026.

---

## El problema

Muchos desarrolladores de Latinoamérica tienen la experiencia para un trabajo remoto, pero la entrevista en inglés los frena. Leer y escribir en inglés no es lo mismo que **explicar en voz alta**, con nervios, por qué elegiste DynamoDB o cómo resolviste un incidente.

Practicar con una persona cuesta dinero o depende de que alguien tenga tiempo. Practicar con un chat de texto no entrena lo que de verdad pesa: **hablar**.

Medusa Interviews es un simulador de entrevistas **por voz**:

- **Usa tu CV y la oferta real.** Las preguntas son para ese puesto, no genéricas.
- **Habla y escucha.** La entrevista es en inglés y en voz alta, con repreguntas cuando falta algo.
- **Te explica en español** qué hiciste bien, qué mejorar y cómo decirlo mejor.

## Cómo funciona

![Recorrido del candidato: prepara, entrevista, informe y guarda](docs/diagrams/journey.svg)

1. **Prepara.** Pegas tu CV y la oferta, o usas el ejemplo. Medusa escribe 5 preguntas para ese puesto y las ves llegar en vivo, solo por tema; la pregunta la escuchas en la entrevista, como en una real.
2. **Entrevista.** Medusa se presenta, te pide que hables un poco de ti y luego hace las 5 preguntas en voz alta. Respondes hablando. Si te faltó algo, repregunta; si no te escuchó, repite la pregunta.
3. **Informe.** En español, pregunta por pregunta: qué cubriste de lo que buscaba el entrevistador, qué faltó y una forma más fuerte de decirlo ("Prueba decirlo así"), y "Para reforzar": qué estudiar en cada pregunta, con búsquedas listas en YouTube y Google.
4. **Guarda** (opcional). Con una cuenta, tus informes quedan guardados. También puedes guardarlos como PDF sin cuenta.

## Arquitectura en AWS

![Arquitectura de Medusa Interviews en AWS](docs/diagrams/architecture.svg)

Hay dos lados:

- **En tu equipo:** la app web y **Whisper**, el modelo que pasa tu voz a texto. Whisper corre dentro del navegador, así que **tu audio nunca sale de tu equipo**: solo viaja el texto.
- **En AWS:** el servidor en Amplify Hosting y los servicios que usa. El servidor entra a ellos con un **rol IAM de mínimo privilegio**: puede hacer solo lo que la app necesita, en un solo modelo, una sola región y sus propias tablas.

| Servicio | Para qué lo usa Medusa | Por qué este |
|---|---|---|
| **AWS Amplify Hosting** | Publica la app (React con TanStack Start) y corre sus funciones de servidor, en dos entornos: `preview` y `production`. | Un solo lugar para la web y la API, con *streaming* real: las preguntas y el informe llegan mientras se escriben. |
| **Amazon Bedrock** (Claude Haiku 4.5) | Tres trabajos: escribir el plan de 5 preguntas con su rúbrica, juzgar cada respuesta y escribir el informe en español. | Un modelo rápido y barato, al que el servidor entra con su rol IAM, sin llaves guardadas en ningún lado. |
| **Amazon Polly** | La voz de Medusa: cada pregunta y cada repregunta. | Responde en menos de un segundo y cuesta centavos. La voz de la siguiente pregunta se pide mientras respondes, para que suene sin espera. |
| **Amazon DynamoDB** | Tres tablas: los informes guardados, las sesiones y los límites de la demo. Los límites se cuentan con escrituras condicionales y transacciones. | Sin servidor que mantener y casi gratis en reposo. Con TTL, los datos vencidos se borran solos. |
| **Amazon Cognito** | Registro con email, código de verificación y contraseña. | Las contraseñas las guarda Cognito, nunca Medusa. Sus APIs de registro son públicas, así que el rol del servidor no tiene permisos de Cognito. |
| **Amazon CloudWatch Logs** | Los registros del servidor. | Para ver errores sin exponerlos al usuario: el usuario solo ve un mensaje genérico. |
| **AWS IAM** | El rol del servidor, con una política escrita a mano ([`policies/production-runtime.json`](policies/production-runtime.json)). | Mínimo privilegio: un permiso por necesidad, y nada más. |
| **AWS Budgets** | Alertas de gasto a los 5, 10 y 15 USD. | El reto tiene un tope de 20 USD; las alertas avisan antes de llegar. |

## Un turno de la entrevista

![Secuencia de un turno: tu respuesta, Whisper, el juicio de Bedrock, la decisión del código y la voz de Polly](docs/diagrams/turn.svg)

1. **Mientras hablas**, el navegador corta tu respuesta en trozos de unos 10 segundos, en las pausas, y Whisper transcribe cada trozo enseguida. Por eso, al pulsar "Terminar respuesta" solo falta el último trozo.
2. **El servidor le pide el juicio a Bedrock:** qué puntos de la rúbrica cubriste y qué sugiere hacer (repreguntar, repetir o seguir).
3. **El código decide, no el modelo.** El modelo solo sugiere. Un "director" en el navegador aplica las reglas de la entrevista: como máximo una repregunta y una repetición por pregunta, 2:30 por respuesta y, pasados 12 minutos, ninguna repregunta más (pero siempre se hacen las 5 preguntas). Así las reglas se cumplen aunque el modelo se equivoque.
4. **Polly pone la voz** y Medusa sigue: repregunta o pasa a la siguiente pregunta.

Si no se escuchó nada, Medusa no llama a Bedrock: dice que no te escuchó y repite la misma pregunta.

## Lo que lo hace distinto

- **La voz se procesa en tu equipo.** Whisper small.en corre en un Web Worker con transformers.js. Se descarga una vez (~250–300 MB) y queda en la caché del navegador. Usa la **tarjeta gráfica (WebGPU)** si el navegador la ofrece y el procesador si no.

  Medido con 5 respuestas grabadas con acento colombiano, en trozos de ~10 s:

  | Dónde corre | Un trozo de ~10 s | Palabras distintas a lo dicho (WER) |
  |---|---|---|
  | Tarjeta gráfica (WebGPU, q4) | **1,5 s** | 26,1% |
  | Procesador (WASM, q8) | 6,1 s | 29,6% |

  Con la tarjeta gráfica, Medusa responde unos 2 s después de "Terminar respuesta", con el juicio de Bedrock incluido. Sin ella tarda de 5 a 10 s, y la sala lo explica y dice cómo activar WebGPU.
- **Elegido con datos.** Antes de escribir la app comparamos 5 modelos de voz a texto con grabaciones reales con acento latino. Ganó Whisper small.en: el mejor equilibrio entre errores y tamaño de descarga.
- **Limpia lo que Whisper inventa.** Con silencio o ruido, Whisper "escucha" cosas: "Shhh…", "Thank you." o una frase repetida. Medusa descarta el silencio antes de transcribir y limpia esos patrones después.
- **Es honesta con sus límites.** La sala y el informe dicen que la transcripción puede fallar en ~1 de cada 4 palabras, sobre todo en términos técnicos. El informe evalúa la idea, no cada palabra, y no penaliza esos errores.
- **Nada de pantallas de carga infinitas.** El plan y el informe llegan en *streaming*: ves cada parte en cuanto se escribe.

## Privacidad y seguridad

- **Tu audio nunca sale de tu equipo.** Solo se envía el texto de tus respuestas.
- **Sin llaves de AWS en el código ni en el servidor.** En Amplify, el servidor usa su rol IAM. En local, las credenciales temporales vienen de `aws login`.
- **Mínimo privilegio.** El rol del servidor solo puede:
  - invocar Claude Haiku 4.5, y solo a través de su perfil de inferencia;
  - sintetizar voz con Polly en `us-east-2`;
  - leer y escribir en sus tres tablas de DynamoDB;
  - escribir sus propios registros.
- **Sesiones seguras.** El navegador guarda un token aleatorio en una cookie `HttpOnly`; la tabla guarda solo su hash SHA-256. Leer la tabla no permite entrar a ninguna cuenta.
- **Límites en el servidor.** CV y oferta de 200 a 20.000 y 10.000 caracteres, 600 caracteres por frase de Polly, 2:30 por respuesta y sin repreguntas después de 12 minutos.
- **Una demo abierta, con el gasto acotado.** No hace falta cuenta para practicar, así que el servidor pone tres límites:
  - **un pase por entrevista** en una cookie `HttpOnly`: 1 plan, 16 evaluaciones, 3 informes y 12.000 caracteres de voz, por 2 horas. Sin pase, Bedrock y Polly no responden: nadie puede usar la API como un chat gratis;
  - **3 entrevistas al día por conexión.** La tabla guarda un hash de la IP, no la IP, y lo borra a los 2 días;
  - **50 entrevistas al día en total.** Como una entrevista cuesta como máximo ~0,10 USD, la demo no puede gastar más de ~5 USD al día, aunque lleguen mil personas o bots.
- **Los errores internos no se muestran.** El usuario ve un mensaje genérico; el detalle va a CloudWatch.

## Costo

Una entrevista completa cuesta unos **0,05–0,10 USD**: Bedrock (~21 mil tokens de entrada y 5,5 mil de salida) más Polly (~2.000 caracteres). La voz a texto cuesta 0 USD, porque corre en tu equipo. En reposo, la app cuesta casi nada: no hay servidores encendidos ni bases de datos con cuota fija.

## Correrlo en tu equipo

Necesitas Node.js 24 o más reciente, una cuenta de AWS con acceso a Claude Haiku 4.5 en Bedrock, y el AWS CLI con sesión iniciada (`aws login`).

```bash
npm ci
```

```bash
cp .env.example .env
```

Llena `.env` con la región, el modelo, el ID del cliente de Cognito y los nombres de las tablas. Ninguno de esos valores es secreto: [`.env.example`](.env.example) explica cada uno. Las credenciales de AWS **no** van ahí.

```bash
npm run dev
```

Abre http://localhost:3000. Usa Chrome, Edge o Firefox actualizados, en una computadora con micrófono.

**Para que Whisper use la tarjeta gráfica:** Chrome y Edge la traen activada en Windows y Mac. En Linux, activa "Unsafe WebGPU Support" y "Vulkan" en `chrome://flags`.

### Pruebas

```bash
npm test
```

Son 70 pruebas de las partes que no necesitan red: el director de la entrevista, el corte y la limpieza del audio, la limpieza de la transcripción, la elección de la tarjeta gráfica o el procesador, y el informe y los límites de la demo. Los scripts `npm run try:plan`, `try:turn`, `try:report` `try:accounts` y `try:limits` prueban contra AWS real.

## El código

| Carpeta | Qué hay |
|---|---|
| [`src/routes/`](src/routes) | Las pantallas: landing, preparar, entrevista, informe y "Mis informes". |
| [`src/interview/`](src/interview) | La sala de entrevista y el **director**, las reglas de la entrevista en funciones puras. |
| [`src/voice/`](src/voice) | El micrófono, el corte en trozos, Whisper en su Web Worker, la elección de motor y la limpieza de la transcripción. |
| [`src/server/`](src/server) | Las funciones de servidor: plan, juicio, informe, voz, cuentas e informes guardados. |
| [`src/server/interviewer/`](src/server/interviewer) | Los prompts y los esquemas de lo que responde Claude. |
| [`src/server/limits/`](src/server/limits) | Los límites de la demo: el pase por entrevista, el cupo por IP y el tope diario. |
| [`src/report/`](src/report) | El informe en pantalla, armado mientras llega. |
| [`docs/diagrams/`](docs/diagrams) | Estos diagramas y el script que los genera. |

## Limitaciones conocidas

- **Es una beta:** la IA puede entender mal una palabra o equivocarse al evaluar. Sirve para practicar, no es una evaluación definitiva.
- La primera vez hay que descargar unos 300 MB. Después, el navegador los guarda.
- En Linux, Chrome no usa la tarjeta gráfica hasta activar WebGPU; sin ella, cada respuesta tarda de 5 a 10 s.
- En la demo pública hay 3 entrevistas al día por conexión y 50 en total; en una red compartida (una oficina, una universidad) el cupo de la conexión se comparte.
- La entrevista es lineal: si el micrófono no capta nada, Medusa repite la pregunta. Todavía no hay un botón para saltarla.

## Créditos

- Iconos de servicios: [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) (versión del 31-07-2026), usados según las indicaciones de AWS para diagramas de arquitectura.
- Voz a texto: [Whisper](https://github.com/openai/whisper) de OpenAI, en su versión ONNX de [onnx-community](https://huggingface.co/onnx-community/whisper-small.en), con [transformers.js](https://github.com/huggingface/transformers.js).
- Hecho con ♥ desde Colombia.
