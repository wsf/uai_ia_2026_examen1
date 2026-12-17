/* Inteligencia Artificial 2026 · Examen mesa 2
   Datos para el alumno. NO contiene la clave ni las respuestas esperadas. */
window.EXAM = {
  examenId: "ia2026-mesa2",
  titulo: "Inteligencia Artificial · Examen 2026 · Mesa 2",
  meta: {
    institucion: "Universidad Abierta Interamericana · Facultad de Tecnología Informática",
    asignatura: "Inteligencia Artificial",
    examen: "Examen 2026 · Mesa 2",
    profesor: "Alejandro Sartorio",
    curso: "T123-40"
  },
  config: {
    fecha: "____ / ____ / 2026",
    duracion_min: 120,
    total: 100,
    parteA_puntos: 40,
    parteA_por_pregunta: 4,
    parteB_puntos: 60,
    parteB_por_opcion: 2,
    parteB_por_texto: 4,
    aprueba_total: 60,
    aprueba_textos: 16,
    palabras_min: 40,
    palabras_max: 100
  },
  consigna: "El examen es individual, tiene 20 preguntas y suma 100 puntos. Las respuestas incorrectas no descuentan. " +
    "Para aprobar necesitás 60 puntos en total y al menos 16 de los 40 puntos de las explicaciones de la Parte B.",
  partes: [
    { id: "A", titulo: "Parte A · Opción múltiple", puntos: 40,
      ayuda: "10 preguntas de opción múltiple. Elegí la única opción correcta. Cada una vale 4 puntos." },
    { id: "B", titulo: "Parte B · Encontrá el error grosero", puntos: 60,
      ayuda: "10 ejercicios ya resueltos. Cada resolución contiene un error grosero. Elegí la opción que lo identifica (2 puntos) " +
             "y explicá el error con tus palabras (4 puntos)." }
  ],

  /* ==================== PARTE A ==================== */
  parteA: [
    { id: "P01", tema: "Enfoques de la inteligencia artificial", clase: "Clase 1",
      texto: "Un programa recibe premisas sobre un reglamento y deduce conclusiones mediante reglas lógicas. No busca parecerse a una persona ni actúa sobre su entorno. ¿En qué enfoque de la IA se ubica?",
      opciones: {
        A: "Sistemas que piensan como humanos.",
        B: "Sistemas que piensan racionalmente.",
        C: "Sistemas que actúan como humanos.",
        D: "Sistemas que actúan racionalmente."
      } },
    { id: "P02", tema: "Propiedades del entorno de un agente", clase: "Clase 2",
      texto: "Un agente recibe la foto de una pieza y decide si está fallada. Cada decisión depende sólo de esa foto y no influye en las siguientes. ¿Qué propiedad del entorno describe esta independencia entre decisiones?",
      opciones: {
        A: "Secuencial.",
        B: "Dinámico.",
        C: "Multiagente.",
        D: "Episódico."
      } },
    { id: "P03", tema: "Tipos de agentes", clase: "Clase 2",
      texto: "Un robot limpia una casa, pero sus sensores sólo perciben la habitación en la que está, que tiene un cartel con su nombre. Para no repetir trabajo, necesita saber cuáles ya limpió, con poca memoria y sin guardar todo su historial. ¿Qué debe incorporar?",
      opciones: {
        A: "Un estado interno que se actualice con lo que percibe y hace.",
        B: "Una tabla con todas las secuencias posibles de percepciones.",
        C: "Una regla que elija la acción según la percepción actual.",
        D: "Una función de utilidad que compare el costo de los productos."
      } },
    { id: "P04", tema: "Sistemas expertos", clase: "Clase 3",
      texto: "Un sistema experto médico, similar a MYCIN, usa reglas para sugerir tratamientos. Aparece un antibiótico nuevo y los especialistas definen cuándo indicarlo. ¿Qué hay que modificar?",
      opciones: {
        A: "El motor de inferencia, para que aprenda a razonar con antibióticos.",
        B: "Los pesos de la red, para entrenarla con casos del antibiótico nuevo.",
        C: "La base de conocimiento, para agregar las reglas del antibiótico.",
        D: "Los datos del paciente, para que incluyan el tratamiento recomendado."
      } },
    { id: "P05", tema: "Espacio de estados", clase: "Clase 5",
      texto: "En el mundo de la aspiradora hay 3 habitaciones. Cada una puede estar limpia o sucia, y la aspiradora está en una de ellas. ¿Cuántos estados posibles hay?",
      opciones: { A: "24", B: "6", C: "8", D: "12" } },
    { id: "P06", tema: "Algoritmos genéticos", clase: "Clase 6",
      texto: "Dos padres se cruzan después del tercer dígito: el padre 1 es 32752411 y el padre 2 es 24748552. El primer hijo toma el comienzo del padre 1 y el resto del padre 2. ¿Cuál es, si no hay mutación?",
      resolucion: [{ tipo: "tabla",
        encabezados: ["", "Antes del corte", "Después del corte"],
        filas: [["Padre 1", "327", "52411"], ["Padre 2", "247", "48552"]] }],
      opciones: { A: "24752411", B: "32752411", C: "32748552", D: "24748552" } },
    { id: "P07", tema: "Características de Big Data", clase: "Clases 7 y 8",
      texto: "Un sistema antifraude recibe transacciones con un formato único. El desafío principal es analizarlas apenas se generan, en milisegundos. ¿Qué característica de Big Data predomina?",
      opciones: { A: "Variedad.", B: "Volumen.", C: "Visualización.", D: "Velocidad." } },
    { id: "P08", tema: "Tipos de aprendizaje automático", clase: "Clase 9",
      texto: "Un robot aprende a subir escaleras. Nadie le da ejemplos etiquetados: prueba movimientos, recibe una señal positiva cuando avanza y una negativa cuando se cae. ¿Qué tipo de aprendizaje utiliza?",
      opciones: {
        A: "Supervisado, de regresión.",
        B: "Por refuerzo.",
        C: "Supervisado, de clasificación.",
        D: "No supervisado, de agrupamiento."
      } },
    { id: "P09", tema: "Tipos de redes neuronales", clase: "Clase 10",
      texto: "Una red debe procesar una frase palabra por palabra y conservar información de las palabras anteriores. ¿Qué tipo de red tiene conexiones de realimentación que le dan esa memoria?",
      opciones: {
        A: "Red neuronal recurrente.",
        B: "Perceptrón simple.",
        C: "Red multicapa no recurrente.",
        D: "Red de base radial."
      } },
    { id: "P10", tema: "Agentes modernos y harness", clase: "Clase 2, aplicada al trabajo práctico",
      texto: "Se pide corregir un programa que falla. ¿Cuál de estos comportamientos muestra el ciclo completo de un agente de terminal y no sólo el de un chatbot?",
      opciones: {
        A: "Explica el error y sugiere un cambio para que la persona lo copie.",
        B: "Escribe una versión corregida del programa dentro de la conversación.",
        C: "Edita el archivo, ejecuta las pruebas, lee el resultado y vuelve a corregir.",
        D: "Responde con varias soluciones posibles, ordenadas de mejor a peor."
      } }
  ],

  /* ==================== PARTE B ==================== */
  parteB: [
    { id: "P11", tema: "Especificación REAS de un agente", clase: "Clase 2",
      problema: "Especificar el entorno de trabajo (REAS) de un robot que ordena libros en una biblioteca.",
      resolucion: [{ tipo: "tabla", titulo: "Resolución propuesta",
        encabezados: ["Paso", "Elemento", "Respuesta"],
        filas: [["1", "Rendimiento", "Cantidad de libros bien ubicados por hora"],
                ["2", "Entorno", "Estanterías, libros, pasillos y lectores"],
                ["3", "Actuadores", "Cámara y lector de códigos de barras"],
                ["4", "Sensores", "Ruedas y brazo mecánico"]] }],
      opciones: {
        A: "En el paso 1: el rendimiento debe medir la potencia del motor.",
        B: "En los pasos 3 y 4: se confundió con qué percibe y con qué actúa el robot.",
        C: "En el paso 2: los lectores son personas y no pueden ser parte del entorno.",
        D: "En el paso 2: los libros no se mueven solos y por eso no son parte del entorno."
      } },

    { id: "P12", tema: "Programación lógica en Prolog", clase: "Clase 4",
      problema: "Promociona quien aprobó álgebra y también física. Escribir la regla y averiguar si Leo promociona.",
      resolucion: [
        { tipo: "subtitulo", texto: "Paso 1. Hechos:" },
        { tipo: "codigo", lenguaje: "prolog", texto: "aprobo(ana, algebra).\naprobo(ana, fisica).\naprobo(leo, algebra)." },
        { tipo: "subtitulo", texto: "Paso 2. Regla:" },
        { tipo: "codigo", lenguaje: "prolog", texto: "promociona(X) :- aprobo(X, algebra).\npromociona(X) :- aprobo(X, fisica)." },
        { tipo: "parrafo", texto: "Paso 3. Consulta: `?- promociona(leo).`" },
        { tipo: "parrafo", texto: "Paso 4. Prolog responde `true`. Conclusión: Leo promociona." }
      ],
      opciones: {
        A: "En el paso 1: falta escribir el hecho que dice que Leo no aprobó física.",
        B: "En el paso 3: la consulta debe llevar una variable y no el nombre de una persona.",
        C: "En el paso 2: la variable X debe escribirse en minúscula en las dos cláusulas.",
        D: "En el paso 2: las dos cláusulas separadas piden una materia o la otra."
      } },

    { id: "P13", tema: "Búsqueda primero en anchura", clase: "Clase 5",
      problema: "Recorrer el árbol con búsqueda primero en anchura, de izquierda a derecha, hasta expandir F.",
      resolucion: [
        { tipo: "arbol", texto: "          A\n        /   \\\n       B     C\n      / \\   / \\\n     D   E F   G" },
        { tipo: "subtitulo", texto: "Resolución propuesta" },
        { tipo: "pasos", items: [
          "Se empieza por la raíz, A.",
          "Se expande A. Frontera: B, C.",
          "Se expande B y sus hijos se colocan adelante de C. Frontera: D, E, C.",
          "Se sigue tomando siempre el primero de la frontera.",
          "Orden de expansión: A, B, D, E, C, F."
        ] }
      ],
      opciones: {
        A: "En el paso 3: los nodos nuevos se atienden antes que los que ya esperaban.",
        B: "En el paso 1: la búsqueda debe empezar por F, que es el objetivo.",
        C: "En el paso 2: al expandir A sólo debe agregarse B a la frontera.",
        D: "En el paso 4: hay que tomar siempre el último nodo de la frontera."
      } },

    { id: "P14", tema: "Búsqueda A*", clase: "Clase 6",
      problema: "Indicar qué nodo de la frontera expande A* a continuación.",
      resolucion: [
        { tipo: "pasos", items: ["Se usa la función de evaluación f(n) = g(n) + h(n).", "Se calculan los valores:"] },
        { tipo: "tabla", encabezados: ["Nodo", "g(n)", "h(n)", "f(n)"],
          filas: [["M", "4", "3", "7"], ["N", "8", "2", "10"], ["O", "3", "9", "12"]],
          numeros: true },
        { tipo: "pasos", items: ["El valor más alto indica el nodo más prometedor.",
                                 "Respuesta: se expande O, porque tiene f = 12."], desde: 3 }
      ],
      opciones: {
        A: "En el paso 1: la función de A* resta la heurística al costo acumulado.",
        B: "En el paso 4: se debe expandir N, porque tiene el menor valor de h.",
        C: "En el paso 3: se interpretó al revés qué valor de f conviene elegir.",
        D: "En el paso 2: el valor f de O está mal sumado y debería ser 6."
      } },

    { id: "P15", tema: "Preparación de datos", clase: "Clases 7 y 8",
      problema: "Preparar estos datos para un modelo que necesita valores numéricos.",
      resolucion: [
        { tipo: "tabla", encabezados: ["Estudiante", "Edad", "¿Trabaja?"],
          filas: [["1", "20", "sí"], ["2", "22", "no"], ["3", "(sin dato)", "sí"], ["4", "24", "no"]],
          numeros: true },
        { tipo: "pasos", items: [
          "Se convierte «¿Trabaja?» a números: sí = 1, no = 0.",
          "La edad que falta se completa con 0.",
          "Se calcula la edad promedio: (20 + 22 + 0 + 24) / 4 = 16,5 años.",
          "Se informa que el grupo tiene una edad promedio de 16,5 años."
        ] }
      ],
      opciones: {
        A: "En el paso 1: las respuestas sí y no deben quedar como texto para el modelo.",
        B: "En el paso 2: se trató un dato desconocido como si fuera una edad real.",
        C: "En el paso 3: la suma de las edades debe dividirse por 2, no por 4.",
        D: "En el paso 1: hay que asignar 1 a «no» y 0 a «sí» para que funcione."
      } },

    { id: "P16", tema: "Aprendizaje supervisado y no supervisado", clase: "Clase 9",
      problema: "Hay 10.000 correos que una persona ya marcó como «spam» o «no spam». Se quiere predecir la marca de los correos nuevos.",
      resolucion: [{ tipo: "pasos", items: [
        "La entrada es el texto del correo y la salida es «spam» o «no spam».",
        "Hay dos categorías posibles.",
        "Como la computadora aprende sola, el problema es no supervisado: se borran las marcas y se agrupan los correos parecidos."
      ] }],
      opciones: {
        A: "En el paso 1: la marca es la entrada y el texto del correo es la salida.",
        B: "En el paso 2: con dos categorías el problema es una regresión.",
        C: "En el paso 3: debió usarse refuerzo, porque hay una persona que marcó correos.",
        D: "En el paso 3: se descartaron las respuestas conocidas que permiten aprender."
      } },

    { id: "P17", tema: "Descenso de gradiente", clase: "Clase 10",
      problema: "Actualizar un peso con descenso de gradiente para reducir el error. Datos: peso w = 0,5; derivada del error respecto del peso = 2; tasa de aprendizaje = 0,1.",
      resolucion: [{ tipo: "pasos", items: [
        "La derivada es positiva: cerca del valor actual, si el peso aumenta un poco, el error aumenta.",
        "Tamaño del ajuste: 0,1 × 2 = 0,2.",
        "Nuevo peso: 0,5 + 0,2 = 0,7.",
        "Se repite el procedimiento con los demás pesos."
      ] }],
      opciones: {
        A: "En el paso 3: el peso se movió en la dirección en que el error crece.",
        B: "En el paso 1: una derivada positiva indica que el error ya es cero.",
        C: "En el paso 2: la tasa de aprendizaje debe sumarse a la derivada.",
        D: "En el paso 4: se ajusta un solo peso y los demás quedan siempre fijos."
      } },

    { id: "P18", tema: "Redes neuronales con Keras", clase: "Clase 11",
      problema: "Construir una red que estime el sueldo en pesos de una persona a partir de 6 datos.",
      resolucion: [{ tipo: "codigo", lenguaje: "python", texto:
        "# Paso 1: capa oculta\nmodelo = Sequential()\nmodelo.add(Input(shape=(6,)))\nmodelo.add(Dense(5, activation=\"relu\"))\n\n" +
        "# Paso 2: capa de salida\nmodelo.add(Dense(1, activation=\"softmax\"))\n\n" +
        "# Paso 3: compilación y entrenamiento\nmodelo.compile(optimizer=\"adam\", loss=\"mse\")\nmodelo.fit(X_train, y_train, epochs=100)\n\n" +
        "# Paso 4: evaluación\nmodelo.evaluate(X_test, y_test)" }],
      opciones: {
        A: "En el paso 1: una capa oculta no puede usar la activación ReLU.",
        B: "En el paso 3: el error cuadrático medio sólo sirve para clasificar.",
        C: "En el paso 2: esa activación impide que la red devuelva un sueldo.",
        D: "En el paso 4: la red debe evaluarse con los datos de entrenamiento."
      } },

    { id: "P19", tema: "Redes convolucionales", clase: "Clase 12",
      problema: "Diseñar una CNN para CIFAR-10: imágenes color de 32 × 32 píxeles, cada una perteneciente a una de 10 clases.",
      resolucion: [{ tipo: "pasos", items: [
        "Entrada: (32, 32, 3), por el alto, el ancho y los canales RGB.",
        "Conv2D con 32 filtros de 3 × 3 y activación ReLU.",
        "MaxPooling2D de 2 × 2 y después Flatten.",
        "Salida: Dense(3, activation=\"softmax\"), una neurona por cada canal de color."
      ] }],
      opciones: {
        A: "En el paso 1: una imagen color debe ingresar con un solo canal.",
        B: "En el paso 2: la cantidad de filtros debe coincidir con los 3 canales.",
        C: "En el paso 3: el pooling aumenta el tamaño y debe ir al comienzo.",
        D: "En el paso 4: se confundieron los canales de entrada con las clases."
      } },

    { id: "P20", tema: "Evaluación de modelos en el ciclo de aprendizaje automático", clase: "Clase 13",
      problema: "Entrenar un clasificador con 1.000 registros y estimar cómo funcionará con datos nuevos.",
      resolucion: [{ tipo: "pasos", items: [
        "Se separan 800 registros para entrenamiento y 200 para prueba.",
        "Se entrena el modelo con los 800 registros.",
        "Se predicen esos mismos 800 registros y se obtiene 99 % de aciertos.",
        "Conclusión: el modelo acertará el 99 % de los casos nuevos. Los 200 registros de prueba no se usan."
      ] }],
      opciones: {
        A: "En el paso 1: no se deben separar datos si hay menos de un millón.",
        B: "En el paso 3: se midió el modelo con los ejemplos que ya había visto.",
        C: "En el paso 2: hay que entrenar con los 200 y con los 800 a la vez.",
        D: "En el paso 4: un 99 % de aciertos indica siempre que el modelo falló."
      } }
  ]
};
