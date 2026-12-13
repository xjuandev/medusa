<p align="center">
  <img src="public/brand/share.png" width="720" alt="Medusa Interviews: practica tu entrevista técnica en inglés, con voz, para una oferta real">
</p>

<p align="center">
  <b>Practica entrevistas de trabajo en inglés, en voz alta, con una entrevistadora de IA.</b><br>
  Tú hablas, Medusa escucha, repregunta como en una entrevista real y al final te entrega un informe en español.
</p>

<p align="center">
  🔗 <b>Demo:</b> <a href="https://medusa.amplify.app">medusa.amplify.app</a> &nbsp;·&nbsp; 🎥 <b>Video:</b> <i>(enlace pendiente)</i>
</p>

> **Beta.** Hecho para el reto **"AWS desde Cero"** de Código Facilito (Reto 5: Productividad laboral), del 11 al 14 de diciembre de 2026.
>
> **¿Quieres probarla rápido?** Entra a la demo, pulsa "Practicar" y luego "Usar el ejemplo": es una entrevista para un puesto de frontend con React, siempre con las mismas 5 preguntas. Necesitas Chrome, Edge o Firefox en una computadora con micrófono.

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

1. **Prepara.** Pegas tu CV y la oferta. Medusa escribe 5 preguntas para ese puesto y las ves llegar en vivo, solo por tema: la pregunta la escuchas en la entrevista, como en una real.
2. **Entrevista.** Medusa se presenta, te pide que hables un poco de ti y luego hace las 5 preguntas en voz alta. Respondes hablando. Si te faltó algo, repregunta; si no te escuchó, repite la pregunta.
3. **Informe.** En español, pregunta por pregunta: qué cubriste, qué faltó, una forma más fuerte de decirlo y qué estudiar para reforzar cada tema.
4. **Guarda** (opcional). Con una cuenta, tus informes quedan guardados. Sin cuenta, puedes guardarlos como PDF.

## Arquitectura en AWS

![Arquitectura de Medusa Interviews en AWS](docs/diagrams/architecture.svg)

Hay dos lados:

- **En tu equipo:** la app web y **Whisper**, el modelo que pasa tu voz a texto. Whisper corre dentro del navegador, así que **tu audio nunca sale de tu equipo**: solo viaja el texto.
- **En AWS:** el servidor en Amplify Hosting y los servicios que usa. El servidor entra a ellos con un **rol IAM de mínimo privilegio**: puede hacer solo lo que la app necesita, en un solo modelo, una sola región y sus propias tablas.

| Servicio | Para qué lo usa Medusa | Por qué este |
|---|---|---|
| **AWS Amplify Hosting** | Publica la app (React con TanStack Start) y corre sus funciones de servidor, en dos entornos: `preview` y `production`. | Un solo lugar para la web y la API, con *streaming* real: las preguntas y el informe llegan mientras se escriben. |
| **Amazon Bedrock** (Claude Haiku 4.5) | Tres trabajos: escribir el plan de 5 preguntas con su rúbrica, juzgar cada respuesta y escribir el informe en español. | Un modelo rápido y barato, al que el servidor entra con su rol IAM, sin llaves guardadas en ningún lado. |
| **Amazon Polly** | La voz de Medusa: cada pregunta y cada repregunta. | Responde en menos de un segundo. La voz de la siguiente pregunta se pide mientras respondes, para que suene sin espera. |
| **Amazon DynamoDB** | Tres tablas: los informes guardados, las sesiones y los límites de la demo. | Sin servidor que mantener y casi gratis en reposo. Con TTL, los datos vencidos se borran solos. |
| **Amazon Cognito** | Registro con email, código de verificación y contraseña. | Las contraseñas las guarda Cognito, nunca Medusa. |
| **Amazon CloudWatch Logs** | Los registros del servidor. | Para ver errores sin mostrárselos al usuario. |
| **AWS IAM** | El rol del servidor, con una política escrita a mano ([`policies/production-runtime.json`](policies/production-runtime.json)). | Mínimo privilegio: un permiso por necesidad, y nada más. |
| **AWS Budgets** | Alertas de gasto. | Avisan antes de que el gasto suba de lo previsto. |

## Un turno de la entrevista

![Secuencia de un turno: tu respuesta, Whisper, el juicio de Bedrock, la decisión del código y la voz de Polly](docs/diagrams/turn.svg)

- **Mientras hablas**, Whisper transcribe tu respuesta por partes, así que al terminar solo falta el último trozo. Después, **Bedrock juzga** qué cubriste de lo que buscaba el entrevistador y sugiere repreguntar, repetir o seguir.
- **El código decide, no el modelo.** Las reglas de la entrevista (como máximo una repregunta por pregunta, un tiempo por respuesta, siempre las 5 preguntas) se aplican en código, así que se cumplen aunque el modelo se equivoque. Luego **Polly pone la voz** y Medusa sigue.

## Lo que lo hace distinto

- **La voz se procesa en tu equipo.** Whisper small.en corre en el navegador y usa la tarjeta gráfica (WebGPU) si está disponible: con ella, Medusa responde unos 2 s después de que terminas de hablar.
- **Elegido con datos.** Antes de escribir la app comparamos 5 modelos de voz a texto con grabaciones reales con acento latino. Ganó Whisper small.en: el mejor equilibrio entre errores y tamaño de descarga.
- **Limpia lo que Whisper inventa.** Con silencio o ruido, Whisper "escucha" cosas que nadie dijo. Medusa descarta el silencio antes de transcribir y limpia esas frases después.
- **Es honesta con sus límites.** La sala y el informe avisan que la transcripción puede fallar, sobre todo en términos técnicos. El informe evalúa la idea, no cada palabra.
- **Nada de pantallas de carga infinitas.** El plan y el informe llegan en *streaming*: ves cada parte en cuanto se escribe.

## Privacidad y seguridad

- **Tu audio nunca sale de tu equipo.** Solo se envía el texto de tus respuestas.
- **Sin llaves de AWS en el código ni en el servidor.** En Amplify, el servidor usa su rol IAM.
- **Mínimo privilegio.** El rol solo puede invocar Claude Haiku 4.5, sintetizar voz con Polly, usar sus propias tablas y escribir sus registros.
- **Sesiones seguras.** La cookie de sesión no es visible para JavaScript, y la base de datos guarda solo un hash del token.
- **Una demo abierta, con el gasto acotado.** No hace falta cuenta para practicar, pero cada entrevista recibe un pase con un presupuesto fijo de IA y voz, y hay un límite de entrevistas al día por conexión y en total. Así nadie puede usar la demo como un chat gratis.

## Costo

Una entrevista completa cuesta unos **0,05–0,10 USD** en Bedrock y Polly. La voz a texto cuesta 0 USD, porque corre en tu equipo. Cuando nadie la usa, la app casi no cuesta nada: no hay servidores encendidos ni bases de datos con cuota fija.

## Limitaciones conocidas

- **Es una beta:** la IA puede entender mal una palabra o equivocarse al evaluar. Sirve para practicar, no es una evaluación definitiva.
- La primera vez hay que descargar el modelo de voz (unos 300 MB). Después, el navegador lo guarda.
- En la demo pública hay un límite de entrevistas al día por conexión; en una red compartida, como una oficina, el cupo se comparte.

## Créditos

- Iconos de servicios: [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) (versión del 31-07-2026), usados según las indicaciones de AWS para diagramas de arquitectura.
- Voz a texto: [Whisper](https://github.com/openai/whisper) de OpenAI, en su versión ONNX de [onnx-community](https://huggingface.co/onnx-community/whisper-small.en), con [transformers.js](https://github.com/huggingface/transformers.js).
- Hecho con ♥ desde Colombia.

---

<details>
<summary><b>Para desarrolladores: correrlo en tu equipo</b></summary>

<br>

**Para probar Medusa no hace falta nada de esto: usa la [demo](https://medusa.amplify.app).**

Correrlo en local usa servicios de AWS reales, así que necesitas **tu propia cuenta de AWS**, y cada entrevista se cobra a esa cuenta (unos centavos). Antes de empezar:

- Activa Claude Haiku 4.5 en Amazon Bedrock.
- Crea las tres tablas de DynamoDB y un user pool de Cognito, y dale a tu usuario de AWS los permisos de [`policies/`](policies).
- Inicia sesión con el AWS CLI (`aws login`). Las credenciales **no** van en ningún archivo del proyecto.
- Instala Node.js 24 o más reciente.

```bash
npm ci
```

```bash
cp .env.example .env
```

Llena `.env` con la región, el modelo, el cliente de Cognito y los nombres de las tablas. [`.env.example`](.env.example) explica cada valor.

```bash
npm run dev
```

Abre http://localhost:3000. Las pruebas corren con `npm test`.

</details>
