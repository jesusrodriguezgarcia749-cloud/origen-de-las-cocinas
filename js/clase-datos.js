// clase-datos.js — Contenido de las actividades de clase (basado en el compendio, subtema 3.2).

// ---------- 1. Cuadro comparativo mexica vs. maya
export const CUADRO_MM = {
  id: 'act-cuadro-mm', clave: 'cuadroMM', tarea: 'cuadro-mm', ind: 'tarea-cuadro-mm',
  titulo: 'Cuadro comparativo: cocina mexica vs. cocina maya', corto: 'Cuadro mexica–maya',
  kicker: 'Tema 3.2 · México prehispánico y mestizo', wordTitulo: 'Cocina mexica y cocina maya', wordIntro: 'Dos tradiciones del mismo tronco mesoamericano: maíz, frijol y chile.', archivo: 'Cuadro_mexica_maya',
  ayuda: 'Escriban con sus palabras lo que aprendieron en clase y en el compendio (subtema 3.2).',
  colores: ['#A63D2F', '#2E6FA8', '#3F7A4F'], cortos: ['Mexica', 'Maya', 'Se parecen'],
  columnas: [['mexica', 'Mexica'], ['maya', 'Maya'], ['parecido', '¿En qué se parecen?']],
  filas: [
    ['territorio', 'Territorio y clima', '¿Dónde vivían? ¿Cómo era el suelo, el agua, el clima?'],
    ['cultivo', 'Cómo cultivaban', 'Sistemas agrícolas y cómo se adaptaron a su tierra.'],
    ['coccion', 'Cómo cocinaban', 'Técnicas de cocción y utensilios.'],
    ['ingredientes', 'Ingredientes emblemáticos', 'Plantas, animales, condimentos.'],
    ['bebidas', 'Bebidas', 'Qué bebían, quién y en qué ocasiones.'],
    ['religion', 'Religión y ofrendas', 'Qué comida ofrecían a sus dioses, en qué ceremonias y qué significado tenía el maíz.', true],
    ['comercio', 'Comercio y tributo', 'Cómo conseguían lo que no cultivaban: mercados, comerciantes, rutas, tributo y moneda.', true],
    ['mesa', 'La mesa del noble y la del pueblo', 'Qué comía la clase alta y qué comía la gente común.', true],
    ['herencia', 'Platillos que heredamos hoy', 'Qué seguimos comiendo de cada tradición.'],
    ['fiestas', 'Fiestas y comida de hoy', 'Cómo sigue viva esa cocina en las celebraciones actuales (en la columna mexica, piensen en el centro de México).', true],
    ['fuentes', 'Fuentes históricas', '¿Quién lo escribió, cuándo y qué problema tiene esa fuente?'],
  ],
  // Clave según el compendio (3.2); las filas con true al final son «🔎 Investiga»: no vienen en
  // el compendio, los alumnos las buscan en línea y anotan su fuente (celda {fila}_fuente).
  // La libera el docente desde el Monitor en vivo.
  respuestas: {
    territorio: [
      'Altiplano central. Tenochtitlan, fundada en 1325 en medio del lago de Texcoco, llegó a tener unos 200,000 habitantes.',
      'Península de Yucatán (Yucatán, Campeche, Quintana Roo): suelo calizo y delgado, sin ríos superficiales; el agua se obtenía de los cenotes.',
      'Ambos pertenecen a Mesoamérica y comparten el tronco maíz-frijol-chile.',
    ],
    cultivo: [
      'Chinampas: parcelas artificiales construidas en el lago con lodo y vegetación, muy fértiles y siempre húmedas (todavía se cultivan en Xochimilco).',
      'Milpa adaptada al suelo calizo; además cuidaban abejas meliponas sin aguijón en troncos huecos (jobones) para obtener miel.',
      'La milpa: maíz, frijol y calabaza sembrados juntos (las «tres hermanas»), y la nixtamalización del maíz con cal o ceniza.',
    ],
    coccion: [
      'Hervir, asar y cocer al vapor; comal de barro, metate y mano, molcajete y ollas. No conocían la fritura en abundante grasa.',
      'El pib: horno excavado en la tierra donde se cuecen lentamente carnes y masas envueltas en hojas sobre piedras calientes.',
      'Ninguno freía: la fritura llegó con el cerdo y la manteca después de 1521. Ambos usaban metate y comal.',
    ],
    ingredientes: [
      'Maíz, frijol, chile, quelites, huauhtli (amaranto), chía, nopal y tuna, guajolote, pescado del lago e insectos (chapulines, escamoles, ahuautle).',
      'Achiote (recado rojo), pepita de calabaza, chile, miel de melipona; carne de venado, pavo de monte, jabalí o tepezcuintle.',
      'Ninguno tenía leche, queso, mantequilla ni cerdo: la proteína venía del frijol, los insectos, la caza y la pesca.',
    ],
    bebidas: [
      'Cacao espumoso, amargo y frío, con chile, vainilla o flores, casi siempre para la nobleza, los guerreros y los comerciantes; atoles; pulque del aguamiel del maguey.',
      'Pozol o k\'eyem (masa de maíz disuelta en agua), bebidas de cacao con maíz y chile, y el balché, bebida ritual fermentada con miel.',
      'El cacao era bebida de élite y también moneda; ambos preparaban bebidas de maíz.',
    ],
    religion: [
      'La comida era ofrenda: en la fiesta de Huitzilopochtli (Panquetzaliztli) se hacía su figura con masa de amaranto (tzoalli) y miel, y luego se repartía y se comía. A Tláloc, dios de la lluvia, se le ofrecía etzalli (guiso de maíz y frijol) en la fiesta de Etzalcualiztli.',
      'El maíz era sagrado: según el Popol Vuh, los dioses formaron a los primeros humanos con masa de maíz. En los rituales se bebía balché (corteza del árbol balché fermentada con miel) y a Chaac, dios de la lluvia, se le ofrecían bebidas de maíz; la ceremonia del Ch\'a Cháak (petición de lluvia) sigue viva en la península.',
      'Para ambos la comida era sagrada: el maíz tenía origen divino y se ofrecía a los dioses de la lluvia (Tláloc y Chaac) para asegurar la cosecha.',
    ],
    comercio: [
      'El gran mercado (tianguis) de Tlatelolco reunía a decenas de miles de personas cada día; los pochtecas (comerciantes) traían productos de tierras lejanas y los pueblos sometidos pagaban tributo en maíz, frijol, chía, cacao, mantas y otros bienes (Códice Mendoza).',
      'Comercio por mar en grandes canoas alrededor de la península, con puertos como Xicalango (Campeche) y Cozumel; cambiaban sal de las costas de Yucatán, miel, cera y algodón por cacao, obsidiana y plumas.',
      'Ambos usaban granos de cacao como moneda y tenían redes de comercio de larga distancia que unían a toda Mesoamérica.',
    ],
    mesa: [
      'Bernal Díaz del Castillo cuenta que a Moctezuma le servían más de trescientos platillos (guajolote, venado, aves, pescado, frutas) y cacao espumoso en jícaras; el macehual (la gente común) comía sobre todo tortillas, frijol, chile, quelites y atole.',
      'Los nobles y sacerdotes tenían acceso a carne de venado, cacao y bebidas de fiesta; la gente común comía maíz en tortillas, pozol y atole, con frijol, calabaza y chile, y carne solo de la caza o en ocasiones especiales.',
      'En los dos la carne y el cacao eran de la élite, pero la base de todos era la misma: maíz, frijol, calabaza y chile.',
    ],
    herencia: [
      'Tortillas, tamales, atoles y los moles (mōlli significa «salsa» en náhuatl).',
      'Mucbipollo, carne pibil (la cochinita, ya con cerdo, es posterior a la conquista), tikin xic, sikil p\'aak y papadzules.',
      'Tamales, tortillas y salsas de chile siguen en la mesa de todo México.',
    ],
    fiestas: [
      'Día de Muertos con ofrendas de tamales, mole, pan, calabaza en tacha y atole; el 2 de febrero (la Candelaria) se comen tamales, y en el centro del país sigue la alegría de amaranto, heredera del tzoalli.',
      'Hanal Pixán («comida de las ánimas»), a finales de octubre y principios de noviembre: se prepara el mucbipollo o pib, un gran tamal cocido en el horno de tierra, y se ofrecen atole, chocolate y comida a los difuntos.',
      'En los dos la comida une a vivos y muertos: el maíz y el tamal siguen al centro de la fiesta, mezclados con el calendario católico.',
    ],
    fuentes: [
      'Bernardino de Sahagún, Códice Florentino (hacia 1577), escrito con informantes nahuas; también Bernal Díaz del Castillo, testigo de la mesa de Moctezuma.',
      'Diego de Landa, Relación de las cosas de Yucatán (hacia 1566). Fuente contradictoria: el mismo Landa quemó códices mayas en Maní (1562). También el Popol Vuh.',
      'Ambas fuentes las escribieron frailes españoles después de la conquista: hay que leerlas con mirada crítica.',
    ],
  },
};

// ---------- 1b. Cuadro comparativo Versalles vs. Topkapi (4.3, en equipo)
// Mismo motor que el mexica–maya. Las filas con true son «🔎 Investiga»: el compendio no lo trae.
export const CUADRO_CORTES = {
  id: 'act-cortes', clave: 'cuadroCortes', tarea: 'cortes', ind: 'tarea-cortes',
  titulo: 'Cuadro comparativo: la mesa de Versalles vs. la del Topkapi', corto: 'Versalles–Topkapi',
  kicker: 'Tema 4.3 · La comida en la realeza', wordTitulo: 'Versalles y el Topkapi', wordIntro: 'Dos cortes que nunca se sentaron a la misma mesa y, sin embargo, usaron la comida con la misma lógica: el poder.', archivo: 'Cuadro_Versalles_Topkapi',
  ayuda: 'Escriban con sus palabras lo que vimos en clase y en el compendio (subtema 4.3).',
  colores: ['#2E4A8C', '#A63D2F', '#3F7A4F'], cortos: ['Versalles', 'Topkapi', 'Se parecen'],
  columnas: [['versalles', 'Versalles (Luis XIV)'], ['topkapi', 'Topkapi (sultán otomano)'], ['parecido', '¿En qué se parecen?']],
  filas: [
    ['comen', '¿Quién come y quién mira?', '¿El soberano come en público o a solas? ¿Quién puede verlo, acercarse o sentarse?'],
    ['cocina', 'La cocina por dentro', '¿Dónde está la cocina, quién trabaja ahí y cómo se organiza?'],
    ['protocolo', '¿Qué comunica el protocolo?', 'El orden, los objetos y los gestos: ¿qué dicen de la jerarquía?'],
    ['vajilla', 'La vajilla y los objetos de la mesa', '¿Con qué se servía? ¿Qué objetos famosos había y qué valor tenían?', true],
    ['politica', 'Cuando la comida se vuelve política', 'Un gesto, un ritual o una crisis donde la comida sirvió para obedecer, presumir o rebelarse.', true],
    ['legado', '¿Qué nos dejó?', '¿Qué sigue vivo hoy en la cocina profesional o en los banquetes de Estado?'],
  ],
  respuestas: {
    comen: [
      'En el grand couvert, Luis XIV comía en público: cortesanos y visitantes lo miraban de pie, y sentarse o acercarse a la mesa era un privilegio que marcaba el rango.',
      'El sultán, por lo general, comía solo y en privado, lejos de las miradas; el palacio entero (miles de personas) comía de sus cocinas según su rango.',
      'En los dos, quién come, con quién y a la vista de quién comunica la jerarquía, con la misma claridad que una corona.',
    ],
    cocina: [
      'Las cocinas estaban alejadas de los salones y los platos llegaban en un desfile ceremonial; la técnica de La Varenne (Le Cuisinier françois, 1651) sostenía esa cocina.',
      'Una larga hilera de cocinas con chimeneas y cientos de cocineros especializados: panaderos, reposteros, especialistas en halva, encurtidos o yogur.',
      'Ambas dividían el trabajo entre muchos especialistas: es el antecedente de la brigada que Escoffier formalizaría en el siglo XIX.',
    ],
    protocolo: [
      'El orden de los platos, la vajilla y el derecho a acercarse o a sentarse decían quién era quién en la corte.',
      'Quién recibía qué preparación y en qué cantidad, y que el sultán no se dejara ver comiendo; la cocina llegó a nombrar a los jenízaros (ocak, «fogón»).',
      'La mesa es un instrumento político tan importante como un tratado: cada gesto ordena a las personas.',
    ],
    vajilla: [
      'Vajilla de plata y oro, cristal y candelabros; la «nef», una pieza en forma de barco junto al rey, era objeto de reverencia.',
      'Una colección enorme de porcelana china, de las más grandes del mundo fuera de China, que llegaba por las rutas comerciales de Asia.',
      'En las dos cortes los objetos de la mesa eran lujo y mensaje: mostraban riqueza y alcance comercial.',
    ],
    politica: [
      'Los cortesanos se descubrían y se inclinaban al paso de la comida del rey; en 1671 Vatel se quitó la vida cuando no llegó a tiempo el pescado para la fiesta de Chantilly.',
      'Los jenízaros recibían su paga con una comida en palacio: si rechazaban el arroz o volteaban sus calderos, era señal de protesta o de rebelión; la olla del regimiento era su símbolo.',
      'La comida servía para obedecer y también para desafiar: el poder se mostraba y se discutía en la mesa.',
    ],
    legado: [
      'La cocina francesa codificada, el protocolo de los banquetes de Estado y, tras la Revolución, cocineros de las casas nobles que abrieron restaurantes (4.4).',
      'La organización por estaciones que anticipa la brigada de cocina, y dulces y platos de corte que hoy son parte de la cocina turca.',
      'Ambas dejaron la idea de una cocina profesional, organizada y con jerarquías, que hoy funciona en cualquier restaurante.',
    ],
  },
};
// Ejemplo guía: otra pareja de cortes (no se puede copiar en las columnas de Versalles y el Topkapi).
CUADRO_CORTES.ejemplo = {
  caso: 'Moctezuma vs. el emperador chino de la Ciudad Prohibida',
  celdas: {
    comen: 'Moctezuma comía detrás de un biombo dorado para que nadie lo viera; el emperador chino comía rodeado de sirvientes y catadores. Se parecen en que a ninguno de los dos lo veía comer cualquiera.',
    cocina: 'A Moctezuma le preparaban más de trescientos platillos al día con productos del tributo; la cocina de la Ciudad Prohibida era una institución con cientos de cocineros. En los dos casos, una cocina enorme para una sola mesa.',
    protocolo: 'Moctezuma elegía unos cuantos platillos de entre cientos; el emperador probaba solo algunos de los muchos que le servían. El mensaje es el mismo: tener de sobra es poder.',
    vajilla: 'Moctezuma bebía cacao espumoso en copas de oro; en la corte china se usaba porcelana imperial. En los dos, el objeto de la mesa ya era un lujo que muy pocos podían tener.',
    politica: 'El pescado fresco del Golfo llegaba a Tenochtitlan por corredores, como prueba del dominio sobre el territorio; el banquete manchú-han servía para unir a manchúes y chinos han.',
    legado: 'De la mesa de Moctezuma nos queda el cacao como bebida de prestigio; de la corte china, la idea de un banquete de muchos platos para compartir. Los dos sobreviven en la cocina de hoy.',
  },
};
// ---------- 1c. Diseñen un menú à la carte (4.4, en equipo). Una sola columna: el menú del equipo.
export const CUADRO_MENU = {
  id: 'act-menu', clave: 'cuadroMenu', tarea: 'menu', ind: 'tarea-menu',
  titulo: 'Diseñen un menú à la carte', corto: 'Menú à la carte',
  kicker: 'Tema 4.4 · El primer restaurante', wordTitulo: 'Nuestro menú à la carte', wordIntro: 'Un menú de época inspirado en Delmonico\'s o en un restaurante porfirista: elegir de una carta, con precios, fue el gran invento del restaurante.', archivo: 'Menu_a_la_carte',
  ayuda: 'Elijan <b>Delmonico\'s</b> (Nueva York, siglo XIX) o <b>un restaurante porfirista</b> (Ciudad de México, 1876-1911) y diseñen su carta como se vería entonces (compendio, subtema 4.4).',
  colores: ['#8C6A2E'], cortos: ['Menú'],
  columnas: [['menu', 'Nuestro menú']],
  filas: [
    ['restaurante', 'El restaurante y su época', 'Nombre, ciudad, año y a quién atiende. ¿Es Delmonico\'s o un restaurante porfirista?'],
    ['entradas', 'Entradas', 'Al menos tres, con su precio. Usen el nombre como se escribiría en la carta.'],
    ['fuertes', 'Platos fuertes', 'Al menos tres, con su precio. ¿Cuál sería el plato estrella de la casa?'],
    ['postres', 'Postres', 'Al menos dos, con su precio.'],
    ['vinos', 'Carta de vinos y bebidas', '¿Qué se bebía en ese restaurante y en esa época? La carta de vinos iba aparte.', true],
    ['idioma', 'Idioma, moneda y precios', '¿En qué idioma estaría escrita la carta? ¿En qué moneda se pagaba y qué era caro o barato?', true],
    ['mensaje', '¿Qué mensaje manda a su clientela?', '¿Quién podía pagarlo? ¿Qué dice esta carta sobre el poder y el estatus (como la mesa de la realeza en 4.3)?'],
  ],
  // Clave: qué debe tener una buena respuesta (es una actividad creativa: no hay una sola respuesta).
  respuestas: {
    restaurante: ['Debe ubicarse con precisión: Delmonico\'s (Nueva York; café en 1827, gran edificio en 1837; chef Charles Ranhofer desde 1862) o un restaurante de moda del Porfiriato con nombre francés, como La Maison Dorée o Sylvain, para la élite.'],
    entradas: ['Platillos verosímiles para la época, con nombre de carta (en francés en el Porfiriato) y precio de cada uno: la carta con precios era la gran novedad.'],
    fuertes: ['En Delmonico\'s caben el corte Delmonico y la langosta Newberg; en el Porfiriato, platos de la cocina francesa. El plato estrella debe explicarse.'],
    postres: ['En Delmonico\'s, el Baked Alaska que popularizó; en el Porfiriato, postres de pastelería francesa. Cada uno con precio.'],
    vinos: ['La carta de vinos iba separada (Delmonico\'s la introdujo en Estados Unidos, con una cava enorme); en el Porfiriato dominaban los vinos y licores importados de Francia. Debe citar su fuente.'],
    idioma: ['Delmonico\'s: carta impresa con nombres en francés; Porfiriato: menú en francés aunque los clientes fueran mexicanos, y precios en pesos. Debe citar su fuente.'],
    mensaje: ['Comer à la carte en estos lugares era signo de estatus: la cocina francesa como cocina del poder (4.3 y 4.4), mientras la mayoría comía en fondas la comida corrida.'],
  },
  ejemplo: {
    caso: 'Le Petit Bouillon, un restaurante inventado de París en 1830 (con precios inventados)',
    celdas: {
      restaurante: 'Le Petit Bouillon, en el Palais-Royal de París, hacia 1830. Atiende a diputados, comerciantes y viajeros que llegan a la capital y pueden pagar una comida fuera de casa.',
      entradas: 'Potage à la reine (crema de pollo), 1 franco · Huîtres d\'Ostende (ostras), 2 francos · Pâté en croûte (paté en costra), 1.50 francos.',
      fuertes: 'Bœuf à la mode (res estofada), 2.50 francos · Sole normande (lenguado en salsa de crema), 3 francos · Poulet rôti (pollo asado, el plato de la casa), 3.50 francos.',
      postres: 'Crème caramel, 1 franco · Fruits de saison (fruta de temporada), 0.75 francos.',
      vinos: 'Una carta aparte con vinos de Burdeos y de Borgoña por botella y media botella, y café al final de la comida (las casas de café ya eran costumbre en París).',
      idioma: 'Todo en francés, en francos, escrito a mano y copiado para cada mesa. Lo caro es el pescado del mar y el pollo; la sopa es lo más barato.',
      mensaje: 'Cualquiera que pague puede comer como antes comía un noble: después de la Revolución, el lujo de la mesa se compra, no se hereda.',
    },
  },
};
export const CUADROS = { 'cuadro-mm': CUADRO_MM, cortes: CUADRO_CORTES, menu: CUADRO_MENU };

// ---------- 2. ¿Aportó o llegó?

// ---------- 3. Desarma el platillo (n = nativo de América, l = llegó después de 1521)
export const PLATILLOS = [
  {
    id: 'mole', nombre: 'Mole poblano', emoji: '🍗',
    intro: 'La tradición lo atribuye al convento de Santa Rosa, en Puebla: une chiles mexicanos con especias del Viejo Mundo y cacao.',
    ing: [['Chiles secos (mulato, ancho, pasilla)', 'n'], ['Chocolate (cacao)', 'n'], ['Jitomate', 'n'], ['Tortilla (maíz)', 'n'], ['Guajolote', 'n'], ['Cacahuate', 'n'], ['Ajonjolí', 'l'], ['Almendras', 'l'], ['Pasas', 'l'], ['Canela', 'l'], ['Clavo', 'l'], ['Pimienta', 'l'], ['Anís', 'l'], ['Cebolla', 'l'], ['Ajo', 'l'], ['Manteca de cerdo', 'l'], ['Plátano macho', 'l'], ['Pan (trigo)', 'l']],
  },
  {
    id: 'nogada', nombre: 'Chiles en nogada', emoji: '🌶️',
    intro: 'Según la leyenda, las monjas agustinas de Santa Mónica, en Puebla, los sirvieron en 1821 a Agustín de Iturbide con los colores de la bandera.',
    ing: [['Chile poblano', 'n'], ['Jitomate', 'n'], ['Acitrón (de la biznaga)', 'n'], ['Nuez de Castilla', 'l'], ['Granada', 'l'], ['Carne de cerdo', 'l'], ['Durazno', 'l'], ['Manzana', 'l'], ['Pera', 'l'], ['Plátano macho', 'l'], ['Almendras', 'l'], ['Pasas', 'l'], ['Queso de cabra', 'l'], ['Azúcar', 'l'], ['Canela', 'l'], ['Perejil', 'l']],
  },
  {
    id: 'cochinita', nombre: 'Cochinita pibil', emoji: '🐖',
    intro: 'Viene del pib maya, pero los mayas prehispánicos no conocían al cerdo: usaban venado, pavo de monte, jabalí o tepezcuintle.',
    ing: [['Achiote', 'n'], ['Chile habanero', 'n'], ['Tortillas (maíz)', 'n'], ['Frijol', 'n'], ['Carne de cerdo', 'l'], ['Naranja agria', 'l'], ['Cebolla morada', 'l'], ['Ajo', 'l'], ['Comino', 'l'], ['Pimienta', 'l'], ['Hoja de plátano', 'l']],
  },
  {
    id: 'queso', nombre: 'Queso relleno', emoji: '🧀',
    intro: 'Según la tradición nace en el puerto de Campeche, con los quesos holandeses de bola que traían los barcos.',
    ing: [['Chile dulce', 'n'], ['Jitomate', 'n'], ['Queso de bola tipo Edam', 'l'], ['Carne molida de cerdo', 'l'], ['Huevo', 'l'], ['Alcaparras', 'l'], ['Aceitunas', 'l'], ['Pasas', 'l'], ['Almendras', 'l'], ['Cebolla', 'l'], ['Clavo', 'l'], ['Canela', 'l']],
  },
  {
    id: 'cazon', nombre: 'Pan de cazón', emoji: '🐟',
    intro: 'Emblema de la cocina campechana: tortillas apiladas con frijol y cazón guisado, bañadas en salsa de jitomate.',
    ing: [['Tortillas (maíz)', 'n'], ['Frijol negro', 'n'], ['Cazón (del Golfo de México)', 'n'], ['Jitomate', 'n'], ['Chile habanero', 'n'], ['Epazote', 'n'], ['Cebolla', 'l'], ['Manteca o aceite para freír', 'l']],
  },
];

// ---------- Tareas digitales del Parcial 2 (una por actividad). Los juegos rápidos son práctica.
// tipo: atlas (Mi atlas de un continente) · cuadro · desarma · practica · pronto
export const TEMAS_TAREAS = [
  { tema: '3.1', titulo: 'Cocinas africanas', fecha: '2026-10-22', fechaTexto: 'Jue 22 de octubre', acts: [
    { id: 'atlas-africa', tipo: 'atlas', cont: 'africa', icono: '🗺️', nombre: 'Mi atlas: África', modo: 'En equipo o individual', desc: 'Arma tus propias regiones culinarias de África en un mapa en blanco y llena la ficha de cada una.' },
  ] },
  { tema: '3.2', titulo: 'México prehispánico y mestizo', fecha: '2026-10-23', fechaTexto: 'Vie 23 de octubre', acts: [
    { id: 'cuadro-mm', tipo: 'cuadro', icono: '🤝', nombre: 'Cuadro comparativo mexica vs. maya', modo: 'En equipo · en vivo', desc: 'Llenen juntos, cada quien desde su celular, el cuadro que compara la cocina mexica con la maya.' },
    { id: 'desarma', tipo: 'desarma', icono: '🔍', nombre: 'Desarma el platillo (pregunta 14)', modo: 'Individual', desc: 'Practica separando ingredientes de América y de fuera; luego investiga un platillo nuevo (la tarea) y arma la ficha del platillo de tu proyecto.' },
    { id: 'aporto', tipo: 'practica', icono: '🎯', nombre: '¿Aportó o llegó?', modo: 'Juego de práctica', desc: '¿Ya estaba en México antes de 1521 o llegó después? 89 ingredientes, tres niveles, modo reto con reloj y una tabla para estudiar de dónde viene cada uno.' },
  ] },
  { tema: '3.2', titulo: 'Campeche y el resto de América', fecha: '2026-10-30', fechaTexto: 'Vie 30 de octubre', acts: [
    { id: 'atlas-america', tipo: 'atlas', cont: 'america', icono: '🗺️', nombre: 'Mi atlas: América', modo: 'En equipo o individual', desc: 'Tus regiones culinarias de América, de Alaska a la Patagonia.' },
    { id: 'influencias', tipo: 'influencias', icono: '⚖️', nombre: 'Las siete influencias de la cocina campechana', modo: 'En equipo · en vivo · con votación', desc: 'Elijan un platillo campechano, encuentren en él las siete influencias y defiéndanlo en la votación del grupo.' },
    { id: 'campeche', tipo: 'practica', icono: '🏰', nombre: 'Defiende Campeche', modo: 'Juego de práctica', desc: 'Piratas, murallas y recetario campechano: cada acierto levanta un baluarte; si llegan cuatro barcos piratas, saquean la villa.' },
    { id: 'que-influencia', tipo: 'practica', icono: '⚖️', nombre: '¿Qué influencia es?', modo: 'Juego de práctica', desc: 'Maya, española, árabe, francesa, holandesa, africana o caribeña: el calentamiento para la tarea de las siete influencias.' },
    { id: 'platillos-america', tipo: 'practica', icono: '🌎', nombre: 'Platillos de América', modo: 'Juego de práctica', desc: '¿De qué país es? Ceviche, pupusa, feijoada, mofongo, gumbo… se ilumina en el mapa y descubres sus raíces.' },
  ] },
  { tema: '3.3', titulo: 'Cocinas asiáticas', fecha: '2026-11-05', fechaTexto: 'Jue 5 de noviembre', acts: [
    { id: 'que-asia', tipo: 'practica', icono: '🧭', nombre: '¿De qué parte de Asia es?', modo: 'Juego de práctica', desc: 'Sushi, kimchi, curry, pad thai, hummus, plov, pimienta de Sichuan… ¿de qué subregión de Asia es? Con trampas, el Galeón de Manila y el chile mexicano en Asia.' },
    { id: 'especias', tipo: 'especias', icono: '🌶️', nombre: 'Las especias de Asia', modo: 'En equipo · en vivo', desc: 'A cada equipo le toca por sorteo una subregión de Asia: su especia clave, su técnica, su platillo emblemático, por qué y su conexión con México. Luego la exponen al grupo.' },
    { id: 'atlas-asia', tipo: 'atlas', cont: 'asia', icono: '🗺️', nombre: 'Mi atlas: Asia', modo: 'En equipo o individual', desc: 'Tus regiones culinarias de Asia.' },
  ] },
  { tema: '3.4', titulo: 'Cocinas europeas', fecha: '2026-11-06', fechaTexto: 'Vie 6 de noviembre', acts: [
    { id: 'que-europa', tipo: 'practica', icono: '🧭', nombre: '¿De qué bloque de Europa es?', modo: 'Juego de práctica', desc: 'Paella, chucrut, gravlax, fish and chips, baguette… ¿Mediterráneo, Centroeuropa y Este, Nórdico, Islas Británicas o Francia? Con las trampas de los ingredientes americanos.' },
    { id: 'atlas-europa', tipo: 'atlas', cont: 'europa', icono: '🗺️', nombre: 'Mi atlas: Europa', modo: 'En equipo o individual', desc: 'Tus regiones culinarias de Europa.' },
    { id: 'recado', tipo: 'recado', icono: '🫙', nombre: 'El recado campechano: el mundo en una pasta', modo: 'En equipo · en vivo · con fotos', desc: 'A cada equipo le toca por sorteo un recado: rojo, negro, blanco, de escabeche, para bistec o verde. Investiguen sus ingredientes, los guisos donde se usa y de dónde viene cada ingrediente y cómo llegó a Campeche. Luego lo exponen.' },
  ] },
  { tema: '3.5', titulo: 'Cocinas de Oceanía', fecha: '2026-11-12', fechaTexto: 'Jue 12 de noviembre', acts: [
    { id: 'fusion', tipo: 'fusion', icono: '🥧', nombre: 'Investigación: un platillo de fusión', modo: 'Individual', desc: 'Elige un platillo de fusión de Australia o Nueva Zelanda y encuentra sus tres capas: indígena, británica y migrante. Con ejemplo guía en cada espacio.' },
    { id: 'arma-hangi', tipo: 'practica', icono: '🔥', nombre: 'Arma el horno de tierra', modo: 'Juego de práctica · 5 min', desc: 'Acomoda las capas del horno de tierra (hangi, umu, lovo… o nuestro pib) en el dibujo y ordena sus pasos. Lo hacemos en clase.' },
    { id: 'vuelta-mundo', tipo: 'practica', icono: '🌍', nombre: 'Vuelta al mundo: gran repaso del Tema 3', modo: 'Juego de práctica', desc: 'Hangi, injera, chuño, kimchi, chucrut, pavlova… ¿de qué continente es? Las cinco regiones del Tema 3 en un solo juego, con las trampas que los conectan.' },
    { id: 'atlas-oceania', tipo: 'atlas', cont: 'oceania', icono: '🗺️', nombre: 'Mi atlas: Oceanía', modo: 'En equipo o individual', desc: 'Tus regiones culinarias de Oceanía y sus islas.' },
  ] },
  { tema: '4.1 y 4.2', titulo: 'La necesidad de alimentarse y la influencia de Roma', fecha: '2026-11-13', fechaTexto: 'Vie 13 de noviembre', acts: [
    { id: 'que-funcion', tipo: 'practica', icono: '🎯', nombre: '¿Qué función cumple?', modo: 'Juego de práctica · 5 min', desc: 'Una comida, una costumbre o una escena romana: ¿es necesidad biológica, identidad, religión, economía, poder o vínculo social?' },
    { id: 'mas-que-comida', tipo: 'ficha', icono: '🍞', nombre: 'Una comida que es más que comida', modo: 'Individual', desc: 'Tu reflexión de 4.1: una comida de tu familia o tu comunidad, la función que cumple además de alimentar y de dónde viene. Con ejemplo guía en cada espacio.' },
  ] },
  { tema: '4.3', titulo: 'La comida en la realeza', fecha: '2026-11-19', fechaTexto: 'Jue 19 de noviembre', acts: [
    { id: 'que-corte', tipo: 'practica', icono: '👑', nombre: '¿Qué corte es?', modo: 'Juego de práctica · 5 min', desc: 'Grand couvert, ocak, banquete manchú-han, biryani, biombo dorado… ¿de qué corte es? Versalles, el Topkapi, la Ciudad Prohibida, la corte mogol, Moctezuma o el banquete medieval.' },
    { id: 'cortes', tipo: 'cuadro', icono: '🏰', nombre: 'Cuadro comparativo: Versalles vs. Topkapi', modo: 'En equipo · en vivo', desc: 'Llenen juntos, cada quien desde su celular, el cuadro que compara la mesa de Luis XIV con la del sultán otomano. Dos filas son de investigación.' },
    { id: 'banquete-estado', tipo: 'ficha', icono: '🥂', nombre: 'Investigación: un banquete de Estado de hoy', modo: 'Individual', desc: 'Elige uno de siete banquetes reales con sus fuentes ya revisadas (Versalles, la Casa Blanca, la Ciudad Prohibida, la India, Japón, Madrid): qué se sirvió, qué protocolo de las cortes conserva y qué mensaje político manda. Con ejemplo guía en cada espacio.' },
  ] },
  { tema: '4.4', titulo: 'El primer restaurante', fecha: '2026-11-20', fechaTexto: 'Vie 20 de noviembre', acts: [
    { id: 'menu', tipo: 'cuadro', icono: '📜', nombre: 'Diseñen un menú à la carte', modo: 'En equipo · en vivo', desc: 'Una carta de época inspirada en Delmonico\'s o en un restaurante porfirista: entradas, fuertes y postres con precio, carta de vinos y el mensaje que manda a su clientela. Con ejemplo guía.' },
  ] },
  { tema: '4.5', titulo: 'La cocina profesional', fecha: '2026-12-03', fechaTexto: 'Jue 3 de diciembre', acts: [
    { id: 'brigada', tipo: 'practica', icono: '👨‍🍳', nombre: '¿Quién es quién en la brigada?', modo: 'Juego de entrada · 5 min', desc: 'Demi-glace, fumet, terrinas, hojaldre, la parrilla, el pase… ¿de qué puesto de la brigada de Escoffier es cada tarea?' },
    { id: 'antes-despues', tipo: 'practica', icono: '⏳', nombre: '¿Antes, durante o después de Escoffier?', modo: 'Juego intermedio · 5 min', desc: 'Del Topkapi al Bocuse d\'Or: ¿cada hecho del Tema 4 pasó antes de Escoffier, en su época o después?' },
    { id: 'quien-lo-hizo', tipo: 'practica', icono: '🏆', nombre: '¿Quién lo hizo?', modo: 'Juego de salida · 5 min', desc: 'Escoffier, Le Cordon Bleu, Julia Child, Anthony Bourdain, la UNESCO o Paul Bocuse: el cierre del libro y repaso para el Examen Final.' },
  ] },
  { tema: '1 a 4', titulo: 'Repaso para el Examen Final', fecha: '2026-12-04', fechaTexto: 'Vie 4 de diciembre', acts: [
    { id: 'que-epoca', tipo: 'practica', icono: '🏺', nombre: '¿En qué época de la cocina?', modo: 'Juego de repaso · Tema 1', desc: 'Del garum de Roma a las esferificaciones de El Bulli: ¿en qué época pasó cada cosa?' },
    { id: 'que-religion', tipo: 'practica', icono: '🕊️', nombre: '¿Qué religión lo manda?', modo: 'Juego de repaso · Tema 2', desc: 'Kashrut, halal, Cuaresma, ahimsa, langar o dieta Ital: ¿de qué tradición es cada norma?' },
    { id: 'que-corriente', tipo: 'practica', icono: '🧭', nombre: '¿Qué corriente es?', modo: 'Juego de repaso · Tema 2', desc: 'Nouvelle cuisine, fusión, molecular, New Nordic, Slow Food o veganismo: ¿a qué corriente pertenece?' },
  ] },
];
export const TAREAS_DIG = Object.fromEntries(TEMAS_TAREAS.flatMap(t => t.acts.map(a => [a.id, { ...a, tema: t.tema, titulo: t.titulo, fecha: t.fecha, fechaTexto: t.fechaTexto }])));
export const califica = a => a && ['atlas', 'cuadro', 'desarma', 'influencias', 'especias', 'recado', 'fusion', 'ficha'].includes(a.tipo);
export const catalogoId = id => 'dig-' + id;
export const nombreCatalogo = a => `${a.tema} · ${a.nombre}`;

// ---------- Calificación sugerida (0-10). El docente siempre la revisa y confirma.
const palabras = t => (String(t || '').trim().match(/\S+/g) || []).length;
const r1 = x => Math.round(Math.max(0, Math.min(10, x)) * 10) / 10;
const CAMPOS_FICHA = ['clima', 'ingredientes', 'platillos', 'tecnicas', 'historia', 'dato', 'fuentes'];
// Atlas: mitad por países clasificados, mitad por fichas completas (4 de 7 apartados o más).
export function sugerirAtlas(c, totalPaises) {
  if (!c) return { nota: 0, detalle: 'Sin trabajo' };
  const regs = c.regiones || [], cl = Object.keys(c.asign || {}).length;
  const fichas = regs.filter(r => CAMPOS_FICHA.filter(f => (r[f] || '').trim()).length >= 4).length;
  const nota = regs.length ? 10 * (0.5 * Math.min(1, cl / totalPaises) + 0.5 * fichas / regs.length) : 0;
  return { nota: r1(nota), detalle: `${cl}/${totalPaises} países · ${regs.length} regiones · ${fichas} fichas completas` };
}
// Cuadro: 8 puntos por las celdas llenas (cuenta como llena con 5 palabras o más) y 2 por las
// fuentes de las filas de investigación (medio punto por cada una).
export const MIN_PALABRAS_CELDA = 5;
const palabrasDe = t => (String(t || '').trim().match(/\S+/g) || []).length;
export function sugerirCuadro(celdas, A = CUADRO_MM) {
  celdas = celdas || {};
  const total = A.filas.length * A.columnas.length;
  const textos = A.filas.flatMap(([f]) => A.columnas.map(([c]) => celdas[`${f}_${c}`]));
  const llenas = textos.filter(v => palabrasDe(v) >= MIN_PALABRAS_CELDA).length, cortas = textos.filter(v => palabrasDe(v) > 0 && palabrasDe(v) < MIN_PALABRAS_CELDA).length;
  const inv = A.filas.filter(x => x[3]), fu = inv.filter(([f]) => (celdas[`${f}_fuente`] || '').trim()).length;
  const nota = r1(8 * llenas / total + 2 * fu / (inv.length || 1));
  return { nota, detalle: `${llenas}/${total} celdas llenas${cortas ? ` (+${cortas} con menos de ${MIN_PALABRAS_CELDA} palabras, no cuentan)` : ''} · ${fu}/${inv.length} fuentes de investigación` };
}
// Desarma: se califica solo la ficha del platillo investigado (no la del proyecto).
// Ficha 1.5 (nombre, región, historia de 20 palabras) · ingredientes 4 (al menos 5, clasificados y,
// los que llegaron, de dónde) · técnicas 1 (al menos 2 clasificadas) · conclusión 3 (25 palabras por
// pregunta) · fuentes 0.5.
export function sugerirDesarma(m) {
  const F = m && m.ficha;
  if (!F || !(F.nombre || '').trim()) return { nota: 0, detalle: m && (m.nombre || (m.proyecto || {}).nombre) ? 'Solo llenó la ficha de su proyecto (no se califica)' : 'Sin trabajo' };
  const ings = F.ingredientes || [], tecs = F.tecnicas || [];
  const clas = ings.filter(x => x.o === 'n' || x.o === 'l').length, lleg = ings.filter(x => x.o === 'l'), conDe = lleg.filter(x => x.de && x.de !== 'otro').length;
  const tc = tecs.filter(x => x.o === 'n' || x.o === 'l').length, ps = ['q1', 'q2', 'q3'].map(k => palabras(F[k]));
  const nota = 0.5 * !!(F.nombre || '').trim() + 0.5 * !!(F.region || '').trim() + 0.5 * Math.min(1, palabras(F.historia) / 20)
    + Math.min(1, ings.length / 5) + 2 * (ings.length ? clas / ings.length : 0) + (lleg.length ? conDe / lleg.length : ings.length ? 1 : 0)
    + Math.min(1, tc / 2) + ps.reduce((s, n) => s + Math.min(1, n / 25), 0) + 0.5 * !!(F.fuentes || '').trim();
  return { nota: r1(nota), detalle: `${F.nombre}: ${ings.length} ingredientes (${clas} clasificados${lleg.length ? `, ${conDe}/${lleg.length} con su origen` : ''}) · ${tc} técnicas · conclusión de ${ps.join('/')} palabras · ${(F.fuentes || '').trim() ? 'con' : 'sin'} fuentes` };
}

// ---------- Las siete influencias de la cocina campechana (compendio 3.2, según el maestro Rafael E. Meneses López)
export const INFLUENCIAS = {
  id: 'act-influencias', votacion: 'influencias',
  lista: [
    ['maya', 'Maya', '#3F7A4F', 'La base de todo: maíz, frijol, chile, calabaza y pepita, el achiote del recado rojo, el pib (horno de tierra) y la miel de melipona.'],
    ['espanola', 'Española', '#A63D2F', 'Desde 1521: cerdo y manteca, res, trigo, cebolla, ajo, cítricos, aceite de oliva, la fritura y la repostería de los conventos.'],
    ['arabe', 'Árabe', '#C98A2C', 'Por dos vías: la herencia andalusí de la cocina española (el escabeche, las especias, los dulces de almíbar) y la migración libanesa desde finales del siglo XIX (kibis, tabule, pan árabe).'],
    ['francesa', 'Francesa', '#2E6FA8', 'El compendio la menciona pero no la detalla: investiguen qué técnica, platillo o costumbre francesa llegó a la mesa campechana y cítenlo.'],
    ['holandesa', 'Holandesa', '#E07B39', 'Los barcos del comercio del palo de tinte traían quesos holandeses de bola, tipo Edam: de ahí, según la tradición, el queso relleno.'],
    ['africana', 'Africana', '#6B5B4B', 'Llegó con las personas esclavizadas del comercio colonial (tema 3.1). Investiguen qué ingredientes o técnicas de su cocina se reconocen hoy.'],
    ['caribena', 'Caribeña', '#2BA3A0', 'Campeche es un puerto del Golfo y del Caribe: investiguen qué ingredientes o preparaciones comparte con las cocinas caribeñas (piensen en el coco, el plátano, los mariscos).'],
  ],
  platillos: ['Pan de cazón', 'Queso relleno', 'Pámpano en escabeche', 'Camarones al coco', 'Manitas de cangrejo', 'Coctel campechano', 'Chocolomo', 'Poc chuc', 'Puchero', 'Torta de jamón claveteado', 'Dulce de papaya', 'Mazapán de pepita', 'Kibis'],
};
// Sugerida: 1 punto por elegir platillo, hasta 6 por evidencias (1.5 por cada influencia con evidencia de 8 palabras o más, máximo 4),
// y hasta 3 por el argumento final (60 palabras o más).
export function sugerirInfluencias(d) {
  if (!d || !((d.platillo || '').trim())) return { nota: 0, detalle: 'Sin platillo elegido' };
  const inf = d.inf || {}, conEv = INFLUENCIAS.lista.filter(([k]) => inf[k] && inf[k].si && palabras(inf[k].ev) >= 8).length;
  const marcadas = INFLUENCIAS.lista.filter(([k]) => inf[k] && inf[k].si).length, pal = palabras(d.argumento);
  const nota = 1 + 1.5 * Math.min(4, conEv) + 3 * Math.min(1, pal / 60);
  return { nota: r1(nota), detalle: `${d.platillo}: ${marcadas} de 7 influencias (${conEv} con evidencia) · argumento de ${pal} palabras` };
}

// ---------- Las especias de Asia (compendio 3.3): una subregión por equipo, asignada por sorteo
export const ESPECIAS = {
  id: 'act-especias',
  subregiones: [
    ['oriental', 'Asia Oriental', '#C0392B', 'China, Japón y Corea. Piensen en la soya y la fermentación, el arroz, el jengibre, la pimienta de Sichuan, el umami y el wok.'],
    ['sur', 'Asia del Sur', '#E07B39', 'La India y sus vecinos. Piensen en las masalas (cúrcuma, comino, cardamomo, pimienta), la tradición vegetariana y el horno tandoor.'],
    ['sureste', 'Sureste asiático', '#1F9E8F', 'Tailandia, Vietnam, Indonesia y Filipinas. Piensen en el equilibrio ácido-dulce-salado-picante, el clavo y la nuez moscada de las Molucas y el Galeón de Manila.'],
    ['medio', 'Medio Oriente', '#8E5BA8', 'El mundo árabe, Persia y Turquía. Piensen en el comino, el sumac y el zaatar, las normas halal, el mezze y el shawarma.'],
    ['central', 'Asia Central', '#6B7A3E', 'La Ruta de la Seda. Piensen en el plov, el kumis, los hornos de barro y las caravanas que llevaban especias entre China y el Mediterráneo.'],
  ],
  // [clave, título, ayuda, palabras mínimas para que cuente]
  campos: [
    ['especia', '🌶️ Especia o ingrediente clave', '¿Cuál es y cómo es? Color, aroma, sabor y de dónde sale (semilla, corteza, raíz, fruto…).', 8],
    ['tecnica', '🔥 Técnica distintiva', '¿Cómo se cocina ahí? Fermentar, saltear en wok, hornear en tandoor, cocer en kazán…', 8],
    ['platillo', '🍽️ Platillo emblemático', 'El nombre del platillo, qué lleva y cómo se come.', 8],
    ['porque', '🤔 ¿Por qué se volvió central ahí?', 'Explíquenlo con el clima, la religión o el comercio. Al menos 30 palabras.', 30],
    ['mexico', '🇲🇽 Conexión con México', '¿Hay algo de su subregión en nuestra cocina, o algo nuestro allá? Piensen en el Galeón de Manila, el chile, la canela, los libaneses y el taco al pastor.', 8],
    ['fuente', '📚 Fuente', 'De dónde lo sacaron: compendio, libro o página (autor, año, título, sitio).', 1],
  ],
};
const semilla = t => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
// Sorteo estable: la misma formación de equipos siempre reparte las subregiones igual; si hay más
// equipos que subregiones, se repiten en el mismo orden. Quien trabaja solo recibe una por su nombre.
export function subregionDe(eq, alumnoId) {
  const L = ESPECIAS.subregiones, n = L.length, idx = [...Array(n).keys()];
  let r = semilla((eq ? eq.formacion || 'actual' : 'individual') + '|especias');
  for (let i = n - 1; i > 0; i--) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; const j = r % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const num = eq ? (Number(eq.numero) || (semilla(eq.id) % n) + 1) : (semilla(alumnoId || '') % n) + 1;
  return L[idx[(num - 1) % n]];
}
// Sugerida: 1.5 por cada uno de especia, técnica, platillo y conexión con México (8 palabras o más),
// hasta 3 por el «por qué» (30 palabras) y 1 por la fuente.
export function sugerirEspecias(d) {
  if (!d) return { nota: 0, detalle: 'Sin trabajo' };
  const c = d.campos || {}, pal = k => palabras(c[k]);
  const cortos = ['especia', 'tecnica', 'platillo', 'mexico'].filter(k => pal(k) >= 8).length;
  const nota = 1.5 * cortos + 3 * Math.min(1, pal('porque') / 30) + (String(c.fuente || '').trim() ? 1 : 0);
  return { nota: r1(nota), detalle: `${cortos}/4 apartados completos · «por qué» de ${pal('porque')} palabras · ${String(c.fuente || '').trim() ? 'con' : 'sin'} fuente` };
}

// ---------- 🥧 Investigación: un platillo de fusión (3.5). Individual: grupos/{g}/alumnos/{a}/atlas/tarea-fusion
// El ejemplo guía usa un platillo de Hawái para que no lo copien (ellos eligen Australia o Nueva Zelanda).
export const FUSION = {
  ind: 'tarea-fusion',
  ejemploCaso: 'el plate lunch de Hawái, con cerdo kalua',
  // [clave, título, ayuda, palabras mínimas, ejemplo]
  campos: [
    ['platillo', '🍽️ El platillo y su país', 'Nombre del platillo, si es de Australia o de Nueva Zelanda y qué es: qué lleva y cómo se come.', 10,
      'Plate lunch con cerdo kalua (Hawái): un plato con dos bolas de arroz blanco, ensalada de macarrón y cerdo deshebrado cocido bajo tierra.'],
    ['indigena', '🌿 Capa indígena (aborigen o maorí)', '¿Qué aportaron los pueblos originarios? Un ingrediente, una técnica o una forma de servir. Explica de dónde viene.', 15,
      'El cerdo kalua se cuece en el imu, el horno de tierra polinesio, envuelto en hojas sobre piedras calientes: aporta la técnica y el sabor ahumado.'],
    ['britanica', '🇬🇧 Capa británica (colonial)', '¿Qué llegó con la colonización británica (siglos XVIII y XIX)? Ingrediente, técnica o costumbre.', 15,
      'En Hawái la capa colonial es estadounidense: la ensalada de macarrón con mayonesa, una guarnición típica de los picnics de Estados Unidos.'],
    ['migrante', '✈️ Capa migrante (reciente)', '¿Qué aportaron los migrantes que llegaron después (asiáticos, mediterráneos…)? ¿Cuándo llegaron?', 15,
      'El arroz blanco en bola, al estilo japonés, lo trajeron los trabajadores de las plantaciones de azúcar a partir de 1868; también los chinos, coreanos y filipinos.'],
    ['conclusion', '🤔 ¿Qué cuenta este platillo de la historia de su país?', 'Une las tres capas: ¿por qué este platillo solo podía nacer ahí? Al menos 25 palabras.', 25,
      'El plate lunch junta en un plato tres momentos de Hawái: lo polinesio, la llegada de Estados Unidos y la migración por trabajo. Por eso se considera comida «local», aunque nada en él tiene un solo origen.'],
    ['fuentes', '📚 Fuentes (al menos dos)', 'Una por renglón: el compendio y al menos una página o libro (autor o sitio, título, año y enlace).', 1,
      'Compendio Origen de las Cocinas, Tema 3.5. / Nombre del sitio, «Título del artículo», año, enlace.'],
  ],
};
export function sugerirFusion(d) {
  if (!d) return { nota: 0, detalle: 'Sin trabajo' };
  const c = d.campos || {}, pal = k => palabras(c[k]);
  const capas = ['indigena', 'britanica', 'migrante'].filter(k => pal(k) >= 15).length;
  const nf = String(c.fuentes || '').split(/\n|\s\/\s|;/).map(x => x.trim()).filter(x => x.length > 4).length;
  const nota = (pal('platillo') >= 10 ? 1 : pal('platillo') ? .5 : 0) + 2 * capas + 2 * Math.min(1, pal('conclusion') / 25) + (nf >= 2 ? 1 : nf ? .5 : 0);
  return { nota: r1(nota), detalle: `${capas}/3 capas completas · conclusión de ${pal('conclusion')} palabras · ${nf} fuente${nf === 1 ? '' : 's'}` };
}
