/**
 * content.js — Manual Sistema Mayo
 * -----------------------------------------------------------------
 * Cada módulo tiene: id, categoria, nombre, estado (activo|parcial|pendiente),
 * resumen (una línea para la tarjeta del home), tecnico y operativo.
 *
 * "pendiente: true" en tecnico/operativo significa que ese lado del
 * módulo todavía no tiene información confirmada — se muestra un
 * aviso en vez de inventar procedimientos. Para completarlo, pasarle
 * a Claude el código real (Código.gs + Index.html) del módulo, igual
 * que se hizo con RG-CA-03 y NC.
 *
 * Última revisión: 12/08/2026.
 */

const CONTENIDO = {
  categorias: [
    "Infraestructura y Seguridad",
    "Referencia de Datos",
    "Ejecución en Planta",
    "Calidad",
    "RRHH",
    "Planificación y Logística",
    "Gestión y Análisis Financiero",
    "Pendientes de Documentar"
  ],

  modulos: [
    // =================================================================
    // INFRAESTRUCTURA Y SEGURIDAD
    // =================================================================
    {
      id: "authlib",
      categoria: "Infraestructura y Seguridad",
      nombre: "AuthLib — Autenticación y Permisos",
      estado: "activo",
      resumen: "La librería de login y permisos que comparten los 6 proyectos del sistema. Tocarla mal rompe todo a la vez.",
      tecnico: {
        intro: "Proyecto de Apps Script <b>independiente</b>, vinculado como librería (nombre <code>AuthLib</code>) en Cubas, TIEMPOS, F-CA-26, RG-CA-02, RG-CA-03 y Gestión de NC. Además tiene su propio deployment como Web App, que expone acciones vía JSONP (<code>?accion=login&callback=...</code>) para el login del Tablero general — dos formas de usar el mismo código: como librería (dentro de cada proyecto) y como servicio HTTP propio (para el hub, que es HTML estático sin backend).",
        bloques: [
          {
            titulo: "Base de datos (planilla Control_de_Accesos)",
            texto: "ID configurado en <code>CONFIG.ID_PLANILLA</code>. Cuatro hojas: <b>Usuarios</b>, <b>Modulos</b>, <b>Accesos</b>, <b>Sesiones</b> — más una quinta, <b>Perfiles</b>, para permisos por sección dentro de un módulo (formato largo: Perfil | Modulo | Seccion | Nivel)."
          },
          {
            titulo: "Contraseñas — nunca en texto plano",
            texto: "Cada password se guarda como <code>salt$hash</code> en una sola celda (columna E de Usuarios). El hash es SHA-256 de <code>salt + \"::\" + password</code>. <code>_verificarPassword()</code> separa el salt guardado, recalcula, y compara. Un usuario nuevo empieza con la columna E vacía — no tiene contraseña hasta que use \"Olvidé mi contraseña\", que en este caso actúa como alta inicial (mismo flujo para primera vez y para reset)."
          },
          {
            titulo: "login(email, password)",
            texto: "Valida usuario activo (columna D = \"SI\") y contraseña. Si es correcto, genera un token (<code>Utilities.getUuid()</code>), lo guarda en Sesiones con expiración a <code>CONFIG.MINUTOS_DURACION_SESION</code> (480 min = 8 horas), y devuelve <code>{status, token, email, nombre, rol, expira}</code>."
          },
          {
            titulo: "Niveles de acceso: lectura / edicion / admin",
            texto: "Jerarquía numérica (<code>NIVELES_ORDEN</code>: lectura=1, edición=2, admin=3). La columna Nivel de Accesos puede tener directamente uno de esos tres valores, o el <b>alias de un perfil</b> (ej. \"rrhh\", \"calidad\") que se resuelve después contra la hoja Perfiles para saber el nivel real en cada sección. Retrocompatibilidad: si Permitido=SI pero la celda Nivel está vacía (filas viejas, de antes de que existiera esta columna), se asume <code>lectura</code> — nunca más que eso por seguridad."
          },
          {
            titulo: "validarAccion(token, moduloKey, nivelMinimo)",
            texto: "La función que <b>cierra la puerta de verdad</b> — se llama al principio de cada función de escritura del lado servidor (nunca confiar en que el botón esté oculto en pantalla). Valida sesión + nivel mínimo en un solo paso."
          },
          {
            titulo: "validarAccionSeccion(token, moduloKey, seccion, nivelMinimo)",
            texto: "Variante para permisos más finos dentro de un mismo módulo (usada por RRHH). Un nivel <code>oculto</code> en Perfiles nunca alcanza ningún mínimo — ni siquiera lectura."
          },
          {
            titulo: "Recuperación de contraseña / alta inicial",
            texto: "<code>generarTokenRecuperacion(email)</code> genera un código de 6 dígitos (vence en 30 min), lo guarda en Usuarios (columnas F/G) y lo manda por <code>MailApp</code>. <code>resetearContrasenaConToken(email, token, passwordNueva)</code> lo valida y llama a <code>fijarContrasena()</code>. Por seguridad, si el email no existe el mensaje es igual de genérico (\"si está registrado, vas a recibir un correo\") — no revela qué emails están dados de alta."
          },
          {
            titulo: "WebApp.gs — router HTTP/JSONP",
            texto: "Archivo aparte dentro del mismo proyecto AuthLib (no reemplaza a la librería, la complementa). Tiene su <b>propio deployment como Web App</b> (\"Ejecutar como: yo\", \"Cualquier usuario\"), con una URL <code>/exec</code> distinta del ID de biblioteca. El Hub (HTML estático en GitHub Pages, sin backend propio) lo llama vía JSONP — mismo truco que usa el botón de KPIs en Cubas: <code>&lt;script src=\"...&callback=nombreFn\"&gt;</code>, para esquivar problemas de CORS con Apps Script."
          },
          {
            titulo: "Acciones disponibles en WebApp.gs",
            tabla: [
              ["login", "email, password", "Devuelve token + nombre + rol + <code>modulos</code> (array de ModuloKeys permitidos), para armar el Hub dinámicamente"],
              ["modulosPermitidos", "token", "Valida sesión y devuelve la misma lista de módulos permitidos, sin volver a loguear — se puede llamar desde cualquier pantalla que ya tenga un token válido"],
              ["solicitarToken", "email", "Alta inicial / \"Olvidé mi contraseña\" — genera y manda el código de 6 dígitos"],
              ["resetPassword", "email, token, password", "Confirma el código y fija la contraseña"],
              ["logout", "token", "Cierra la sesión"]
            ]
          },
          {
            titulo: "Rol informativo vs. permiso real",
            texto: "La columna Rol de Usuarios (validada con lista fija: admin, rrhh, calidad, produccion, gerencia, oficina, operario, panol) es <b>solo informativa</b> — el control de acceso real siempre pasa por la hoja Accesos, nunca por este campo. Está explícitamente anotado así en la celda C2 de Usuarios."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Dar de alta un usuario nuevo", texto: "Agregar una fila en la hoja Usuarios (Email, Nombre, Rol, Activo=SI), sin tocar la columna de contraseña — queda vacía a propósito." },
          { titulo: "El usuario fija su contraseña", texto: "Usa \"Olvidé mi contraseña\" en el login del Tablero con su email — le llega un código de 6 dígitos por correo, con el que fija su contraseña por primera vez." },
          { titulo: "Dar permisos de módulo", texto: "Agregar una fila en la hoja Accesos: Email, ModuloKey (ej. \"controles-calidad\", \"nc\", \"rrhh-presentismo\"), Permitido=SI, y el Nivel (lectura / edicion / admin, o el alias de un perfil si ese módulo usa permisos por sección)." },
          { titulo: "Sacar o bajar un permiso", texto: "Cambiar Permitido a NO, o borrar la fila. No hace falta tocar código en ningún proyecto." },
          { titulo: "Desactivar un usuario", texto: "Cambiar la columna Activo a NO en Usuarios — bloquea el login inmediatamente, sin borrar su historial." }
        ]
      }
    },


    // =================================================================
    // REFERENCIA DE DATOS
    // =================================================================
    {
      id: "tareas-2026",
      categoria: "Referencia de Datos",
      nombre: "TAREAS 2026",
      estado: "activo",
      resumen: "La planilla que atraviesa casi todo el sistema — OT, OC, Modelo, Cod. Tarea.",
      tecnico: {
        intro: "No es una 'app' con interfaz propia — es la base de datos central que consultan y escriben Tablero de Producción, RG-CA-03, Carga de Tiempos y el dashboard/KPIs del hub. Entender su estructura es la base para entender casi todo lo demás.",
        bloques: [
          {
            titulo: "Identificación",
            texto: "ID de spreadsheet: <code>1HFBUjxS_fwq8yqrMs0ImobyK2uo-SEaTvAAQgwCJK4o</code>. Es un archivo Drive propio, separado de la planilla TIEMPOS (<code>1uzR_76G7d-rA_ExzPq_l6Rgcfq3fnCInoe0ziNZMrw8</code>) — son dos archivos distintos, aunque comparten conceptos (OT, Cod. Tarea)."
          },
          {
            titulo: "Estructura de columnas",
            tabla: [
              ["A", "OC", "Nº de orden de compra"],
              ["B", "Cant", "Cantidad de cubas del pedido"],
              ["C", "Modelo Cuba", "Modelo a fabricar"],
              ["D", "Cod Tarea", "Código de la operación (rango 5001–5905, varía por modelo)"],
              ["E", "Tarea", "Descripción de la operación"],
              ["F", "Material a utilizar", "Detalle de insumos para esa tarea"],
              ["G–I", "(sin header)", "3 columnas vacías — no tocar, no eliminar"],
              ["J", "Tiempo unit", "Tiempo estándar unitario"],
              ["K", "Tiempo total", "Tiempo estándar total"],
              ["L", "Operario", "Quién ejecutó la tarea (histórico)"],
              ["M", "TIME STAMP", "Fecha/hora de carga"],
              ["N", "OT", "Nº de Orden de Trabajo — solo se escribe en la <b>primera fila del bloque</b>"],
              ["O", "Nº de Cuba", "Nº de serie o rango (ej. \"110494 A 110495\", o varios con \"Y\") — también solo en la primera fila del bloque"],
              ["P", "Completado", "\"X\" cuando la tarea está terminada"],
              ["Q", "Tiempo", "Marca de control de tiempo tomado"],
              ["R", "Calidad", "Marca de control de calidad realizado"],
              ["S", "Procedimiento", "Usado por RG-CA-03: acá quedan los Nº de Serie controlados (separados por coma)"],
              ["T", "En Proceso", "Agregada para el Tablero de Producción: orden dada a planta, aún sin completar"],
              ["U", "Fecha de Proceso", ""],
              ["V", "Operario asignando", "Operario asignado a la tarea — RG-CA-03 lo usa para precargar el control"],
              ["W", "Baja", ""]
            ]
          },
          {
            titulo: "El concepto de \"bloque\"",
            texto: "Una misma OT agrupa varias tareas (varias filas). El Nº de OT y el Nº de Cuba <b>solo se escriben en la primera fila del bloque</b> — las filas siguientes de esa misma OT dejan esas columnas en blanco. Cualquier función que busque por OT tiene que \"caminar\" el bloque hacia abajo hasta encontrar la próxima fila con OT no vacía, no buscar coincidencia exacta fila por fila (este fue un bug real detectado y corregido en RG-CA-03 — ver esa página)."
          },
          {
            titulo: "Formato del Nº de Cuba (columna O)",
            texto: "Puede ser: un valor único (<code>110284</code>), un rango (<code>110494 A 110495</code>), o varios rangos/valores combinados con \"Y\" (<code>111321 A 111334 Y 111435 A 111440</code>). El separador de rango es siempre <code>\" A \"</code> (con espacios, mayúscula) y el separador entre segmentos es siempre <code>\" Y \"</code>. Este dato es el que corrobora RG-CA-03 contra la planilla Cubas para saber cuáles números de serie pertenecen a esa tanda puntual."
          }
        ]
      },
      operativo: { pendiente: true, nota: "Esta planilla se edita indirectamente desde otros módulos (Generación de OTs, Carga de Tiempos, RG-CA-03) — no tiene una interfaz de carga manual propia documentada." }
    },

    {
      id: "tiempos-operarios",
      categoria: "Referencia de Datos",
      nombre: "TIEMPOS + OPERARIOS",
      estado: "activo",
      resumen: "Base de datos de fichadas por tarea y padrón de operarios de planta.",
      tecnico: {
        intro: "Spreadsheet ID <code>1uzR_76G7d-rA_ExzPq_l6Rgcfq3fnCInoe0ziNZMrw8</code>, título \"TIEMPOS\". Dos hojas: TIEMPOS (fichadas) y OPERARIOS (padrón, sincronizado desde RRHH — Legajos).",
        bloques: [
          {
            titulo: "Hoja TIEMPOS",
            tabla: [
              ["A", "Modelo", ""],
              ["B", "Código de tareas", "Cod. Tarea"],
              ["C", "Cantidad", ""],
              ["D", "Operario", "Formato <code>legajo - Apellido, Nombre</code>"],
              ["E", "OT", ""],
              ["F", "Etapa", "Número de etapa dentro de la tarea (para tareas multi-etapa)"],
              ["G", "Fecha inicio", ""],
              ["H / I", "Inicio hora / minutos", "24h"],
              ["J / K", "Fin hora / minutos", "24h"],
              ["L", "Tiempo parada", "Minutos"],
              ["M", "Observaciones", ""]
            ]
          },
          {
            titulo: "Filas separadoras",
            texto: "Cada tarea puede ocupar varias filas (una por etapa/jornada), cerrada con una <b>fila separadora marcada con \"x\"</b> en la columna D (Operario). El backend de Carga de Tiempos usa esa \"x\" para saber dónde termina un bloque y recalcular O:V (Parcial, Total, Unitario, Standard, Diferencia, Desviación) — función <code>recalcularBloqueDesdeFila()</code>, en la librería TIEMPOSLib."
          },
          {
            titulo: "Hoja OPERARIOS (columnas B–E)",
            texto: "Auto-sincronizada desde RRHH — Legajos vía <code>sincronizarOperariosActivos_()</code>, que escribe <b>solo</b> las columnas B–E. La columna A es usada por una aplicación de unificación de nombres aparte y nunca debe tocarse desde otro módulo."
          }
        ]
      },
      operativo: { pendiente: true, nota: "Esta planilla se alimenta desde Carga de Tiempos y desde RRHH — no tiene carga manual directa." }
    },

    // =================================================================
    // EJECUCIÓN EN PLANTA
    // =================================================================
    {
      id: "carga-tiempos",
      categoria: "Ejecución en Planta",
      nombre: "Carga de Tiempos",
      estado: "activo",
      resumen: "Fichado en piso: soldadura, pintura, armado — un operario carga inicio/fin por etapa.",
      tecnico: {
        intro: "Deployment de Apps Script independiente (no pasa por el router <code>?v=</code> del hub principal). Permiso AuthLib: <code>\"carga-tiempos\"</code>. URL de deploy: <code>AKfycbzPjSuqeHEKWWM9Bma55GwzvkVlENhJ3MFki_XzFIHh4v4qm8PlOjJt40GJszuAcOQEag/exec</code>.",
        bloques: [
          {
            titulo: "Función clave: buscarDatosOT(otBuscada)",
            texto: "Busca la OT en TAREAS (con cache de 6h del ID de spreadsheet por año — soporta 2023 a 2026), usando <code>Range.createTextFinder()</code> en vez de <code>getValues()</code>+loop (regla de rendimiento del sistema para hojas grandes). Camina el bloque de filas (ver página TAREAS 2026) y cruza cada tarea contra TIEMPOS para determinar su estado: <code>NUEVO</code>, <code>P</code> (parcial abierto), <code>CONTINUAR_ETAPA</code>, o <code>X</code> (cerrado)."
          },
          {
            titulo: "OT en blanco / reparación",
            texto: "Si una fila de TAREAS no tiene Cod. Tarea (fila en blanco), se marca <code>esReparacion: true</code> y el formulario pide completar Modelo, Cód. Tarea, Cantidad y <b>Nº de Serie de Cuba</b> a mano — ese dato se escribe en TAREAS, columna \"Nº de Cuba\", exclusivamente cuando es reparación."
          },
          {
            titulo: "Función clave: registrarFila(datos)",
            texto: "Escribe la fila en TIEMPOS (o inserta en medio del bloque si hay que continuar una etapa). Al cerrar la última etapa (agrega fila separadora \"x\"), llama <b>siempre</b> a <code>recalcularBloqueDesdeFila(filaCierreX)</code> — este paso es obligatorio en los 3 puntos de cierre de tarea del código; si se omite, las columnas O:V quedan sin calcular (bug histórico ya corregido)."
          },
          {
            titulo: "Vínculo con TAREAS",
            texto: "Al cerrar una tarea, marca \"X\" en la columna Completado de TAREAS. Si era reparación, además vuelca Modelo/Cód.Tarea/Cantidad/Nº de Cuba en la fila física de TAREAS correspondiente."
          },
          {
            titulo: "Regla de oro del sistema",
            texto: "<b>Nunca</b> reconstruir <code>registrarFila</code> ni <code>buscarDatosOT</code> de memoria — pedir siempre el código real pegado en el mismo mensaje antes de modificarlas. Precedente: se reconstruyó una vez sin el llamado a <code>recalcularBloqueDesdeFila()</code> y rompió las columnas O:V."
          },
          {
            titulo: "Seguridad — ahora a la par de Cubas (token + nivel + candado real)",
            texto: "El <code>doGet</code> ahora inyecta <code>token</code> y <code>nivel</code> (<code>AuthLib.obtenerNivel(email, \"carga-tiempos\") || 'lectura'</code>) directamente en el HTML generado, interpolándolos en el propio template literal de <code>generarInterfaz(token, nivel)</code> — como el HTML de este módulo se arma como string de JS server-side (no con <code>createTemplateFromFile</code>), no hace falta la sintaxis <code>&lt;?= ?&gt;</code>/<code>&lt;?!= ?&gt;</code> de Apps Script ni sus problemas de escapado; se interpola directo con <code>${'{'}variable{'}'}</code>. <b>Candado real del lado del servidor</b>: <code>registrarFila</code> ahora empieza con <code>AuthLib.validarAccion(datos.token, \"carga-tiempos\", \"edicion\")</code> — si el nivel no alcanza, corta antes de tocar la planilla, igual que en Cubas. Antes de esto, el bloqueo de \"solo lectura\" era únicamente del lado del cliente (un simple <code>alert()</code>) y no protegía nada real."
          },
          {
            titulo: "Bug corregido — mensaje de éxito falso ante error",
            texto: "El cliente distinguía solo dos casos en la respuesta de <code>registrarFila</code>: contiene \"SIGUIENTE\" (sigue a la próxima etapa) o cualquier otra cosa (mostraba \"✅ FINALIZADA CON ÉXITO\"). Como <code>registrarFila</code> ya devolvía <code>\"ERROR: \" + e.message</code> desde su <code>catch</code> original (y ahora también desde el candado nuevo), un error cualquiera —de permisos o de otro tipo— caía en el <code>else</code> y el usuario veía la pantalla de éxito en vez del error real. Se agregó un chequeo explícito de <code>res.indexOf(\"ERROR\") === 0</code> antes de esa rama, más un <code>withFailureHandler</code> que faltaba (si se corta la conexión, el botón se reactiva con un aviso en vez de quedar trabado en \"Guardando...\" para siempre)."
          },
          {
            titulo: "Botón Manual",
            texto: "Agregado en el header, con el link armado del lado servidor (<code>urlManual</code> interpolado igual que token/nivel) — abre <code>manual/?token=...</code>, con auto-desbloqueo de Técnico si esa sesión tiene el módulo <code>manual-tecnico</code> habilitado en Accesos."
          },
          {
            titulo: "TIEMPOSLib — biblioteca compartida (mismo patrón que AuthLib)",
            texto: "Proyecto de Apps Script <b>independiente</b>, vinculado como librería (identificador <code>TIEMPOSLib</code>) en el proyecto \"Carga de Tiempos\" y potencialmente en otros. Vive en el archivo <code>RecalculoTiempos_v2.gs</code>. Expone: <code>recalcularTiempos()</code>, <code>recalcularBloqueDesdeFila(filaCierreX)</code>, <code>construirMapaConsolidado_()</code>, <code>aplicarFormatoDesviacion_(hoja)</code>."
          },
          {
            titulo: "Columnas O:V — qué calcula cada una",
            tabla: [
              ["O", "PARCIAL", "fin − inicio − TDESC (col. N) − tiempo parada"],
              ["P", "TOTAL", "acumulado de PARCIAL dentro de la misma tarea (se resetea en etapa 1)"],
              ["Q", "TIEMPO UNITARIO", "TOTAL / CANTIDAD — solo se calcula en la última etapa de la tarea"],
              ["R", "TIEMPO STANDARD", "lookup contra la hoja \"Consolidado\" por clave Modelo+CódTarea concatenados"],
              ["S", "DIFERENCIA", "TIEMPO UNITARIO − TIEMPO STANDARD"],
              ["T", "DIFERENCIA TOTAL", "DIFERENCIA × CANTIDAD"],
              ["U", "DESVIACIÓN %", "(TIEMPO UNITARIO / TIEMPO STANDARD) − 1"],
              ["V", "AÑO", "año de la Fecha Inicio"]
            ]
          },
          {
            titulo: "construirMapaConsolidado_() — de dónde sale el Tiempo Estándar",
            texto: "Lee la hoja \"Consolidado\" de la planilla <code>1Lxm3W4-DomhcS-P9uEmGxuEJ07hYTaxml3Kx79Gljbw</code> (ID_CONSOLIDADO) y arma en memoria <b>tres mapas</b>, no uno: <code>exacto</code> (Modelo+CódTarea → Tiempo Estándar tal cual está en Consolidado, incluye el placeholder \"1\"), <code>modeloFamilia</code> (Modelo → Familia/Rubro, columna E de Consolidado) y <code>familia</code> (Familia+CódTarea → promedio de las mediciones <b>reales</b> de esa tarea dentro de esa familia, descartando el placeholder \"1\"). Reemplaza lo que antes eran 7 fórmulas LOOKUP distintas contra un Excel externo. Se cachea 6 horas en trozos (mismo patrón de cacheo por chunks que ya vimos en el Tablero de Producción)."
          },
          {
            titulo: "Problema real descubierto — un mismo Código de Tarea no es la misma operación en todos los productos",
            texto: "Walter detectó en el dashboard de Desempeño de Tiempos que un mismo Código de Tarea mostraba desviaciones muy dispares según el Modelo. La causa, confirmada mirando la hoja TAREAS de la planilla TIEMPOS_DE_CUBAS_consolidado (columna A = código, columnas B a G = qué significa ese código en cada familia): el mismo número de tarea se reutiliza a propósito entre familias de producto distintas (Distribución, Potencia, Rurales, Herrajes, Accesorios, Mantenimiento/No Productivo) para operaciones físicamente distintas — por ejemplo la tarea 5120 es \"Corte de Redondos de patas\" en Distribución pero \"Amoladora\" en Mantenimiento. Promediar ese código entre familias daba estándares sin sentido; promediarlo solo dentro de la misma familia sí es válido, porque ahí la tarea es consistente entre modelos."
          },
          {
            titulo: "obtenerEstandar_() — en qué orden se busca el estándar",
            texto: "Para el Modelo+Tarea de una fila que se está cerrando, la búsqueda del Tiempo Estándar sigue tres pasos, en orden: 1) el valor exacto de ese Modelo+Tarea en Consolidado, si es una medición real (distinto de \"1\"); 2) si no hay medición real para ese Modelo puntual, el promedio de esa misma Tarea dentro de la Familia a la que pertenece el Modelo (mapa <code>familia</code>, nunca cruza familias distintas); 3) si tampoco hay promedio de familia, se usa el valor exacto tal cual esté en Consolidado, aunque sea el placeholder \"1\" — decisión explícita de Walter: la desviación sale grande a propósito, como aviso visual de que ese Modelo+Tarea todavía no tiene un tiempo real medido, en vez de ocultar el problema mostrando \"sin desviación\". Si el código ni siquiera existe en Consolidado, standard/diferencia/desviación quedan vacíos."
          },
          {
            titulo: "recalcularTiempos() — recálculo de la hoja completa",
            texto: "Recorre TIEMPOS de punta a punta, fila por fila, acumulando PARCIAL dentro de cada bloque de tarea. Se usa para control general o después de correcciones dispersas — es la opción \"pesada\", <code>recalcularBloqueDesdeFila()</code> es la liviana para un cierre puntual."
          },
          {
            titulo: "Bug corregido — una tarea en vivo sin cerrar podía recalcularse como si estuviera terminada",
            texto: "<code>recalcularTiempos()</code> (el recálculo \"pesado\" de toda la hoja) tenía dos problemas con tareas de Carga en Vivo todavía abiertas: no descartaba filas sin hora de fin cargada (daba un PARCIAL negativo sin sentido), y consideraba \"última etapa\" a cualquier fila sin una fila siguiente en la hoja — lo que trataba como cerrada a una tarea en curso que simplemente estaba al final de los datos ese día, aunque ya tuviera un horario de fin provisorio (\"FIN PROV\"). Se corrigió: ahora se descarta (deja las columnas O:V en blanco) cualquier fila sin hora de fin cargada, y \"última etapa\" exige que la fila siguiente sea la separadora real \"x\" (Modelo en blanco + Operario = \"x\") — la misma que escribe <code>registrarFila()</code> al cerrar una tarea de verdad. Afecta solo a <code>recalcularTiempos()</code>; <code>recalcularBloqueDesdeFila()</code> (el recálculo liviano de un cierre puntual, que ya trabaja desde una fila de cierre \"x\" real hacia arriba) no tenía este riesgo."
          },
          {
            titulo: "aplicarFormatoDesviacion_(hoja) — semáforo real",
            texto: "Formatea la columna U como porcentaje y aplica 3 reglas de formato condicional sobre un rango fijo (fila 2 a 100.000, para no tener que reaplicar nunca más): <b>verde</b> si Desviación &lt; −5% (terminó por debajo del estándar), <b>amarillo</b> si está entre −5% y 5% inclusive (dentro de tolerancia), <b>rojo</b> si es mayor a 5% (por encima del estándar). También fija la columna Q (Tiempo Unitario) con un decimal fijo."
          },
          {
            titulo: "Menú manual (MenuManualTiempos.gs)",
            texto: "Agrega un menú \"Tiempos\" en la hoja de cálculo con dos opciones: <b>\"Recalcular TODA la hoja\"</b> (llama a <code>TIEMPOSLib.recalcularTiempos()</code>) y <b>\"Recalcular solo la tarea de la celda seleccionada\"</b> — busca hacia abajo desde la celda activa la fila de cierre \"x\" más cercana y llama a <code>TIEMPOSLib.recalcularBloqueDesdeFila()</code> solo para ese bloque."
          },
          {
            titulo: "Trigger automático onEdit (OnEditTiempos.gs)",
            texto: "Función <code>alEditarTiempos(e)</code>, trigger simple (se activa solo por el nombre, no hace falta instalarlo a mano). Si alguien corrige manualmente una celda en columnas A:N de TIEMPOS, busca la fila de cierre de esa tarea y recalcula automáticamente ese bloque. <b>Se auto-desactiva para pegados masivos</b>: si el rango editado supera 25 filas, no hace nada y deja el log \"usar menú manual\" — para evitar timeouts al pegar cientos de filas de una vez."
          },
          {
            titulo: "Por qué el menú y el trigger NO necesitan el candado de AuthLib",
            texto: "El menú de Sheets, el trigger <code>onEdit</code> y el script de normalización corren en un contexto de seguridad completamente distinto al de la Web App: no hay sesión web ni token de por medio, se disparan porque quien los usa ya tiene permiso de <b>edición nativo de Google Sheets</b> sobre la planilla. Pedirles un token sería no solo redundante sino imposible — un click en un menú de Sheets no tiene ningún token que pasar. El único punto de entrada real desde la web, con un origen potencialmente no confiable del otro lado, es <code>registrarFila</code> — por eso es la única función de este módulo que necesita <code>AuthLib.validarAccion()</code>."
          },
          {
            titulo: "Herramienta de mantenimiento: normalización de operarios",
            texto: "Script aparte (no forma parte del uso diario) para unificar el campo Operario al formato <code>\"legajo - Apellido, Nombre\"</code> en TIEMPOS y en el histórico 2024-2025, cruzando contra RRHH — Legajos como fuente maestra. Resuelve por apellido normalizado (sin tildes, sin comas sueltas) y, si hay más de un candidato con el mismo apellido, intenta desambiguar por la primera palabra del nombre. Corre siempre primero en modo <b>DRY RUN</b> (solo genera una hoja de log <code>Migracion_Operarios_Log</code> con el resultado propuesto para cada fila — OK / AMBIGUO / SIN_MATCH — sin escribir nada), y recién con una segunda función <code>EJECUTAR_..._APLICAR()</code> se vuelca lo resuelto como \"OK\" a la hoja real. Los casos AMBIGUO o SIN_MATCH quedan para revisión manual, nunca se aplican solos."
          },
          {
            titulo: "Carga en Vivo — modelo general (TiemposVivo.gs)",
            texto: "Pestaña <b>EN VIVO</b> de la misma Web App (la pestaña <b>CARGA MANUAL</b> sigue con el formulario anterior). El operario o el pañol tocan <b>Iniciar / Pausar / Finalizar</b> y la hora la pone el <b>servidor</b> (Córdoba), no el usuario. Cada día trabajado es una fila (etapa) del bloque en TIEMPOS; una tarea puede quedar \"en curso\" varios días. Las tareas abiertas viven en la hoja <code>EN_CURSO</code> de TIEMPOS (ID de tarea, operario, OT, código, estado <code>ACTIVA</code>/<code>ARRASTRE</code>, fila actual, inicio, pronóstico, etc.). En TIEMPOS se usan dos columnas nuevas: <b>W</b> = ID de la fila en vivo (<code>RT-aaaammddhhmmss-legajo-nnnn-E&lt;etapa&gt;</code>) y <b>X</b> = marca de cierre: <code>INI PROV</code>, <code>FIN PROV</code>, <code>INI+FIN PROV</code> (horario supuesto por el sistema), <code>RELOJ OK</code>, <code>REVISAR RELOJ</code>, <code>SIN FICHADA</code>. El <b>Nº de vivo</b> que muestra cada tarjeta son los 4 últimos dígitos del ID. Al iniciar se escribe <code>P</code> en Completado de TAREAS; al finalizar, <code>X</code>, la fila separadora \"x\" y <code>recalcularBloqueDesdeFila()</code>."
          },
          {
            titulo: "Operario bloqueado y manual vs. automático",
            texto: "Una tarea conserva siempre su operario original: primero el de la primera fila del bloque en TIEMPOS, si no hay, el \"Operario asignando\" (columna V) de TAREAS, y si tampoco hay, libre — siempre de la lista de OPERARIOS activos. No se puede cargar otro operario ni en vivo ni en carga manual. Las tareas en curso de antes se pasan de a poco al modo automático con el botón <b>\"Pasar a automático\"</b>; una vez en automático, <code>registrarFila</code> (carga manual) la rechaza para que no se pisen."
          },
          {
            titulo: "Cierre nocturno y conciliación con el reloj (triggers)",
            texto: "<code>instalarTriggersVivo()</code> (se ejecuta una vez desde el editor) instala dos activadores diarios: <code>cierreAutomaticoJornada</code> (entre 19 y 20 h) cierra la jornada de cada tarea que sigue en curso con salida provisoria (15:48 / 16:48 / 17:48 según la hora de inicio; sábado 12:00) y completa los días intermedios — domingos, feriados y días con falta no se rellenan; <code>conciliarConReloj</code> (entre 21 y 22 h, o a mano después de cargar la quincena) reemplaza los horarios provisorios por los efectivos de <code>Reg-Horas-AAAA</code>: ingreso efectivo = máx(entrada real, 07:00 o 06:00 si tiene HE 6–7), salida efectiva = mín(salida real, 15:48 / 16:48 / 17:48 según HE liquidadas). Si el reloj tiene el día cargado y el operario no fichó, la fila provisoria queda en 0 y marcada <code>SIN FICHADA</code>."
          },
          {
            titulo: "Pausas automáticas: faltas y permisos",
            texto: "Una falta registrada en RRHH — Legajos (hoja <code>Faltas</code>, cualquier motivo: no se puede ingresar tarde) pausa la tarea ese día y no se crea fila. Los permisos de la hoja <code>Autorizaciones</code> pausan la tarea en su franja horaria: \"Autorización de Salida\" desde la Hora hasta la Hora de Regreso (o fin de jornada), \"por Beneficio\" desde la Hora hasta fin de jornada, \"Entrada Tarde\" desde el ingreso hasta la Hora. Los minutos superpuestos se escriben en la columna <b>N</b> (descuento, que <code>recalcularBloqueDesdeFila</code> ya resta) con la nota \"Permiso: …\" en Observaciones. <b>Excepción del beneficio de los viernes</b>: si ese día el operario tiene Salida por Beneficio y un compromiso de HE <b>firmado</b> con salida 16:48 o 17:48, se queda hasta 15:48 (el reloj le acredita las 2 h) y la tarea <b>no</b> se pausa — lo mismo en el Tablero."
          },
          {
            titulo: "Pronóstico de fin y alarmas",
            texto: "El tiempo estimado sale del <b>historial real de TIEMPOS</b>, no del estándar: mediana del tiempo unitario de las últimas ejecuciones del mismo modelo + código; si no hay, del mismo código pero <b>solo en modelos de la misma familia</b> (accesorios 90901, herrajes 90902, cubas de distribución / potencia / rurales por separado) — un 5340 de accesorios no se estima con el 5340 de cubas. Si no hay historial válido muestra \"Sin historial para estimar\". Se proyecta en minutos hábiles (lunes a viernes 07:00–15:48, sin sábados ni feriados) y se escribe en TAREAS en las columnas <code>INICIO REAL</code>, <code>MIN ESTIMADOS</code>, <code>FIN ESTIMADO</code> y <code>FIN REAL</code> (se crean por encabezado). Alarmas: <b>rojo titilando</b> a 30 min hábiles o menos del fin estimado (o vencida), <b>amarillo</b> a 60 min o menos; la lista \"en curso en planta\" se ordena por la que termina primero. <code>recalcularPronosticosVivo()</code> (a mano desde el editor) recalcula el pronóstico de todas las tareas en curso cuando cambia la forma de estimar."
          },
          {
            titulo: "\"Terminó antes\" — fin real anterior al momento de la baja",
            texto: "Casilla en cada tarjeta para cuando la tarea terminó (o se pausó) antes de que se pudiera tocar el botón, típicamente en horas extra después de que se fue el pañol. Se indica día y hora reales: la jornada de ese día se cierra a esa hora como hora <b>real</b> (se quita <code>FIN PROV</code>), si ese día no tenía fila se crea con ingreso provisorio, y se borran las jornadas posteriores que el sistema había supuesto; si alguna posterior tiene un inicio real, se rechaza. Queda anotado en Observaciones \"Fin cargado a mano: … (cargado el … por …)\". Todo se valida <b>antes</b> de tocar la hoja. Límites para la cuenta del pañol: hasta 7 días atrás (<code>VIVO_CFG.FIN_ANTERIOR_MAX_DIAS</code>), solo lunes a viernes hábiles y con hora entre 15:48 y 17:48 (<code>FIN_ANTERIOR_VENTANA</code>); si ese día el pañolero (<code>LEGAJO_PANOL</code>, 357) firmó HE, la ventana empieza en su salida comprometida; y si el operario firmó compromiso, la hora no puede pasar su salida comprometida + 10 min (<code>FIN_ANTERIOR_TOL_COMPROMISO</code>). Sábados y feriados carga el vivo el encargado de producción en el momento. Producción / admin no tienen estas restricciones."
          },
          {
            titulo: "Control de vivos (ControlVivo.gs) — corrección y aprobación por Producción",
            texto: "Pantalla aparte (<code>?v=control-vivo</code>, pestaña verde \"Control de vivos\" en Carga de Tiempos). Entran solo los usuarios con nivel <code>admin</code> en <code>carga-tiempos</code> o con el permiso <code>control-vivo</code> (edición / admin) — la cuenta del pañol no. Se busca por Nº de vivo, OT, código u operario (filtros Pendientes / Controladas / En curso / Todas) y por cada jornada se corrige inicio, fin, parada con motivo obligatorio (máquina rota, mantenimiento, cambio de tarea, falta de material, espera de grúa, espera de calidad, corte de energía, otro — queda en Observaciones como \"Parada N min: motivo\") y observaciones. Una hora corregida acá deja de ser provisoria (el reloj ya no la pisa); si la tarea está finalizada se recalculan las columnas O:V con <code>recalcularBloqueDesdeFila</code>. Una tarea en curso no se puede controlar hasta que se pause o finalice. Registro en TIEMPOS: <code>CONTROL_VIVO_CAMBIOS</code> (cada cambio: antes / después / quién / cuándo) y <code>CONTROL_VIVO</code> (cada aprobación)."
          },
          {
            titulo: "Compromiso de Horas Extra (CompromisoHE.gs)",
            texto: "Pantalla <code>?v=compromiso-he</code> del mismo deploy (se abre desde la tarjeta \"✍ Compromiso HE\" del Tablero). Se carga el <b>viernes</b> y cubre el sábado siguiente (Sí / No) y la semana de lunes a viernes siguiente (semana ISO), con tres casilleros por día: <b>Entra 06:00</b>, <b>Sale 16:48</b>, <b>Sale 17:48</b> (17:48 implica 16:48); si un día es feriado, \"Trabaja / No trabaja\". Cada operario firma en el celular o tablet (FirmasLib) y queda la fila en la hoja <code>Compromiso_HE</code> de RRHH — Legajos con firma, fecha y hora y quién la tomó. Al firmar se guarda la evaluación de autorización de ese momento (columnas U a W): una falta cargada después no cambia un compromiso ya firmado. Permisos: <code>compromiso-he</code> (lectura = ver, edición = tomar firmas, admin = además modificar) y <code>autorizacion-he</code> (aprobar / rechazar / habilitar y ver el detalle). Quien solo toma firmas ve el estado de cada operario pero <b>no</b> los motivos (faltas, NC, desempeño): el servidor directamente no se los envía. Quedan fuera de la lista los legajos desde 800 y las categorías \"PASANTE\"."
          },
          {
            titulo: "Reglas de autorización de HE (hoja Reglas_HE)",
            texto: "Las reglas están en la hoja <code>Reglas_HE</code> de RRHH — Legajos, con su explicación completa: se activan o desactivan y se cambian los valores (celdas amarillas) sin tocar el código. Si el operario cumple todas las reglas activas queda <b>Aprobado</b>; si falla alguna, <b>En revisión</b> (en la pantalla, al tocar la ✘ se ve el dato real y cómo se calcula). Semana evaluada para faltas y permisos = la semana del viernes en que se firma. C1 usa el mismo cálculo que Desempeño de Tiempos: promedio simple de la Desviación % por tarea, descartando desvíos de más de ±300 % y tareas con estándar = 1. En C4, si ese día todavía no está el reloj (se carga el 1 y el 16), se usan los tiempos cargados en TIEMPOS; las horas provisorias de Carga en Vivo no cuentan como prueba. Con beneficio de salida ese viernes, la salida exigida pasa a 15:48 y se da por cumplido. Las penalizaciones se recalculan siempre (si después el reloj muestra que vino, se levantan solas).",
            tabla: [
              ["C1", "Desempeño de los últimos días", "30 días, tolerancia 0 %, mínimo 3 tareas"],
              ["C2", "Faltas injustificadas en la semana", "máximo 0 (\"Pendiente de certificado\" cuenta)"],
              ["C3", "Faltas justificadas", "máximo 2 días hábiles (Vacaciones no cuenta)"],
              ["C4", "Cumplimiento de las HE comprometidas", "revisa 1 semana, tolerancia 10 min, día sin datos = incumplido"],
              ["P1", "Falta a un sábado comprometido", "penaliza 7 días desde el sábado (semana y sábado siguientes)"],
              ["P2", "Falta a un feriado comprometido", "penaliza 15 días corridos"],
              ["E3", "Permisos de salida", "máximo 2 en la semana evaluada"],
              ["E4", "No conformidades recientes", "0 NC en los últimos 30 días (RG-CA-02)"],
              ["E5", "Firma a tiempo", "límite: viernes 12:00"],
              ["E6", "Solo operarios", "excluye legajos desde 800 y categoría PASANTE"]
            ]
          },
          {
            titulo: "Decisiones, habilitación fija y modificaciones (registro)",
            texto: "Hojas en RRHH — Legajos, todas append-only (cada cambio agrega una fila, vale la última): <code>Autorizaciones_HE</code> — cada <b>Aprobado / Rechazado</b> manual de una semana, con estado evaluado, condiciones no cumplidas, días penalizados, motivo obligatorio y quién decidió (la decisión manual manda sobre la evaluación y levanta penalizaciones); <code>Habilitacion_HE</code> — <b>No habilitado para HE</b> fijo (todas las semanas, hasta que se active): no firma, no aparece en el total de firmas ni en la alarma del Tablero, y <code>compromisoDelDia_</code> devuelve siempre <code>autorizado: false</code>; <code>Compromiso_HE_Modificaciones</code> — cambios eventuales a un compromiso ya firmado durante la semana (antes / después por día, tipo \"Agrega HE\" o \"Quita / reduce HE\", motivo, quién y firma del operario si agrega horas). Los días que ya pasaron no se modifican y en días penalizados no se pueden agregar horas. La firma y la evaluación originales del viernes no se tocan; los valores nuevos se usan en todo el sistema (PDF de guardia, C4, penalizaciones)."
          },
          {
            titulo: "PDF para la guardia",
            texto: "Botón <code>🖨 PDF para guardia</code> del Compromiso HE: A4 horizontal (html2pdf, en el navegador), 13 operarios por hoja, con encabezado de semana y feriados. Por operario: estado de autorización (verde Autorizado, amarillo autorizado salvo días penalizados, rojo No autorizado / en revisión / sin compromiso firmado / no habilitado) y, por día, lo comprometido y autorizado con casilleros para que el guardia tilde ingreso o salida (\"☐ Entra 06:00\", \"☐ Sale 17:48\", sábado y feriado \"☐ Ingreso ☐ Salida\"; con beneficio, \"☐ Sale 15:48 (beneficio)\"), \"NO AUTORIZADO\" si se comprometió pero no está autorizado y \"—\" si no tiene HE. No incluye motivos ni datos personales."
          },
          {
            titulo: "FirmasLib — biblioteca de firmas",
            texto: "Proyecto de Apps Script independiente publicado como biblioteca (identificador <code>FirmasLib</code>, mismo patrón que AuthLib) para reutilizar la firma manuscrita en otros documentos. <code>guardarFirma({dataUrl, modulo, documento, legajo, nombre, usuario, dispositivo})</code> guarda la imagen PNG en Drive (carpeta \"Firmas — Sistema Mayo\", subcarpeta por módulo) y la registra en la planilla \"Registro de Firmas — Sistema Mayo\" con ID <code>FIR-…</code>, fecha y hora, huella SHA-256 y enlace. <code>htmlPadFirma()</code> entrega el pad de firma (dedo, lápiz o mouse) para incrustar en la página. Como <code>google.script.run</code> no llama funciones de bibliotecas, el guardado lo hace una función del proyecto que la usa. El proyecto consumidor necesita el permiso completo de Drive: en TIEMPOS se habilita ejecutando una vez <code>autorizarFirmasDrive()</code> (también crea las hojas del Compromiso HE)."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Ingresar la OT", texto: "Escribir el N° de OT y confirmar. Si tiene varias tareas pendientes, aparece una tabla para elegir cuál cargar." },
          { titulo: "Si ves el aviso \"Modo solo lectura\"", texto: "Podés buscar y ver datos, pero el botón Guardar está bloqueado — significa que tu nivel de acceso en Accesos no llega a \"edición\" para este módulo. Pedile a un administrador que lo revise." },
          { titulo: "Completar Modelo, Cód. Tarea, Cantidad y Operario", texto: "Se autocompletan si la OT existe en TAREAS. El Operario se elige de una lista (viene de RRHH — Legajos, solo activos)." },
          { titulo: "Cargar horarios", texto: "Fecha, hora y minutos de inicio y fin. Si la tarea tiene más de una etapa, marcar cuántas etapas totales tiene." },
          { titulo: "Marcar Parcial si no se termina hoy", texto: "El checkbox \"Guardar como PARCIAL\" deja la tarea abierta para continuar otro día, sin cerrar el bloque." },
          { titulo: "Guardar", texto: "Al cerrar la última etapa, el sistema calcula solo el tiempo total y lo compara contra el estándar — no hace falta hacer nada más, el semáforo de colores (verde/amarillo/rojo según desviación) se aplica automáticamente." },
          { titulo: "Si corregís algo a mano en la hoja TIEMPOS", texto: "Una corrección puntual (por ejemplo, un horario mal cargado) se recalcula sola apenas guardás el cambio — no hace falta hacer nada más. Solo si pegás muchas filas de golpe (más de 25), usá el menú \"Tiempos → Recalcular TODA la hoja\" desde la planilla." },
          { titulo: "Recalcular manualmente si hace falta", texto: "Desde el menú \"Tiempos\" de la hoja de cálculo: \"Recalcular solo la tarea de la celda seleccionada\" (parate en cualquier celda de esa tarea) o \"Recalcular TODA la hoja\" para un control general." },
          { titulo: "Cargar en vivo (Iniciar)", texto: "Pestaña EN VIVO → elegir el operario (buscador por legajo o apellido, o tocando una tarea de la lista \"en curso en planta\") → escribir la OT → elegir la tarea → \"Iniciar\". La hora la pone el sistema. Si el operario ya tenía otra tarea en curso, pregunta si la pausa para empezar esta." },
          { titulo: "Pausar o Finalizar", texto: "En la tarjeta de la tarea: cargar la parada (min) y observaciones si hace falta y tocar \"Pausar\" o \"Finalizar\". Si la tarea viene de un día anterior y hoy no se trabajó, usar \"Hoy no se trabajó: pausar en la última jornada\". Los horarios que el sistema supone (ingreso de un día siguiente, salida sin pausar) quedan provisorios hasta que se cargue el reloj." },
          { titulo: "Si terminó antes (horas extra sin pañol)", texto: "Marcar \"⏪ Terminó antes\", poner el día y la hora reales y después Pausar o Finalizar. El pañol puede hacerlo de lunes a viernes con hora entre 15:48 y 17:48; sábados y feriados el vivo lo carga el encargado de producción en el momento. Cualquier otra corrección se hace en Control de vivos." },
          { titulo: "Controlar y aprobar un vivo (Producción)", texto: "Pestaña verde \"Control de vivos\" → buscar por el Nº de vivo de la tarjeta, OT u operario (o elegir en Pendientes) → abrir la tarea → corregir inicio, fin, parada con su motivo y observaciones de cada jornada → \"Guardar y aprobar control\". Queda registrado quién cambió qué." },
          { titulo: "Cargar y firmar el compromiso de HE (viernes)", texto: "Desde la tarjeta \"✍ Compromiso HE\" del Tablero → abrir al operario → marcar sábado Sí / No y, por día, Entra 06:00 / Sale 16:48 / Sale 17:48 (o si trabaja el feriado) → \"✍ Firmar y confirmar\" → el operario firma en la pantalla. Los días penalizados vienen bloqueados en \"No\"." },
          { titulo: "Aprobar, rechazar o no habilitar (Producción / Gerencia / RRHH)", texto: "En la ficha del operario, tocar cada condición ✘ para ver por qué no se aprueba. Escribir el motivo y \"✔ Aprobar HE\" o \"✘ Rechazar\" (vale para esa semana) o \"🚫 No habilitar HE (fijo)\" (hasta que se vuelva a activar con \"✔ Activar HE\")." },
          { titulo: "Modificar un compromiso firmado durante la semana", texto: "\"✎ Modificar (caso eventual)\" → cambiar los días que correspondan (los que ya pasaron quedan bloqueados) → escribir el motivo → \"💾 Guardar modificación\". Si se agregan horas, el operario firma la modificación; si solo se quitan, alcanza con el motivo." },
          { titulo: "Imprimir el control para la guardia", texto: "\"🖨 PDF para guardia\" → se descarga la planilla horizontal con todos los operarios, lo autorizado por día y los casilleros para que el guardia tilde ingreso y salida." }
        ]
      }
    },

    // =================================================================
    // CALIDAD
    // =================================================================
    {
      id: "rg-ca-03",
      categoria: "Calidad",
      nombre: "RG-CA-03 · Conformidad de Productos",
      estado: "activo",
      resumen: "Control de calidad por operación, con trazabilidad por Nº de Serie y vínculo automático a NC.",
      tecnico: {
        intro: "Permiso AuthLib: <code>\"controles-calidad\"</code>. Vincula tres fuentes: TAREAS 2026 (qué controlar), Cubas (qué números de serie existen realmente) y RRHH — Legajos (quién controla).",
        bloques: [
          {
            titulo: "Flujo de datos",
            texto: "1) Se busca la OT en TAREAS 2026 (con el mismo \"caminado de bloque\" que Carga de Tiempos). 2) Para la tarea elegida, se toma OC + Modelo + el rango de Nº de Cuba de esa fila (heredado de la primera fila del bloque si la fila específica lo tiene vacío — todas las tareas de un bloque son sobre la misma pieza física). 3) Se consulta la hoja Cubas (columnas B=Orden/OC, C=Modelo, F=serie) filtrando por OC+Modelo, y se cruza contra el rango de Nº de Cuba para mostrar solo los números que pertenecen a esa tanda puntual."
          },
          {
            titulo: "Trazabilidad unitaria",
            texto: "Se genera <b>un registro por cada Nº de Serie</b> confirmado (no un registro por lote) — esto permite después cruzar Registro, NC y Control de Tiempos por número de serie individual."
          },
          {
            titulo: "Columnas de la hoja Registro",
            tabla: [
              ["A", "N° Control", "Autoincremental, formato C-NNNN"],
              ["B", "N° OT", ""],
              ["C", "Orden de Compra", ""],
              ["D", "Código de Operación", ""],
              ["E", "Descripción de Operación", ""],
              ["F", "Fecha de Control", ""],
              ["G", "Operario", ""],
              ["H", "N° Serie", "Clave de trazabilidad"],
              ["I", "OK / NOK", ""],
              ["J", "N° NC", "Se completa manualmente después de generar la NC (ver más abajo)"],
              ["K", "Observaciones", "Incluye el detalle de los parámetros NOK, generado automáticamente"],
              ["L", "Controló", "Personal de oficina (legajo 800–999) que hizo el control"],
              ["M", "Modelo", ""]
            ]
          },
          {
            titulo: "Pauta de control (hoja Parametros)",
            texto: "Agrupada por Cód. de Operación (columna A). Si una operación no tiene pauta cargada, el sistema no bloquea el control — muestra un aviso y deja elegir el dictamen (CONFORME/DEFECTO) manualmente."
          },
          {
            titulo: "Integración con NC — cómo funciona el vínculo",
            texto: "Cuando el dictamen es NOK, RG-CA-03 <b>no crea la NC directamente</b> — arma un <b>link de precarga</b> al formulario NUEVO de NC (no al de edición, que bloquea campos — ver el porqué en el bloque siguiente) con Modelo, Nº de Serie, OT, OC, Responsable y el Detalle del defecto ya cargados por parámetros de URL. Se abre en una pestaña nueva. El inspector completa ahí Inspector/Línea de Producto/Cód. Operación/Codificación (los datos que RG-CA-03 no puede saber) y guarda con el flujo normal de NC."
          },
          {
            titulo: "Por qué no hay creación automática por atrás",
            texto: "Se probó primero un <code>doPost</code> que creaba la NC directo desde RG-CA-03 sin abrir ninguna pantalla — pero eso generaba NC con Inspector/Línea de Producto/Codificación <b>vacíos para siempre</b>, porque el modo Edición de NC bloquea a propósito esos campos (está pensado solo para cargar causa/acción/disposición después, no para completar altas — ver el módulo NC). El diseño actual evita ese problema de raíz: como la creación pasa siempre por el formulario NUEVO (nunca por edición), todos los campos quedan editables en el momento, y no queda nada pendiente de forma estructural."
          },
          {
            titulo: "Cómo se cierra el círculo — los 3 pasos exactos",
            texto: "<b>Paso 1</b>: en RG-CA-03, al confirmar un registro NOK, aparece un botón \"Completar NC\" por cada pieza — lo abre en pestaña nueva, ya precargado. <b>Paso 2</b>: en esa pestaña de NC, el inspector completa lo que falta y aprieta Guardar — NC le devuelve el número de NC recién creado (por ejemplo, \"N° Asignado: 1476\"). <b>Paso 3</b>: el inspector vuelve a la pestaña de RG-CA-03 (sigue abierta, no hace falta recargar nada), y en el banner amarillo \"NC pendientes\" de esa misma pieza pega el número que le dio NC y aprieta \"Guardar N°\" — recién ahí la columna J de Registro queda completa y esa pieza sale del banner de pendientes. <b>Mientras no se hace el paso 3, el registro queda visible en el banner</b> — es la señal de que todavía falta cerrar ese círculo."
          },
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Buscar la OT", texto: "Escribir el N° de OT y apretar Buscar. Aparecen todas las tareas de esa OT (incluidas las que comparten bloque)." },
          { titulo: "Elegir la operación a controlar", texto: "Cada tarjeta muestra si ya tiene control registrado o no." },
          { titulo: "Confirmar Orden de Compra, Modelo y Operario", texto: "Vienen precargados. El Operario se puede cambiar si difirió del que aparece asignado." },
          { titulo: "Tildar los números de serie controlados", texto: "Aparece la lista real de series de esa tanda (desde Cubas). Si la pieza no tiene número identificado (fondos, herrajes), se puede anotar manualmente." },
          { titulo: "Completar la pauta de control", texto: "Marcar CONFORME o DEFECTO en cada parámetro. Si falta alguno, seguir; si no hay pauta cargada para esa operación, elegir el dictamen manualmente." },
          { titulo: "Elegir quién controló", texto: "Personal de oficina, buscando por legajo o apellido." },
          { titulo: "Confirmar registro", texto: "Si el dictamen es NOK, la pantalla de éxito muestra un botón \"Completar NC\" por cada pieza — se abre en una pestaña nueva, con Modelo/Serie/OT/OC/Responsable/Detalle ya cargados." },
          { titulo: "Completar y guardar la NC", texto: "En esa pestaña nueva, completar Inspector/Línea de Producto/Cód. Operación/Codificación y guardar — NC devuelve el número asignado (ej. \"N° Asignado: 1476\")." },
          { titulo: "Cerrar el círculo — pegar el N° de NC", texto: "Volver a la pestaña de RG-CA-03 y, en el banner amarillo \"NC pendientes\" (visible arriba de todo mientras haya algo sin vincular), pegar el número que dio NC en el campo de esa pieza y apretar \"Guardar N°\". Recién ahí la columna J de Registro queda completa. Si una pieza sigue apareciendo en ese banner, es la señal de que todavía falta este último paso." }
        ]
      }
    },

    // =================================================================
    // CALIDAD — CONTROL DE EXPEDICIÓN (módulo nuevo, 12/11/2026)
    // =================================================================
    {
      id: "control-expedicion",
      categoria: "Calidad",
      nombre: "Control de Expedición · Cuba, Tapa y Tanque",
      estado: "activo",
      resumen: "Control final antes del despacho, por parte (Cuba, Tapa, Tanque): avisa qué cubas ya terminaron su producción, gestiona los NOK con tarjeta amarilla u OT de reparación y muestra cuáles están listas para expedición.",
      tecnico: {
        intro: "Módulo que vive <b>dentro del proyecto de Apps Script de Cubas</b> (el mismo deployment de Órdenes, Despachos y el Dashboard), formado por <code>ControlExpedicion.gs</code> y <code>ControlExpedicionModal.html</code>. Se abre con <code>?v=control-expedicion</code>: el <code>doGet</code> de Cubas deriva esa vista a <code>controlExpedicionDoGet(e)</code>, igual que Pañol hace con <code>productoDoGet</code>. Permiso AuthLib: <code>\"control-expedicion\"</code> con dos niveles — <b>lectura</b> (ver cubas, retrabajos, historial y seguimiento, e imprimir tarjetas) y <b>edicion</b> (cargar controles y gestionar retrabajos); <code>admin</code> habilita todo. El permiso se valida <b>en el servidor en cada llamada</b>, no solo al abrir la pantalla. Trabaja sobre la planilla <b>Cubas</b> (<code>1cjV4eFwRRXwlCoMiQ-BhdB-RzMKZ3S-Ns4bQA71vuMQ</code>) leyéndola y escribiéndola por ID, y <b>lee</b> TAREAS 2026 (el tablero) sin escribir nada en ella. No modifica ninguna función existente de Cubas: solo agrega las suyas (todas con prefijo <code>ce</code> / <code>CE</code>, para no chocar con ninguna) y una ruta en el <code>doGet</code>. El archivo no define <code>doGet</code> porque un proyecto solo puede tener uno.",
        bloques: [
          {
            titulo: "Qué es el control de expedición",
            texto: "Es la última revisión de una cuba antes de despacharla. Se hace <b>por parte</b> — <b>Cuba</b>, <b>Tapa</b> y <b>Tanque</b> — y cada parte se controla <b>punto por punto</b> con la lista de la pestaña <b>Control de expedicion</b> (hoy 21 puntos de Cuba agrupados por sector — Fondo, Panel, Brida, Sellado y Prueba —, 13 de Tapa y 15 de Tanque). Esa división en partes es la que permite el despacho parcial: se puede mandar la Cuba y el Tanque ya controlados y dejar la Tapa para después."
          },
          {
            titulo: "El circuito completo",
            texto: "<b>1) En producción</b>: la parte todavía no terminó sus tareas en el tablero. <b>2) Para controlar</b>: terminó (ver el bloque siguiente) y aparece sola en el listado \"Cubas para controlar ahora\". <b>3) Control</b>: se responden los puntos. Si todo da OK, la parte queda OK. <b>4) Si hay un NOK</b>: se decide si alcanza una <b>tarjeta amarilla</b> (retrabajo rápido) o si hace falta una <b>OT de reparación</b> (intervención larga). <b>5) Resolución o recontrol</b>: cuando se corrigió, se toca <b>✔ Resuelta: dar OK</b> en el retrabajo y se confirman solo los puntos que fallaron (la parte pasa a OK y el retrabajo se cierra como resuelto); o se vuelve a controlar la parte completa y, si da OK, se cierran solas la tarjeta o la alerta. <b>6) Lista para expedición</b>: la cuba tiene sus tres partes OK o N/A."
          },
          {
            titulo: "Cómo se calcula el resultado de una parte",
            texto: "Cada punto se responde <b>OK</b>, <b>NOK</b> o <b>N/A</b> (no aplica a esa cuba). Resultado de la parte: <b>NOK</b> si al menos un punto está NOK; <b>OK</b> si no hay ningún NOK y hay al menos un OK. Si todos los puntos quedan en N/A el servidor lo rechaza: para una parte que la cuba no lleva existe el botón <b>Esta parte no aplica</b>, que guarda la parte como <b>N/A</b> sin puntos. El resultado <b>lo calcula el servidor</b> a partir de los puntos que llegan; no se confía en el que calcula la pantalla. Antes de guardar, el servidor exige que estén respondidos <b>todos</b> los puntos de la parte."
          },
          {
            titulo: "Cuándo una parte está \"para controlar\" (lectura del tablero)",
            texto: "Se lee <b>TAREAS 2026</b> (solo lectura, una vez por consulta, con caché de 2 minutos). Una parte está <b>lista para controlar</b> cuando <b>todas</b> las tareas finales de esa parte que existan para esa serie están completadas (Completado = X). Las tareas finales se definen en la pestaña <b>Control_Expedicion_Config</b>, que se crea sola con columnas <i>PARTE | TAREAS FINALES (códigos separados por coma) | NOTA</i>: <b>Cuba = 5901</b> (Prueba de hermeticidad y terminación, la indicó Producción); <b>Tapa = 5565</b> y <b>Tanque = 5591</b> son una <b>propuesta a confirmar</b>, porque las últimas tareas de tapa y tanque (5570 y 5601) no tienen número de serie cargado en TAREAS 2026 en muchas filas. Se pueden poner varias tareas por parte y cambiar el valor sin tocar código (se relee a los 5 minutos o con Actualizar datos); una celda vacía vuelve al valor propuesto y avisa. Estados que calcula por parte: <b>LISTA</b> (todas terminadas), <b>PARCIAL</b> (alguna terminada o con carga parcial \"P\"), <b>PROD</b> (en producción), <b>SIN</b> (la serie no tiene ninguna de las tareas de referencia) y, solo para el Tanque, <b>NOLLEVA</b>."
          },
          {
            titulo: "El Tanque y el \"no lleva\"",
            texto: "Si en el tablero no hay tarea <b>5905</b> (Control de tanque) ni ninguna tarea de tanque (5185, 5195, 5580, 5591, 5601) para esa serie, la cuba <b>no lleva tanque</b>: el Tanque se muestra como <b>N/A · no lleva</b> y cuenta como N/A para decidir si la cuba está lista para expedición, sin que nadie tenga que marcarlo. Hoy son unas 120 de las 213 cubas pendientes."
          },
          {
            titulo: "Cómo se lee el \"Nº de Cuba\" del tablero",
            texto: "TAREAS 2026 guarda las series como rangos y listas: \"113013\", \"112998 A 113007\", \"113013 A 113014 Y 113045\", listas con comas. El módulo los convierte en intervalos. Un rango de más de 600 series (típico error de tipeo, como \"111860 A 1118612\") <b>no</b> se toma como rango: se leen los dos números sueltos para que no abarque media planilla. Un lote completo se considera terminado cuando su fila está en X."
          },
          {
            titulo: "Qué hacer con un NOK: tarjeta amarilla u OT de reparación",
            texto: "Ante una parte NOK se evalúa primero si alcanza una <b>intervención rápida</b>: la <b>tarjeta amarilla de retrabajo</b> indica el problema (se carga solo con los puntos NOK), la intervención a realizar y, opcionalmente, quién la hace. Se puede <b>imprimir en PDF</b> (A5 horizontal, con recuadros para firmar el retrabajo y anotar el recontrol). Si hace falta una intervención larga, se genera una <b>alerta de OT de reparación</b> con el número de cuba, la parte, el problema y el <b>operario designado</b> (obligatorio). <b>El módulo no crea la OT</b>: la OT se sigue creando en el tablero; después se anota acá su número y el módulo lo <b>verifica contra TAREAS 2026</b>: la OT tiene que existir, ser de la tarea <b>5320</b> (reparación) e incluir esa serie en \"Nº de Cuba\"; si no, se rechaza con el motivo. Solo se abre un retrabajo sobre una parte que está NOK, y hay <b>uno abierto por parte</b>."
          },
          {
            titulo: "Estados de un retrabajo y qué acciones tiene",
            texto: "<b>ABIERTA</b> (tarjeta amarilla en curso), <b>OT A GENERAR</b> (falta crear la OT), <b>OT CREADA</b> (OT registrada y verificada) — los tres son \"abiertos\" —, y <b>CERRADA</b> o <b>ESCALADA A OT</b> (cerrados). Acciones: <b>Cerrar</b> (exige el motivo), <b>Registrar OT</b>, <b>Pasar a OT de reparación</b> (la tarjeta queda \"escalada\" y nace la alerta, con operario obligatorio) y <b>Designar / cambiar operario</b>. Un <b>recontrol OK</b> o marcar la parte como <b>no aplica</b> cierra solo lo que estaba abierto en esa parte (queda la nota \"Recontrol OK\" con el ID del control). Un recontrol que <b>sigue NOK</b> no cierra nada."
          },
          {
            titulo: "Hoja Control_Expedicion_Retrabajo",
            texto: "Se crea sola la primera vez que se abre una tarjeta o alerta. Nunca se borra nada: lo cerrado queda con fecha, quién y nota. <b>Resolución (13/11 b)</b>: la acción RESOLVER de <code>ceActualizarRetrabajo</code> (<code>ceResolverRetrabajo_</code>) exige que la parte siga NOK, que se confirmen <b>todos</b> los puntos NOK del último control (<code>puntos</code>), quién verificó (<code>controlo</code>, de TIEMPOS › OPERARIOS) y la resolución (<code>nota</code>); una OT de reparación solo con estado OT CREADA. Escribe el control con el mismo <code>ceRegistrarControl_</code> que la carga normal (historial primero, después Cubas), con TIPO \"RESOLUCION TARJETA AMARILLA\" / \"RESOLUCION OT …\", PUNTOS CONTROLADOS = los puntos verificados, y en DETALLE (JSON) <code>resuelve</code>, <code>verificados</code> y <code>controlBase</code>. El retrabajo queda CERRADA con NOTA CIERRE \"RESUELTA: …\" (su ID CONTROL sigue siendo el control NOK que lo originó).",
            tabla: [
              [
                "A",
                "ID",
                "RT-aaaammddhhmmss-nnn"
              ],
              [
                "B",
                "FECHA",
                ""
              ],
              [
                "C",
                "HORA",
                "Texto hh:mm"
              ],
              [
                "D",
                "USUARIO",
                "Mail de quien la abrió"
              ],
              [
                "E",
                "SERIE",
                ""
              ],
              [
                "F",
                "MODELO",
                ""
              ],
              [
                "G",
                "ORDEN",
                ""
              ],
              [
                "H",
                "CLIENTE",
                ""
              ],
              [
                "I",
                "PARTE",
                "CUBA, TAPA o TANQUE"
              ],
              [
                "J",
                "TIPO",
                "TARJETA AMARILLA u OT REPARACION"
              ],
              [
                "K",
                "PROBLEMA",
                ""
              ],
              [
                "L",
                "INTERVENCION",
                ""
              ],
              [
                "M",
                "RESPONSABLE",
                "\"legajo - Apellido, Nombre\""
              ],
              [
                "N",
                "OT",
                "Número de OT de reparación (OT59574), ya verificado"
              ],
              [
                "O",
                "ESTADO",
                "ABIERTA / OT A GENERAR / OT CREADA / CERRADA / ESCALADA A OT"
              ],
              [
                "P",
                "ID CONTROL",
                "Control que dio el NOK"
              ],
              [
                "Q",
                "FECHA CIERRE",
                ""
              ],
              [
                "R",
                "CERRADO POR",
                ""
              ],
              [
                "S",
                "NOTA CIERRE",
                ""
              ]
            ]
          },
          {
            titulo: "Columnas de la pestaña Cubas que escribe el módulo",
            tabla: [
              [
                "AD",
                "Cuba Ok",
                "Estado actual de la Cuba: OK, NOK o N/A. Vacío = pendiente de control"
              ],
              [
                "AE",
                "operador Cuba",
                "Quien controló: \"legajo - Apellido, Nombre\""
              ],
              [
                "AF",
                "fecha",
                "Fecha del último control de la Cuba"
              ],
              [
                "AG",
                "Tapa Ok",
                "Ídem para la Tapa"
              ],
              [
                "AH",
                "Operador Tapa",
                ""
              ],
              [
                "AI",
                "Fecha",
                ""
              ],
              [
                "AJ",
                "Tanque Ok",
                "Ídem para el Tanque"
              ],
              [
                "AK",
                "Operdor Tanque",
                "El encabezado tiene un error de tipeo; el módulo lo acepta así y también \"Operador Tanque\""
              ],
              [
                "AL",
                "Fecha",
                ""
              ],
              [
                "AM",
                "NOK",
                "Resumen de los puntos NOK abiertos, por ejemplo \"TAPA: POROS [poro de 3 mm] || TANQUE: …\". Vacío si no hay ninguno. Máximo 400 caracteres"
              ],
              [
                "AN",
                "OT",
                "El módulo no la toca"
              ]
            ]
          },
          {
            titulo: "Por qué las columnas se ubican así (y qué pasa si se cambia un encabezado)",
            texto: "En la pestaña Cubas los encabezados \"fecha\", \"Fecha\" y \"Fecha\" (columnas AF, AI y AL) están <b>repetidos</b>, así que no se pueden buscar por nombre. El módulo se ancla en los encabezados <b>únicos</b> <code>Cuba Ok</code>, <code>Tapa Ok</code> y <code>Tanque Ok</code> y verifica que las dos columnas siguientes se llamen \"operador …\" y \"Fecha\". Si alguien cambia o mueve esos encabezados, el módulo <b>no escribe nada</b> y muestra un error que dice qué columna revisar (por ejemplo: <i>después de \"TAPA OK\" (columna AG) tienen que venir \"OPERADOR TAPA\" y \"Fecha\"</i>). Lo mismo vale para las pestañas Control_Expedicion_Registro y Control_Expedicion_Retrabajo: si se cambia un encabezado, avisa la columna. El resto de las columnas de Cubas (Serie, Modelo, Orden, Cliente, Despacho, Estado de Despacho, NOK) se buscan por nombre. Las posiciones se guardan 6 horas en caché; <b>Actualizar datos</b> las vuelve a leer."
          },
          {
            titulo: "Hoja Control_Expedicion_Registro (el historial de controles)",
            texto: "Se crea sola la primera vez que se guarda un control. Tiene <b>una fila por cada control guardado</b> y nunca se borra: un recontrol agrega una fila nueva. El estado actual de cada parte es el <b>último</b> control de esa parte.",
            tabla: [
              [
                "A",
                "ID",
                "CE-aaaammddhhmmss-nnn"
              ],
              [
                "B",
                "FECHA",
                "Fecha del control"
              ],
              [
                "C",
                "HORA",
                "Texto hh:mm (se guarda como texto para que la planilla no lo convierta)"
              ],
              [
                "D",
                "USUARIO",
                "Mail de quien tenía abierta la sesión"
              ],
              [
                "E",
                "SERIE",
                "Número, igual que en Cubas"
              ],
              [
                "F",
                "MODELO",
                ""
              ],
              [
                "G",
                "ORDEN",
                ""
              ],
              [
                "H",
                "CLIENTE",
                ""
              ],
              [
                "I",
                "PARTE",
                "CUBA, TAPA o TANQUE"
              ],
              [
                "J",
                "RESULTADO",
                "OK, NOK o NA"
              ],
              [
                "K",
                "TIPO",
                "CONTROL (primero), RECONTROL (la parte ya tenía un control) o NO APLICA"
              ],
              [
                "L",
                "CONTROLO",
                "\"legajo - Apellido, Nombre\""
              ],
              [
                "M",
                "PUNTOS CONTROLADOS",
                "Puntos OK + NOK (los N/A no cuentan)"
              ],
              [
                "N",
                "PUNTOS NOK",
                "Texto legible: \"SECTOR › PUNTO [nota] | …\""
              ],
              [
                "O",
                "CANTIDAD NOK",
                ""
              ],
              [
                "P",
                "OBSERVACION",
                "Hasta 500 caracteres"
              ],
              [
                "Q",
                "DETALLE (JSON)",
                "Puntos NOK con su clave y nota, claves de los N/A y cantidad de OK. De acá salen \"NOK en el control anterior\" y el Pareto"
              ]
            ]
          },
          {
            titulo: "La lista de puntos (pestaña Control de expedicion)",
            texto: "La pestaña <b>no tiene encabezado</b>: columna A = parte (CUBA / TAPA / TANQUE), columna B = sector (solo se usa en CUBA) y columna C = punto de control. Si algún día se le agrega una fila de encabezado, el módulo la detecta sola. Se pueden agregar, quitar o renombrar puntos directamente en la hoja; el módulo los vuelve a leer a los 5 minutos o apenas se aprieta <b>Actualizar datos</b>. Las filas con una parte que no es CUBA, TAPA ni TANQUE se ignoran y la pantalla lo avisa. Un punto repetido dentro de la misma parte y sector (hoy <i>TANQUE › PORTAPRECINTO</i>, que figura dos veces) recibe internamente \"#2\" para no confundirse con el primero. <b>Cuidado:</b> si se renombra un punto, los controles viejos conservan el nombre que tenía cuando se hicieron."
          },
          {
            titulo: "Código del punto y \"cómo controlar\" (20/11, versión 2026-11-20 a)",
            texto: "La pestaña ahora tiene encabezado: <b>PARTE | DONDE | DETALLE | CODIGO | CONTROL</b>. <b>CODIGO</b> (columna D) es el código del punto, que lo vincula con las No Conformidades; <b>CONTROL</b> (columna E) explica cómo controlarlo (CÓMO / ✔ BIEN / ✖ MAL). <code>ceChecklist_</code> los busca por encabezado (si no están, D y E) y los agrega a cada punto (<code>c</code> y <code>d</code>); la clave del punto sigue siendo parte | donde | detalle, así el historial no se corta (caché <code>ce_chk_v2</code>, 5 min). " +
                   "Cada NOK guarda su código en el DETALLE (JSON) del registro y en el texto de PUNTOS NOK (ej. \"13125 BRIDA › AUSENCIA DE PERFORACIÓN [falta 1]\"), en el problema propuesto de la tarjeta amarilla y en el Pareto, para poder cruzarlo con las NC. " +
                   "En pantalla el código queda siempre a la vista (chico, al lado del punto) y el \"cómo controlar\" NO queda fijo, para no llenar la lista de texto: se abre tocando <b>ⓘ</b> (en la PC también al pasar el mouse), se abre solo al marcar NOK (para ver qué está mal y anotarlo) y se pueden abrir todos con \"Ver cómo controlar todos los puntos\" (útil para capacitar)."
          },
          {
            titulo: "Situación de cada parte y de cada cuba",
            texto: "Cada parte se muestra con un estado y siempre con texto: <b>OK</b>, <b>N/A</b>, <b>N/A · no lleva</b> (tanque), <b>a controlar</b>, <b>en producción</b>, <b>sin tarea en el tablero</b>, <b>pendiente</b> (no hay dato del tablero), <b>NOK · definir</b> (falla sin decidir qué hacer), <b>tarjeta amarilla</b>, <b>OT a generar</b>, <b>OT en curso</b>. Cada cuba tiene una situación: <b>Para controlar</b> (alguna parte lista), <b>En retrabajo / reparación</b> (alguna parte con NOK), <b>Lista para expedición</b> (las tres partes OK o N/A) y <b>En producción</b> (ninguna de las anteriores). Las dos primeras no son excluyentes: una cuba con la Tapa en retrabajo y el Tanque para controlar figura en las dos."
          },
          {
            titulo: "Qué cubas aparecen en el seguimiento",
            texto: "Las que tienen <b>Despacho = 0</b> en la pestaña Cubas (hoy unas 213, todas en las últimas filas de la hoja). El módulo lee la columna Despacho y solo los bloques de filas pendientes, nunca la hoja entera (tiene unas 38.000 filas). Un <b>despacho parcial</b> deja Despacho en 0 y marca \"Parcial\" en Estado de Despacho, así que lo que falta salir sigue apareciendo. Las filas con Despacho vacío son registros viejos incompletos y no se listan. El listado se guarda 90 segundos en caché y se borra solo al guardar un control. No se pueden cargar controles ni abrir retrabajos de una cuba con Despacho = 1."
          },
          {
            titulo: "Quién puede figurar como \"Controló\" y como responsable",
            texto: "Sale de <b>TIEMPOS › OPERARIOS</b> (la fuente única de personal; no hay ninguna otra), solo los de estado ACTIVO y con el mismo criterio que RG-CA-03: <b>planta</b> (legajo menor de 800) y <b>personal de oficina</b> (legajo 800 a 999). Los legajos de 1000 o más son registros técnicos (\"Cliente\", \"Proveedor\", \"DESAFECTADO\") y no aparecen. Si un legajo está repetido en la hoja (hoy el 6) se muestra una sola vez. Se guarda con el formato canónico \"legajo - Apellido, Nombre\" y el servidor vuelve a validar que ese legajo esté en la lista. El módulo recuerda, por usuario, el último que se eligió. <b>Importante:</b> las columnas \"operador Cuba / Tapa / Tanque\" de Cubas guardan <b>quién controló</b> (no quién fabricó la parte)."
          },
          {
            titulo: "Series repetidas en la planilla",
            texto: "Hay unas 49 series que figuran en dos filas de Cubas (todas ya despachadas, por ejemplo la 48). Al buscar una serie repetida el módulo muestra las filas para elegir (con modelo, cliente, orden y si está despachada); si una sola de las filas está pendiente, elige esa. Al guardar, el servidor <b>vuelve a verificar</b> que la fila que le llega siga siendo esa serie antes de escribir; si no lo es, la busca de nuevo."
          },
          {
            titulo: "Escritura segura",
            texto: "Se guarda con un bloqueo del script (si otro control se está registrando espera hasta 25 segundos y avisa). Orden de escritura: <b>primero el historial</b> (Control_Expedicion_Registro) y <b>después la planilla Cubas</b>. Si la segunda parte fallara, el control queda registrado y el mensaje de error lo dice (con el ID); al volver a guardar el control la planilla se corrige. Nunca se devuelve un Date al navegador: todas las fechas viajan como texto. <b>TAREAS 2026 es solo lectura</b>: el módulo nunca escribe en el tablero. Si el tablero no se puede leer, el módulo sigue funcionando (se puede controlar a mano) y lo avisa. Cachés: acceso 5 min, lista de puntos 5 min, regla de tareas finales 5 min, personal 10 min, tablero 2 min, posiciones de columnas 6 h, cubas pendientes 90 s."
          },
          {
            titulo: "Puntos que más fallan (Pareto)",
            texto: "En la pestaña Seguimiento se cuenta, sobre los controles de los últimos 90 días (se leen como mucho las últimas 4.000 filas del historial), cuántas veces falló cada punto, con el formato PARTE › SECTOR › PUNTO. Los \"no aplica\" no cuentan como control. Sirve para ver dónde se repiten los problemas (por ejemplo, poros en tapa) y actuar en el proceso."
          },
          {
            titulo: "Instalación (una sola vez)",
            texto: "<b>1)</b> En el proyecto de Apps Script de <b>Cubas</b> (el mismo de Órdenes, Despachos y el Dashboard), crear el archivo <code>ControlExpedicion</code> (Secuencia de comandos) y el archivo HTML <code>ControlExpedicionModal</code> (sin .html) y pegar el contenido de cada uno. <b>2)</b> En el <code>doGet</code> de Cubas (Codigo.gs) agregar, <b>justo después del GATE DE SEGURIDAD</b> y antes del enrutamiento, <code>if (vista === \"control-expedicion\") { return controlExpedicionDoGet(e); }</code>. Así la vista ya pasa por la validación de sesión y del permiso <code>control-expedicion</code> antes de llegar al módulo (mismo patrón que Pañol usa con productoDoGet). Las demás vistas (kpis, calidad-kpis, rendimiento-hub, órdenes, materiales, despachos, tablero, costos…) no cambian. <b>3)</b> Verificar que la librería <b>AuthLib</b> esté con el identificador <code>AuthLib</code> y que la zona horaria del proyecto sea <b>America/Argentina/Cordoba</b>. La cuenta propietaria tiene que poder leer las planillas Cubas, TIEMPOS y TAREAS 2026; autorizar los permisos de Google Sheets cuando los pida. <b>4)</b> Generar una <b>nueva versión</b> del deployment existente (Implementar › Administrar implementaciones › editar › Nueva versión) para que la URL no cambie. <b>5)</b> En Control_de_Accesos, hoja <code>Modulos</code>, agregar la fila <code>control-expedicion | Control de Expedición | Calidad | Activo</code> y, en <code>Accesos</code>, dar acceso a cada usuario con nivel lectura o edicion. <b>6)</b> En el Hub, el botón (columna Calidad y Aseguramiento, debajo de Controles de Calidad) lleva <code>data-modulo=\"control-expedicion\"</code> y <code>data-usa-v=\"true\"</code> y abre la URL del deployment de Cubas con <code>?v=control-expedicion&amp;token=…</code>. Las pestañas Control_Expedicion_Registro, Control_Expedicion_Retrabajo y Control_Expedicion_Config se crean solas. Cada cambio de código requiere una <b>nueva versión</b> del deployment."
          },
          {
            titulo: "Lo que todavía no hace",
            texto: "<b>1)</b> No bloquea ni avisa en el módulo de <b>Despachos</b> cuando se intenta despachar una cuba sin control OK (requiere tocar Despachos). <b>2)</b> Un NOK no genera una NC en RG-CA-02 (RG-CA-03 sí lo hace con su link de precarga). <b>3)</b> No crea la OT de reparación: solo deja la alerta y verifica el número que se anota después. <b>4)</b> Las tareas finales de Tapa (5565) y Tanque (5591) son una propuesta a confirmar. <b>5)</b> La columna OT del final de Cubas (AN) no se usa. <b>6)</b> No hay edición ni borrado de controles: un error se corrige con un recontrol."
          }
        ]
      },
      operativo: {
        pasos: [
          {
            titulo: "Entrar",
            texto: "Abrir <b>Control de Expedición</b> desde el Tablero. Con nivel <b>edición</b> se cargan controles y se gestionan retrabajos; con nivel <b>lectura</b> solo se ve (arriba aparece un aviso) y se pueden imprimir tarjetas."
          },
          {
            titulo: "Ver qué cubas están para controlar",
            texto: "En \"Cargar control\", debajo del buscador, está <b>Cubas para controlar ahora</b>: las cubas que ya terminaron su producción en el tablero, con las partes que se pueden controlar. La insignia azul de la pestaña muestra cuántas son. Se toca una y se abre. Al pie dice cuál es la regla (qué tarea final marca cada parte)."
          },
          {
            titulo: "O buscar una cuba por número de serie",
            texto: "Escribir el <b>número de serie entero</b> y apretar Enter (o el botón Buscar), o buscar en la lista por modelo, cliente u orden. Si el número que escribís no es el de una cuba de la lista, igual se busca esa serie exacta. Si la serie está en más de una fila de la planilla, aparecen botones para elegir la correcta."
          },
          {
            titulo: "Mirar el estado de la cuba",
            texto: "Arriba se ve la serie, el modelo, el cliente y la orden, y tres tarjetas: <b>Cuba</b>, <b>Tapa</b> y <b>Tanque</b>, cada una con su estado y una frase que explica por qué (por ejemplo \"Terminó su producción en el tablero (tarea 5901): lista para controlar\" o \"no lleva tanque\"). Debajo, carteles de color avisan lo que hay que hacer."
          },
          {
            titulo: "Elegir la parte",
            texto: "Se abre sola la primera parte que está para controlar; también se puede tocar cualquier tarjeta, aunque todavía no haya terminado su producción (si ya tenía control, es un <b>recontrol</b>)."
          },
          {
            titulo: "Responder los puntos",
            texto: "Cada punto tiene tres botones: <b>OK</b>, <b>NOK</b> o <b>N/A</b> (no aplica a esta cuba). Si casi todo está bien, tocá <b>✔ Todo OK</b> y después marcá solo las excepciones. Al marcar NOK aparece un campo para anotar qué se vio (ubicación, medida, tamaño…); es opcional pero ayuda a quien tiene que corregir. Tocar de nuevo el botón elegido lo deja sin responder. Debajo de la barra de progreso se ve cuántos puntos faltan; un cartel de color muestra siempre cuál sería el resultado de la parte."
          },
          {
            titulo: "Si la cuba no lleva esa parte",
            texto: "Tocar <b>Esta parte no aplica</b> y confirmar. La parte queda como N/A con tu nombre y la fecha. El Tanque de una cuba sin tareas de tanque en el tablero ya figura solo como N/A y no hace falta marcarlo."
          },
          {
            titulo: "Elegir quién controló y guardar",
            texto: "Buscar por legajo, apellido o nombre; a la derecha se indica si es de <b>Planta</b> o de <b>Oficina</b>. Se recuerda para la próxima vez. <b>Guardar control</b> registra el control y actualiza la planilla Cubas, y pasa solo a la siguiente parte que esté para controlar. Si algo falla, el control queda como estaba en la pantalla y se puede volver a intentar."
          },
          {
            titulo: "Si hay un NOK: ¿tarjeta amarilla u OT de reparación?",
            texto: "Al guardar una parte NOK aparece <b>¿qué hacemos?</b>, con el problema ya cargado a partir de los puntos que fallaron. <b>Tarjeta amarilla</b>: para una intervención rápida; hay que escribir la intervención y, si se quiere, quién la hace. <b>OT de reparación</b>: para una intervención larga; hay que designar al operario y queda una alerta para generar la OT. También se puede tocar <b>Decidir después</b>: la parte queda como \"NOK · definir\" y aparece el botón <b>Definir qué hacer con la NOK</b>, además de la insignia roja en Seguimiento."
          },
          {
            titulo: "Imprimir la tarjeta amarilla",
            texto: "En \"Retrabajos de esta cuba\", botón <b>🖨 Imprimir tarjeta</b>: baja un PDF A5 con los datos de la cuba, el problema, la intervención, quién la hace y los recuadros para firmar el retrabajo y anotar el recontrol. Se deja con la cuba."
          },
          {
            titulo: "Cuando hace falta una OT de reparación",
            texto: "La alerta aparece en Seguimiento, en <b>OT de reparación a generar</b>, con la cuba, la parte, el problema y el operario designado. Quien corresponda <b>crea la OT en el tablero</b> y después anota acá el número (por ejemplo OT59574) y aprieta <b>Registrar OT</b> (se puede hacer desde Seguimiento o desde la ficha de la cuba). El módulo verifica en TAREAS 2026 que sea una OT de reparación (tarea 5320) de esa serie; si no, explica por qué la rechaza. Una vez registrada, la parte figura \"OT en curso\"."
          },
          {
            titulo: "Cambiar el operario, pasar a OT o cerrar",
            texto: "En cada retrabajo abierto: <b>Designar / cambiar operario</b>; <b>Pasar a OT de reparación</b> (la tarjeta queda \"escalada a OT\" y nace la alerta, con operario obligatorio); <b>Cerrar</b> (hay que escribir el motivo; normalmente no hace falta porque se cierra solo con el recontrol)."
          },
          {
            titulo: "Ver cómo se controla un punto",
            texto: "Al lado de cada punto está su código (por ejemplo 13125) y el botón <b>ⓘ</b>: tocalo para ver cómo controlarlo, qué está bien (✔) y qué está mal (✖); se vuelve a cerrar tocándolo de nuevo. Al marcar un punto como NOK se abre solo. Para ver todos juntos, tildá \"Ver cómo controlar todos los puntos\"."
          },
          {
            titulo: "Recontrol",
            texto: "Una vez corregida la falla, tocar la tarjeta de la parte NOK: el título dice <b>Recontrol</b> y los puntos que fallaron la vez anterior aparecen marcados con \"NOK en el control anterior\" y su nota. Se responde todo de nuevo. Si da <b>OK</b>, la parte pasa a OK y <b>se cierran solas</b> la tarjeta o la alerta de OT abiertas de esa parte (el aviso lo dice). Si sigue NOK, no se cierra nada y hay que volver a decidir."
          },
          {
            titulo: "Resolver la tarjeta amarilla o la OT: la parte pasa a OK (sin recontrolar todo)",
            texto: "Desde la versión 2026-11-13 b, cuando el retrabajo está hecho, en \"Retrabajos de esta cuba\" tocar <b>✔ Resuelta: dar OK</b> (en la tarjeta amarilla, o en la OT de reparación cuando ya tiene su número registrado). Aparecen <b>solo los puntos que fallaron</b>: marcar cada uno como \"quedó bien\" (o \"Marcar todos\"), elegir <b>quién verificó</b> y escribir la <b>resolución</b> (qué se hizo; para la tarjeta viene propuesta la intervención). Al confirmar: la parte pasa a <b>OK</b> en la planilla Cubas con quién verificó y la fecha, se limpia su NOK, el retrabajo queda <b>CERRADA</b> con la nota \"RESUELTA: …\" y en el historial queda un control \"RESOLUCION TARJETA AMARILLA\" (o \"RESOLUCION OT …\") con resultado OK. Si las otras partes están OK o N/A, la cuba queda <b>lista para expedición</b>. Si algún punto sigue mal no se resuelve: pasar la tarjeta a OT de reparación o hacer el recontrol completo (que sigue disponible tocando la parte)."
          },
          {
            titulo: "Cuba lista para expedición",
            texto: "Cuando Cuba, Tapa y Tanque están OK o N/A aparece el cartel verde \"lista para expedición\". Una cuba con una parte NOK <b>no</b> está lista aunque las otras estén bien."
          },
          {
            titulo: "Pestaña Seguimiento",
            texto: "Muestra las cubas pendientes de despacho con el estado de sus tres partes y cinco indicadores: <b>para controlar</b>, <b>en retrabajo / reparación</b>, <b>OT de reparación a generar</b>, <b>listas para expedición</b> y <b>en producción</b>. En la pestaña aparece una insignia roja con la cantidad de cubas en retrabajo. Se filtra por situación, orden, modelo o texto libre, y la lista pone primero las que hay que controlar, después las de retrabajo y después las listas. Tocar una fila lleva a \"Cargar control\" con esa cuba abierta. Más abajo están las alertas de OT a generar, las tarjetas amarillas y OT en curso, y el <b>Pareto</b>: los puntos que más fallan en los últimos 90 días."
          },
          {
            titulo: "Actualizar datos y diagnóstico",
            texto: "<b>↻ Actualizar datos</b> vuelve a leer la lista de puntos, el personal, las columnas y el tablero (útil si se editó la hoja \"Control de expedicion\" o la regla de Control_Expedicion_Config, o si producción acaba de terminar algo). <b>🔧 Diagnóstico de la instalación</b> (al pie) muestra en qué columnas de Cubas escribe el módulo, cuántos controles y retrabajos hay, cuántas filas lee del tablero y la regla vigente."
          },
          {
            titulo: "Mensajes que pueden aparecer",
            texto: "<i>\"Faltan responder N punto(s)\"</i>: hay puntos sin OK/NOK/N/A. <i>\"La cuba … figura despachada\"</i>: no se cargan controles a cubas ya despachadas. <i>\"No encuentro la OT … en TAREAS 2026\"</i> / <i>\"es de la tarea …, no de reparación\"</i> / <i>\"no incluye la serie …\"</i>: primero hay que crear bien la OT de reparación en el tablero. <i>\"No se pudo leer el tablero\"</i>: el módulo funciona igual pero no avisa qué cubas están para controlar. <i>\"Otro control se está registrando\"</i>: reintentar en unos segundos. <i>\"Cubas: después de … tienen que venir …\"</i>: alguien cambió un encabezado de la planilla; avisar a administración. <i>\"No tiene el permiso\"</i>: pedir el acceso al módulo."
          }
        ]
      }
    },

    {
      id: "rg-ca-02-nc",
      categoria: "Calidad",
      nombre: "RG-CA-02 · No Conformidades (NC)",
      estado: "activo",
      resumen: "Apertura, análisis de gravedad y sanciones por No Conformidad técnica.",
      tecnico: {
        intro: "Permiso AuthLib: <code>\"nc\"</code>. Base: hoja Indice_Maestro (histórico completo) + Matriz_NC (códigos de falla) + Operaciones (catálogo Cod. de Operación).",
        bloques: [
          {
            titulo: "Estructura de Indice_Maestro (bloques de columnas)",
            tabla: [
              ["A", "NC N°", "Autoincremental, calculado atómicamente con LockService al guardar"],
              ["B", "Fecha del desvío", ""],
              ["C", "Operario (Responsable NC)", "Legajo, o \"legajo - Apellido, Nombre\""],
              ["D", "Inspector", "Área: Calidad / Control de Expedición / Producción / Mantenimiento / ODP Rosario"],
              ["E–J", "Producto, Modelo, N° Serie, N° OT, Cod. Operación, Orden de Compra", ""],
              ["K–P", "COD 1/2/3 + sus etiquetas", "Codificación jerárquica (Dónde → Tipo de NC → Detalle), sacada de Matriz_NC"],
              ["Q", "Descripción Detallada", ""],
              ["R", "Disposición", "Retrabajo / Concesión / Descarte / Devolución a proveedor / Retrabajo de Cliente"],
              ["S", "Acción Correctiva", "Combina Causa + Acción en un solo campo: <code>CAUSA: ... | ACCIÓN: ...</code>"],
              ["T", "Coordinó y Aprobó", ""],
              ["U/V", "Nº de Ficha / Fecha elaboración", "Solo se asigna si se generó el PDF"],
              ["W–Y", "Firmada / Fecha de firma / Archivada en legajo", ""],
              ["Z", "Estado", "ABIERTA / (cerrada, si aplica)"],
              ["AA–AH", "Análisis de Gravedad", "Peso + columnas por categoría (Poro, Error Geométrico, Mala Terminación, Ineficiencia de Control, Propios, Sistema, Servicio)"],
              ["AI–AK", "Sanciones", "Nº de Apercibimiento, fichas que agrupa, fecha de firma"]
            ]
          },
          {
            titulo: "Modo Edición — exactamente qué se puede cargar (y qué no)",
            texto: "Al buscar una NC existente por número, el formulario entra en <b>\"EDICIÓN DE NC DE CLIENTE (MRB)\"</b> — toda la sección 1 (Identificación) y 2 (Codificación) queda bloqueada en gris (<code>fieldset disabled</code>), a propósito, para no pisar por error los datos de origen. Lo que <b>sí</b> queda editable son 3 cosas: <b>Análisis de Causas</b> (texto libre), <b>Acción Correctiva</b> + <b>Coordinó y Aprobó</b> (quién autorizó, de una lista fija: Gerencia/Supervisor de Producción/Supervisor de Técnica/Supervisor de Administración), y <b>Disposición del Producto</b> (radio con 5 opciones: Retrabajo/Concesión/Descarte/Devolución a proveedor/Retrabajo de Cliente). <code>updateNCToMasterIndex</code> guarda exactamente esos 3 campos (columnas R/S/T de Indice_Maestro — Causa y Acción se combinan en un solo texto en S) y nada más."
          },
          {
            titulo: "⚠ Foto y firma se ven editables pero NO se guardan en la planilla",
            texto: "La sección \"Evidencia Fotográfica\" y la firma del inspector (\"Validación en Planta\") también quedan habilitadas en modo edición — pero <code>updateNCToMasterIndex</code> no las persiste en ninguna columna. Solo importan si en esa misma sesión se genera el PDF de la ficha (quedan embebidas en el documento impreso), no quedan guardadas como dato en Indice_Maestro. Si alguien cambia la foto en modo edición sin generar el PDF después, ese cambio se pierde al salir — vale la pena tenerlo claro para no esperar que quede reflejado en la planilla."
          },
          {
            titulo: "Las 3 pestañas de la app — para qué sirve cada una",
            texto: "<b>1. Formulario NC</b> — donde se abre una NC nueva o se edita una existente (modo edición, solo causa/acción/disposición). <b>2. Pendientes</b> — el trabajo de todos los días de Calidad y Administración, dos sub-pestañas separadas. <b>3. Análisis y Evaluación</b> — la vista estadística/gerencial, para ver patrones y reincidencia en el tiempo, no para cargar nada."
          },
          {
            titulo: "Pestaña Pendientes → Técnica y Producción",
            texto: "Lista cada NC con Estado=ABIERTA que todavía no tiene Peso cargado (columna AA vacía). Al abrir una para cargar el Análisis de Gravedad, la pantalla trae automáticamente <b>dos historiales en paralelo</b>, uno al lado del otro: <code>getHistorialOperario(legajo, reportId)</code> — antecedentes de <i>esa persona</i> (cuántas veces tuvo gravedad cargada, cuántas sanciones, agrupado por código de falla) — y <code>getHistorialCodigo(cod1, cod2, cod3, reportId)</code> — antecedentes de <i>ese mismo tipo de falla</i> en cualquier operario, para saber si es un problema puntual de la persona o algo más general del proceso/plano. Se cargan los 8 campos de gravedad (Peso, Poro-10, Error Geométrico-11, Mala Terminación-12, Ineficiencia de Control-13, Propios-14, Sistema-19, Servicio-40) — números que salen de la matriz de gravedad interna de calidad, no de una fórmula automática del sistema."
          },
          {
            titulo: "Pestaña Pendientes → Administración",
            texto: "Lista las NC que <b>ya tienen gravedad cargada</b> pero todavía no tienen Nº de Apercibimiento — depende directamente de que Técnica haya terminado su parte primero (si falta la gravedad, queda marcada \"Espera Gravedad\" y no se puede cargar sanción todavía, validado también del lado del servidor). Arriba de la lista está el <b>Resumen de Peso Acumulado por Operario</b> (<code>obtenerResumenAdministracion</code>): agrupa todas las NC abiertas con gravedad cargada y sin sanción, sumando el Peso de cada una por legajo — si ese acumulado supera el umbral (3 puntos por default), la fila se marca en rojo \"Corresponde sanción\". Desde ahí se eligen las NC a agrupar bajo un mismo apercibimiento, se firma con fecha, y se genera automáticamente el PDF de notificación — todo en un solo paso."
          },
          {
            titulo: "Pestaña Análisis y Evaluación — de dónde sale cada gráfico",
            texto: "Vista de <b>solo lectura</b>, para patrones y tendencias, no para cargar nada. Filtros arriba: rango de fechas, Operario, Producto, Tarea — todos opcionales, se combinan entre sí y disparan <code>obtenerDatosAnalisis(filtros)</code>."
          },
          {
            titulo: "Gráfico 1 — Ranking por Operario (Top 15)",
            texto: "Cantidad de NC por operario en el período/filtro elegido, ordenado de mayor a menor, mostrando los 15 con más casos. Responde directamente \"¿quién concentra más No Conformidades?\" en el recorte que estés mirando."
          },
          {
            titulo: "Gráfico 2 — NC por Tipo (Donde)",
            texto: "Agrupa por la columna \"Dónde\" de la codificación (Cód 1 de la matriz de fallas) — muestra en qué sector o etapa del proceso se concentran más No Conformidades, sin importar quién las causó."
          },
          {
            titulo: "Gráfico 3 — Evolución mensual",
            texto: "Cantidad total de NC por mes, usando la <b>fecha efectiva</b> de cada caso — que no siempre es la fecha de reporte: si la pieza tiene Nº de Serie identificado y ese número aparece en Cubas con fecha real de despacho, se usa esa fecha en su lugar (más precisa, refleja cuándo realmente salió la pieza con el defecto, no cuándo se cargó el papeleo). El contador <code>casosSinFechaDespachoEncontrada</code> lleva la cuenta de cuántos casos no pudieron cruzarse con Cubas y quedaron con la fecha de reporte nomás."
          },
          {
            titulo: "Gráfico 4 — Reincidencia por Tarea (el más importante para detectar patrones)",
            texto: "Agrupa por Tarea (Cód. de Operación) — no por Modelo, a propósito, porque el Modelo suele venir mal cargado o \"sin poder determinar\" en muchos casos históricos. Cada fila es expandible y muestra el detalle caso por caso al hacer click. Tres estados posibles, calculados sobre la fecha efectiva del caso más reciente de esa tarea: <b>Activo</b> (último caso hace ≤60 días — problema vigente), <b>Enfriando</b> (61 a 180 días — bajando pero todavía reciente), <b>Resuelto</b> (más de 180 días sin casos nuevos)."
          },
          {
            titulo: "La \"pista\" de cambio de operario — qué significa exactamente",
            texto: "Solo aparece cuando una tarea <b>ya no está Activa</b> (Enfriando o Resuelto) y hay al menos 2 casos. Si un mismo operario concentra el 60% o más de los casos históricos de esa tarea, y ese operario <b>no aparece en el caso más reciente</b> (o ya no figura activo en la empresa), el sistema arma una pista tipo: \"Fulano concentra el 75% de los casos de esta tarea (6 de 8), y ya no figura activo en la empresa. La reincidencia parece haber cesado desde entonces — a confirmar si realmente fue por cambio de tarea/operario.\" Es una <b>sugerencia a confirmar manualmente</b>, no una conclusión automática — el propio texto lo aclara así a propósito, para no dar por sentado una causa sin que alguien de Calidad la valide."
          },
          {
            titulo: "Informe PDF de Análisis y Evaluación",
            texto: "Arma un documento con los 3 gráficos como imagen (ranking, tipo, evolución), más una sección de \"Conclusiones y Recomendaciones\" generada por reglas fijas (quién concentra más NC, tipo de falla más frecuente, tendencia creciente/decreciente/estable comparando la primera mitad del período contra la segunda, tareas con reincidencia activa, y los casos con pista de cambio de operario) — pensado para imprimir y compartir con gerencia, con los filtros aplicados documentados arriba del todo."
          },
          {
            titulo: "Espejo automático hacia RRHH — Sanciones_Comportamiento",
            texto: "Al registrar un apercibimiento (<code>guardarSancionAgrupada</code>), además de escribir el número en Indice_Maestro, se genera automáticamente una fila espejo en la hoja <b>Sanciones_Comportamiento</b> de RRHH — Legajos (categoría fija \"No Conformidad de Producción / Calidad\", 0 días de suspensión, detalle con la lista de NC agrupadas). Así el legajo del operario queda con el antecedente completo en un solo lugar, sin duplicar carga manual. Si el espejo falla (por ejemplo, no encuentra la hoja), <b>el apercibimiento igual queda guardado</b> en Indice_Maestro — el mensaje de éxito avisa que hay que correr el backfill de nuevo para ese caso puntual."
          },
          {
            titulo: "Backfill — sincronizar apercibimientos viejos con RRHH",
            texto: "<code>backfillApercibimientosNCEnSancionesComportamiento()</code> — función de uso manual (correr una sola vez desde el editor), agrupa todos los apercibimientos ya cargados en Indice_Maestro por legajo+número, y crea la fila espejo en RRHH para los que todavía no la tengan. Verifica duplicados por una marca de \"Archivo origen\" (<code>RG-CA-02 - Apercibimiento Nº X - Legajo Y</code>) — se puede correr las veces que haga falta sin generar filas repetidas."
          },
          {
            titulo: "Herramienta de mantenimiento: normalización de operarios en Indice_Maestro",
            texto: "<code>normalizarOperariosIndiceMaestro()</code> — mismo patrón que la normalización de TIEMPOS: un mapa fijo de 94 casos ya resueltos a mano (texto libre tipo \"Rigo, J\" o legajo suelto → formato estándar \"legajo - Apellido, Nombre\"), aplicado de una sola vez sobre la columna C de Indice_Maestro. De uso manual, no forma parte del flujo diario. Deja afuera a propósito los casos sin match claro (\"???\" o legajos inexistentes en RRHH) para revisión manual — no los fuerza."
          },
          {
            titulo: "Botón Manual",
            texto: "El <code>doGet</code> ahora también inyecta <code>token</code> a la plantilla (antes solo mandaba <code>precargaJSON</code>) — se agregó <code>window.TOKEN_SESION</code> junto a la precarga existente, y el link \"📘 Manual\" en el header, al lado del título \"Informe de No Conformidades\"."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Abrir el formulario de NC", texto: "Desde RG-CA-03 (con datos precargados) o directamente en la app de NC para cargar desde cero." },
          { titulo: "Completar Identificación", texto: "Fecha del desvío, Responsable NC, Inspector (por área), Línea de Producto (esto habilita el desplegable de Cód. de Operación), Modelo, Nº Serie, Nº OT, Orden de Compra." },
          { titulo: "Codificación y Descripción", texto: "Elegir Cód 1 (Dónde), que filtra las opciones de Cód 2 (Tipo de NC), que a su vez filtra Cód 3 (Detalle). Cargar el detalle de la disconformidad." },
          { titulo: "Guardar", texto: "\"Guardar SIN FICHA\" registra la NC en el Índice Maestro. \"Previsualizar FICHA\" genera el PDF formal (F-CA-08) y asigna Nº de Ficha." },
          { titulo: "Pendientes → Técnica y Producción", texto: "Cargar el Análisis de Gravedad (Peso + categorías) para cada NC abierta." },
          { titulo: "Pendientes → Administración", texto: "Una vez cargada la gravedad, seleccionar las NC de un operario y registrar el Apercibimiento — genera automáticamente el PDF de notificación." }
        ]
      }
    },

    // =================================================================
    // RRHH
    // =================================================================
    {
      id: "rrhh-legajos",
      categoria: "RRHH",
      nombre: "RRHH — Legajos",
      estado: "activo",
      resumen: "Ficha de personal, altas/bajas, faltas, autorizaciones, sanciones (2 flujos) y Empleado del Mes.",
      tecnico: {
        intro: "Permiso AuthLib: <code>\"rrhh-presentismo\"</code>. Un solo proyecto de Apps Script, bound a la planilla \"RRHH — Legajos\", con <b>6 archivos</b>: <code>Código.gs</code> (legajos, faltas, autorizaciones, feriados, doGet), <code>EmpleadoDelMes.gs</code>, <code>Funcionpuentehistorial.gs</code> (historial de sanciones por CUIL), <code>Codigo_RRHH_Sanciones.gs</code> (modal de sanciones vía menú de Sheets), <code>Index.html</code> (la app completa), <code>FormularioSancion.html</code> (modal aparte).",
        bloques: [
          {
            titulo: "Estructura real de columnas (hoja RRHH, 35 columnas)",
            texto: "B=Legajo, C=Reloj, D=Apellido, E=Nombre, F=CUIL, G=Teléfono, H=F.Nac, I=Dirección, J=Edad, K=Estado Civil, L-M=Pareja/DNI, N-V=hasta 4 hijos (nombre/DNI/fecha nac. cada uno), W=Condición, AA=Consultora, AB=Puesto, AC=Categoría, AD=Ingreso, AE=Egreso, AF=Estado, AG=Motivo, AH=Código de Baja, AI=Comentario. El objeto <code>COL</code> en <code>Código.gs</code> es la única fuente de verdad de este mapeo — nunca asumir la columna por posición visual en la hoja."
          },
          {
            titulo: "Permisos por sección (7 secciones reales)",
            texto: "<code>SECCIONES_RRHH_</code>: Faltas, Autorizaciones, Sanciones, DatosPersonales, DatosLaborales, AltasBajas, Feriados. Cada una con su propio nivel (oculto/lectura/edición) vía <code>AuthLib.obtenerPerfilSeccion()</code> — <code>obtenerPerfilRRHHCompleto()</code> resuelve las 7 de una sola vez al abrir la pantalla. <code>obtenerDetalleLegajo()</code> filtra del lado del servidor los campos de sección \"oculto\" — no es solo ocultamiento visual."
          },
          {
            titulo: "Auto-numeración de legajo — 4 rangos, no 2",
            texto: "<code>operario</code>: 1–799. <code>oficina</code>: 800–9700. <code>cliente</code>: 9801–9899. <code>proveedor</code>: 9901–9999. El corte en 800 (planta vs. oficina) es la convención que usa todo el resto del sistema (RG-CA-03, Empleado del Mes, listas de operarios activos, etc.) — pero los rangos de cliente/proveedor son nuevos, no estaban documentados antes."
          },
          {
            titulo: "Sincronización con OPERARIOS (TIEMPOS)",
            texto: "Cada alta, baja, o cambio de ESTADO/EGRESO dispara <code>sincronizarOperariosActivos_()</code>, que reescribe las columnas B:E de la hoja OPERARIOS en TIEMPOS con los legajos activos — <b>nunca toca la columna A</b> (la usa otra app de unificación de nombres aparte). Es automático, no hace falta el botón manual salvo para forzarlo (<code>sincronizarOperariosManual</code>)."
          },
          {
            titulo: "Faltas — certificados y cálculo de días hábiles",
            texto: "Cada falta se guarda con un ID único (no por posición de fila, para poder editarla después con seguridad aunque se agreguen filas nuevas). Si se adjunta certificado, sube a Drive (carpeta <code>Certificados_Faltas</code> dentro de la carpeta Mayo) con permiso de solo-visualización por link. <code>_diasHabilesReales_()</code> calcula los días de la falta saltando fines de semana y feriados (calendario propio con la fórmula de Gauss para Semana Santa, ver <code>_calcularPascua_</code> — hay <b>dos</b> calendarios de feriados en el código: uno hardcodeado en <code>Código.gs</code> como respaldo, y el real editable en la hoja Feriados de esta misma planilla)."
          },
          {
            titulo: "Autorizaciones — penalización x1.5 por regreso tarde",
            texto: "4 plantillas de texto (Salida, Salida por Beneficio, Entrada Tarde, Falta) con placeholders <code>{{direccion}}</code>/<code>{{fecha}}</code>. Al registrar el regreso real de una autorización de Salida, <code>registrarRegresoAutorizacion()</code> calcula el tiempo fuera real y lo multiplica por <b>1.5</b> como penalización — ese tiempo penalizado es el que queda escrito, no el real."
          },
          {
            titulo: "Sanciones — DOS flujos paralelos (uno tenía un bug serio)",
            texto: "<b>Flujo 1 (correcto, el de uso diario)</b>: embebido en <code>Index.html</code>, se abre con el botón \"Sancionar\" dentro del panel de un legajo — <code>confirmarNuevaSancion()</code> → <code>guardarSancionComportamientoSeguro()</code> → <code>generarPdfSancion()</code>, todo bien conectado. <b>Flujo 2 (modal aparte, vía menú de Sheets)</b>: <code>Codigo_RRHH_Sanciones.gs</code> + <code>FormularioSancion.html</code>, se abre con \"Sanciones → Registrar nueva sanción...\" desde el menú de la planilla — pensado para cargar una sanción sin tener que abrir la app web completa."
          },
          {
            titulo: "⚠ Bug corregido — FormularioSancion.html tenía código pegado por error",
            texto: "El callback de éxito al guardar (dentro del Flujo 2) hacía referencia a <code>filaDetalle</code> y <code>pintarPanelDetalle</code> — variables/funciones que <b>no existen en ese archivo</b>, eran de <code>Index.html</code>, pegadas ahí por error en algún momento. Guardar una sanción desde ese modal guardaba el dato bien (el servidor ya había terminado su trabajo), pero el cliente tiraba un error justo después en vez de generar el PDF. Corregido: ahora llama correctamente a <code>generarPDF(res)</code>, la función que ya estaba definida en el mismo archivo pero nunca se usaba."
          },
          {
            titulo: "Historial de sanciones — prescripción y escalada (Funcionpuentehistorial.gs)",
            texto: "<code>obtenerHistorialSancionesOperario()</code> busca por CUIL (no por legajo) en <code>Sanciones_Comportamiento</code> — prescripción de <b>2 años</b> (<code>ANIOS_PRESCRIPCION_</code>), 3 categorías excluidas del conteo (COVID viejo, \"Otro/Revisar manualmente\", \"NO ES SANCIÓN\"), agrupado por categoría con el próximo nivel sugerido: menos de 3 apercibimientos vigentes en esa categoría → sigue siendo Apercibimiento; a partir de 3 → Suspensión, con escala de días <code>[1, 3, 5, 15]</code> según cuántas suspensiones vigentes ya tenga en esa misma categoría."
          },
          {
            titulo: "Fórmula de Empleado del Mes — completa, no solo el 40/35/15",
            formula: {
              texto: "Ranking mensual combinando tres factores (ponderación variable si falta el de Tiempos):",
              partes: [
                { pct: "40%", lbl: "Asistencia" },
                { pct: "35%", lbl: "Sanciones" },
                { pct: "15%", lbl: "Rendimiento de Tiempos" }
              ]
            },
            textoExtra: "<b>Asistencia</b>: 100 − (días de falta del mes / días hábiles del mes × 100). <b>Sanciones</b>: 100 − (apercibimientos del mes × 25) — suma apercibimientos de Sanciones_Comportamiento <b>y</b> de RG-CA-02/NC juntos (ver bug corregido abajo). <b>Tiempos</b>: se pondera desviación promedio en TIEMPOS ese mes vía una curva (<code>_puntajeDesdeDesviacion_</code>): −30% de desviación o mejor = 100 puntos, +30% o peor = 0 puntos, con interpolación lineal entre medio (0% de desviación = 70 puntos). <b>Descalificación automática</b> (puntaje final = 0, sin importar el resto): tener una suspensión vigente ese mes, o al menos una falta injustificada ese mes. <b>Si el operario no tiene registros en TIEMPOS ese mes</b>, el puntaje final se recalcula solo con Asistencia+Sanciones (75% del peso total), sin el 15% de Tiempos. Legajos ≥800 (oficina) excluidos por completo."
          },
          {
            titulo: "⚠ Bug corregido — el cruce con NC nunca funcionó, en silencio",
            texto: "<code>obtenerRankingEmpleadoDelMes()</code> intenta sumar los apercibimientos de RG-CA-02/NC a los de Sanciones_Comportamiento — pero usaba <code>ID_RGCA02_</code> y <code>extraerLegajoPuente_()</code>, ninguna de las dos declarada en ningún archivo del proyecto. Como el bloque está envuelto en un <code>try/catch</code> genérico (\"si falla el cruce con NC, seguimos sin esa parte\"), <b>nunca tiró error visible</b> — el ranking viene calculando \"Sanciones\" contando solo comportamiento, nunca calidad/NC, desde que se armó esto, sin que nadie lo supiera. Corregido: <code>ID_RGCA02_</code> declarada con el ID real de la planilla de NC, y <code>extraerLegajoPuente_()</code> implementada con el mismo patrón de regex que ya usaba el propio archivo para TIEMPOS (<code>/^(\\d+)\\s*-/</code> sobre el texto \"legajo - Apellido, Nombre\")."
          },
          {
            titulo: "Feriados",
            texto: "Modal con calendario editable (hoja Feriados en esta misma planilla) — pre-cargado con Argentina 2026 + Día del Metalúrgico (7 de septiembre) la primera vez que se usa. Trigger automático el día 1 de cada mes que solo manda el email recordatorio en diciembre (\"actualizá el calendario del año que viene\")."
          },
          {
            titulo: "⚠ Lección del día — plantillas vs. token por URL (aplica a todo el sistema, no solo acá)",
            texto: "Se intentó \"prevenir\" el incidente de F-CA-26 sacando <code>createTemplateFromFile</code> de este módulo también, leyendo el token del lado del cliente con <code>URLSearchParams(window.location.search)</code> — mala aplicación de la lección. La corrupción de F-CA-26 era específica de <b>Babel procesando JSX</b> después de que Apps Script tocara el archivo, no un problema general de archivos grandes. Además, el HTML servido por Apps Script corre adentro de un <b>iframe con sandbox propio</b> (la advertencia de consola \"allow-scripts and allow-same-origin\" que aparece en todos los módulos) — ese iframe interno <b>no hereda necesariamente el <code>?token=...</code></b> de la URL de arriba, aunque el <code>doGet</code> del lado del servidor sí lo reciba bien vía <code>e.parameter.token</code>. Resultado: la página cargaba bien (el gate del <code>doGet</code> pasa), pero <b>todas las llamadas del cliente fallaban</b> con \"Sesión inválida o vencida\", porque el token leído del lado del cliente no era el real. <b>Revertido a <code>createTemplateFromFile</code></b> (el mecanismo original, que sí funcionaba). <b>Regla real, no la que se aplicó mal</b>: evitar plantillas específicamente en archivos que combinan React+Babel de gran tamaño (como F-CA-26); en JS plano, plantillas funcionan bien en todo el resto del sistema (Cubas, Carga de Tiempos, RG-CA-03, NC) y <b>no</b> hay que sacarlas preventivamente."
          },
          {
            titulo: "Horas_Reloj — nuevo submódulo: parser de marcaciones del reloj biométrico",
            texto: "Procesa el archivo <code>.txt</code> crudo del reloj (formato <code>codigoReloj,idSecundario,DD/MM/YYYY,HH:MM,E/S</code>) y calcula Horas Normales/Extra por día y operario. Planilla externa \"Rejistro de horas\" (<code>ID_HORAS_RELOJ</code>), <b>una pestaña por año</b> (<code>Reg-Horas-2024</code>, <code>Reg-Horas-2025</code>, <code>Reg-Horas-2026</code>...) — ver el bloque de particionado más abajo para el porqué. Jornada normal: 7:00–15:48 entre semana (con franjas de extra: 6:00–7:00 = Extra3, 16:48 = Extra1, 17:48 = Extra2), sábado 7:00–12:00 (todo extra), feriado 6:00–15:00 (todo extra + bono fijo de 1hs si se trabaja). Cada checkpoint de salida tiene <b>2 minutos de tolerancia</b> (una salida a las 17:47 cuenta igual que 17:48) para absorber corrimientos del reloj."
          },
          {
            titulo: "Particionado por año (Reg-Horas-AÑO) — por qué existe",
            texto: "Originalmente todo vivía en una sola hoja \"Reg-Horas\". Al cargar varios meses, <code>obtenerReporteQuincenal</code> con un rango amplio (ej. desde el 1° de enero) tardaba hasta superar el <b>límite de 6 minutos de ejecución de Apps Script</b> — el cuello de botella real no era el volumen de filas (4000 no es mucho), sino leer la planilla de Feriados <b>una vez por cada día del rango, por cada operario</b> en vez de una sola vez por año (bug de caché real corregido en <code>_esFeriado_</code>, ver más abajo). Igual, separar por año reduce el trabajo de cada lectura: <code>_leerFilasHorasEnRango_(desde, hasta, columnas)</code> abre <b>solo</b> las hojas de los años que el rango pedido realmente toca, vía <code>_nombreHojaHorasAnio_(anio)</code> = <code>\"Reg-Horas-\" + anio</code>. <code>cargarPlanillaReloj</code> agrupa las filas nuevas por año antes de escribir y usa <code>_obtenerOCrearHojaHorasAnio_</code> (crea la hoja del año con los encabezados correctos si no existe — nunca hay que crearla a mano). <code>migrarRegHorasAAnios()</code> es la función de uso manual (correr una sola vez desde el editor) que reparte los datos viejos de la hoja \"Reg-Horas\" única en las hojas por año — no borra la original, queda de respaldo."
          },
          {
            titulo: "AA/PS — penalización por salida temprana o entrada tarde rechazada",
            texto: "AA = horas no trabajadas (salida antes del horario normal, o diferencia de una entrada tarde rechazada). PS = AA × 1.5 (penalización). <b>Regla de oro confirmada varias veces</b>: el día individual en Reg-Horas siempre se acredita <b>completo</b> (8.8hs si trabajó la jornada) — el AA/PS nunca se descuenta de la Horas Normales de esa fila puntual. El descuento real se calcula una sola vez, a nivel de <b>todo el período</b> consultado, dentro de <code>obtenerReporteQuincenal</code>: primero se resta el PS acumulado de la Horas Extra acumuladas (1 a 1, sin multiplicar de nuevo por 1.5 en este paso — PS ya viene multiplicado), y <b>solo si no alcanza</b>, el resto se resta de las Horas Normales. Un bug recurrente durante el desarrollo fue que las funciones de rechazo (<code>resolverEntradaTarde</code>, <code>resolverSalidaAntes</code>) escribían el descuento <b>directo en la columna de Horas Normales de Reg-Horas</b> en vez de cargar el AA/PS en sus columnas (L/M) — eso duplicaba o aplicaba mal el descuento. La versión correcta de ambas funciones <b>solo</b> escribe AA/PS en la fila, nunca toca la columna de HN."
          },
          {
            titulo: "Entrada tarde — flujo de aprobación pendiente (no se descuenta por defecto)",
            texto: "Si alguien ficha después del horario normal, <b>no se descuenta automático</b> — se toma como si hubiera entrado a horario, y la fila queda marcada \"Pendiente\" en la columna Estado Entrada Tarde (o \"Pendiente (con autorización)\" si existe una Autorización de Entrada Tarde registrada esa fecha/legajo). El botón \"⚠ Revisar entradas tarde\" (dentro de Reporte Quincenal, filtrado al rango de fechas puesto ahí) lista los casos pendientes del período, con el detalle de la autorización si existe. <b>Aprobar</b>: no se toca nada (ya estaba sin descuento). <b>Rechazar</b>: recién ahí se carga el AA/PS equivalente en la fila — el descuento real lo aplica el reporte agregado, como se explica arriba."
          },
          {
            titulo: "Salida antes — flujo + Autorización de Salida por Beneficio (primer/segundo viernes)",
            texto: "Una salida antes del horario normal <b>sin</b> autorización de beneficio se descuenta automático (AA/PS), sin pedir aprobación — pero sí queda visible en el botón \"⚠ Revisar salidas antes\" junto con las que sí requieren acción, para poder auditarlas todas (muestra el detalle de la Autorización de Salida común —trámite— si existe una registrada esa fecha, con dirección/motivo/hora solicitada). Cuando <b>sí</b> hay una Autorización de Salida por Beneficio para esa fecha/legajo (el beneficio de retirarse a las 13:00 el primer o segundo viernes del mes, para quien no tuvo faltas el mes anterior — ver \"Operarios Sin Falta\"), aplican 3 reglas según la hora real de salida: <b>entre 12:45 y 13:15</b> → uso correcto del beneficio, sin descuento. <b>Entre 13:15 y el horario normal</b> → caso ambiguo (¿permiso extra o trabajó de más?), queda \"Pendiente (beneficio - horario no coincide)\" para decidir manual, sin descontar hasta resolver. <b>Se quedó igual hasta el horario normal completo</b> (no usó el beneficio) → se le suman <b>+2hs de bono</b> a Horas Extra. Botón \"Exonerar\" disponible para casos ya descontados automático que en realidad no correspondían (ej. una citación judicial con Autorización de Salida de trámite) — anula el AA/PS de esa fila puntual con un motivo registrado, sin borrar el historial."
          },
          {
            titulo: "Feriados — fuente única es la hoja \"Feriados\", no un cálculo matemático",
            texto: "<code>_esFeriado_(fecha)</code> <b>no calcula</b> los feriados por fórmula — lee exclusivamente la hoja \"Feriados\" de esta misma planilla (fecha real decretada, sin los puentes administrativos que a privados no les aplican, incluyendo el feriado gremial fijo del 7 de septiembre — Día del Metalúrgico, UOM — que no es feriado nacional). Usa un caché en memoria por año (<code>_esFeriado_._cache</code>) para no releer la hoja en cada consulta dentro de la misma ejecución — antes de este fix, se releía la planilla una vez por día del rango × por operario, lo cual era la causa real de los timeouts de 6 minutos en reportes de rango amplio (ver bloque de particionado). Feriados que caen en un día trabajado suman <b>8.8hs fijas al Recibo (HN)</b> siempre, se hayan trabajado o no — si además se trabajó, esas horas van aparte a Extras al 1.5 normal (no se pagan doble, porque el feriado ya está cubierto por esas 8.8hs del recibo)."
          },
          {
            titulo: "Pasantes — jornada variable, redondeo de ingreso a la hora más cercana",
            texto: "Identificados por el campo Puesto/Categoría conteniendo \"PASANTE\" en RRHH. No usan el checkpoint fijo de 7:00 — su ingreso se redondea a la <b>hora más cercana</b> (≥30min sube, <30min baja, con los minutos de diferencia quedando como posible entrada tarde pendiente). No acceden a las franjas de Extra3/Extra1/Extra2, y están <b>excluidos del cálculo de AA/PS por salida antes</b> — su condición de horas mensuales se evalúa aparte, no día a día."
          },
          {
            titulo: "Horas Justificadas (HJ) y el motivo \"Empleado del mes\"",
            texto: "Una Falta marcada \"Justificado\" en la Hoja Faltas se paga como si hubiera trabajado (8.8hs por día, sumadas al Monto Recibo) — pero no cuenta para el presentismo del período ni rompe la elegibilidad del beneficio de Autorización de Salida (ver arriba). Los días que caen en feriado quedan <b>excluidos</b> del conteo de HJ (se pagan aparte, como feriado, para no duplicarlos). El motivo <b>\"Empleado del mes\"</b> (agregado a <code>MOTIVOS_FALTA</code>) es un caso especial: el día se paga como trabajado (suma a HJ) pero queda <b>totalmente afuera</b> del conteo de ausencias — no rompe el presentismo de esa quincena ni la elegibilidad del beneficio del mes siguiente, a diferencia de un \"Justificado\" común."
          },
          {
            titulo: "Liquidación Estimada — Plus por Rendimiento (D/E/F/G) + Valores_Categoria + Presentismo",
            texto: "Botón \"💰 Ver liquidación estimada\" (dentro de Reporte Quincenal, mismo permiso). Cruza las Horas Normales/Extra <b>netas</b> (después del descuento de AA/PS, nunca las brutas) contra: la categoría del legajo en RRHH, la tabla <code>Valores_Categoria</code> (valor hora por categoría y fecha de vigencia — toma la fecha de vigencia más reciente que sea ≤ al fin del período), y 4 columnas nuevas en RRHH (AJ–AM: Factor HE, Tarifa Extra $/h, Plus Fijo HE, Adicional Rendimiento %). <b>D</b> (Factor HE): multiplica directo las Horas Extra. <b>F</b> (Plus Fijo): horas que se suman directo a Extra. <b>G</b> (Adicional %): se calcula sobre Extras directo, y sobre (Normales + Justificadas, nunca las injustificadas) dividido 1.5 — el resultado de ambas partes se suma a Horas Extra, nunca toca Horas Normales. <b>E</b> (Tarifa Extra $/h): un valor en pesos aparte, se multiplica por el total combinado de horas (Normales+Extra finales) y queda fuera del recibo oficial. Presentismo: monto fijo (hoja <code>Valor_Presentismo</code>, con su propia línea de vigencia independiente de los sueldos) si el operario tuvo cero ausencias en el período. Exporta a PDF (A3 apaisado, por la cantidad de columnas)."
          },
          {
            titulo: "Carnets de Vehículo y Autoelevador — columnas AN–AU, alerta de vencimiento",
            texto: "2 credenciales independientes por legajo (cada una con su propia foto, fecha de vigencia y vencimiento): columnas AN–AQ (Vehículo) y AR–AU (Autoelevador) en RRHH. Las fotos se suben a una carpeta de Drive (<code>Carnets_Vehiculos</code>, dentro de la carpeta Mayo), mismo mecanismo que los certificados de Faltas. Acordeón \"Carnets\" en el detalle del legajo — los campos usan la clase CSS <code>campo-carnet</code> (no <code>campo</code>) a propósito, para que no los enganche el guardado automático genérico del resto de la ficha (que dispara con solo tocar cualquier <code>.campo input</code>) — el guardado de Carnets es exclusivamente manual, con su propio botón. Botón rojo titilante \"🔴 Carnets por vencer\" en el panel principal (mismo patrón que \"Beneficios pendientes\"), listando los que vencen dentro de 30 días o ya vencidos."
          },
          {
            titulo: "Permiso nuevo en AuthLib — \"ReporteQuincenal\"",
            texto: "El botón \"📋 Reporte Quincenal\" (y todo lo que cuelga de él: Liquidación Estimada, revisión de entradas tarde/salidas antes, días sin registro) queda <b>oculto por defecto</b> y solo se muestra si <code>AuthLib.obtenerPerfilSeccion()</code> devuelve un nivel distinto de \"oculto\" para la sección \"ReporteQuincenal\" — mismo mecanismo que ya usan Datos Personales/Laborales. Hay que agregar esa sección en la hoja Perfiles de AuthLib para los usuarios que deban verla; por defecto, sin esa fila, queda oculta para todos."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Buscar y ver un legajo", texto: "Buscador arriba (por legajo, apellido o nombre), o filtros Todos/Activos/Baja. Click en una fila para expandir el detalle en acordeón." },
          { titulo: "Editar un campo", texto: "Dentro del detalle expandido, cada campo editable permite tipear directo — se guarda solo al perder el foco, y queda registrado en Historial_RRHH." },
          { titulo: "Dar de alta un empleado", texto: "\"+ Nuevo empleado\" → elegir tipo (operario/oficina/cliente/proveedor) para la auto-numeración de legajo → completar datos → confirmar." },
          { titulo: "Dar de baja", texto: "Desde el detalle del legajo, botón de baja — fecha, código de motivo (obligatorio) y comentario. Sincroniza automáticamente OPERARIOS en TIEMPOS." },
          { titulo: "Registrar faltas del día", texto: "Botón \"📋 Registrar faltas del día\" arriba — selecciona operarios, motivo (incluye \"Empleado del mes\", que paga el día sin contarlo como ausencia), tipo de enfermedad si corresponde, días, y certificado si hay." },
          { titulo: "Generar una autorización", texto: "\"📝 Generar autorización\" — elegir tipo (incluye Salida por Beneficio para el primer/segundo viernes del mes), completar dirección/motivo y hora, genera el PDF listo para firmar." },
          { titulo: "Cargar una sanción", texto: "Desde el detalle del legajo, acordeón de Sanciones → \"Nueva sanción\" — elegir categoría (autocompleta el texto), tipo, fecha y detalle específico. Genera el PDF y queda en el historial. También se puede desde el menú de Sheets \"Sanciones → Registrar nueva sanción...\" sin abrir la app completa." },
          { titulo: "Ver Análisis de Faltas", texto: "\"📊 Análisis de Faltas\" — gráficos por operario/motivo/tipo de enfermedad/justificación, con exportación a PDF." },
          { titulo: "Calcular Empleado del Mes", texto: "\"🏆 Empleado del Mes\" → elegir mes y año → calcular. El ranking se recalcula en el momento, no queda guardado." },
          { titulo: "Gestionar feriados", texto: "Botón \"Feriados\" — agregar uno por uno o pegar una lista completa (\"AAAA-MM-DD, Descripción\" por línea). Esta hoja es la única fuente real que usa el sistema para feriados — no hay cálculo automático." },
          { titulo: "Cargar la planilla del reloj", texto: "\"⏱️ Cargar planilla del reloj\" — subir el .txt de marcaciones, uno por vez. Se reparte solo en la hoja del año que corresponda." },
          { titulo: "Ver el Reporte Quincenal (requiere permiso \"ReporteQuincenal\")", texto: "\"📋 Reporte Quincenal\" — elegir rango de fechas (accesos rápidos de quincena, o un rango manual, incluso de varios meses), Generar reporte. Desde ahí: \"⚠ Revisar entradas tarde\" y \"⚠ Revisar salidas antes\" (aprobar/rechazar/exonerar pendientes del rango elegido), \"⚠ Días sin registro\" (días sin falta ni marcación), \"💰 Ver liquidación estimada\" (con Plus D/E/F/G, valor hora y presentismo), y exportación a PDF de ambas vistas." },
          { titulo: "Cargar Carnets de Vehículo/Autoelevador", texto: "Desde el detalle del legajo, acordeón \"Carnets\" — autorizar, cargar vigencia/vencimiento y subir foto por separado para cada credencial. El botón \"🔴 Carnets por vencer\" en el panel principal avisa automático 30 días antes." }
        ]
      }
    },

    // =================================================================
    // PLANIFICACIÓN Y LOGÍSTICA
    // =================================================================
    {
      id: "cubas",
      categoria: "Planificación y Logística",
      nombre: "Cubas",
      estado: "activo",
      resumen: "Ciclo completo de una cuba: banco de series, plegado, producción, despacho y reparación.",
      tecnico: {
        intro: "Spreadsheet ID <code>1cjV4eFwRRXwlCoMiQ-BhdB-RzMKZ3S-Ns4bQA71vuMQ</code>. La planilla más completa del sistema — es la fuente real de números de serie que usa RG-CA-03.",
        bloques: [
          {
            titulo: "Un solo proyecto de Apps Script para 5 formularios",
            texto: "Confirmado: Órdenes/Stock de Series, Materiales, Despachos, Dashboard y Tablero de Producción son <b>un único proyecto de código</b> (\"Cubas\"), con un solo <code>doGet(e)</code> como router (despacha por <code>?v=</code>: <code>ordenes</code>/<code>materiales</code>/<code>despachos</code>/<code>dashboard</code>/<code>tablero-produccion</code>) y un solo menú de Sheets (<code>onOpen()</code>, \"⚙️ Sistema Mayo\") para abrirlos como modal desde la propia planilla. El Tablero de Producción, aunque lee de otro spreadsheet (TAREAS 2026), es código del mismo proyecto — ver su página propia para el detalle completo."
          },
          {
            titulo: "Permisos por submódulo, no uno solo para todo Cubas",
            texto: "Cada formulario usa su propia <code>moduloKey</code> en <code>AuthLib</code>: <code>ordenes</code>, <code>materiales</code>, <code>despachos</code>, <code>tablero-produccion</code>. Dashboard no tiene candado (solo lectura). El <code>doGet</code> inyecta <code>token</code> y <code>nivel</code> por plantilla únicamente en las 4 vistas que tienen escritura — Dashboard sigue sirviéndose como archivo estático simple."
          },
          {
            titulo: "Endpoint de KPIs (JSONP)",
            texto: "El <code>doGet</code> también atiende <code>?v=kpis</code> sin pasar por el gate de sesión — es el endpoint liviano que alimenta los contadores del header del Tablero general (hub), vía <code>getKpisProduccion()</code>."
          },
          {
            titulo: "Hoja Cubas — columnas clave",
            tabla: [
              ["A", "i", "Índice"],
              ["B", "Orden", "OC — <b>ojo:</b> a pesar del nombre \"Orden\", esta es la Orden de Compra real, no el OT (la OT vive en TAREAS 2026, no acá)"],
              ["C", "Modelo", ""],
              ["D", "Cliente", ""],
              ["F", "Serie", "Nº de serie individual de la cuba"],
              ["G", "Plegado - OC", "OC de una etapa anterior (plegado) — no confundir con la columna B"],
              ["M", "OT", ""],
              ["S", "Despacho", "Flag 0/1"],
              ["AB", "Estado de Despacho", "\"Completo\" / \"Parcial\""]
            ]
          },
          {
            titulo: "Tipos de cuba (por prefijo de código de modelo)",
            tabla: [
              ["10", "D", ""], ["11", "PRENSA", ""], ["12", "D AL", ""],
              ["13", "DI AL", ""], ["14", "DI", ""], ["15", "ST", ""],
              ["16", "D AL", ""], ["17", "D", ""], ["18", "DIM AL", ""], ["19", "DIM", ""]
            ]
          },
          {
            titulo: "Banco de números de serie (Stock_Series)",
            texto: "Al registrar una nueva orden, se descuentan series del banco (estado \"Libre\"). Si no hay suficientes, la función <code>registrarNuevaOrden</code> devuelve error antes de escribir nada — no permite quedar con series parcialmente asignadas."
          },
          {
            titulo: "FormularioOrdenes — Reserva de Stock de Series (Módulos 1 y 2)",
            texto: "Formulario con dos pestañas dentro de la misma pantalla. <b>Confirmado: es el mismo módulo que \"Generación de OTs\" del hub</b> (<code>?v=ordenes</code> en el router de Cubas sirve exactamente este archivo, con el título \"Mayo — Generación de OTs\") — la nota anterior que los distinguía como cosas separadas estaba mal, ya corregida. Pestaña 1 arma la OT en sí; Pestaña 2 administra el banco de números de serie que se le van a asociar. Como los rangos pedidos pueden no ser consecutivos, cada pedido se trata por separado en vez de acumularse en un único banco corrido. <b>Pestaña 1 (Cargar Orden)</b>: OT, Cliente, Modelo (combo cargado desde <code>obtenerModelosReales()</code>), Cantidad — valida en vivo contra el stock disponible (<code>validarDisponibilidad()</code> en el cliente) y bloquea el botón Guardar si la cantidad pedida supera las series libres, mostrando un cartel con acceso directo a la Pestaña 2. Al guardar, llama a <code>registrarNuevaOrden(datosOrden)</code>. <b>Pestaña 2 (Cargar Stock Series)</b>: dos modos — \"Consecutivos (Rango)\" (Desde/Hasta) o \"Con Saltos\" (lista de números separados por coma) — llama a <code>agregarNuevasSeriesAlStock(paqueteSeries)</code> y vuelve automáticamente a la Pestaña 1 después de guardar."
          },
          {
            titulo: "Niveles de acceso en FormularioOrdenes",
            texto: "Usa el mismo patrón de plantilla que RG-CA-03: <code>NIVEL_USUARIO</code> inyectado por <code>doGet()</code> vía <code>&lt;?= nivel ?&gt;</code>. Si es <code>'lectura'</code>, el frontend muestra un aviso naranja (\"🔒 Modo solo lectura\") y la función <code>bloqueadoPorLectura()</code> corta el submit antes de llamar al servidor — pero la validación real de fondo tiene que estar también del lado del servidor (con <code>AuthLib.validarAccion</code>), nunca confiar solo en este bloqueo del cliente."
          },
          {
            titulo: "Despacho por lote (Módulo 5)",
            texto: "<code>procesarDespachoLoteM5(datos)</code> soporta despacho parcial por ítem dentro de un mismo lote — cada ítem puede quedar \"Completo\" o \"Parcial\" independientemente, y el remito se acumula (columna O) sin pisar despachos anteriores del mismo lote."
          },
          {
            titulo: "Reparaciones",
            texto: "Una cuba \"en reparación\" es la que tiene Fecha de ingreso (columna W) cargada pero Fecha de egreso (columna Z) vacía. El alta y el egreso de reparación usan remitos y observaciones separados (columnas V/X para ingreso, Y/AA para egreso)."
          },
          {
            titulo: "Otras pestañas",
            texto: "PENDIENTES (mismo esquema que Cubas, ~28.000 filas — cubas con algún paso sin cerrar), PENDIENTES RESUMEN (agregado por OC/Modelo con prioridad), Para Enviar (hoja de ruta de despacho por chofer y posición en el camión)."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Cargar una nueva Orden de Trabajo", texto: "En la pestaña \"1. Cargar Orden\": completar OT, Cliente, elegir Modelo de la lista, y la Cantidad de cubas a fabricar. El contador de \"Series Disponibles\" arriba a la derecha se actualiza en vivo." },
          { titulo: "Si faltan números de serie", texto: "El sistema avisa antes de dejarte guardar y te lleva directo a la pestaña 2 con un botón — no hace falta buscar el otro formulario a mano." },
          { titulo: "Cargar stock de series — por rango", texto: "En \"2. Cargar Stock Series\", con \"Consecutivos (Rango)\" marcado: completar \"Desde el número\" y \"Hasta el número\" para cargar un bloque consecutivo." },
          { titulo: "Cargar stock de series — con saltos", texto: "Marcar \"Con Saltos (Listado separado por comas)\" y escribir o pegar los números sueltos, separados por coma (ej: 5020, 5021, 5035, 5040)." },
          { titulo: "Guardar", texto: "Al guardar el stock, el contador se refresca solo y el sistema vuelve automáticamente a la pestaña de carga de orden después de 1.5 segundos." }
        ],
        nota: "Esto documenta solo la Generación de OT y Carga de Stock de Series (Módulos 1 y 2). El resto de los formularios de Cubas (seguimiento logístico de materiales, despacho por lote, reparaciones) todavía no se relevaron con el código real — pendiente."
      }
    },

    {
      id: "tablero-produccion",
      categoria: "Planificación y Logística",
      nombre: "Tablero de Producción",
      estado: "activo",
      resumen: "Control operativo completo: estado por OC/etapa, asignación de tareas, prioridades, ranking de operarios y disponibilidad.",
      tecnico: {
        intro: "Módulo 7 del hub (<code>?v=tablero-produccion</code>). Vive en el mismo proyecto de Apps Script que Órdenes, Materiales, Despachos y Dashboard (\"Cubas\") — confirmado por el menú <code>onOpen()</code>, que lista los 5 formularios como ítems 1 a 5 de un solo menú \"⚙️ Sistema Mayo\". Es el módulo con más lógica de negocio de todo el sistema.",
        bloques: [
          {
            titulo: "Aletado externo o interno en el tablero (18/11)",
            texto: "Archivo nuevo <code>Aletado_Tablero.gs</code> del proyecto Cubas. Gancho en <code>obtenerDatosTableroProduccion</code>: <code>altAplicarTablero_(grupos, datos)</code> después de armar los grupos, y la fila devuelta lleva <code>aletado</code>. " +
                   "Modelos con aletado: los que en la planilla Código tienen chapa LF en rollo (1196, 1210 a 1220) en algún renglón (TextFinder con expresión regular, caché 6 h; <code>altActualizarModelos()</code> desde el editor la renueva). " +
                   "La decisión va por <b>OC + modelo</b> en la hoja <b>Aletado_OC</b> de TAREAS 2026 (se crea sola: OC, MODELO, ALETADO, FECHA, USUARIO, MOTIVO; manda el último renglón). Sin renglón: <b>EXTERNO por defecto</b>, salvo que sus 5210/5220/5230 ya se hayan completado adentro (sin la nota de ingreso externo), que se informa <b>INTERNO · hecho adentro</b>. " +
                   "En EXTERNO las 5210, 5220 y 5230 pendientes salen de la etapa Paneles (no cuentan en el total ni en el % ni aparecen para asignar ni en Sugerencias) y quedan en <code>aletado.tareas</code>. " +
                   "<code>altRegistrarIngreso({oc, mod, remito, operarioBaja})</code> las da de baja juntas: Completado = X, W = \"[BAJA fecha]: Aletado externo ingresó RTO. …\", X = quién (lo mismo que antes se hacía a mano con \"Paneles ingresaron sellados\"). " +
                   "<code>altCambiarModo({oc, mod, modo, motivo})</code> agrega el renglón en Aletado_OC; al pasar a INTERNO reabre solo las bajas que hizo este módulo (las que dicen \"Aletado externo ingresó\"), anotando la reapertura en W. Las dos acciones piden nivel edición del tablero (<code>AuthLib.validarAccion</code>). " +
                   "La 5240 y el resto de las tareas de paneles se hacen siempre adentro; la 5235 queda como retrabajo de paneles externos (en potencia es otra tarea con tiempo). " +
                   "<b>Semáforo de insumos</b>: si el aletado es EXTERNO y todavía quedan 5210/5220/5230 sin recibir, el punto pasa de verde a <b>amarillo</b> (\"Plegados completos · FALTA INGRESAR EL ALETADO\", campo <code>materiaPrima.faltaAletado</code>; en el informe PDF dice \"Falta aletado\"): con los plegados completos la cuba todavía no está para ensamblar."
          },
          {
            titulo: "Corrección: funciones reales del backend",
            texto: "La documentación anterior de este módulo mencionaba <code>marcarTareaEnProceso()</code> — esa función <b>no existe</b>. Las funciones reales son: <code>obtenerDatosTableroProduccion()</code>, <code>obtenerOperariosParaAsignacion()</code>, <code>obtenerPersonalParaBaja()</code>, <code>asignarTareaAProduccion()</code>, <code>completarTareaIndividual()</code>, <code>darDeBajaTarea()</code>, <code>guardarPrioridadOC()</code>, <code>obtenerRankingOperariosParaTarea()</code>, <code>obtenerDisponibilidadOperarios()</code>, <code>generarPdfAsignaciones()</code>, y <code>marcarTareasCompletasEnLote()</code> (esta última existe en el backend pero no está conectada a ningún botón visible del HTML — posible herramienta de uso manual desde el editor)."
          },
          {
            titulo: "Fuente de datos: TAREAS 2026, no la hoja Cubas",
            texto: "A diferencia de los otros 5 formularios del proyecto (que trabajan sobre la hoja \"Cubas\"), el Tablero de Producción lee de <b>otro spreadsheet</b>: <code>1HFBUjxS_fwq8yqrMs0ImobyK2uo-SEaTvAAQgwCJK4o</code> (el mismo ID que ya conocíamos como \"TAREAS 2026\"). ⚠ <b>Ojo con el nombre de hoja</b>: <code>obtenerDatosTableroProduccion()</code> busca la pestaña <code>\"Tareas\"</code> (con mayúscula solo la T), pero <code>getKpisProduccion()</code> busca <code>\"TAREAS\"</code> (todo mayúsculas) — <code>getSheetByName</code> es sensible a mayúsculas/minúsculas. Si el nombre real de la pestaña no coincide exactamente con una de las dos, esa función devuelve error en silencio. A confirmar cuál es el nombre real."
          },
          {
            titulo: "Mapeo de OT a Tipo de Producto",
            texto: "<code>tipoProducto(mod)</code> deriva el tipo a partir de los primeros 2 dígitos del código de modelo: <code>10,12,13,14,16,17,18,19 → Distribución</code>; <code>11 → Rurales</code>; <code>15 → Potencia</code>; <code>90</code> → Herrajes si el código de modelo tiene 4 caracteres o menos, si no Accesorios. Las filas de TAREAS sin OT se agrupan bajo la OC ficticia <code>\"HERRAJES\"</code>."
          },
          {
            titulo: "ETAPAS_POR_TIPO — configuración real de etapas y secuencia",
            texto: "Cada tipo de producto tiene su propio set de etapas, cada una definida por un rango de Cód. Tarea (<code>min</code>/<code>max</code>), más códigos sueltos fuera de rango que igual pertenecen a esa etapa (<code>extra</code>) o que hay que excluir aunque caigan dentro del rango (<code>excluir</code>). El campo <code>secuencia</code> es un número fijo, hardcodeado a mano por el desarrollador (no calculado) — define el orden lógico de producción real."
          },
          {
            titulo: "Distribución y Potencia (comparten la misma config)",
            tabla: [
              ["1", "Fondo", "5110–5145"],
              ["2", "Brida", "5150–5164 + extra 5190"],
              ["2", "Patas/Costillas", "5165–5182 (misma secuencia que Brida — son paralelas)"],
              ["3", "Tanque", "5191–5202 + extra 5185, 5591, 5601"],
              ["4", "Paneles", "5210–5260"],
              ["4", "Tapa", "5510–5564 (misma secuencia que Paneles)"],
              ["5", "Accesorios", "5565–5605, excluye 5580, 5591, 5601 (esos van a Tanque/Terminación)"],
              ["6", "Armado Cuba", "5310–5410"],
              ["7", "Terminación", "5700–5910 + extra 5580"]
            ]
          },
          {
            titulo: "Rurales / Herrajes / Accesorios",
            texto: "<b>Rurales</b> tiene su propia secuencia más corta (1 a 5): Tacho (5110–5145) → Suncho (5150–5164) → Paneles/Tapa-Accesorios (secuencia 3, en paralelo) → Armado Cuba (5310–5410) → Terminación (5700–5910). <b>Herrajes y Accesorios NO tienen campo <code>secuencia</code></b> en absoluto — por eso no participan de la lógica de \"alerta de salto\" ni de \"qué frena\", que dependen exclusivamente de ese campo."
          },
          {
            titulo: "Semáforo de Materia Prima — lógica real (leerCubasParaTablero_)",
            texto: "Se calcula cruzando cada OC+Modelo contra la hoja Cubas (columna J = Estado_Recepción). Por cada unidad física de esa OC+Modelo en Cubas: si Estado=\"Completo\" cuenta como completa; si Estado=\"Parcial\" cuenta como parcial (y extrae el texto entre corchetes <code>[...]</code> de la columna Q como detalle); cualquier otro valor cuenta como \"roja\" (sin ingresar). <b>Color final</b>: rojo si hay al menos una unidad sin ingresar, si no amarillo si hay al menos una parcial, si no verde. <b>Gris</b> = esa OC+Modelo no tiene ningún registro en Cubas. <b>Error</b> (⚠ naranja) = la OC existe en Cubas pero con un Modelo distinto al que figura en TAREAS para esa misma OC — señal de que hay que revisar la carga, no un problema real de stock."
          },
          {
            titulo: "asignarTareaAProduccion({numFila, activar, operario, token})",
            texto: "Escribe directo en TAREAS 2026: columna T (\"X\"), columna U (fecha/hora actual), columna V (nombre del operario) al asignar; las vacía las tres al quitar. Requiere <code>AuthLib.validarAccion(token, 'tablero-produccion', 'edicion')</code> — candado real del servidor, no solo ocultamiento de botones en el cliente."
          },
          {
            titulo: "completarTareaIndividual(numFila, token)",
            texto: "Marca columna P (\"X\") y limpia columna T — la tarea deja de figurar \"en proceso\" y pasa a completada, sin pasar por Carga de Tiempos."
          },
          {
            titulo: "darDeBajaTarea({numFila, motivo, operarioBaja, token})",
            texto: "Marca columna P (\"X\", cuenta como completada a efectos de progreso), y escribe el motivo con timestamp en columna W (<code>[BAJA dd/MM/yyyy HH:mm]: motivo</code>) y quién autorizó en columna X. El padrón de <code>operarioBaja</code> viene de <code>obtenerPersonalParaBaja()</code>, que a diferencia de <code>obtenerOperariosParaAsignacion()</code> <b>no excluye</b> legajo ≥800 — puede ser un supervisor de oficina quien autorice, no solo un operario de planta."
          },
          {
            titulo: "guardarPrioridadOC(oc, modelo, valor, tipoProd, token)",
            texto: "Guarda en una hoja propia <code>Prioridades_OC</code> (se autocrea si no existe), con columnas OC/Modelo/TipoProd/Prioridad/ActualizadoPor/Fecha — busca si ya existe la fila para esa OC+Modelo y la actualiza, si no la agrega nueva. Registra automáticamente el email de quien hizo el cambio (<code>Session.getActiveUser()</code>) y la fecha."
          },
          {
            titulo: "Ranking de operarios — fórmula real de scoring",
            texto: "Combina dos fuentes de desviación de tiempo estándar: la hoja TIEMPOS (columna U, año actual) y una hoja \"Histórico\" (2023–2025) cacheada 12hs, dentro de una <b>ventana móvil de 2 años</b> hacia atrás desde hoy. Fórmula: <code>confiabilidad = 0.7 × min(cantidadTareas / 20, 1) + 0.3 × (1 − tasaNC)</code>, donde <code>tasaNC = min(cantidadNC / cantidadTareas, 1)</code>. <code>scoreFinal = desviaciónPromedio − (0.10 × confiabilidad)</code> — <b>menor score es mejor</b>. Con menos de 3 tareas registradas (<code>UMBRAL_MUESTRA_MINIMA</code>), el operario queda marcado <code>muestraInsuficiente</code> y no compite en el ranking principal. Las NC se cuentan desde RG-CA-02 (Índice Maestro), mismo código de operación, misma ventana de 2 años. Solo se rankean operarios <b>actualmente activos</b> y de planta (legajo &lt;800)."
          },
          {
            titulo: "Disponibilidad — algoritmo real de proyección de ETA",
            texto: "Jornada laboral fija: 7:00 a 15:48 (<code>HORA_INICIO_LABORAL</code>/<code>HORA_FIN_LABORAL</code> en minutos), de lunes a viernes. Toma todas las tareas con columna T=\"X\" y P≠\"X\" por operario, cruza el tiempo estándar contra una hoja \"Consolidado\" externa (cacheada 6hs) usando la clave Modelo+CódTarea concatenados — si no hay estándar para esa combinación, la tarea queda fuera de la proyección y suma al contador <code>sinEstimacion</code>. Para la primera tarea de la cola, calcula cuánto tiempo laboral ya transcurrió desde que se asignó y resta al estimado (con 5% de tolerancia antes de marcar \"atrasada\"); las siguientes tareas de la cola usan su tiempo estimado completo, encadenadas una tras otra. <code>avanzarMinutosLaborales_()</code> es la función que \"salta\" fines de semana y horas fuera de jornada al proyectar el ETA final."
          },
          {
            titulo: "Alertas de Secuencia — cómo se calculan (calcularAlertaSecuencia_)",
            texto: "Agrupa las etapas de esa OC por su número de <code>secuencia</code> (las de igual número son paralelas entre sí, no se alertan mutuamente). Recorre las secuencias de menor a mayor: si una secuencia posterior tiene al menos una tarea completada mientras una secuencia anterior todavía no está 100% completa, genera una alerta. <b>Solo se calcula si la OC todavía tiene <code>pendienteEnvio &gt; 0</code></b> — si ya se despachó, lo que haya pasado en el orden de producción ya es historia y no genera ruido en el tablero."
          },
          {
            titulo: "\"Pendiente de Envío\" — de dónde sale el número",
            texto: "<code>cantReal</code> (la mayor entre la cantidad declarada en TAREAS y la cantidad de series/OT distintas realmente vistas para esa OC+Modelo — detecta OC \"divididas\" en más cubas físicas de las declaradas) menos la cantidad ya marcada como despachada en la hoja Cubas (columna S = 1), cruzando por OC+Modelo."
          },
          {
            titulo: "PDF de asignaciones",
            texto: "<code>generarPdfAsignaciones(lista)</code> arma una tabla HTML (OT/OC/Modelo/Etapa/Tarea/Serie/Operario/Fecha) y la convierte a PDF, que se guarda automáticamente en Google Drive dentro de <code>Mayo/Despachos</code> (misma carpeta que usan los PDFs de despacho del Módulo 5) con permiso de visualización abierto por link."
          },
          {
            titulo: "Permisos: claves de módulo reales (hoja Accesos)",
            texto: "Cada sub-formulario de este proyecto usa su propia <code>moduloKey</code> en <code>AuthLib.validarAccion()</code>, no una única clave \"cubas\": <code>ordenes</code>, <code>materiales</code>, <code>despachos</code>, <code>tablero-produccion</code>. Dashboard y Tiempos <b>no tienen candado</b> — el propio código lo aclara explícitamente (\"esos no tienen candados\"), consistente con que Dashboard es de solo lectura."
          },
          {
            titulo: "⚠ Hallazgo — dos tablas de tipo de cuba que no coinciden",
            texto: "<code>obtenerCodigoPorPrefijo(\"11\")</code> devuelve <code>\"\"</code> (vacío), pero <code>getTipoCuba</code> con el mismo prefijo <code>\"11\"</code> devuelve <code>\"PRENSA\"</code> — son dos funciones de mapeo modelo→tipo casi idénticas pero con al menos esa discrepancia. Candidatas a unificar."
          },
          {
            titulo: "POR_TIPO — confirmado, parece no usarse en el cliente",
            texto: "El backend sí arma y devuelve <code>porTipo</code> (agrupa <code>resultado</code> por <code>tipoProd</code>), pero el HTML del Tablero solo usa <code>filas</code>/<code>DATA</code> y hace su propio agrupamiento del lado del cliente en <code>filtrar()</code>. Es más probable que sea dato no utilizado (el cliente no necesita que el servidor se lo pre-agrupe) que un consumidor externo — pero queda como algo a confirmar si aparece relevante más adelante."
          },
          {
            titulo: "Informe PDF de OC pendientes (A4 horizontal)",
            texto: "Botón <code>🖨 Informe PDF</code> del header. Abre un menú (<code>menuInformePdf()</code>) para elegir qué categorías incluir — Cubas de distribución, Potencia, Rurales, Herrajes y Accesorios, cada una con su cantidad de OC pendientes, más botones Todos / Ninguno — y luego <code>generarInformePdf()</code> arma el PDF <b>del lado del cliente</b> con html2pdf (cdnjs, v0.10.1): A4 horizontal, se descarga en el navegador como <code>Informe_OC_pendientes_AAAAMMDD.pdf</code> (no se guarda en Drive, a diferencia de <code>generarPdfAsignaciones</code>). Incluye solo las OC con <code>pendienteEnvio &gt; 0</code> de las categorías elegidas, agrupadas por tipo en el mismo orden que el tablero, y <b>no respeta los filtros de pantalla</b> — toma todo <code>DATA</code>. Columnas: OC, Modelo, Tipo, Cliente, Cant, Insumos (punto de color + texto), Pend. Envío, Progreso y Etapas sin completar (asignadas/total por etapa). <b>Progreso = avance según lo asignado</b> (<code>avanceOC_()</code>): cuenta como avanzada toda tarea completada, asignada/en proceso (incluye la \"P\" en Completado) o en vivo, porque la carga final de tiempos puede venir demorada respecto de la realidad; la barra muestra además, en una franja oscura interna y en el texto de abajo, lo ya <b>cargado</b> como completado. Unas 22 filas por hoja; si una categoría sigue en la hoja siguiente, se repite su título con \"(continuación)\"."
          },
          {
            titulo: "Integración con Carga en Vivo (PronosticoTareas.gs)",
            texto: "Al asignar una tarea (<code>asignarTareaAProduccion</code>) se calcula el pronóstico con el historial de TIEMPOS y se escribe en TAREAS (<code>MIN ESTIMADOS</code> / <code>FIN ESTIMADO</code>). <code>obtenerDatosTableroProduccion()</code> lee la hoja <code>EN_CURSO</code> de TIEMPOS y suma a cada tarea su estado en vivo y su pronóstico. En pantalla: botón \"⏱ Carga en Vivo\" en el header; tarjeta \"En vivo ahora\" con el total (blanco) y la cantidad en alarma roja titilando; dentro de \"Disponibilidad de Operarios\" el panel \"⏰ Tareas en vivo por terminar\" con la hora de fin en grande, ordenado por la que termina primero (rojo ≤30 min hábiles, amarillo ≤60); en el modal de una etapa, links \"Iniciar en vivo\" / \"Ver en Carga en Vivo\". Las pausas por falta o permiso (incluida la excepción del beneficio con HE firmadas) se muestran igual que en Carga de Tiempos."
          },
          {
            titulo: "Tarjeta \"✍ Compromiso HE\" y alarma de los viernes",
            texto: "La tarjeta muestra firmados / total de la semana del compromiso y cuántos vienen el sábado, y abre el módulo Compromiso HE. Solo aparece para quien tiene el permiso <code>compromiso-he</code> o <code>autorizacion-he</code>: se pide aparte con <code>obtenerCompromisoHETab(token)</code> y a los demás no se les envía nada. El total cuenta solo a los habilitados (misma regla E6 de <code>Reglas_HE</code> y sin los \"No habilitados\" de <code>Habilitacion_HE</code>). Los <b>viernes</b>, mientras falte alguna firma, la tarjeta titila en rojo con el texto \"⚠ Compromiso HE · faltan N firmas (límite 12:00)\"; al pasar el mouse muestra quiénes faltan."
          },
          {
            titulo: "Accesorios: etapas por el catálogo de tareas",
            texto: "Las etapas de <b>Accesorios</b> ya no se definen por rango de código sino por el nombre del código en el catálogo: hoja <code>TAREAS</code> de TIEMPOS_DE_CUBAS_consolidado (<code>1Lxm3W4-DomhcS-P9uEmGxuEJ07hYTaxml3Kx79Gljbw</code>), columna \"Accesorios - 9090101\", leída por <code>catalogoTareasTab_()</code> con caché de 6 h. <b>Armado</b> si el nombre contiene soldadura, armado, plegado o colocación; <b>Cortes / Perf.</b> si contiene corte, perforación, recorte, fabricación o curvado; lo que no coincide (o no está en el catálogo) va a la columna <b>\"Otras op.\"</b>, para que ninguna tarea quede afuera del tablero. Antes, los códigos fuera de rango (por ejemplo 5235, 5330, 5340, 5401, 5510) no se contaban y la OC podía figurar al 100 % con tareas pendientes. Distribución, Potencia, Rurales y Herrajes siguen con sus rangos."
          },
          {
            titulo: "Ajustes de lectura de TAREAS",
            texto: "<b>\"P\" en Completado</b> (carga parcial o tarea iniciada en vivo) cuenta como <b>en proceso</b>; solo la \"X\" cuenta como completada. La cantidad (columna B) no se usa para el avance: cada fila es una tarea. El bloque de <b>expedición de caja cubrebornes</b> (código 5340) y su cálculo de pendiente de envío aplican solo a modelos de cuba: en modelos que empiezan con 90 (accesorios / herrajes) el 5340 es otra tarea (por ejemplo, Perforación de remaches)."
          },
          {
            titulo: "Detalle de tareas al pasar el mouse",
            texto: "Sobre cualquier celda de etapa, un cuadro que sigue al cursor (<code>tipMostrar</code> / <code>tipMover</code> / <code>tipOcultar</code>) muestra la etapa, la OC, el modelo, completadas sobre total y hasta 14 tareas — primero las pendientes — con ○ pendiente, ▶ en proceso, ● en vivo, ✔ completada, más código, nombre, OT, operario asignado, cantidad y fin estimado. Si la etapa frena la OC, muestra el aviso 🔥. El clic sigue abriendo el modal completo."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Ver el estado general", texto: "El tablero se agrupa por tipo de producto (Distribución, Potencia, Rurales, Herrajes, Accesorios). Cada OC muestra su progreso por etapa con un semáforo de color: verde=completo, violeta=asignado, amarillo=en curso, rayado=mixto, rojo=pendiente." },
          { titulo: "Filtrar", texto: "Por OC, Modelo, Estado (en curso / completados / sin iniciar) o Tipo de producto." },
          { titulo: "Revisar el semáforo de insumos", texto: "Cada fila tiene un punto de color (verde/amarillo/rojo/gris) que indica el estado de la materia prima — pasar el mouse muestra el detalle." },
          { titulo: "Asignar una tarea", texto: "Click en una celda de etapa → se abre el modal con todas las tareas de esa etapa. En cada tarea pendiente, elegir un operario del desplegable y \"▶ Asignar\"." },
          { titulo: "Quitar una asignación", texto: "En una tarea ya asignada, botón \"✕ Quitar\" (pide confirmación)." },
          { titulo: "Completar manualmente", texto: "En una tarea asignada, botón \"✔ Marcar Completado\" — para casos donde no se cargó por Carga de Tiempos." },
          { titulo: "Aletado externo: registrar el ingreso o pasar a interno", texto: "En la columna Paneles, <b>EXT</b> con un número = aletado externo con esa cantidad de tareas (5210/5220/5230) por recibir; <b>EXT ✔</b> = ya recibido; <b>INT</b> = se fabrica en planta. Tocá la celda: arriba del detalle está el recuadro del aletado. Cuando llega el aletado, escribí el <b>remito</b>, elegí quién registra y tocá <b>📦 Registrar ingreso del aletado</b>: se dan de baja juntas las tres tareas de todas las cubas de esa OC y modelo. Si hay que fabricar adentro (por ejemplo, por un atoramiento de material), escribí el motivo y tocá <b>⇄ Pasar a INTERNO</b>: las tareas vuelven a aparecer para asignar. También se puede volver a <b>EXTERNO</b>." },
          { titulo: "Dar de baja una tarea", texto: "Botón \"🚫 Dar de Baja\" en una tarea pendiente — elegir quién autoriza (incluye personal de oficina) y escribir el motivo, obligatorio." },
          { titulo: "Asignar prioridad a una OC", texto: "En Sugerencias/Alertas → tablas de Prioridad de Producción (Distribución/Potencia): escribir un número en la columna Prioridad de la fila correspondiente (1 = más urgente)." },
          { titulo: "Ver qué frena una OC", texto: "En esas mismas tablas, botón \"▾ Ver qué frena\" — muestra la primera etapa (en orden de secuencia) que tiene tareas realmente sin asignar, y permite asignar directo desde ahí con sugerencia de ranking." },
          { titulo: "Buscar ranking de operarios para una tarea", texto: "En Sugerencias/Alertas, escribir el código de tarea (ej. 5150) y Buscar — muestra a los operarios recomendados, ordenados de mejor a peor desempeño histórico en esa tarea puntual." },
          { titulo: "Ver disponibilidad de todos los operarios", texto: "Botón \"📋 Disponibilidad de Operarios\" en el header — lista completa ordenada de más libre a más ocupado, con semáforo 🟢 libre / 🟡 en curso / 🔴 atrasado." },
          { titulo: "Revisar personal ausente", texto: "La tarjeta roja \"Personal Faltante\" en la fila de KPIs es clickeable — abre el detalle de quién falta hoy y el motivo." },
          { titulo: "Armar y generar el PDF de asignaciones", texto: "Cada asignación que hacés durante la sesión se suma a la barra inferior. \"📋 Ver lista\" abre el detalle para elegir cuáles imprimir; \"📄 Generar PDF\" arma la hoja de asignación para entregar a producción." },
          { titulo: "Generar el informe PDF de OC pendientes", texto: "Botón \"🖨 Informe PDF\" en el header → tildar las categorías a incluir (Cubas de distribución, Potencia, Rurales, Herrajes, Accesorios) → \"Generar PDF\". Se descarga una hoja A4 horizontal con cada OC pendiente de envío y su avance según lo asignado (con lo ya cargado debajo de la barra) — sirve para ver el estado real de producción aunque la carga de tiempos esté atrasada." },
          { titulo: "Ver el detalle de una etapa sin abrirla", texto: "Pasar el mouse por la celda de la etapa: aparece un cuadro con sus tareas, el estado de cada una, el operario y el fin estimado. Para asignar o dar de baja, hacer clic como siempre." },
          { titulo: "Seguir las tareas en vivo", texto: "La tarjeta \"En vivo ahora\" muestra cuántas tareas se están cargando en vivo y, en rojo titilando, cuántas están por terminar o vencidas. En \"📋 Disponibilidad de Operarios\" está el panel \"⏰ Tareas en vivo por terminar\" con la hora estimada de fin de cada una." },
          { titulo: "Controlar las firmas del compromiso de HE", texto: "La tarjeta \"✍ Compromiso HE\" (solo para quien tiene permiso) muestra cuántos firmaron. Los viernes titila en rojo hasta que firmen todos los habilitados; al tocarla se abre el módulo para tomar las firmas." }
        ]
      }
    },

    // =================================================================
    // PENDIENTES DE DOCUMENTAR
    // =================================================================
    // (Generación de OTs — confirmado que ES FormularioOrdenes, ya documentado
    // arriba en el módulo "Cubas". No es un módulo aparte, se sacó el stub
    // duplicado que existía acá por error.)
    {
      id: "materiales",
      categoria: "Planificación y Logística",
      nombre: "Logística de Materiales (FormularioMateriales)",
      estado: "activo",
      resumen: "Pedido de chapa a proveedor (Plegado-OC) y registro de su recepción física en planta, por número de serie.",
      tecnico: {
        intro: "Módulos 3 y 4 del proyecto <b>Cubas</b> (mismo spreadsheet <code>1cjV4eFwRRXwlCoMiQ-BhdB-RzMKZ3S-Ns4bQA71vuMQ</code>, hoja \"Cubas\", <code>HOJA_MAESTRA</code>) — no es un proyecto aparte, es otro formulario dentro del mismo código que ya administra órdenes y series (ver página Cubas). El botón del hub (\"Logística de Materiales\", <code>?v=materiales</code>) apunta a la URL del router principal — no se confirmó todavía si internamente reenvía a este mismo código de Cubas o si hay una capa intermedia; a chequear si hace falta tocar el routing en algún momento.",
        bloques: [
          {
            titulo: "Módulo 3 — Cargar Pedido (OC)",
            texto: "<code>obtenerOtsParaPedidoOC()</code> filtra las OT que están en planta (columna P \"Fecha - Envío\" vacía = todavía no salió a producción) y que <b>no</b> tienen OC de plegado asignada (columna G vacía) — esas son las que califican para pedir chapa. <code>registrarPedidoMaterial({ot, oc, fecha, token})</code> guarda el Nº de OC y la fecha de pedido contra esa OT."
          },
          {
            titulo: "Módulo 4 — Registrar Recepción (Remito)",
            texto: "Flujo en cascada de tres pasos: <code>obtenerOtsParaRecepcionRto()</code> trae las OC únicas con recepción pendiente → al elegir una, <code>obtenerModelosPorOc(ocSel)</code> trae los modelos que tiene esa OC → al elegir un modelo, <code>obtenerSeriesPorOcYModelo(ocSel, modSel)</code> trae los números de serie puntuales pendientes de ese modelo (cada uno con <code>numFila</code>, <code>serie</code>, <code>ot</code>), para tildar cuáles llegaron físicamente. Mismo patrón de \"tildar todo el bloque\" que ya usa RG-CA-03."
          },
          {
            titulo: "registrarIngresoMateriaPrimaPorItems(datos)",
            texto: "Recibe <code>filasAfectadas</code> (array de <code>numFila</code> de las series tildadas), <code>remito</code>, <code>fecha</code>, <code>tipo</code> (\"Completo\" o \"Parcial\") y <code>detalleFaltante</code> si es parcial. Marca la recepción a nivel de cada serie individual, no a nivel de OC completa — permite que una OC llegue en varias tandas parciales sin perder trazabilidad de qué unidades específicas ya entraron."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Pedir chapa a proveedor (pestaña 3)", texto: "Elegir la Orden de la lista (solo aparecen las que están en planta y todavía no tienen OC de plegado asignada), completar el Nº de Orden de Compra y la fecha de pedido, y confirmar." },
          { titulo: "Elegir la OC a recibir (pestaña 4)", texto: "Seleccionar la OC activa de la lista." },
          { titulo: "Elegir el modelo dentro de esa OC", texto: "Aparece un segundo desplegable (resaltado en azul) con los modelos disponibles en ese pedido." },
          { titulo: "Tildar las series que llegaron", texto: "Se despliega la lista de números de serie pendientes de ese modelo. Tildar los que efectivamente llegaron, o usar \"Tildar Todo el Bloque\" si entró completo." },
          { titulo: "Completar remito y fecha", texto: "Nº de Remito del Proveedor y fecha de recepción." },
          { titulo: "Marcar si llegó completo o con faltante", texto: "Si hay faltante, se habilita un campo obligatorio para describirlo." },
          { titulo: "Confirmar ingreso", texto: "Registra la recepción física a nivel de cada serie tildada." }
        ]
      }
    },
    {
      id: "despachos",
      categoria: "Planificación y Logística",
      nombre: "Despachos y Reparaciones (FormularioDespachos)",
      estado: "activo",
      resumen: "Despacho en lote por número de serie (con parciales por ítem) y trazabilidad de reparaciones.",
      tecnico: {
        intro: "Módulo 5 del proyecto Cubas — mismo spreadsheet que Órdenes/Stock de Series y Logística de Materiales. Formulario con dos solapas: A. Despacho en Lote, B. Control de Reparación.",
        bloques: [
          {
            titulo: "buscarCubaPorSerieModulo5(serie, token)",
            texto: "Función compartida por las dos solapas — busca una cuba por Nº de Serie y devuelve su estado completo: <code>modelo</code>, <code>orden</code>, <code>cliente</code>, <code>enReparacion</code> (ingreso sin egreso todavía), <code>yaDespachada</code> (Estado de Despacho = \"Completo\"), <code>esParcial</code> (Estado de Despacho = \"Parcial\"), y el código de tipo de cuba (D/PRENSA/D AL/DI AL/DI/ST/DIM AL/DIM, según prefijo de modelo — ver tabla en la página Cubas)."
          },
          {
            titulo: "Solapa A — Despacho en Lote",
            texto: "Se escanea o tipea un Nº de Serie, Enter (o botón Agregar) lo suma a la \"Lista de Embarque\" del camión. Si la serie está en reparación activa o ya fue despachada completa, se bloquea con aviso. Si tiene un despacho parcial previo, se permite agregar igual pero queda marcada con la etiqueta \"Parcial prev.\" en la lista. Cada ítem de la lista tiene su propio radio Completo/Parcial — si se marca Parcial, exige una observación de qué componentes salen (ej. \"Cuba, Tanque\") antes de poder confirmar."
          },
          {
            titulo: "procesarDespachoLoteM5(datos)",
            texto: "Recibe <code>remito</code>, <code>filasAfectadas</code> (array de <code>numFila</code>) e <code>itemsDetalle</code> (array con <code>numFila</code>, <code>serie</code>, <code>estadoItem</code>, <code>observaciones</code> por cada pieza). Genera un PDF del comprobante y devuelve <code>{status, mensaje, urlPdf, identificador}</code> — el PDF se abre automáticamente en una pestaña nueva al confirmar."
          },
          {
            titulo: "Solapa B — Control de Reparación (ingreso/egreso)",
            texto: "Al verificar una serie, el formulario cambia de comportamiento según el estado actual de esa cuba: si <b>no</b> está en reparación, arma un formulario de <b>ingreso</b> (Remito de Reingreso → columna V, Detalle del Defecto → columna X, botón ámbar). Si <b>ya</b> está en reparación, arma un formulario de <b>egreso/alta</b> (Remito de Egreso → columna Y, Solución Técnica Aplicada → columna AA, botón verde). Mismo formulario HTML, distinto texto/color/columnas de destino según el estado detectado."
          },
          {
            titulo: "procesarRegistroReparacionM5(datos)",
            texto: "Recibe <code>numFila</code>, <code>operacion</code> (\"ingreso\" o \"egreso\", seteada automáticamente por <code>verificarSerieReparacion</code>), <code>serie</code>, <code>remito</code>, <code>observaciones</code>. Igual que el despacho, genera un PDF técnico y devuelve <code>urlPdf</code> + <code>identificador</code>."
          },
          {
            titulo: "Solapa C — Despacho de Herrajes (Modulo5_Herrajes.gs, 26/10)",
            texto: "Herrajes con remito físico aparte del de las cubas. Pendientes: los mismos del Tablero de Producción (<code>obtenerPendientesDespachoHerrajes_</code>): OC de TAREAS con modelo 90902…, agrupadas por pieza (H12, Q113, AB. TRAFO… sacada del texto de la tarea; si no se reconoce, el texto completo), total de la pieza − lo ya enviado en <b>Expediciones_Herrajes</b>. Cada pieza se vincula con su código de herraje de 7 dígitos de la planilla Código (2010000-2999999): 1) vínculo guardado en la hoja <b>Herrajes_Vinculos</b> (Pieza, Codigo, Usuario, Fecha); 2) si no hay, por <b>Codigo AyE</b> (o EPEC) cuando hay un solo herraje con ese código (chip AyE); 3) si no aparece o hay varios, se elige de la lista (buscador por código, AyE o descripción; si hay varios candidatos se muestran) y al confirmar queda guardado. Precio (27/10): el de la pestaña <b>Herrajes</b> de Lista de Precios cubas vigente a la fecha del remito (el último con fecha menor o igual; \"lista\"); para los herrajes que nunca tuvieron precio en la lista, la hoja <b>Lista_Precios_Herrajes</b> que publica Producto (costo de Código × (1 + % de Gastos Generales de Herrajes); \"calculado\"). Los herrajes marcados <b>inactivos</b> en Producto (ya no se fabrican) no se publican en esa hoja: si se despacha uno sin precio de lista queda \"sin precio\" y se completa con ✎ o reactivándolo. Se guarda en la fila al despachar; las líneas sin precio guardado (Tablero, anteriores) se valorizan igual, a la fecha de cada remito. <code>despachoHerrajesPendientes(token)</code> (despachos lectura), <code>despachoHerrajesRegistrar(datos)</code> (despachos edición: remito, fecha, cliente obligatorios; destino, OC del cliente, transportista, chofer, patente, observaciones; controla otra vez contra el pendiente con lock; una fila por pieza en Expediciones_Herrajes con las 8 columnas de siempre más Codigo, Descripcion, PrecioUnitario, Importe, Cliente, Destino, OCCliente, Transportista, Chofer, Patente, Origen = DESPACHOS, Usuario, agregadas a la derecha por encabezado; la fecha queda como texto dd/MM/yyyy igual que las del Tablero; PDF \"Despacho_Herrajes_Rto_…\" en Mayo/Despachos con parcial / completo por pieza y firmas), <code>despachoHerrajesRemitos(token, n)</code> (remitos agrupados, de Despachos, del Tablero y anteriores; desde el 27/10 ordenados de más nuevo a más viejo por la <b>fecha del remito</b> (no por orden de carga, así los anteriores importados quedan en su lugar; mismo día → número de remito mayor primero) y el panel pide todos; cada remito cerrado muestra un resumen de lo enviado (código de 7 dígitos, descripción, pieza y cantidad, hasta 4 líneas) y el buscador filtra mientras se escribe, por varias palabras a la vez, sin importar tildes, en remito, fecha, cliente, destino, OC, OC del cliente, transportista, código, AyE, pieza y descripción (se dibujan hasta 150; escribir para achicar); con el detalle de cada línea: OC, pieza, código de 7 dígitos, descripción, cantidad, precio e importe; si la línea no tiene precio guardado se valoriza con la lista vigente, \"lista\", o queda \"sin precio\"). 27/10: <code>despachoHerrajesEditarLinea({fila, codigo, precio, vincular}, token)</code> corrige el código y/o el precio de una línea ya registrada (precio en blanco = lista vigente; con vincular el código queda para esa pieza en adelante) y deja registro en la hoja <b>Herrajes_Historial</b>; <code>despachoHerrajesReimprimir(remito, fecha, token)</code> genera de nuevo la constancia (marcada COPIA); <code>despachoHerrajesImportar({texto, aplicar}, token)</code> carga remitos anteriores pegados de una planilla (Fecha, Remito, Cliente, OC, Código, Cantidad, Precio, Destino; tabulación o \";\"; con o sin fila de títulos), primero revisa y después carga las líneas OK con Origen = ANTERIOR: código de 7 dígitos o AyE único, si la OC está en TAREAS y tiene esa pieza descuenta del pendiente, no repite remito + OC + código ya cargado, fechas inválidas y códigos ambiguos quedan en error. 27/10 (d) — <b>de más y sin pendiente</b>: en una pieza de la OC se puede cargar más de lo que falta (chip \"+N de más\"): lo pendiente se registra contra la OC y lo de más en otra fila con <b>Tipo = EXCEDENTE</b> y Modelo vacío; el recuadro <b>Herrajes sin pendiente en OT</b> (\"Agregar herraje sin pendiente\": código de la lista, OC o referencia opcional, cantidad) registra piezas hechas de más o sin pedido en TAREAS con <b>Tipo = SIN PENDIENTE</b>, OC = la referencia o \"S/OC\", Pieza = AyE y Modelo vacío. Con Modelo vacío el acumulado del Tablero (<code>obtenerExpedicionesHerrajesAcumuladas_</code>, clave OC||Modelo||Pieza) no las cuenta, así no descuentan de ninguna OC; sí van en el remito, en la constancia (\"+ N de más\" / \"Sin pedido en OT\"), en Remitos de herrajes (chips) y en el Análisis de Costo valorizadas a la fecha del remito. Columna nueva <b>Tipo</b> en Expediciones_Herrajes (se agrega sola). 27/10 (g) — <b>vincular al instante</b>: al elegir o cambiar el código de una pieza en la lista de pendientes se guarda en el momento con <code>despachoHerrajesVincular({pieza, codigo}, token)</code> (despachos edición; antes se guardaba recién al confirmar el despacho): Herrajes_Vinculos, registro \"VINCULAR PIEZA\" en Herrajes_Historial y todas las líneas ya registradas de esa pieza sin código guardado (Tablero, anteriores; ej. AB. TRAFO → 2290031) pasan a valorizarse con ese código en Remitos de herrajes y en Análisis de Costo. Si el código se agregó hace poco a Código, se vuelve a leer la planilla (la caché del catálogo dura 6 h) en lugar de rechazarlo. Los mensajes de ✎ corregir, listado y reimpresión se muestran arriba del panel abierto (antes quedaban tapados abajo). 27/10 (f) — <b>listado por código</b>: en \"Remitos de herrajes\", fila \"Listado por código\" (código de la lista, desde / hasta opcionales) → \"Imprimir envíos\": <code>despachoHerrajesListadoCodigo({codigo, desde, hasta}, token)</code> (despachos lectura) arma un PDF \"Envios_Herraje_<código>_…\" con todos los envíos de ese código (Despachos, Tablero —por el código guardado o el de la pieza— y anteriores), del más nuevo al más viejo: fecha, remito, cliente / destino, OC, pieza, tipo (de más, sin pendiente, tablero, anterior), cantidad, precio e importe, subtotal por año y total (unidades, importe, remitos). Si el buscador tiene un código de 7 dígitos se toma ese. 27/10 (e) — <b>X en TAREAS</b>: cuando con el remito una pieza de la OC queda completa (pendiente 0), <code>_marcarTareasHerrajeCompletas_</code> pone la X en Completado (columna P) y limpia En Proceso (T) en <b>todas</b> las tareas de esa OC + modelo cuya pieza (sacada del texto de la tarea con <code>extraerPiezaDeTarea_</code>, igual que el pendiente) coincide y no tenían X (ej. H12: corte y soldado). El mensaje dice cuántas tareas marcó. En un parcial no se toca TAREAS: lo enviado queda en Expediciones_Herrajes y el pendiente baja. Lo mismo al cargar remitos anteriores que completan una pieza. Ya no hace falta pasar por el Tablero para la X. El botón de despacho de herrajes del Tablero de Producción sigue funcionando y descuenta del mismo pendiente. Análisis de Costo usa <code>obtenerHerrajesDespachadosPorMes()</code>."
          },
          {
            titulo: "Compartir comprobante (WhatsApp / Email)",
            texto: "Después de generar cualquiera de los dos PDFs, <code>prepararBloqueCompartir(urlPdf, identificador)</code> arma dos links: uno a <code>api.whatsapp.com/send?text=...</code> (abre WhatsApp Web o la app según el dispositivo) y otro <code>mailto:</code> — ambos con el link de descarga del PDF ya redactado en el mensaje."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Despacho en lote — escanear piezas", texto: "En la solapa \"A. Despacho en Lote\", escanear o tipear cada Nº de Serie y Enter. Se van sumando a la lista de embarque del camión." },
          { titulo: "Marcar completo o parcial por pieza", texto: "Cada pieza de la lista tiene su propio Completo/Parcial. Si sale parcial, hay que anotar qué componentes van (ej: \"Cuba, Tanque\") — es obligatorio, no deja confirmar sin eso." },
          { titulo: "Cargar el remito y confirmar", texto: "Completar el Nº de Remito de Salida y confirmar — se genera el PDF automáticamente y se abre en una pestaña nueva." },
          { titulo: "Compartir el comprobante", texto: "Después de confirmar aparecen botones directos a WhatsApp y Email con el link del PDF ya cargado en el mensaje." },
          { titulo: "Reparaciones — verificar una serie", texto: "En la solapa \"B. Control de Reparación\", escanear o tipear el Nº de Serie y Verificar." },
          { titulo: "Si la pieza no estaba en reparación", texto: "Se abre el formulario de ingreso: cargar el Remito de Reingreso y el Detalle del Defecto detectado." },
          { titulo: "Si la pieza ya estaba en reparación", texto: "Se abre automáticamente el formulario de egreso/alta: cargar el Remito de Egreso y la Solución Técnica aplicada." },
          { titulo: "Guardar", texto: "Genera el PDF técnico correspondiente y ofrece los mismos botones de compartir por WhatsApp/Email." },
          { titulo: "Herrajes — elegir qué sale", texto: "Solapa \"C. Despacho de Herrajes\": aparecen las OC de herrajes con piezas pendientes (total, enviado y lo que falta). Escribí la cantidad que sale en \"Envío\" (o \"Todo\" / \"Todo lo pendiente de la OC\"); no deja poner más de lo que falta. El buscador filtra por OC, pieza, código o descripción." },
          { titulo: "Herrajes — código de la pieza", texto: "Cada pieza muestra su código de herraje de 7 dígitos. Si dice \"elegir\" (en naranja), escribí parte del código o la descripción y elegilo de la lista; queda guardado para la próxima vez. Sin código no deja confirmar." },
          { titulo: "Herrajes — datos del remito y confirmar", texto: "Cargá el N° de remito físico, la fecha, el cliente (obligatorios), el destino, la OC del cliente, transportista, chofer y patente (se sugieren los usados antes). Abajo se ve el resumen (unidades, piezas, parciales e importe). Confirmar registra el envío, abre la constancia PDF y ofrece WhatsApp / Email. \"Remitos de herrajes\" muestra los últimos remitos." },
          { titulo: "Herrajes — ver, corregir y reimprimir remitos", texto: "\"Remitos de herrajes\" abre la lista de remitos (buscador por remito, cliente, OC, código o pieza). Tocá uno para ver cada línea con su código de 7 dígitos, descripción, cantidad, precio e importe. Con ✎ corregís el código o el precio de una línea (precio en blanco = el de la lista; tildado, el código queda para esa pieza en adelante). \"Reimprimir constancia\" genera de nuevo el PDF (dice COPIA). Si una línea figura \"sin precio\", ese herraje no tiene costo en Código o falta publicar la lista desde Producto: cargale el precio con ✎." },
          { titulo: "Herrajes — cargar remitos anteriores", texto: "\"Cargar remitos anteriores\": copiá de tu planilla las columnas Fecha, Remito, Cliente, OC, Código, Cantidad (y si querés Precio y Destino) y pegalas. \"Revisar\" muestra cada línea en verde (se carga), gris (ya estaba) o rojo (error: fecha, código que no existe o que corresponde a varios herrajes). \"Cargar las líneas OK\" las registra; si la OC tiene esa pieza pendiente, se descuenta." }
        ]
      }
    },
    {
      id: "dashboard-general",
      categoria: "Planificación y Logística",
      nombre: "Tablero de Control de Despacho (FormularioDashboard)",
      estado: "activo",
      resumen: "Métricas de despacho: volumen mensual, mix de modelos, eficiencia logística y concentración de clientes.",
      tecnico: {
        intro: "Confirmado: es el <b>Módulo 6</b> del proyecto Cubas (mismo spreadsheet que Órdenes, Materiales y Despachos) — el botón del hub \"Tablero de Control de Despacho\" (<code>?v=dashboard</code>). <b>No confundir con el Tablero de Producción</b> (Módulo 7, otro proyecto, agrupa por OC+Modelo+estado de tarea) — este es puramente analítico/de solo lectura, sin ninguna función de escritura.",
        bloques: [
          {
            titulo: "obtenerMetricasDashboardM6()",
            texto: "Única llamada al servidor de todo el módulo — trae de una vez <code>anos</code> (para el filtro), <code>volumenProduccion</code> (cubas despachadas por período-modelo), <code>tiemposLogistica</code> (días promedio entre pedido y recepción de plegados) y <code>analisisClientes</code> (unidades por cliente y período). Todo se calcula del lado servidor recorriendo la hoja Cubas una sola vez; el filtrado por año/mes se hace después, en el cliente, sin volver a golpear el servidor — por eso los filtros responden instantáneo."
          },
          {
            titulo: "Los 4 gráficos (Chart.js)",
            texto: "<b>Cantidades Despachadas Mensuales</b> (línea): total de cubas por mes, con el label KPI del total del período filtrado arriba a la derecha. <b>Modelos de Cuba Despachados</b> (dona): mix de modelos del período filtrado. <b>Eficiencia Logística de Proveedores</b> (barras): promedio de días entre fecha de pedido y fecha de recepción del plegado — mide qué tan rápido responden los proveedores de chapa. <b>Concentración de Clientes</b> (barras): unidades despachadas por cliente en el período."
          },
          {
            titulo: "Sin sesión ni permisos de escritura",
            texto: "A diferencia de los otros 5 formularios de Cubas, este <b>no</b> usa el patrón <code>TOKEN_SESION</code>/<code>NIVEL_USUARIO</code>/<code>bloqueadoPorLectura</code> — no hace falta, porque no hay ningún <code>google.script.run</code> que escriba nada, es 100% lectura y visualización."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Filtrar por año", texto: "El desplegable de años se completa solo con los años que realmente tienen datos en Cubas." },
          { titulo: "Filtrar por mes", texto: "Se puede combinar con el filtro de año, o dejar \"Todos los Meses\" para ver el año completo." },
          { titulo: "Leer el KPI de total despachado", texto: "Arriba a la derecha del primer gráfico, muestra la suma de unidades del período filtrado actual." },
          { titulo: "Interpretar Eficiencia Logística", texto: "Cuanto más bajo el promedio de días, más rápido están respondiendo los proveedores de chapa en ese período." }
        ]
      }
    },
    {
      id: "desempeno-tiempos",
      categoria: "Ejecución en Planta",
      nombre: "Desempeño de Tiempos",
      estado: "activo",
      resumen: "Análisis de desviación de tiempos por operario, código y modelo — combina el histórico congelado (2023-2025) con TIEMPOS en vivo (2026).",
      tecnico: {
        intro: "Corrección de un dato viejo: este módulo <b>ya no corre en Netlify</b> — está migrado a Apps Script como el resto, con el mismo patrón <code>doGet</code> + <code>AuthLib.validarSesion</code>/<code>tienePermiso</code> (permiso <code>\"desempeno-tiempos\"</code>). El HTML (<code>DashboardEnVivo.html</code>) es un dashboard de análisis muy elaborado (~2200 líneas) con su propia paleta de colores basada en variables CSS — ajustada al lenguaje visual Sistema Mayo en fondo/paneles/bordes/texto, pero <b>sin tocar los colores semánticos</b> (azul=neutro, verde=bien, ámbar=atención, rojo=mal) que el propio dashboard usa para comunicar la calidad del dato, no como decoración de marca.",
        bloques: [
          {
            titulo: "Dos fuentes de datos combinadas",
            texto: "<code>obtenerRegistrosDashboard()</code> junta dos orígenes: el <b>histórico congelado</b> 2023-2025 (planilla <code>1gzW1747nhiYrzEdWRDj_98Tr2NJ5Gr0H_4rns7YkwSI</code>, hoja \"Historico\") y <b>TIEMPOS en vivo</b> 2026 (la misma planilla TIEMPOS de siempre). Ambos pasan por el mismo mapa de normalización de nombres antes de combinarse, para que un mismo operario nunca aparezca duplicado como dos entradas distintas por una diferencia de formato entre las dos fuentes."
          },
          {
            titulo: "Normalización de nombres — única fuente de verdad",
            texto: "<code>normNameDashboard_(v)</code> limpia el texto crudo (saca legajo, comas dobles, espacios) y lo pasa por un diccionario de variantes conocidas (<code>NAME_MAP_DASHBOARD_</code>) para unificar errores de tipeo históricos (ej. \"CASTRO WILLIAM\" → \"CASTRO, WILLIAM\", \"CAMUSSA, LUIS\" → \"CAMUSSA, LUCAS\"). <code>construirLegajoPorNombreDesdeTextos_()</code> arma un mapa único {nombre limpio → legajo} combinando las dos fuentes juntas, y <code>nombreCanonico_()</code> arma el texto final a mostrar (\"legajo - Nombre\" si hay legajo, si no, solo el nombre) — todo lo que este módulo muestra como nombre de operario pasa por estas mismas tres funciones, tanto en el dashboard principal como en Tiempos Muertos."
          },
          {
            titulo: "Filtros de calidad de dato al combinar",
            texto: "Al armar los registros del año en vivo, se descartan filas con Desviación fuera de ±300% (dato corrupto o tiempo estándar mal cargado) y con Tiempo Estándar vacío. La Desviación se guarda como <b>fracción</b> (0.03 = 3%), igual que la columna U real de TIEMPOS — el propio dashboard multiplica por 100 en sus funciones de promedio, nunca hay que multiplicarla antes de mandarla."
          },
          {
            titulo: "Tiempos Muertos — huecos sin tarea registrada",
            texto: "<code>obtenerTiemposMuertos()</code> arma, por operario y fecha, los intervalos de tarea real cargados en TIEMPOS, y calcula los \"huecos\" (≥10 minutos sin ninguna tarea activa) dentro de las ventanas horarias esperadas de cada tipo de día: <b>laboral</b> (7:00–15:48, con posible margen de entrada/salida temprana/tardía como \"extra\"), <b>sábado</b> (7:00–12:00, todo cuenta como extra), <b>feriado</b> (6:00–15:00, todo extra). Los descansos institucionales fijos (desayuno 9:00–9:15, almuerzo 13:00–13:30) se descuentan de cualquier hueco calculado — nunca cuentan como tiempo muerto."
          },
          {
            titulo: "Checkpoints de entrada/salida con tolerancia",
            texto: "<code>calcularCheckpointEntrada_()</code>/<code>calcularCheckpointSalida_()</code> redondean el horario real cargado a \"checkpoints\" fijos con 10 minutos de margen (ej. si el fin cargado es 15:52, se toma como checkpoint 15:48 — dentro de tolerancia, no genera hueco de \"extra\"; recién a partir de cierto margen salta al siguiente checkpoint, 16:48 o 17:48) — evita que pequeñas imprecisiones de carga generen huecos falsos."
          },
          {
            titulo: "Feriados — misma fuente que Empleado del Mes",
            texto: "<code>obtenerFeriados_()</code> lee (o crea, si no existe) la hoja \"Feriados\" en la planilla RRHH — Legajos, la misma que usa el cálculo de Empleado del Mes. Si la hoja no existe, la auto-crea precargada con el calendario 2026 completo — único punto de escritura de todo este módulo, y es un bootstrap idempotente, no una acción de usuario."
          },
          {
            titulo: "Reporte individual por operario (obtenerReporteTiemposOperario)",
            texto: "Arma, para un operario y mes puntual, el detalle día por día de tareas y huecos, separando minutos muertos en horario normal vs. extra. Usa <code>limpiarNombreParaAgrupar_()</code> para el desplegable de selección — agrupa todas las variantes de escritura del mismo operario bajo una sola entrada, mostrando el legajo si se encontró en alguna variante."
          },
          {
            titulo: "Bloque de datos embebido — no tocar",
            texto: "El HTML tiene un bloque <code>&lt;script type=\"application/json\" id=\"dasv-slot\"&gt;</code> con un string base64/comprimido enorme — es un dataset de respaldo para pruebas locales sin conexión al servidor. No tiene relación con la lógica en vivo ni con el estilo; se dejó completamente intacto en el restyle."
          },
          {
            titulo: "⚠ Botones del header — cuáles son reales hoy y cuáles son de la época de Netlify",
            texto: "El dashboard nació como una herramienta de escritorio: subías un Excel, generaba un HTML con todos los datos incrustados adentro, y ese HTML se subía a mano a Netlify. Cuando se migró a Apps Script con datos en vivo, esas funciones viejas <b>no se borraron</b> — quedaron conviviendo con la nueva. Hoy, al abrir el dashboard, aparecen <b>tres botones juntos</b> en el header:"
          },
          {
            titulo: "🔄 \"Actualizar en vivo\" — el único que hace algo útil hoy",
            texto: "Llama a <code>obtenerRegistrosDashboard()</code> del servidor y reconstruye todo el dashboard con los datos más frescos de TIEMPOS, sin recargar la página. Es el equivalente a \"traeme los números de ahora mismo\". <b>Es el único de los tres botones que tiene sentido usar en el día a día.</b>"
          },
          {
            titulo: "⬆ \"Actualizar datos\" y 💾 \"Guardar HTML\" — vestigios de la era Netlify, hoy sin uso real",
            texto: "\"Actualizar datos\" abre el modal viejo para subir un archivo Excel a mano (pensado para reemplazar el año completo). \"Guardar HTML\" genera un archivo único con todos los datos incrustados, pensado para subirlo manualmente a Netlify como <code>index.html</code> — el propio código lo dice en su tooltip (\"Ese archivo se puede subir solo a Netlify\"). <b>Ninguno de los dos tiene sentido con el esquema actual</b>: los datos ya vienen solos desde TIEMPOS, y ya no hay ningún Netlify al que subir nada. Quedaron ahí porque nunca se sacó ese código al migrar — no es que cumplan una función oculta, es código muerto todavía conectado a botones visibles. <b>No los toqué</b> (pediste no modificar mucho) — si en algún momento querés que los oculte o los saque del todo, es un cambio chico y lo puedo hacer aparte, avisando primero."
          },
          {
            titulo: "✔ El filtro de operarios por año YA funciona — confirmado en el código",
            texto: "La función <code>reconstruirListaOperariosPorAnio(anio)</code> reconstruye la lista de checkboxes de operarios mostrando <b>solo</b> a quienes tienen algún registro en el año elegido — se dispara automáticamente al tocar los botones rápidos \"2025\" / \"2026\" / \"Ambos\" de la barra lateral (función <code>fy(y)</code>). Es decir: si estás parado en 2026, la lista de operarios ya te muestra solo a los vigentes ese año, sin que tengas que hacer nada más. No es un problema pendiente — es una función que ya resolviste vos (o quien programó esto) y que sigue funcionando bien hoy."
          },
          {
            titulo: "Las 8 pestañas del dashboard — qué muestra cada una",
            texto: "Arriba de los gráficos hay 8 pestañas. Cada una tiene un propósito bien distinto — se explican una por una abajo, con el detalle real de cada gráfico (sacado literal de los títulos y subtítulos que ya tiene el propio dashboard, no inventado)."
          },
          {
            titulo: "1. Resumen — pantalla \"inteligente\", cambia según cuántos operarios elegiste",
            texto: "Si tenés <b>un solo operario</b> tildado en el filtro, el gráfico principal se enfoca 100% en esa persona: evolución mensual, con su mejor mes (verde) y peor mes (rojo) destacados arriba. Si tenés <b>varios operarios</b> tildados, en cambio, se muestra una tabla comparativa con desviación promedio, mejor mes, peor mes, cantidad de registros y estado de cada uno — pensada para comparar al grupo. Es la pestaña que más cambia de forma según el uso: sirve tanto para mostrarle a un operario puntual su propio desempeño, como para que un gerente compare a todo el equipo de un vistazo."
          },
          {
            titulo: "2. Evolución temporal — cómo viene el grupo mes a mes",
            texto: "Seis gráficos: evolución mensual de la desviación promedio del grupo completo; volumen de registros válidos por mes (para saber si un mes con mejor promedio es real o es porque hay poca data); desviación acumulada por mes; evolución de los 5 operarios con más registros; el mínimo mensual del grupo (el mejor desempeño de cada mes, como referencia); el máximo mensual (el peor, como alerta); y una banda que muestra el rango entre mínimo y máximo cada mes — cuanto más ancha esa banda, más disperso está el grupo ese mes."
          },
          {
            titulo: "3. Evolución × operario — la trayectoria de cada persona en el tiempo",
            texto: "Acá es donde se responde \"¿cómo viene fulano en los últimos meses?\": una línea por operario mostrando su evolución mes a mes (con el 0% como referencia del tiempo estándar exacto); un gráfico de barras agrupadas por mes para comparar operarios lado a lado; \"velocidad de cambio\" — cuánto mejoró o empeoró cada uno respecto al mes anterior (verde=mejoró, rojo=empeoró); y el peor mes y mejor mes individual de cada operario, para identificar tanto los picos críticos como el techo real de cada uno."
          },
          {
            titulo: "4. Por operario — la distribución, no solo el promedio",
            texto: "Complementa a \"Evolución × operario\" con una mirada estadística: dispersión de cada operario (el punto es su promedio, las barras el rango entre su mejor y peor registro); desvío mes a mes en barras apiladas; y un histograma que muestra cómo se reparten todos los registros individuales por rango de desviación — la forma de esa distribución dice si el operario es consistente (campana angosta) o irregular (dispersa)."
          },
          {
            titulo: "5. Por tarea — dónde está el problema: ¿en la persona, o en la tarea?",
            texto: "Acá se responde justo lo que preguntaste: <b>para una misma tarea, quién la hace mejor</b>. Incluye: desviación promedio por código de tarea (qué tareas generan más desvío en general, sin importar quién las hace); volumen de mediciones por tarea; desviación por tarea <b>y</b> operario cruzados (cómo varía la misma tarea entre distintas personas); evolución mensual de las 8 tareas más frecuentes (para ver si una tarea puntual está mejorando o empeorando con el tiempo); dispersión mín/prom/máx por tarea (tareas con rango amplio son más impredecibles, quizás por variabilidad del proceso más que del operario); y un <b>radar de desempeño</b> — compara a los 6 operarios más activos contra las 6 tareas más frecuentes en un mismo gráfico: cuanto más chica el área de un operario, mejor su rendimiento general across esas tareas."
          },
          {
            titulo: "6. Mapa de calor — la vista panorámica operario × mes",
            texto: "Una grilla con un operario por fila y un mes por columna — cada celda es la desviación promedio de esa persona ese mes, coloreada de verde oscuro (buen rendimiento) a rojo (alto desvío); celdas vacías son meses sin datos para esa persona. Es la forma más rápida de detectar patrones a simple vista: una fila entera roja señala a alguien con problema sostenido, una columna entera rojiza señala un mes malo para todo el equipo (posible causa externa: material, herramienta, etc.)."
          },
          {
            titulo: "7. 2025 vs 2026 — comparación interanual",
            texto: "Compara, operario por operario, su desempeño de un año contra el otro (solo incluye a quienes tienen datos en ambos años) — azul 2025, violeta 2026. Al lado, la variación exacta (2026 menos 2025: rojo si empeoró, verde si mejoró) y el promedio global de cada año, para ver si el equipo en conjunto mejoró o empeoró de un año al otro."
          },
          {
            titulo: "8. ⏱ Tiempos Muertos — la más importante, ahora también la más visible",
            texto: "Se agregó una clase CSS propia (<code>.tab-tm</code>) que la pinta en ámbar tanto en reposo como activa, distinguiéndola del resto (que quedan en el azul neutro de siempre) — dado lo importante que es (control de horas ociosas, impacto directo en costos), ahora salta a la vista en vez de perderse entre las demás."
          },
          {
            titulo: "Qué muestra Tiempos Muertos exactamente",
            texto: "4 KPIs arriba: tiempo muerto total en jornada normal, tiempo muerto en horas extra, el operario con más tiempo muerto acumulado, y la cantidad de días con algún hueco detectado — todo del período filtrado. Debajo, dos rankings en gráfico de barras (tiempo muerto en jornada normal, y por separado en horas extra — sábados, feriados, o extensión de jornada antes de las 7:00/después de las 15:48), y una tabla con el detalle numérico por operario: minutos muertos normal, extra, total, y días con hueco."
          },
          {
            titulo: "El informe en PDF — el detalle real, para discutir con el operario",
            texto: "Al pie de la pestaña hay un selector de operario + mes y el botón \"📄 Generar reporte PDF\" — llama a <code>obtenerReporteTiemposOperario(operario, ym)</code> en el servidor, que arma día por día la línea de tiempo completa de ese mes: cada tarea real cargada (con su horario y código) intercalada con cada hueco sin tarea, resaltado en color (amarillo si es hueco en horas extra, rojo si es en jornada normal), con el subtotal de minutos muertos de cada día y el total del mes al final. El PDF se genera 100% en el navegador (<code>html2pdf.js</code>) y se descarga directo — nada queda guardado en el servidor. Es exactamente el documento pensado para sentarse con un operario puntual y mostrarle, minuto a minuto, dónde estuvo sin tarea cargada ese mes."
          },
          {
            titulo: "9. 🔗 5901 unificada — prueba y terminación (5/11)",
            texto: "La tarea <b>5901</b> (Prueba hermética y Terminación de Cuba) reemplazó a la <b>5700/5701</b> (Prueba) y la <b>5800/5801</b> (Terminación). El histórico de TIEMPOS <b>no se modifica</b>: la equivalencia se aplica sólo al mostrar, con la misma tabla que Pañol › Producto (<code>EQUIV_TAREAS_DASH_</code> en el .gs, servida por <code>obtenerEquivalenciasTareas()</code>; <code>tareaEquivalente_(cod)</code> acepta el código de 4 dígitos o modelo+tarea). En la barra lateral, el tilde <b>\"Ver 5700/5701 y 5800/5801 como 5901\"</b> (viene marcado) hace que los registros viejos se cuenten como 5901 en todas las pestañas, <b>cada uno contra su propio estándar</b> (la desviación de cada registro no cambia); en el filtro de códigos la 5901 lleva la marca <b>+5701/5801</b>, en el Detalle por OT se ve \"5901 ← 5701\" y el CSV trae la columna \"Código original\"; en el Desempeño Individual (Cuadro 7) la tarea se ve \"5701 → 5901\". Sin el tilde se ven separadas como antes. La pestaña nueva <b>\"🔗 5901 unificada\"</b> compara <b>por OT</b>: histórico = minutos reales (tiempo unitario) de 5701 + 5801 de la misma OT (si una tarea se cargó en varios bloques se promedia; las OT con una sola de las dos se cuentan aparte y no entran) contra la 5901. KPIs (OTs históricas completas, OTs con 5901, desviación promedio de cada período, real 5901 vs histórico), gráfico de minutos por cuba por modelo (histórico vs 5901 y la línea del estándar 5901), desviación mensual de los dos períodos y la tabla por modelo (OTs, real, estándar y desviación de cada período y \"Real 5901 vs hist.\": − = hoy se tarda menos), con buscador y ⬇ CSV. Respeta los filtros de operario y período."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Filtrar por año/mes/operario/código", texto: "La barra lateral izquierda tiene botones rápidos de año (2025/2026/Ambos) — al tocarlos, la lista de operarios se actualiza sola mostrando solo a los vigentes ese año. También hay listas con checkbox para operarios y códigos de tarea puntuales, combinables entre sí." },
          { titulo: "Actualizar con los datos más recientes", texto: "Botón \"🔄 Actualizar en vivo\" en el header — trae los números de TIEMPOS actualizados al momento, sin recargar la página. Es el único de los tres botones del header que hace falta usar (los otros dos, \"Actualizar datos\" y \"Guardar HTML\", son de una versión anterior del sistema y hoy no cumplen ninguna función real)." },
          { titulo: "Ver el desempeño de un operario puntual", texto: "Tildá solo a esa persona en el filtro de operarios — la pestaña \"Resumen\" cambia sola a la vista enfocada en esa persona, con su mejor y peor mes destacados." },
          { titulo: "Comparar quién hace mejor una tarea puntual", texto: "Pestaña \"Por tarea\" — el gráfico \"Desviación por tarea y operario\" y el radar de desempeño muestran directamente quién rinde mejor en cada código de tarea." },
          { titulo: "Ver la evolución de alguien a lo largo del tiempo", texto: "Pestaña \"Evolución × operario\" para el detalle mes a mes de una persona, o \"Mapa de calor\" para la vista panorámica de todo el equipo a la vez." },
          { titulo: "Comparar un año contra el otro", texto: "Pestaña \"2025 vs 2026\"." },
          { titulo: "Revisar tiempos muertos", texto: "Pestaña \"⏱ Tiempos Muertos\" — KPIs, rankings y tabla por operario, separando jornada normal de horas extra." },
          { titulo: "Generar el informe PDF de un operario", texto: "Al pie de Tiempos Muertos, elegir operario y mes, y \"Generar reporte PDF\" — descarga el detalle día por día con cada hueco sin justificar, listo para mostrarle a esa persona." },
          { titulo: "Comparar la 5901 con la prueba y terminación viejas", texto: "Pestaña \"🔗 5901 unificada\": por modelo, los minutos reales por cuba de 5701 + 5801 (histórico) contra los de la 5901 y la desviación de cada período. Para ver las tareas viejas separadas en el resto del tablero, destildá \"Ver 5700/5701 y 5800/5801 como 5901\" en la barra lateral." }
        ]
      }
    },
    {
      id: "f-ca-26",
      categoria: "Ejecución en Planta",
      nombre: "Toma de Tiempos (F-CA-26) — Cronómetro Analítico",
      estado: "activo",
      resumen: "Cronometraje OIT por cuba (con paradas intermedias) + checklist de inspección de puesto, y un diagnóstico histórico de desviaciones sobre toda la hoja Registro.",
      tecnico: {
        intro: "Proyecto propio con `Código.gs` + `Index.html` separados (a diferencia de Carga de Tiempos, que genera el HTML embebido en el `.gs`). Dos vistas: <b>Cronómetro</b> (captura) y <b>Diagnóstico/Análisis</b> (histórico).",
        bloques: [
          {
            titulo: "Estructura de datos real (hoja Registro) — corregida",
            texto: "El mapeo anterior tenía un error de columna, confirmado ahora con el código real:",
            tabla: [
              ["A", "Código completo", "Modelo + Cód. Tarea concatenados — clave para buscar el Tiempo Estándar en Consolidado"],
              ["B", "Nº de Registro", "Consecutivo autoincremental"],
              ["C", "Modelo de cuba", ""],
              ["D", "Código Tarea", ""],
              ["E", "Operario", "Texto libre histórico o \"legajo - Apellido, Nombre\" ya normalizado"],
              ["F", "Tiempo Promedio (TO)", "Por cuba, antes del suplemento"],
              ["G", "Tiempo Suplementario", "16% fijo sobre F"],
              ["H", "Tiempo Cronometrado Total", "F + G — el tiempo real medido"],
              ["K", "Tiempo Estándar", "Lookup contra Consolidado por el código de columna A"],
              ["L", "Diferencia", "H − K"],
              ["M", "Porcentaje de desviación", "(H / K − 1) × 100"],
              ["Q", "Fecha/hora de carga", "Solo presente en registros cargados desde que se agregó esta columna — vacía en datos viejos"]
            ]
          },
          {
            titulo: "Hoja Procesos",
            texto: "980 filas — desglose de micro-pasos dentro de cada Cód. de Operación (ej. \"Colocar matriz a punto\", \"Cortar perfil ángulo largos\"). Es el nivel más granular del sistema."
          },
          {
            titulo: "Código de Suplementarios",
            texto: "Catálogo de motivos de parada/tiempo suplementario (Baño, Tomar agua/café, Cobrar RRHH, etc.), usado para justificar diferencias entre tiempo cronometrado y estándar."
          },
          {
            titulo: "getDiagnostico() — el corazón de la vista de Análisis",
            texto: "Lee toda la hoja Registro (cientos de filas acumuladas históricamente) y arma de una sola vez los KPI generales, el agrupado por operario y por tarea, y la lista plana completa para el drill-down del frontend. Cada fila pasa por <code>procesarFilaRegistro_()</code>, que clasifica el resultado en 5 tipos: <code>ok</code> (válida), <code>vacia</code> (sin dato, no se reporta), <code>sin_estandar</code> (el código Modelo+Tarea es válido pero no tiene Tiempo Estándar cargado en Consolidado), <code>tiempo_invalido</code> (la columna H no tiene un número real), <code>posible_mantenimiento</code> (ver bloque aparte)."
          },
          {
            titulo: "Bug corregido — \"Error al calcular el diagnóstico\"",
            texto: "El síntoma real: el servidor terminaba de calcular todo bien y rápido (confirmado en el panel de Ejecuciones — \"Completada\", ~2 segundos), pero la respuesta se rompía recién en el paso de empaquetarla para el navegador — un tipo de falla que ni el editor ni el panel de Ejecuciones muestran, porque pasa después. La causa más probable: la columna Q (fecha) podía viajar como objeto <code>Date</code> crudo de JavaScript en vez de texto, y una fecha inválida/corrupta rompe la conversión a JSON. Se blindó <code>procesarFilaRegistro_()</code> para que la fecha siempre se convierta a texto simple antes de mandarla, y además cada fila se procesa dentro de su propio <code>try/catch</code> — una fila con datos corruptos ya no puede tirar abajo el diagnóstico completo."
          },
          {
            titulo: "⚠ Incidente grave del día — createTemplateFromFile corrompía el archivo entero",
            texto: "Al agregar el botón de Manual, el <code>doGet</code> se cambió de <code>HtmlService.createHtmlOutputFromFile('Index')</code> a <code>createTemplateFromFile('Index')</code> + <code>.evaluate()</code>, para poder inyectar <code>&lt;?!= token ?&gt;</code>. Con un archivo tan grande (~2000 líneas de React), ese mecanismo de plantillas de Apps Script terminaba <b>escapando caracteres del bloque de script entero</b> (<code>=</code>, <code>{</code>, <code>}</code> aparecían convertidos a <code>\\x3d</code>, <code>\\x7b</code>, <code>\\x7d</code>) antes de mandarlo al navegador — rompiendo el parser de Babel en un punto del código que no tenía nada que ver con el cambio real. Costó varias rondas de diagnóstico entender que el problema no estaba en la lógica, sino en el mecanismo de servido del HTML."
          },
          {
            titulo: "Solución — leer el token directo de la URL, sin plantillas",
            texto: "El <code>doGet</code> volvió a <code>createHtmlOutputFromFile('Index')</code> (sin motor de plantillas). El token de sesión <b>ya viene en la URL</b> de la página (<code>...exec?token=...</code>) — se lee del lado del cliente con <code>new URLSearchParams(window.location.search).get('token')</code>, sin que el servidor tenga que tocar el archivo para nada. <b>Lección para todo el sistema</b>: si un módulo ya recibe el token por query string en la URL (todos lo reciben, porque así arma el link cada módulo desde el hub), <b>no hace falta <code>createTemplateFromFile</code> para pasárselo al cliente</b> — alcanza con leerlo del lado del navegador. El motor de plantillas de Apps Script solo hace falta si hay que insertar contenido calculado del lado del servidor que el cliente no podría obtener por su cuenta."
          },
          {
            titulo: "Panel de filas con problema — colapsado en una sola línea",
            texto: "En vez de saltear en silencio las filas incompletas, <b>todo</b> lo que no sea una fila realmente vacía se reporta con su número de fila real y el motivo. El panel general es un <b>botón único colapsado</b> (cantidad total + desglose por tipo), que se expande recién al hacer click — así no tapa el resto de la pantalla aunque haya decenas de filas. Adentro, cada fila tiene su propio acordeón individual (también colapsado por defecto) con un link directo a esa fila en la planilla real y un botón \"Verificar de nuevo\" que re-chequea solo esa fila puntual (<code>verificarFilaRegistro()</code>) sin recalcular las ~800 — si ya se corrigió, se marca con ✔ verde en el momento, sin recargar la página."
          },
          {
            titulo: "⚠ Cuarta categoría — \"Posible registro de mantenimiento (no producción)\"",
            texto: "Se descubrió que buena parte de las filas \"sin estándar\" en realidad <b>no son registros de producción de cuba en absoluto</b> — son mediciones de mantenimiento de máquinas (fresadora, sierra sin fin, limadora, computadoras, perforadora, torno, rectificadora, balancín, transpallet) cargadas históricamente, de la época en que esas actividades no tenían un código de tarea asignado — así que se tipeó el nombre de la máquina directo en las columnas de Modelo/Tarea. <code>procesarFilaRegistro_()</code> las detecta por una lista de palabras clave (armada a partir de ejemplos reales, buscando en Modelo+Tarea+código concatenado) y también marca como sospechoso cualquier Código de Tarea que sea literalmente \"0\". Se clasifican aparte (etiqueta violeta), distinguiéndolas de \"Sin Tiempo Estándar\" real (código válido, pero sin cargar en Consolidado)."
          },
          {
            titulo: "Cómo se corrigen estas filas — sin perder el historial",
            texto: "El criterio es el mismo para las 4 categorías de problema: <b>codificar, nunca borrar ni mover</b>. Se abre el link \"Editar en la planilla\", se corrige el Modelo/Código de Tarea con el código real que corresponda, y se aprieta \"Verificar de nuevo\" — si ahora encuentra el Tiempo Estándar en Consolidado, la fila pasa a <code>ok</code> y se cuenta en el diagnóstico general; si no, sigue marcada hasta que se resuelva. El registro histórico de esa medición nunca se pierde, solo se completa el código que en su momento no existía."
          },
          {
            titulo: "Top 10 Mayor Desviación — solo personal activo",
            texto: "<code>getDiagnostico()</code> cruza cada operario contra el mismo padrón de <code>OPERARIOS</code> (Estado=ACTIVO) que usa <code>obtenerOperariosActivos()</code>, marcando cada uno con una bandera <code>activo</code>. El gráfico de Top 10 filtra a los inactivos automáticamente."
          },
          {
            titulo: "Tabla \"Por Operario\" — activos primero, con filtro Activos/Inactivos",
            texto: "La tabla completa (a diferencia del Top 10) sigue mostrando a todo el mundo, para no perder el historial — pero ahora los activos aparecen siempre primero como criterio estable, sin pisar el orden de columna elegido dentro de cada grupo. Se agregaron 3 botones (Todos / Activos / Inactivos) al lado del buscador de texto existente, para filtrar rápido sin tener que escribir el nombre."
          },
          {
            titulo: "Normalización de operarios (NormalizarOperariosFCA26.gs) — la parte más peleada del día",
            texto: "Mismo criterio final que en NC: formato <code>legajo - Apellido, Nombre</code>, RRHH — Legajos como fuente de verdad. Es una <b>herramienta de mantenimiento aparte</b> (no forma parte del flujo diario), pensada para correr una vez y volver a usar solo si aparecen más datos viejos sin normalizar."
          },
          {
            titulo: "Cómo funciona el emparejamiento automático",
            texto: "<code>construirPadronRRHHPorApellido_()</code> arma un padrón de RRHH agrupado por apellido normalizado (sin tildes, mayúsculas) — <b>a propósito no filtra por Estado=ACTIVO</b>, porque Registro es un historial de años con gente que ya no trabaja más ahí y hay que poder identificarla igual (distinto del filtro de activos del Top 10, que es una necesidad aparte, y que sí filtra). Para cada valor de texto libre en la columna Operario, <code>extraerApellidoYResto_()</code> separa el apellido del \"resto\" (nombre completo o solo la inicial, como venga tipeado: \"Rigo, J\" o \"Carrizo Carlos\"). Si hay un solo apellido coincidente en RRHH, es <code>OK</code> directo. Si hay varios (apellido repetido), se usa el \"resto\" para desambiguar — si el nombre real en RRHH empieza con lo que vino en el texto original (nombre completo o solo la inicial), se resuelve solo; si sigue habiendo empate, queda <code>AMBIGUO</code>."
          },
          {
            titulo: "Los dos pasos obligatorios, en orden — y el bug que hubo en el primero",
            texto: "<code>normalizarOperariosFCA26_DryRun()</code> arma la hoja <code>Log_Normalizacion_Operarios</code> (Fila / Valor Original / Estado / Propuesta) <b>sin tocar ningún dato real</b>. <code>normalizarOperariosFCA26_Aplicar()</code> escribe en Registro solo lo marcado \"OK\". <b>Bug real que hubo y se corrigió</b>: la primera versión de <code>Aplicar()</code> volvía a correr el emparejamiento automático desde cero en vez de leer la hoja de log — por eso, cuando Walter corregía a mano los casos AMBIGUO/SIN_MATCH directo en el log (cambiando el Estado a OK con la propuesta correcta), esas correcciones nunca se aplicaban. Se corrigió para que <code>Aplicar()</code> lea la hoja de log tal cual está en ese momento, columna por columna — respetando cualquier corrección manual."
          },
          {
            titulo: "Resultados reales de la corrida completa",
            texto: "Sobre 779 filas de Registro: primera pasada (matching solo por apellido) → 240 OK, 30 ambiguos, 509 sin match. Al agregar el desempate por \"resto\" (nombre/inicial) → subió a 651 OK, 91 ambiguos, 37 sin match. Con las correcciones manuales de Walter sobre el log, quedaron todos resueltos — la columna E de Registro terminó 100% en formato <code>legajo - Apellido, Nombre</code>."
          },
          {
            titulo: "Visual normalizado a Sistema Mayo",
            texto: "El logo vectorial custom (componente <code>MayoLogo</code>, un SVG propio con las letras dibujadas) se reemplazó en el header de pantalla por la caja blanca \"MAYO\" en rojo estándar — se dejó intacto el uso del logo vectorial dentro del PDF exportado (fondo blanco, mismo criterio que los PDFs de NC). Se fijó la tipografía (<code>Segoe UI</code>) explícita en la config de Tailwind. El acento principal (header, pestañas activas, botón de Iniciar/Pausar) ya estaba en rojo Mayo de una corrección anterior — las acciones secundarias (buscar OT, imprimir, subir foto) quedan en azul a propósito, mismo patrón rojo=primario/azul=secundario que el resto del sistema."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Iniciar el cronómetro", texto: "Elegir Modelo y Código de Tarea, apretar \"Iniciar Reloj\"." },
          { titulo: "Paradas intermedias", texto: "Durante la medición se pueden marcar paradas — son los tiempos que quedan fuera del proceso en sí (esperas, interrupciones), se registran aparte del tiempo productivo." },
          { titulo: "Levantar los pasos de la tarea", texto: "Se van marcando los micro-pasos del proceso a medida que se completan (de la hoja Procesos)." },
          { titulo: "Checklist de inspección de puesto", texto: "Al cerrar la medición, marcar si corresponde o no cada punto: Proceso, MP (materia prima), Pulido, Ergonomía, Elementos de Seguridad." },
          { titulo: "Ver el diagnóstico histórico", texto: "Pestaña \"Diagnóstico / Análisis\" — KPIs generales, Top 10 de mayor desviación (por operario o por tarea), y detalle por operario/tarea." },
          { titulo: "Filtrar la tabla de operarios", texto: "Los activos aparecen siempre primero. Con los botones \"Todos / Activos / Inactivos\" al lado del buscador se puede acotar rápido, además de poder escribir el nombre." },
          { titulo: "Revisar filas con problema", texto: "El cartel rojo arriba está colapsado por defecto — un click lo despliega. Cada fila listada tiene un link directo para corregirla en la planilla y un botón para verificar si ya quedó bien, sin recalcular todo el diagnóstico de nuevo. Siempre se corrige el dato (nunca se borra la fila), para no perder el historial." }
        ]
      }
    },
    {
      id: "mantenimiento",
      categoria: "Ejecución en Planta",
      nombre: "Mantenimiento — máquinas, repuestos e intervenciones",
      estado: "activo",
      resumen: "Inventario de todas las máquinas con su ficha y fotos, repuestos (códigos 7000-8999) vinculados a máquinas, modelos, tipos o procesos, registro de intervenciones correctivas y preventivas con la salida del repuesto usado, y estadísticas por máquina.",
      tecnico: {
        intro: `Mismo proyecto atado a "consumos" que el Pañol y el Depósito: archivos ` +
               `<code>Panol_Mantenimiento.gs</code> + <code>MantenimientoModal.html</code> (se arma ` +
               `desde <code>mantenimiento_src.html</code> con el CSS del Pañol y el bloque de puestos ` +
               `<code>pue_ui.js</code>). Usa las hojas de <code>Panol_Puestos.gs</code> (Maquinas, ` +
               `Puestos_Trabajo, Historial_Puestos). Se abre desde el botón <b>"Mantenimiento"</b> ` +
               `del Tablero, que arma <code>/exec?v=mantenimiento&amp;token=…</code>; ` +
               `<code>panolDoGet</code> lo deriva a <code>mantenimientoDoGet</code>. Permiso AuthLib ` +
               `<code>"mantenimiento"</code> (o <code>admin</code>): nivel <b>lectura</b> consulta; ` +
               `<b>edicion</b>/<b>admin</b> carga repuestos, intervenciones, fotos y cambia máquinas ` +
               `(también en Depósito › Puestos y máquinas).`,
        bloques: [
          {
            titulo: "Preparación (una sola vez)",
            texto: `(1) Dar el permiso <code>mantenimiento</code> en AuthLib (Control_de_Accesos) a cada ` +
                   `persona de mantenimiento: <b>lectura</b> solo consulta; <b>edicion</b> carga ` +
                   `repuestos, stock, intervenciones, fotos y cambia máquinas; <b>admin</b> todo (el ` +
                   `permiso <code>admin</code> general también entra). Administración (permiso insumos) ` +
                   `puede editar puestos y máquinas. El nivel se guarda 5 minutos en caché por usuario: ` +
                   `si se cambia el permiso, esperar o tocar "↻ Actualizar". (2) En el editor, ejecutar ` +
                   `<code>mantenimientoPrepararHojas</code>: crea las cuatro hojas con sus encabezados en ` +
                   `la planilla consumos y la carpeta de fotos en Drive, y pide autorizar Drive (aceptar). ` +
                   `Si no se ejecuta, cada hoja se crea sola al guardar su primer dato (por eso ` +
                   `<code>Mant_Intervenciones</code> no aparece hasta la primera intervención). (3) El ` +
                   `botón Mantenimiento del Tablero tiene que apuntar al /exec del proyecto del Pañol con ` +
                   `<code>data-usa-v="true"</code> (index.html del hub).`
          },
          {
            titulo: "Dónde se guarda cada cosa",
            tabla: [
              ["Intervenciones", "consumos › Mant_Intervenciones", "Una fila por intervención (ID MI-00001…); al editar con ✎ se actualiza la misma fila"],
              ["Salida de repuestos", "consumos › hoja de movimientos", "TIPO MANTENIMIENTO, DEPOSITO MANTENIMIENTO, MAQUINA SOLDAR = máquina, OBS = \"Intervención MI-… · máquina · falla\""],
              ["Ingresos y ajustes de repuestos", "consumos › hoja de movimientos", "TIPO INGRESO MANTENIMIENTO / AJUSTE MANTENIMIENTO, ORIGEN MODAL MANTENIMIENTO"],
              ["Stock de cada repuesto", "Insumos › InsumosCod › Stock", "Códigos 7000-8999 con Deposito = MANT"],
              ["Ficha del repuesto", "consumos › Repuestos_Ficha", "Marca, N° de parte, modelo de uso, equivalencias, proveedores, ubicación"],
              ["Dónde se usa cada repuesto", "consumos › Repuestos_Vinculos", "Máquina, modelo, tipo o proceso"],
              ["Fotos", "consumos › Mant_Fotos + Drive \"Sistema Mayo - Mantenimiento - Fotos\"", "La hoja tiene el id del archivo; borrar = ESTADO BORRADA y el archivo a la papelera"],
              ["Máquinas y puestos", "consumos › Maquinas / Puestos_Trabajo", "Las mismas que usa el Pañol (ver módulo Pañol › Puestos de trabajo y máquinas)"],
              ["Cambios de máquina y estados", "consumos › Historial_Puestos", "Asignaciones, ⇄ con motivo, REPARACION / ACTIVO por intervención"],
              ["Numeración", "ScriptProperties mnt_seq", "Contador de IDs de intervenciones, vínculos y fotos"]
            ]
          },
          {
            titulo: "Repuestos: códigos 7000-8999 en InsumosCod",
            texto: `Cada repuesto es un renglón de InsumosCod con código entre 7000 y 8999 y ` +
                   `<b>Deposito = MANT</b>: no aparece en el pañol ni en el depósito mayorista ` +
                   `(<code>depCatalogo_</code> lo saltea). Su columna <b>Stock</b> es el stock del ` +
                   `<b>depósito de mantenimiento</b>. El alta toma el primer código libre desde el 7001 ` +
                   `(o el que se escriba dentro del rango). El detalle va en la hoja ` +
                   `<code>Repuestos_Ficha</code>.`,
            tabla: [
              ["Repuestos_Ficha", "CODIGO, MARCA, N PARTE, ESPECIFICACION, MODELO DE USO, EQUIVALENCIAS", "Datos del repuesto (N° de parte del fabricante, modelo en que se usa, otros códigos que sirven)"],
              ["Repuestos_Ficha", "PROVEEDOR HABITUAL, PROVEEDOR ALTERNATIVO, UBICACION, OBSERVACIONES", "Compra y lugar en el depósito"],
              ["Repuestos_Vinculos", "ID, CODIGO, NIVEL, VALOR, CANTIDAD, OBSERVACION", "NIVEL = MAQUINA (código), MODELO, TIPO (ej. MAQUINA DE SOLDAR) o PROCESO (ej. MIG); se combinan. En lote (2026-12-10 a): mantenimientoVincularLote({nivel, valores, codigos, modo: agregar | igualar, cantidades}) escribe las altas en una sola vez; igualar (un solo destino) deja exactamente esos repuestos en ese nivel/valor"],
              ["Mant_Intervenciones", "ID (MI-00001), FECHA, CODIGO (máquina), PUESTO, TIPO, ESTADO, FALLA, ESTADO / ACTIVIDAD, DESCRIPCION, TECNICO, OT DEL OPERARIO", "CORRECTIVO / PREVENTIVO; ABIERTA / CERRADA. FALLA = '4 · Cable | 2 · Llave' y ESTADO / ACTIVIDAD en el mismo orden; DESCRIPCION = lo que informó el operador"],
              ["Mant_Intervenciones", "MINUTOS PARADA, MINUTOS TRABAJO, REPUESTOS, COSTO REPUESTOS, FECHA CIERRE, OBSERVACION, ALTA, USUARIO", "Desde 2026-11-20 en minutos (antes HORAS; se leen igual por alias). REPUESTOS = '7001 x2; 8003 x1'"],
              ["Mant_Intervenciones", "FECHA ENVIO SERVICE, N* FACTURA / REMITO, COSTO $, FECHA INGRESO", "Taller externo: con envío queda ABIERTA y la máquina en REPARACION; FECHA INGRESO la cierra (FECHA CIERRE = ingreso)"],
              ["FALLAS", "ABREVIACION DE COD, TIPO, COD falla, ITEM, ESTADO / ACTIVIDAD", "Preventivo sin novedades: FALLA = SIN NOVEDAD (no hace falta cargarlo en la hoja). Un renglón por estado o actividad. Prefijo = 2 primeras letras del código de la máquina. Caché 10 min (mnt_fallas_v1)"],
              ["Mant_Fotos", "ID, TIPO, CODIGO, ARCHIVO, NOMBRE, FECHA, USUARIO, ESTADO", "Fotos de máquinas, repuestos e intervenciones (ARCHIVO = id de Drive)"]
            ]
          },
          {
            titulo: "Movimientos de stock",
            texto: `Todo queda en consumos con <b>DEPOSITO = MANTENIMIENTO</b> y ORIGEN "MODAL ` +
                   `MANTENIMIENTO": <b>INGRESO MANTENIMIENTO</b> (compra; si se escribe precio y ` +
                   `proveedor, actualiza InsumosCod), <b>AJUSTE MANTENIMIENTO</b> (cantidad contada; ` +
                   `pide motivo) y <b>MANTENIMIENTO</b> (salida en una intervención, con la máquina en ` +
                   `MAQUINA SOLDAR, el puesto y el ID de la intervención en la observación). Si no ` +
                   `alcanza el stock, la intervención no se registra salvo que se marque "sacar igual".`
          },
          {
            titulo: "Máquina parada",
            texto: `Al abrir una intervención con "la máquina queda parada", la máquina pasa a ` +
                   `<b>REPARACION</b> (no se puede elegir al entregar en el pañol) y al cerrarla vuelve ` +
                   `a ACTIVO; los dos pasos quedan en Historial_Puestos (TIPO MANTENIMIENTO). El ` +
                   `reemplazo de una máquina en su puesto sigue siendo "⇄ Cambiar máquina" ` +
                   `(<code>puestosCambiarMaquina</code>).`
          },
          {
            titulo: "Fotos",
            texto: `El navegador achica la foto a 1600 px (JPEG) y <code>mantenimientoSubirFoto</code> ` +
                   `la guarda en la carpeta de Drive "Sistema Mayo - Mantenimiento - Fotos" ` +
                   `(ScriptProperties <code>mnt_carpeta_fotos</code>), compartida con enlace para ver ` +
                   `la miniatura (nombre del archivo: TIPO_CODIGO_aaaammdd_hhmmss.jpg, máximo 8 MB). Se ` +
                   `pueden elegir varias: el navegador las sube de a una (<code>subirFotos</code>). En un ` +
                   `alta las fotos quedan en espera en el navegador y se suben después de crear la ` +
                   `máquina (<code>puestosGuardar</code> devuelve el código) o el repuesto. Al subir o ` +
                   `borrar solo se redibujan las galerías, así no se pierde un formulario a medio ` +
                   `completar. Si la miniatura no carga, <code>mantenimientoFotoDatos</code> manda la ` +
                   `imagen. Borrar una foto la marca BORRADA y manda el archivo a la papelera. La ` +
                   `primera vez Apps Script pide autorizar Drive.`
          },
          {
            titulo: "Estadísticas",
            texto: `<code>mantenimientoEstadisticas(meses)</code>: por máquina, correctivos, ` +
                   `preventivos, horas de parada y de trabajo (los minutos de la hoja / 60), costo de ` +
                   `repuestos más el costo del service externo, última intervención ` +
                   `y <b>MTBF</b> (días promedio entre correctivos); totales por mes y repuestos más ` +
                   `usados. Es la base para armar el plan de preventivos (próxima etapa, junto con la ` +
                   `importación de la planilla histórica de reparaciones y del esquema de preventivos). ` +
                   `Desde 2026-12-10 b recibe <code>{meses, desde, hasta, maquina, tipoMaq, puesto, tipoInt, repuesto, falla, tecnico}</code> ` +
                   `(sigue aceptando solo los meses) y devuelve además <b>porTipo</b>, <b>fallas</b> (cada código de FALLA por separado), ` +
                   `<b>tecnicos</b>, <b>repuestos</b> con costo (cantidad × precio actual), <b>detalle</b> de las intervenciones filtradas ` +
                   `(hasta 300) y <b>opciones</b> para los filtros (salen del período, sin los demás filtros).`
          },
          {
            titulo: "Pestaña Puestos y asignación",
            texto: `Es la misma pantalla de administración de puestos y máquinas del Depósito ` +
                   `(<code>pue_ui.js</code>, <code>PUE.admin</code>) y escribe en las mismas hojas. ` +
                   `Muestra cada puesto con su máquina; en los puestos sin máquina, un selector para ` +
                   `asignar una libre; "⇄ Cambiar máquina" en los que tienen; ✎ para editar. ` +
                   `<b>"⤓ Tomar de los retiros"</b> (<code>puestosTomarDeRetiros(simular)</code>): ` +
                   `primero muestra una tabla puesto / máquina usada / resultado ("se asignaría", "ya", ` +
                   `"puesto con …", "máquina en …", "no existe") y con "Asignar N" aplica solo las que ` +
                   `dicen "se asignaría". Las asignaciones también llegan solas desde cada retiro del ` +
                   `pañol (ver Pañol › Puestos de trabajo y máquinas). Los puestos que guardan varias ` +
                   `máquinas (MANT y PANOL) van primero y muestran la lista de sus máquinas con su estado, ` +
                   `"Mover" en cada una (<code>puestosMoverMaquina</code>) y "+ Agregar máquina" (elige entre ` +
                   `todas las que no están de baja, mostrando dónde está cada una).`
          },
          {
            titulo: "Torcha y regulador de cada máquina de soldar",
            texto: `Desde el 21/10 cada máquina de soldar o de plasma puede tener <b>una torcha y un ` +
                   `regulador</b> vinculados (no es obligatorio). Son equipos con código propio en la hoja ` +
                   `<code>Maquinas</code>: se dan de alta como cualquier máquina con tipo "TORCHA …" o ` +
                   `"REGULADOR …" (código automático <b>TC-</b> / <b>RG-</b> + N° interno; no se eligen al ` +
                   `entregar en el pañol), con marca, modelo, serie, fotos e intervenciones propias. El ` +
                   `vínculo es la columna nueva <b>MONTADO EN</b> del accesorio (código de la máquina); ` +
                   `<code>pueCliente_</code> devuelve en cada máquina de soldar/plasma sus campos ` +
                   `<code>torcha</code> y <code>regulador</code>. <code>puestosMontarAccesorio({maquina, ` +
                   `tipo, accesorio, motivo, destinoSale})</code>: monta, cambia o saca; pide motivo si la ` +
                   `máquina ya tenía uno (lo reemplaza) o si el accesorio estaba en otra máquina; el que ` +
                   `sale va al Pañol (reserva), a Mantenimiento (queda EN REPARACION) o sin lugar. El ` +
                   `accesorio sigue a su máquina: si la máquina cambia de puesto o va al taller, la torcha y ` +
                   `el regulador van con ella. Cada cambio queda en Historial_Puestos (TIPO ACCESORIO, ` +
                   `CAMPO TORCHA/REGULADOR, valor anterior y nuevo con el motivo).`
          },
          {
            titulo: "Placa, y torcha / regulador / placa a la vista en el pañol (13/11)",
            texto: `Cada máquina de soldar o de plasma lleva ahora tres equipos: <b>torcha</b>, <b>regulador</b> y <b>placa</b> (<code>PNL_ACCESORIOS</code> suma PLACA; las placas se dan de alta como máquina de tipo \"PLACA …\" y el código se arma solo con <b>PM-</b>). ` +
                   `Se asignan igual que la torcha y el regulador, en Puestos y asignación (\"Placa: + asignar / ⇄ cambiar\", <code>puestosMontarAccesorio</code> con tipo PLACA). ` +
                   `En el <b>retiro del pañol</b> (y la entrega directa), debajo de la máquina del puesto se ve \"Torcha TC-3 · Regulador RG-2 · Placa PM-1\" (<code>PUE.accLinea</code>). ` +
                   `Los <b>consumibles</b> de la torcha, el regulador y la placa montados cuentan como de la máquina (R7 en <code>pueAplicar_</code> y el aviso en pantalla, <code>PUE.consDe</code>): por ejemplo una tobera cargada como consumible de la torcha ya no salta como \"no es consumible de la máquina\". ` +
                   `En <b>Herramientas</b> cada soldadora muestra sus tres equipos y cada torcha / regulador / placa dice en qué máquina está montada (se puede buscar por cualquiera de los códigos). Las placas se ven en el pañol por defecto. ` +
                   `<b>Cargados por puesto (versión 2026-11-13 e)</b>: una torcha, regulador o placa que en la hoja Maquinas tiene escrito el <b>PUESTO</b> de trabajo (por ejemplo TO-1 en SOLD-18) y la columna MONTADO EN vacía se toma como montada en la máquina de ese puesto (<code>pueDerivarAccesorios_</code> en <code>pueLeer_</code>); \"SOLD-9\" y \"SOLD-09\" son el mismo puesto (<code>pueClavePuesto_</code>). Si hay dos del mismo tipo en un puesto se toma el primero. ` +
                   `Lo escrito en MONTADO EN siempre manda. Para dejarlo escrito en la hoja: <code>puestosFijarAccesoriosDePuesto()</code> desde el editor. ` +
                   `<b>Versión 2026-11-13 f</b>: si el puesto no tiene MAQUINA HABITUAL cargada, la torcha / regulador / placa se monta en la máquina de soldar o plasma que en la hoja tiene ese mismo PUESTO; si no hay ninguna queda \"sin máquina en el puesto\". ` +
                   `<code>puestosDiagnosticoAccesorios()</code> (desde el editor, ver Registros) lista cada torcha, regulador y placa con su puesto, la máquina donde quedó montada y por qué (escrito en MONTADO EN, tomado del puesto, repetido o sin máquina). ` +
                   `<b>⇄ Cambiar máquina</b>: la lista \"Entra\" ya no ofrece torchas, reguladores, placas ni herramientas de mano; si sale una soldadora o plasma solo ofrece soldadoras o plasmas, cada una con su [T: … R: … P: …]. Debajo de \"Sale\" se ve su torcha, regulador y placa (\"se van con la máquina\"). ` +
                   `Antes del cambio, los accesorios tomados del puesto se dejan escritos en MONTADO EN de su máquina, así no pasan a la que entra; el servidor rechaza un accesorio como máquina que entra.`
          },
          {
            titulo: "Velocidad: medir, abrir cada planilla una vez y precalentar (versión 2026-11-13 g)",
            texto: `Archivo nuevo <code>Panol_Rendimiento.gs</code>. <b>1) Medir</b>: cada llamada de los modales de Pañol, Depósito, Mantenimiento, Producto y Precios (todo lo que pasa por <code>pnlEnvolver_</code>) queda registrada con su tiempo total, los pasos más lentos (en las aperturas: acceso, operarios, catálogo, puestos, tubos, alertas, pases, intervenciones, repuestos, plano…), cuántas planillas abrió y cuánto tardó en abrirlas, y cuántos datos salieron de la caché. ` +
                   `Se ve en <code>…/exec?v=perf</code> (las últimas 400 llamadas de las últimas 6 h): tabla por llamada con veces, promedio, "9 de cada 10 bajo", máximo, planillas por llamada y caché ✔/✘; verde hasta 2,5 s, amarillo hasta 6 s, rojo más. ` +
                   `En cada pantalla, abajo a la izquierda, <b>⏱</b> muestra lo que tardó la última llamada; al tocarlo se ven las últimas 60 con "Servidor" (lo que tardó nuestro código) y "Espera" (arranque del script y viaje: lo pone Google). La primera carga de cada pantalla también se informa al servidor como "PANTALLA …". ` +
                   `<b>2) Una sola apertura</b>: <code>pnlLibro_(id)</code> reemplaza a <code>SpreadsheetApp.openById</code> en todos los archivos del pañol: cada planilla se abre una vez por llamada (antes la misma planilla se abría varias veces al abrir un modal) y <code>pnlHojaPorGid_</code> recuerda la hoja. ` +
                   `<b>3) Precalentado</b>: <code>panolPrecalentar</code> corre cada 10 minutos (cada 15 desde 2026-11-26 a) de lunes a sábado de 5:30 a 18:30 y deja en caché operarios, catálogo del pañol y del depósito, puestos y máquinas, repuestos, familia/tipo, minutos de TIEMPOS y consumos de 180 días. Las cachés ahora duran 15 min (catálogos, puestos, repuestos) y 30 min (operarios); se siguen borrando al registrar movimientos o guardar desde el sistema. Al abrir, el modal ya no relee RRHH: usa la caché de operarios. ` +
                   `<b>4) Al editar a mano</b>: <code>panolAlEditar</code> (activador "al editar" en las planillas de insumos, consumos y RRHH) borra la caché de lo tocado: InsumosCod → catálogos y repuestos; Maquinas o Puestos_Trabajo → puestos; hojas del plano → plano; la hoja de movimientos → retiros por código; RRHH → operarios. Así un alta o un cambio hecho en la planilla se ve al reabrir aunque la caché dure más. ` +
                   `<b>Instalación</b>: una vez, desde el editor, <code>panolInstalarAceleracion()</code> (crea los activadores y hace el primer precalentado); <code>panolQuitarAceleracion()</code> los saca. ?v=perf muestra si están activos y cuándo fue el último precalentado. ` +
                   `También: la caché en trozos ahora usa trozos de 30.000 caracteres (con acentos un trozo de 90.000 podía pasar el límite de 100 KB de Google y no guardarse, y entonces se leía la planilla cada vez).`
          },
          {
            titulo: "Velocidad 2 (versión 2026-11-26 a): lo que mostró ?v=perf y qué se cambió",
            texto: `Medición del 26/11: el precalentado tardaba 55 s de promedio (hasta 275 s; catálogo del depósito 64 s y consumos 28 s), Producto 10-20 s en cada pantalla después de guardar un árbol y el contexto del operario 8 s aun con todo en caché. Cambios: ` +
                   `<b>1) Fechas</b>: <code>pnlFechaCelda_</code> ya no llama a Utilities.formatDate por celda (se calcula con el corrimiento de la zona, <code>pnlOffsetTz_</code>); era lo más lento al recorrer un año de consumos. ` +
                   `<b>2) Consumo del depósito con caché propia</b>: <code>depUso_</code> (30/90/365 días) se guarda 3 h en <code>pnl_dep_uso_v1</code>; el catálogo del depósito ya no relee el año de consumos cada vez que se rearma. ` +
                   `<b>3) Mover stock corrige la caché</b>: <code>pnlParcheCatalogos_</code> cambia solo el renglón del código en los catálogos del pañol y del depósito (antes se borraban enteros y el siguiente en abrir esperaba 7-60 s). Catálogos, puestos y repuestos duran 45 min (<code>PNL_TTL_CATALOGO</code>), operarios 60 min; editar a mano InsumosCod / Maquinas / RRHH los sigue borrando. ` +
                   `<b>4) Producto</b>: guardar un árbol usa el índice en caché si las filas de Código siguen en su lugar (<code>prdIndiceEscritura_</code> controla la columna de códigos y los renglones que se van a tocar) y al terminar relee solo Código y deja la caché lista (<code>prdRefrescarIndice_</code>); ya no borra los catálogos del pañol. Si varias pantallas piden el índice a la vez, una lo arma y las otras esperan (<code>prd_idx_v3_arm</code>). Editar Código a mano borra el índice (activador nuevo). ` +
                   `<b>5) Precalentado por edad</b>: cada 15 min (antes 10), renueva solo lo que vencería antes de la próxima pasada (<code>mrItemsPrecalentado_</code>, edad guardada en <code>clave_t</code>) e incluye el índice de Producto; InsumosCod se lee una vez por pasada (<code>pnlValoresHoja_</code>). En ?v=perf la fila PRECALENTADO dice qué estaba "fresco". Importante: en una cuenta gmail los activadores tienen 90 min por día en total. ` +
                   `<b>6) Contexto del operario</b>: los retiros recientes leen solo los últimos 60 días de consumos (antes el año entero). ` +
                   `<b>7) (2026-11-26 b) Códigos usados</b>: <code>depCodigosUsados_</code> (próximo código de repuesto al abrir Mantenimiento, "Sugerir código" del alta de insumo) lee solo la columna de códigos de Código en vez de cargar el índice de Producto. ` +
                   `<b>Instalar</b>: después de la versión nueva, correr otra vez <code>panolInstalarAceleracion()</code> (cambia el intervalo y agrega el activador de la planilla Código).`
          },
          {
            titulo: "Amoladoras: asignadas al operario (Panol_Herramientas.gs)",
            texto: `Las amoladoras (tipo AMOLADORA; las de banco no, quedan fijas) se manejan por ` +
                   `<b>operario</b>, no por puesto, para que no se desordene al cambiar de puesto. Columnas ` +
                   `nuevas en Maquinas: <b>ASIGNADA A</b> (titular habitual, lo cambia mantenimiento / ` +
                   `administración en la pestaña Amoladoras), <b>TENENCIA</b> (EN PAÑOL, EN USO o EN PUESTO), ` +
                   `<b>EN MANOS DE</b> (quién la tiene) y <b>TENENCIA DESDE</b>; PUESTO dice dónde está (PANOL ` +
                   `o el puesto donde trabaja, sin ocupar "la máquina del puesto": asignar otra soldadora a ` +
                   `ese puesto no la mueve). Los movimientos los registra el encargado en el modal de Pañol › ` +
                   `<b>Herramientas</b> (<code>herramientasMover</code>): ENTREGA (EN USO; propone el titular; ` +
                   `no deja entregar una en reparación o de baja, ni una que tiene otro sin devolver), QUEDA ` +
                   `EN PUESTO (al terminar el día no vuelve al pañol: sigue a cargo del mismo operario en ese ` +
                   `puesto; al otro día se registra otra ENTREGA) y DEVOLUCION (vuelve al pañol, puesto ` +
                   `PANOL). Cada movimiento es un renglón de la hoja <b>Herramientas_Movimientos</b> (planilla ` +
                   `consumos): fecha, hora, código, movimiento, legajo, operario, puesto, encargado, usuario y ` +
                   `observación. Mantenimiento ve el estado de todas en su pestaña Amoladoras (y el historial ` +
                   `con 🕘).`
          },
          {
            titulo: "Herramientas y máquinas en el pañol; envío a mantenimiento (13/11)",
            texto: `Walter: en la pestaña Herramientas no aparecía el puesto Mantenimiento (el selector de puesto sacaba los puestos que guardan varias máquinas, PANOL y MANT), ` +
                   `y quería ver también soldadoras, torchas, reguladores, tornos, gatos…, sin las de baja. Desde la versión 2026-11-13 a: ` +
                   `<code>herramientasListar</code> devuelve <b>todas las máquinas que no están de BAJA</b> con <code>tipo</code> (nombre de la máquina) y <code>deMano</code>. ` +
                   `<b>Herramientas de mano</b> (<code>PNL_HER.DE_MANO</code>: amoladoras salvo las de banco, gatos, taladros, agujereadoras, atornilladores, rotomartillos, caladoras, sierras sable, lijadoras, pulidoras, remachadoras, pistolas): ` +
                   `se entregan al operario, quedan en el puesto o se devuelven, como las amoladoras. El resto se ve con su estado y su puesto (no se entrega). ` +
                   `<b>Agrupadas por tipo (abanico, versión 2026-11-13 b)</b>: un renglón por tipo (Amoladora, Gato hidráulico, Máquina de soldar, Torcha, Torno…) con su cantidad y etiquetas de cuántas hay en uso, en el puesto, en mantenimiento o listas; se abre tocándolo (queda abierto al volver a dibujar) y al buscar o filtrar se abren solos los que tienen resultados. Primero van las de mano. ` +
                   `Los recuadros de arriba cuentan sobre todas (máquinas, herramientas de mano, en el pañol, en uso, quedaron en el puesto, de mano sin registrar, en mantenimiento, listas) y filtran al tocarlos. ` +
                   `<b>⚠ Avisos de mantenimiento</b> (arriba, igual en el pañol y en Mantenimiento): las máquinas EN REPARACION con su intervención abierta (tipo, falla, desde, días —en rojo más de 7—, de qué puesto venía, N° de intervención; <code>herIntAbiertas_</code> lee Mant_Intervenciones ABIERTA) y las listas en mantenimiento para volver. ` +
                   `<b>A mantenimiento</b>: botón \"🔧 A mantenimiento\" en cualquier máquina activa, o el puesto \"MANT · Mantenimiento\" que ahora aparece en el selector al entregar o dejar en el puesto. Pide <b>Correctivo / Preventivo</b>, el detalle de la falla (obligatorio en correctivo) y, opcional, quién la trae. ` +
                   `<code>herAMantenimiento_</code>: la pasa al puesto MANT (<code>pueAsignar_</code>, el puesto donde estaba queda sin esa máquina), ESTADO = REPARACION (no se entrega), en las de mano TENENCIA = EN MANTENIMIENTO, ` +
                   `y abre una <b>intervención ABIERTA</b> en Mant_Intervenciones (TIPO, FALLA = detalle, PUESTO = de dónde venía, OBSERVACION \"Enviada desde el pañol por … · la trajo …\"), con renglón en Historial_Puestos y en Herramientas_Movimientos (\"A MANTENIMIENTO (CORRECTIVO)\"). ` +
                   `Así mantenimiento tiene en Intervenciones la lista de lo que llegó por desperfecto. Al cerrar la intervención mantenimiento la vuelve a ACTIVO (\"LISTA EN MANTENIMIENTO\" en el pañol); las de mano vuelven con \"Volvió al pañol\" (DEVOLVER). ` +
                   `En Mantenimiento la pestaña se llama ahora \"Herramientas\" (misma vista, sin las acciones del pañol).`
          },
          {
            titulo: "Qué tipos de máquina ve el pañol (lo elige mantenimiento, 13/11)",
            texto: `En Mantenimiento › Herramientas, arriba, \"⚙ Qué tipos de máquina ve el pañol\": una casilla por tipo (con su cantidad) para elegir qué ve el pañol en su pestaña Herramientas; por ejemplo, sacar impresoras o el autoelevador. ` +
                   `Guardar requiere nivel edición (<code>herramientasGuardarTiposPanol</code>, ScriptProperties <code>pnl_her_tipos_panol</code>, queda en Historial_Puestos como \"TIPOS PAÑOL\"). ` +
                   `Un tipo que nunca se tocó se ve en el pañol si es herramienta de mano o si es soldadora, plasma, torcha o regulador (<code>PNL_HER.TIPOS_PANOL_DEF</code>). ` +
                   `<code>herramientasListar({ panol: true })</code> filtra para el pañol y avisa cuántas máquinas quedaron afuera; Mantenimiento ve todas, con la marca \"no lo ve el pañol\" en el tipo.`
          },
          {
            titulo: "Plano de planta: elementos por capas sobre el plano (Panol_Plano.gs)",
            texto: `Desde el 21/10 b la pestaña <b>Plano de planta</b> de Mantenimiento muestra el plano de la ` +
                   `fábrica con los elementos ubicados encima, por <b>capas</b>. El visor es <b>Leaflet 1.9.4</b> ` +
                   `(licencia BSD, gratis, se carga de cdnjs y si falla de unpkg) en modo imagen ` +
                   `(<code>L.CRS.Simple</code>): no usa mapas ni servicios externos. La posición de cada ` +
                   `elemento se guarda <b>relativa</b> al plano: X e Y de 0 a 1 (Y desde arriba), así no ` +
                   `depende del tamaño de pantalla ni del zoom, y si se reemplaza la imagen por otra con el ` +
                   `mismo encuadre los puntos siguen en su lugar.<br><br>` +
                   `<b>Hojas</b> (planilla consumos, se crean solas): <code>Plano_Planos</code> (ID PL1…, NOMBRE, ` +
                   `ARCHIVO = id de Drive de la imagen en la carpeta "Sistema Mayo - Planos de planta", ANCHO, ` +
                   `ALTO en píxeles); <code>Plano_Capas</code> (CAPA, NOMBRE, COLOR, PREFIJO del código, VENC 1 y ` +
                   `VENC 2 = nombre de los dos controles con vencimiento, DIAS AVISO, ORDEN, ACTIVA); ` +
                   `<code>Plano_Elementos</code> (ID EL00001…, CAPA, CODIGO, DESCRIPCION, PLANO, X, Y, MAQUINA, ` +
                   `PUESTO, ESTADO OK/FALLA/BAJA, FALLA, VENC 1, VENC 2, ULTIMO CONTROL, OBSERVACIONES, ALTA, ` +
                   `ACTUALIZADO, USUARIO); <code>Plano_Historial</code> (FECHA, HORA, USUARIO, ID, CODIGO, ACCION, ` +
                   `DETALLE: ALTA, CAMBIO con el detalle campo por campo, MOVIDO de/a, CONTROL OK / CONTROL ` +
                   `FALLA, BAJA con motivo, PLANO NUEVO / REEMPLAZADO, CAPA NUEVA / CAMBIO, CARGA LAYOUT).<br><br>` +
                   `<b>Capas iniciales</b>: Puentes grúa (G, control "Inspección anual"), Aparejos (A, ` +
                   `"Inspección"), Perchas (P, "Inspección"), Puestos de trabajo, Matafuegos (MF-, "Recarga" y ` +
                   `"Prueba hidráulica"), Cámaras (CAM-, "Control") y Tableros eléctricos (TE-, "Control ` +
                   `termográfico" y "Control de protecciones"); todas avisan 30 días antes. Se agregan más ` +
                   `desde el modal (<code>planoGuardarCapa</code>), por ejemplo Desagües, Botiquines, Aparejos ` +
                   `portátiles; el nombre interno se arma del nombre sin acentos (Desagües → DESAGUES).<br><br>` +
                   `<b>Color de cada punto</b> (<code>plaElementos_</code>, se calcula al leer): <b>rojo</b> = ` +
                   `ESTADO FALLA, algún vencimiento ya pasado, la máquina vinculada EN REPARACION o con una ` +
                   `intervención ABIERTA; <b>amarillo</b> = vence dentro de DIAS AVISO; <b>verde</b> = tiene fecha ` +
                   `de control cargada y al día (o máquina vinculada sin problemas); <b>gris</b> = sin datos (la ` +
                   `capa pide control pero no se cargó la fecha: lo dice como "Sin fecha cargada: …"). Gana el ` +
                   `peor. El borde del punto es el color de la capa; el rojo late. Un elemento de la capa ` +
                   `Puestos sin máquina propia toma la <b>máquina asignada a ese puesto</b> (Puestos y ` +
                   `asignación): si esa soldadora entra en reparación el puesto se ve rojo. El contador de la ` +
                   `pestaña sale de <code>plaResumen_</code> en <code>mantenimientoInit</code> (rojos; si no hay, ` +
                   `amarillos en amarillo).<br><br>` +
                   `<b>Funciones</b>: <code>planoInit</code> (planos, capas, elementos con color y motivos, ` +
                   `máquinas y puestos para vincular, puedeEditar); <code>planoImagen(id)</code> (la imagen como ` +
                   `data URL); <code>planoSubirImagen({id, nombre, mime, datos, ancho, alto})</code> (PNG, JPG, ` +
                   `WEBP o SVG hasta 15 MB; si id existe reemplaza la imagen y manda la vieja a la papelera de ` +
                   `Drive); <code>planoGuardarElemento</code> (alta/cambio; código vacío = prefijo de la capa + ` +
                   `número siguiente; no deja repetir el código en la misma capa; FALLA pide el detalle; valida ` +
                   `que exista la máquina y el puesto); <code>planoMover(id, x, y)</code>; ` +
                   `<code>planoRegistrarControl({id, fecha, resultado OK|FALLA, falla, venc1, venc2, ` +
                   `observacion})</code> (pone ULTIMO CONTROL, el estado, y si se renovó el nuevo vencimiento); ` +
                   `<code>planoBaja(id, motivo)</code> (queda en la hoja con ESTADO BAJA y no se dibuja); ` +
                   `<code>planoHistorial(id)</code> (últimos 150); <code>planoCargarLayoutInicial(plano)</code>. ` +
                   `Todo con el permiso de Mantenimiento: lectura ve, edicion carga y mueve.<br><br>` +
                   `<b>Carga inicial del Layout 2026</b> (<code>PNL_PLA_LAYOUT</code>): del archivo "Layout 2026 - ` +
                   `Grúas Aparejos y Perchas" se tomaron las posiciones de los puentes grúa G1-G5, aparejos A1, ` +
                   `A3, A4, A5 (Matricería) y A6, perchas P1 y P3-P9 y los puestos SOLD-01, 02 y 05 a 23 (en el ` +
                   `layout figuran como P1…P23; SOLD-03 y SOLD-04 no tienen recuadro). La imagen del plano que ` +
                   `se sube (<b>plano_planta.png</b>, 2573×1509) es ese layout sin el cuadro de referencias; las ` +
                   `coordenadas están escaladas a ese recorte. No duplica: lo que ya está en la capa con el ` +
                   `mismo código se saltea, así que se puede tocar dos veces sin problema.<br><br>` +
                   `<b>21/10 c — puestos como bloques, sin uso y renombrar</b> (definido por Walter): los ` +
                   `recuadros rayados del layout (SOLD-06, 07, 08 y 11) son puestos que hoy no se usan pero ` +
                   `están disponibles → entran con ESTADO <b>SIN USO</b> (<code>PNL_PLA_SIN_USO</code>): se ` +
                   `dibujan rayados en gris, no generan alertas y no cuentan en el contador. SOLD-03 y SOLD-04 ` +
                   `van en la zona de estibado de pintura (agregados al layout; si el layout ya se había ` +
                   `cargado, volver a tocar "⤓ Cargar elementos del layout" agrega solo esos dos). ` +
                   `<code>Plano_Capas</code> suma la columna <b>FORMA</b> (PUNTO o BLOQUE; vacío en PUESTOS = ` +
                   `BLOQUE) y <code>Plano_Elementos</code> las columnas <b>ANCHO</b> y <b>ALTO</b> (fracción del ` +
                   `ancho y del alto del plano; vacío = 6 % × 7 %, <code>PNL_PLA.BLOQUE</code>; SOLD-12 a 15 ` +
                   `entran más angostos, 4,7 % × 6,5 %). El bloque se dibuja con su tamaño real en el plano ` +
                   `(crece y se achica con el zoom; 1 unidad del plano = 2^zoom píxeles), relleno blanco con el ` +
                   `color de la capa, borde del color de estado y el código adentro; tapa la etiqueta del ` +
                   `dibujo de abajo. Funciones nuevas: <code>planoTamano(id, ancho, alto)</code> (0,5 % a 50 %, ` +
                   `historial TAMAÑO) y <code>planoUso(id, 'OK' | 'SIN USO', motivo)</code> (historial EN USO / ` +
                   `SIN USO). <b>Renombrar</b> = cambiar el CODIGO con <code>planoGuardarElemento</code> ` +
                   `(historial "RENOMBRADO viejo → nuevo"); en la capa Puestos, si el código nuevo existe en ` +
                   `Puestos_Trabajo queda vinculado solo (PUESTO = código) y si no existe se desvincula (la ` +
                   `ficha lo avisa). Renombrar en el plano no cambia el código del puesto en Puestos_Trabajo ` +
                   `ni en los consumos: un puesto con otro nombre se da de alta en Puestos y asignación (y el ` +
                   `viejo de baja), así no se pierde el historial de consumos del código anterior.<br><br>` +
                   `<b>22/10 a — velocidad</b>: Walter vio más de 2 minutos para abrir el plano sin errores en ` +
                   `F12. Cambios: (1) <b>Leaflet viene incluido</b> dentro de MantenimientoModal (antes se bajaba ` +
                   `de cdnjs y, si la red lo frenaba, el navegador esperaba sin dar error hasta pasar al ` +
                   `respaldo); el de internet queda solo como respaldo, con 15 s de espera máxima. (2) La ` +
                   `imagen del plano se guarda en el navegador (localStorage, clave mayo_plano_&lt;archivo&gt;): ` +
                   `la segunda vez no se pide al servidor; al reemplazar la imagen cambia el archivo y se baja ` +
                   `de nuevo. (3) Servidor: una sola apertura de la planilla consumos por ejecución ` +
                   `(<code>plaSS_</code>), caché de 10 min de Plano_Planos / Plano_Capas / Plano_Elementos ` +
                   `(<code>plaLeer_</code>, fechas como aaaa-mm-dd; se borra en cada escritura con ` +
                   `<code>plaLimpiarCache_</code>; dentro del lock se lee siempre directo, ` +
                   `<code>plaConLock_</code>, para no escribir en una fila vieja), intervenciones abiertas ` +
                   `leídas solo en sus 3 columnas, y la carga del layout reserva todos los números de una vez ` +
                   `(<code>plaSeqN_</code>, antes 41 escrituras en Propiedades) y escribe todas las filas juntas ` +
                   `por encabezado. (4) Al subir, un plano de más de 3200 px de ancho o 3 MB se achica en el ` +
                   `navegador. (5) Los carteles de espera muestran los segundos y la consola (F12) registra ` +
                   `"[Plano] …" con lo que tardó cada parte (visor, datos con los tiempos del servidor, imagen). ` +
                   `<code>planoDiagnostico()</code> desde el editor mide cada paso (apertura de la planilla, ` +
                   `capas, elementos con y sin caché, intervenciones, máquinas, colores y tamaño de la imagen) ` +
                   `y lo deja en Registros.<br><br>` +
                   `<b>22/10 b — planilla de matafuegos y elementos sin ubicar</b>: Plano_Elementos suma ` +
                   `columnas de datos del equipo para cualquier capa: <b>UBICACION</b> (sector o vehículo), ` +
                   `<b>MARCA</b>, <b>TIPO</b>, <b>CAPACIDAD</b>, <b>SERIE</b> (N° de fábrica), <b>AÑO FABRICACION</b> y ` +
                   `<b>CERTIFICADO</b> (<code>PNL_PLA_DATOS</code>; en el cliente viajan en <code>datos</code>). ` +
                   `X / Y vacías = <b>sin ubicar</b>: el elemento tiene vencimientos y alertas pero no se dibuja; ` +
                   `aparece en la lista "Sin ubicar en el plano" y con <code>planoMover</code> se ubica ` +
                   `(historial UBICADO). <code>planoCargarMatafuegos(plano)</code> carga los 22 de la planilla ` +
                   `de Walter (<code>PNL_PLA_MATAFUEGOS</code>): código propio (A1-A8 en planta, B1-B10, C1-C5 ` +
                   `de vehículos), descripción "ABC 10 kg", Recarga (VENC 1) = último día del mes de la ` +
                   `columna VTO CARGA (ej. oct 27 → 31/10/2027), Prueba hidráulica (VENC 2) = 31/12 del año ` +
                   `de VTO PH (la planilla trae solo el año), certificado "UTN 17860". Los de Guardia, Pañol, ` +
                   `Cabina de pintura y Baño perforado quedan en el centro de ese sector ` +
                   `(<code>PNL_PLA_SECTORES</code>, con la observación "posición aproximada"); los otros 18 ` +
                   `quedan sin ubicar. Con la planilla del 22/10, B8 (comedor) sale en rojo: PH 2025 vencida. ` +
                   `No duplica por código dentro de la capa.<br><br>` +
                   `<b>22/10 c — íconos por tipo y plano limpio</b>: Plano_Capas suma la columna <b>ICONO</b> ` +
                   `(MATAFUEGO, CAMARA, TABLERO, GRUA, APAREJO, PERCHA, DESAGUE, BOTIQUIN, LUZ, PUNTO; vacío = ` +
                   `el de la capa inicial, <code>PNL_PLA_ICONO_CAPA</code>). Los dibujos son SVG propios en ` +
                   `<code>PLA.ICONOS</code> (pla_ui.js): círculo blanco con el borde del color de estado y el ` +
                   `dibujo del color de la capa; crece con el zoom (26 a 46 px) y queda por encima de los ` +
                   `bloques de puestos (<code>zIndexOffset</code>). Las listas usan el mismo ícono en chico ` +
                   `(<code>PLA.mini</code>). Los campos de texto del plano tenían el estilo del navegador (fondo ` +
                   `blanco y letra gris clara): ahora llevan type="text" y toman el estilo oscuro del sistema. ` +
                   `Plano nuevo "Layout 2026" sin las banderas de grúas, aparejos y perchas: ` +
                   `<b>plano_planta.png</b> (2573×1509, mismo encuadre que el anterior, verificado), se sube ` +
                   `con "📤 Reemplazar imagen" y todos los puntos quedan en su lugar.<br><br>` +
                   `<b>22/10 d — mover con botón y ficha en columna</b>: ningún elemento se puede arrastrar ` +
                   `salvo el que se eligió con "✥ Mover en el plano" en su ficha (<code>PLA.moviendo</code>: ` +
                   `solo ese marcador queda draggable); al soltarlo se guarda (<code>planoMover</code>) y se ` +
                   `ofrece "↶ Deshacer", que lo vuelve a la posición anterior (queda como otro MOVIDO en el ` +
                   `historial). La ficha y los formularios ya no flotan encima del plano: son una tercera ` +
                   `columna (<code>PLA.panelFicha</code>, clase <code>con-ficha</code>) con el título y la ✕ ` +
                   `siempre visibles arriba; el plano se achica (<code>invalidateSize</code>) y si el elemento ` +
                   `elegido queda fuera de la vista se centra. Los formularios usan su propia grilla ` +
                   `(<code>.pla-g2</code>): la del sistema (.grid2) pide 360 px mínimo por columna y hacía ` +
                   `que la ficha se cortara a la derecha. El zoom del plano ajusta de a 0,05 para que entre ` +
                   `lo más justo posible.`
          },
          {
            titulo: "Próxima etapa: planilla histórica y preventivos",
            texto: `Pendiente de que Walter pase las planillas: (1) <b>reparaciones históricas</b> → ` +
                   `importador con simulación que busca cada máquina por tipo + N° interno (las que no ` +
                   `encuentra van a una lista para revisar), carga cada reparación como intervención ` +
                   `CERRADA marcada "Importada de planilla histórica", sin mover stock, y no duplica si ` +
                   `se corre dos veces; datos mínimos: fecha, máquina y falla o trabajo (opcionales: ` +
                   `técnico, horas, repuestos, costo). (2) <b>Esquema de preventivos</b> → plan por ` +
                   `máquina con frecuencia y horario fijo, avisos de preventivos vencidos y carga de la ` +
                   `intervención preventiva desde el plan. (3) <b>Listado de repuestos</b> → alta masiva ` +
                   `de códigos 7000-8999.`
          },
          {
            titulo: "Plan de preventivos dinámico (Panol_Preventivos.gs, versión 2026-12-21 b)",
            texto: `Pestaña <b>Plan de preventivos</b>. <code>preventivosPlan({dias})</code> arma el calendario L-V (sin feriados de ` +
                   `TIEMPOS › Feriados ni los cargados a mano) de 30/60/90 días. <b>Tiempo de cada tipo</b>: Consolidado › TAREAS ` +
                   `(col. A código 5100-5699, col. "No Productivo - 9090301" = "Tipo - PREFIJO") + ACC-HERRAJES (col. 9090301 = minutos); ` +
                   `1 minuto = sin medir (aviso de cronómetro, entra igual). <b>Configuración por tipo</b>: hoja <code>Mant_Prev_Tipos</code> ` +
                   `(se arma sola desde el Consolidado; PREFIJO, TIPO, COD TAREA, MINUTOS vacío = estándar, FUENTE USO TENENCIA / PUESTO / ` +
                   `CALENDARIO, % USO, PERIODO DIAS 90, HORAS ENTRE PREVENTIVOS vacío = promedio del tipo × período, MIN 15 / MAX 180 días, ` +
                   `FRANJA, AGRUPAR ZONA, CRITICIDAD, ACTIVO). Prefijo repetido (PL) y prefijos de máquinas sin tipo → avisos. ` +
                   `<b>Máquinas</b>: columnas nuevas CRITICIDAD, ZONA (vacío = sector del puesto) y PREVENTIVO (NO = fuera) en Maquinas. ` +
                   `<b>Uso</b> (<code>prvUso_</code>, caché 3 h, lo renueva el precalentado): TENENCIA = Herramientas_Movimientos de la ` +
                   `entrega a la devolución dentro de la jornada; PUESTO = minutos de TIEMPOS (sin el modelo 9090301) de cada operario ` +
                   `en el puesto de su último retiro (consumos › PUESTO TRABAJO / MAQUINA SOLDAR, hasta 30 días antes). ` +
                   `<b>Vencimiento</b>: desde la última intervención CERRADA (preventivo o correctivo): por uso, cuando llega a las horas ` +
                   `de referencia según su ritmo de los últimos 60 días, entre el mínimo y el máximo; sin uso → fuera del plan; ` +
                   `calendario → cada período. Criticidad A acorta un 15 %. Sin preventivo previo = primera vuelta repartida en el ` +
                   `período (primero las más usadas y las que más se rompieron). Torchas / reguladores montados van con su máquina; ` +
                   `tipos con AGRUPAR ZONA van juntos por zona. Fuera del plan también: puesto SIN USO en el plano o de baja, ` +
                   `intervención abierta. <b>Reparto</b>: capacidad = (fin − inicio) × % a planificar (07:00-12:00 × 85 % = 255 min); ` +
                   `las franjas (Desayuno 09:00-09:15, Almuerzo 13:00-13:30, configurables) tienen su propio cupo. Cada preventivo va al ` +
                   `día con más lugar entre "adelantar" (5 hábiles) y "demorar" (2; no a los atrasados ni a criticidad A); lo atrasado, ` +
                   `hoy. Repuestos vinculados sin stock → aviso (no cancela). <b>OT</b>: <code>preventivosGenerar</code> crea ` +
                   `intervenciones PREVENTIVO ABIERTAS (ORIGEN = PLAN PREVENTIVO, FECHA PROGRAMADA) y, desde 2026-12-22 a, una OT por ` +
                   `preventivo al <b>final de TAREAS 2026 › TAREAS</b> (<code>prvCrearOts_</code>): N = número consecutivo al mayor de la ` +
                   `columna OT, M = fecha y hora de creación, A = OC de la configuración (1005), B = Cant (máquinas; los tableros de una ` +
                   `zona van en una OT), C = 9090301, D = Cod Tarea del tipo, E = "Mantenimiento Preventivo", F = máquinas, O = códigos; ` +
                   `la OT queda en la columna OT MANTENIMIENTO de cada intervención. El precalentado lo hace solo ` +
                   `el día hábil anterior desde la hora configurada (14 h; <code>prvAutoGenerar_</code>, una vez por día, propiedad ` +
                   `<code>mnt_prev_generado</code>). <code>preventivosReprogramar</code>: cambia la fecha de la OT o fija el día de una ` +
                   `máquina (hoja <code>Mant_Prev_Ajustes</code>). <b>Pañol</b>: <code>preventivosPanol</code> / ` +
                   `<code>preventivosPanolMarcar</code> (SEPARADA: a MANT, EN REPARACIÓN / EN MANTENIMIENTO y, si se elige, entrega ` +
                   `la de reserva al mismo operario; NO_ENCONTRADA: pasa al día hábil siguiente con aviso; ROTA: la OT pasa a ` +
                   `CORRECTIVO). <b>Correctivo</b>: <code>mantenimientoGuardarIntervencion</code> no deja cerrar un correctivo sin ` +
                   `<code>p.preventivo</code> (lista de control PREVENTIVO de la hoja FALLAS o sin novedades): crea (o cierra el ` +
                   `programado abierto) un PREVENTIVO CERRADO con ORIGEN "JUNTO AL CORRECTIVO" y VINCULADA cruzada. Columnas nuevas ` +
                   `en Mant_Intervenciones: ORIGEN, FECHA PROGRAMADA, PAÑOL, VINCULADA, OT MANTENIMIENTO (la OT del técnico en Carga ` +
                   `de Tiempos; el preventivo no se escribe solo en TIEMPOS para no duplicar lo que el técnico ya carga con su OT).`
          }
        ]
      },
      operativo: {
        intro: `Lo usa el área de <b>mantenimiento</b> (permiso "mantenimiento"; para cargar hace ` +
               `falta nivel edición). Se abre desde el botón "Mantenimiento" del Tablero. Arriba: ` +
               `"↻ Actualizar" vuelve a leer todo y "📘 Manual" abre este módulo. Pestañas: Máquinas, ` +
               `Intervenciones (con la cantidad de abiertas), Repuestos, Puestos y asignación y ` +
               `Estadísticas.`,
        pasos: [
          {
            titulo: "Primera vez (administración)",
            texto: `Antes de empezar a cargar: dar el permiso "mantenimiento" a cada persona del área ` +
                   `(edición para quien carga) y ejecutar una vez <b>mantenimientoPrepararHojas</b> desde ` +
                   `el editor, aceptando la autorización de Drive. Así quedan creadas las hojas y la ` +
                   `carpeta de fotos.`
          },
          {
            titulo: "Máquinas",
            texto: `La primera pestaña lista todas las máquinas de la planta con buscador y filtros ` +
                   `(tipo, estado, solo las del pañol); la primera columna muestra la primera foto de cada máquina. ` +
                   `Tocando una se abre su <b>ficha</b>: arriba las fotos, después los datos, ` +
                   `consumibles del pañol, repuestos que usa (por máquina, modelo, tipo o proceso) e ` +
                   `historial de intervenciones. Botones de la ficha: "+ Intervención", "✎ Editar datos" ` +
                   `y Cerrar.`
          },
          {
            titulo: "Agregar o borrar fotos",
            texto: `Hay tres lugares, todos con el botón <b>"📷 Agregar fotos"</b> (se pueden elegir ` +
                   `varias a la vez; desde el celular abre la cámara o la galería): (1) en la <b>ficha</b> ` +
                   `de la máquina o del repuesto, arriba de todo; (2) dentro de <b>"✎ Editar datos"</b> ` +
                   `de la máquina, en el recuadro "Fotos de …" — se guardan apenas se eligen y no se ` +
                   `pierde lo que estás escribiendo en el formulario; (3) en el <b>alta</b> ("+ Nueva ` +
                   `máquina" o "+ Nuevo repuesto"): las fotos elegidas se ven en el recuadro "Fotos" y ` +
                   `se suben recién al tocar "Crear" (con ✕ se saca una antes de guardar). Cada foto se ` +
                   `achica a 1600 px antes de subirla. Para borrar una foto ya guardada: ✕ sobre la foto ` +
                   `y otra vez ✕ para confirmar ("¿Borrar?"). Tocando una foto se ve grande. Hace falta ` +
                   `nivel edición; con lectura solo se ven.`
          },
          {
            titulo: "Dar de alta una máquina",
            texto: `Pestaña Máquinas › <b>"+ Nueva máquina"</b>: tipo de máquina (obligatorio, ej. ` +
                   `MAQUINA DE SOLDAR, AMOLADORA), N° interno, serie, estado, marca, modelo, potencia, ` +
                   `RPM, fuerza motriz, ingreso, factura, proveedor, proceso, si se elige en el pañol, ` +
                   `observaciones y fotos. El código se arma solo con el tipo y el N° interno (MS-40 ` +
                   `= máquina de soldar 40; si ese número ya existe, toma el primero libre) o se escribe ` +
                   `uno. El puesto se asigna después en "Puestos y asignación". También se puede dar de ` +
                   `alta desde esa pestaña (✎ de la tabla de máquinas), sin fotos.`
          },
          {
            titulo: "Cargar un repuesto",
            texto: `Pestaña Repuestos › "+ Nuevo repuesto": descripción, medida, unidad, marca, N° ` +
                   `de parte del fabricante, especificación, modelo en que se usa, equivalencias, ` +
                   `proveedores, precio, stock crítico, ubicación, observaciones y fotos (se suben al ` +
                   `tocar "Crear repuesto"). El código lo pone el sistema (el primero libre desde el ` +
                   `7001) o se escribe uno del 7000 al 8999. En la ficha de un repuesto ya creado las ` +
                   `fotos están arriba, debajo del stock.`
          },
          {
            titulo: "Decir dónde se usa el repuesto",
            texto: `En la ficha del repuesto, "Vincular": a una <b>máquina</b> puntual, a un ` +
                   `<b>modelo</b> (todas las Tauro PC450), a un <b>tipo de máquina</b> (todas las ` +
                   `soldadoras) o a un <b>proceso</b> (todo lo MIG, por ejemplo las piezas de las ` +
                   `torchas que son comunes). Al lado se ven las máquinas que lo usan. ✕ quita un ` +
                   `vínculo (segundo toque para confirmar). Con "Máquina" aparece la lista de máquinas con casillas: ` +
                   `las que ya tiene vienen <b>marcadas y primero</b>; marcá las que faltan y <b>desmarcá las asignadas por ` +
                   `error</b> (se ven en rojo) y tocá <b>Guardar máquinas</b> (si quita alguna pide un segundo toque). ` +
                   `En "Dónde se usa", ✎ cambia la cantidad por equipo o la observación de un vínculo, y con las casillas ` +
                   `+ <b>Quitar marcados</b> se sacan varios de una vez.`
          },
          {
            titulo: "Sacar fotos con la cámara",
            texto: `En las fichas de máquinas y repuestos (y en el alta) hay dos botones: <b>📷 Sacar foto</b> abre ` +
                   `directo la cámara del celular o la tablet y la foto se guarda al aceptarla; <b>🖼 Elegir de la ` +
                   `galería</b> permite elegir varias fotos ya sacadas. En la PC los dos abren el selector de archivos.`
          },
          {
            titulo: "Buscar máquinas, repuestos y personas escribiendo",
            texto: `Desde la versión 2026-12-10 c los selectores de <b>máquina</b>, <b>repuesto</b>, <b>técnico</b> y ` +
                   `<b>operario</b> (registrar intervención, filtros de Intervenciones, Repuestos y Estadísticas) se ` +
                   `buscan escribiendo cualquier dato, en cualquier orden: código, tipo, marca, modelo, N° de serie, ` +
                   `N° interno o puesto para las máquinas (ej. "bosch sold"); código, descripción, marca, N° de parte o ` +
                   `equivalencias para los repuestos. Con ↑ ↓ y Enter se elige sin mouse; Esc cierra la lista.`
          },
          {
            titulo: "Elegir todos los repuestos de una máquina de una vez",
            texto: `Pestaña Máquinas › tocá la máquina › "Repuestos que usa" › <b>☰ Elegir repuestos</b>. ` +
                   `Aparece la lista de todos los repuestos con casillas (como los consumibles en Puestos y ` +
                   `asignación): marcá los que lleva esa máquina. Ayudas: <b>Buscar</b> (código, descripción, ` +
                   `marca, N° de parte), <b>Marcar / Desmarcar los visibles</b> (lo que deja la búsqueda), ` +
                   `<b>Pegar códigos o rangos</b> (ej. "7001, 7005-7010") y "Ver solo los marcados". ` +
                   `En <b>Se vinculan a</b> elegís si la lista es de esta máquina sola, de todas las de su ` +
                   `modelo, de su tipo o de su proceso. Los que ya le corresponden por otro nivel aparecen ` +
                   `con "ya lo usa por …". Con "esta máquina", <b>Aplicar los marcados también a otras</b> ` +
                   `suma los mismos repuestos a otras máquinas del mismo tipo (sin quitarles nada). Abajo se ` +
                   `ve cuántos quedan marcados, cuántos se agregan y cuántos se quitan; si se quita alguno, ` +
                   `"Guardar" pide un segundo toque para confirmar.`
          },
          {
            titulo: "Ingreso y ajuste de stock",
            texto: `En la ficha del repuesto: "Ingreso (compra)" con cantidad, remito, proveedor y ` +
                   `precio, o "Ajuste (conteo)" con la cantidad contada y el motivo. En la lista, el ` +
                   `stock en rojo está en el crítico.`
          },
          {
            titulo: "Registrar una intervención",
            texto: `Pestaña Intervenciones (o "+ Intervención" desde la ficha de la máquina): ` +
                   `máquina, correctivo o preventivo, fecha y la <b>descripción</b> (lo que informó el ` +
                   `operador). El <b>técnico</b> define después la <b>falla</b>: se elige el código de la ` +
                   `hoja FALLAS que corresponde a la máquina (AM-48 → fallas AM) y al tipo, y su ` +
                   `<b>estado / actividad</b> (preventivo: Nuevo / Bien / Regular; correctivo: Ajuste, ` +
                   `Reparación, Cambio de pieza, Limpieza…); con "+ Agregar falla" se cargan varias. ` +
                   `Para cerrar es obligatoria la falla, salvo en un <b>preventivo sin novedades</b>: ` +
                   `se marca "Control preventivo sin novedades (todo OK)" (vale para todas las máquinas) ` +
                   `y se cierra sin código; queda FALLA = SIN NOVEDAD, ESTADO / ACTIVIDAD = Control OK. ` +
                   `Tiempos en <b>minutos</b> (parada y trabajo). ` +
                   `Si se intervino en el puesto de trabajo, se marca, se elige el operario ` +
                   `interrumpido y el sistema propone su <b>OT en curso</b>. Los <b>repuestos</b> se sacan ` +
                   `del depósito (los de esa máquina aparecen primero con ★). Si la máquina queda ` +
                   `parada pasa a "En reparación" hasta cerrar. <b>Service externo</b>: marcar "Se ` +
                   `deriva a un taller externo" con fecha de envío, N° de factura / remito y costo; ` +
                   `queda abierta y en reparación, y al cargar la <b>fecha de ingreso</b> se cierra sola ` +
                   `y la máquina vuelve a servicio. Con ✎ se completa después.`
          },
          {
            titulo: "Cambiar la máquina de un puesto",
            texto: `Pestaña "Puestos y asignación": en un puesto sin máquina se asigna desde la ` +
                   `tabla (o queda asignada sola cuando el pañol entrega con ese puesto y esa máquina); ` +
                   `si se rompe o va a mantenimiento, "⇄ Cambiar máquina" con el motivo y la ` +
                   `que entra.`
          },
          {
            titulo: "Estadísticas",
            texto: `Elegí el <b>período</b> (último mes a 24 meses, o "Entre fechas…") y, si querés, ` +
                   `filtrá por <b>máquina</b>, <b>tipo de máquina</b>, <b>puesto</b>, <b>correctivo / preventivo</b>, ` +
                   `<b>repuesto usado</b>, <b>falla</b> o <b>técnico</b>; los filtros se combinan y arriba se ven ` +
                   `como etiquetas (✕ saca uno; "Limpiar filtros" los saca todos). Se ven: KPIs (correctivos, ` +
                   `preventivos, horas de parada y de trabajo, costo de repuestos + service), tablas por máquina ` +
                   `(con MTBF), por tipo de máquina, fallas más frecuentes, repuestos usados (cantidad, en ` +
                   `cuántas intervenciones y máquinas, costo y stock), por técnico e intervenciones por mes. ` +
                   `<b>Tocando una fila</b> de cualquiera de esas tablas se filtra por ella (por ejemplo, tocás ` +
                   `un repuesto y ves en qué máquinas e intervenciones se usó); ↗ al lado de la máquina abre su ` +
                   `ficha. Con algún filtro aparece abajo la lista de <b>intervenciones del filtro</b>, que se ` +
                   `baja en CSV (Excel).`
          },
          {
            titulo: "Máquinas en el taller, nuevas y de reserva",
            texto: `En "Puestos y asignación", arriba de todo están <b>MANT</b> (Mantenimiento) y ` +
                   `<b>PANOL</b> (Pañol): guardan todas las máquinas que hagan falta. <b>Para llevar una ` +
                   `máquina al taller</b> (rotura o preventivo): si está trabajando en un puesto y entra ` +
                   `otra en su lugar, usá "⇄ Cambiar máquina" en ese puesto: elegí el motivo, la que entra ` +
                   `(puede ser una de reserva del Pañol) y la que sale queda "En reparación" y va sola a ` +
                   `MANT. Si sale sin reemplazo, usá "Mover" en la máquina (o "+ Agregar máquina" en MANT), ` +
                   `estado "En reparación / preventivo" y el motivo; el puesto queda sin máquina. ` +
                   `<b>Cuando vuelve reparada</b>: "Mover" en MANT → al puesto (si está libre) o al Pañol ` +
                   `como reserva, con estado "Activa". Si el puesto ya tiene otra máquina, usá ⇄ en ese ` +
                   `puesto y elegí la reparada como la que entra. <b>Máquina nueva o de reserva</b>: "+ ` +
                   `Agregar máquina" en PANOL. Mientras está en reparación no se puede elegir al entregar ` +
                   `en el pañol. Todo queda en Historial_Puestos con el motivo.`
          },
          {
            titulo: "Asignar torcha y regulador a una máquina de soldar",
            texto: `En "Puestos y asignación", debajo de cada máquina de soldar del puesto se ve ` +
                   `"Torcha: …" y "Regulador: …". Tocá <b>+ asignar</b> (o <b>⇄ cambiar</b>), elegí cuál de la ` +
                   `lista (aparecen primero los libres; dice dónde está cada uno) y confirmá. Al cambiar uno ` +
                   `que ya estaba, escribí el motivo (ej. pico roto) y elegí a dónde va el que sale: Pañol ` +
                   `como reserva o Mantenimiento para reparar. Para que aparezcan en la lista, primero se dan ` +
                   `de alta en Máquinas › "+ Nueva máquina" con tipo TORCHA (ej. TORCHA MIG) o REGULADOR (ej. ` +
                   `REGULADOR CO2): el código sale solo (TC-1, RG-1…). No es obligatorio: sirve para saber qué ` +
                   `torcha y qué regulador tiene cada máquina al hacer mantenimiento.`
          },
          {
            titulo: "Asignar la placa a una máquina de soldar",
            texto: `En Puestos y asignación, debajo de cada máquina de soldar aparecen Torcha, Regulador y <b>Placa</b>: tocá \"+ asignar\" en Placa y elegí cuál. Si todavía no hay placas cargadas, dalas de alta con \"+ Nueva máquina\" (tipo PLACA, el código queda PM-1, PM-2…). En el pañol, al elegir el puesto, se ve la máquina con su torcha, regulador y placa.`
          },
          {
            titulo: "Amoladoras (consulta y titular)",
            texto: `Pestaña <b>Amoladoras</b>: todas las amoladoras con su titular, dónde están (en el ` +
                   `pañol, en uso, quedaron en el puesto, sin registrar o en reparación), quién la tiene, en qué ` +
                   `puesto y desde cuándo. Tocando un recuadro de arriba se filtra por estado; hay buscador. ` +
                   `Con nivel edición se elige el <b>titular</b> de cada una (el operario que la usa ` +
                   `habitualmente). 🕘 muestra su historial de entregas y devoluciones. Las entregas del día ` +
                   `las registra el pañol.`
          },
          {
            titulo: "Plano de planta: ver dónde está cada cosa y sus alertas",
            texto: `Pestaña <b>Plano de planta</b>. Se ve el plano de la fábrica con un punto por cada ` +
                   `elemento: puentes grúa, aparejos, perchas, puestos, matafuegos, cámaras, tableros (y las ` +
                   `capas que se agreguen). <b>Colores</b>: rojo (late) = con falla, vencido o la máquina en ` +
                   `reparación; amarillo = vence en los próximos 30 días; verde = al día; gris = falta cargar la ` +
                   `fecha de control. El borde del punto es el color de la capa. El número de la pestaña son ` +
                   `los que están en rojo.<br><br>` +
                   `<b>Moverse</b>: rueda del mouse o los botones + / − para el zoom; arrastrar para correr el ` +
                   `plano. Al alejarse se ocultan los nombres y quedan los puntos.<br>` +
                   `<b>Capas</b>: tildá o destildá cada tipo para verlo u ocultarlo; al lado dice cuántos hay y ` +
                   `cuántos en rojo / amarillo. "Ver solo los que tienen alerta" deja solo los rojos y amarillos.<br>` +
                   `<b>Alertas</b>: lista de todos los rojos y amarillos con el motivo. <b>Buscar</b>: escribí un ` +
                   `código (MF-12), descripción, máquina o puesto. Tocando un renglón de cualquiera de las dos ` +
                   `listas el plano va hasta ese elemento, lo marca en azul (si su capa estaba apagada la ` +
                   `prende) y abre la <b>ficha</b>: datos, vencimientos, último control, máquina vinculada (se ` +
                   `abre su ficha tocándola), motivo del color y 🕘 historial. También se abre tocando el punto.`
          },
          {
            titulo: "Plano de planta: cargar y mantener los elementos (nivel edición)",
            texto: `<b>Primera vez</b>: "📤 Subir imagen del plano" y elegir <b>plano_planta.png</b> (o el plano ` +
                   `que quieras, en PNG o JPG; un PDF o Word se exporta antes como imagen). Después ` +
                   `<b>✏ Modo edición</b> › <b>⤓ Cargar elementos del layout 2026</b>: pone de una los 5 puentes ` +
                   `grúa, 5 aparejos, 8 perchas y 21 puestos en su lugar. Revisalos.<br>` +
                   `<b>Agregar</b> (en modo edición): "+ Agregar elemento", tocá en el plano el lugar exacto ` +
                   `(Esc cancela) y completá: capa, código (vacío = automático, ej. MF-1, MF-2…), descripción ` +
                   `(ej. ABC 10 kg, columna 14), máquina vinculada o puesto si corresponde, estado y los ` +
                   `vencimientos de esa capa (para matafuegos: Recarga y Prueba hidráulica; para tableros: ` +
                   `Control termográfico y Control de protecciones). Guardar.<br>` +
                   `<b>Mover</b>: ficha del elemento › "✥ Mover en el plano" › arrastrar y soltar (se guarda al soltar; hay Deshacer).<br>` +
                   `<b>Registrar un control</b> (ej. se recargó el matafuego): abrí la ficha › "✓ Registrar ` +
                   `control": fecha, resultado (OK o con falla y cuál), el nuevo vencimiento si se renovó y una ` +
                   `observación (proveedor, nº de orden). El punto cambia de color solo.<br>` +
                   `<b>Editar</b> o <b>Dar de baja</b> (pide el motivo) desde la ficha.<br>` +
                   `<b>Capas nuevas</b>: "+ Capa" (nombre, color, prefijo del código, nombre de hasta dos ` +
                   `controles con vencimiento y con cuántos días avisar); ✎ al lado de cada capa la modifica. ` +
                   `Así se suman desagües, botiquines, aparejos portátiles, etc.<br>` +
                   `"📤 Reemplazar imagen" cambia el dibujo del plano (por ejemplo una versión actualizada) ` +
                   `sin perder los puntos, siempre que el encuadre sea el mismo.<br><br>` +
                   `<b>Puestos (bloques)</b>: los puestos se ven como rectángulos con su código. En modo ` +
                   `edición: para cambiarlo de lugar, ficha › <b>✥ Mover en el plano</b> y arrastralo; en la ficha, botones de tamaño ` +
                   `(－ más chico, ＋ más grande, ↔ más ancho, ↕ más alto, ⟲ girar) o los campos "Ancho / Alto ` +
                   `del bloque" en ✏ Editar. <b>Renombrar</b>: ✏ Editar / renombrar › cambiá el código y ` +
                   `guardá; si ese código existe en Puestos y asignación queda vinculado (toma el color de su ` +
                   `máquina); si no, la ficha avisa que no está vinculado. Para que un puesto nuevo exista en ` +
                   `el sistema (pañol, consumos) hay que crearlo en Puestos y asignación.<br>` +
                   `<b>Sin uso</b>: "⏸ Marcar sin uso" deja el puesto rayado (disponible, sin alertas); "▶ ` +
                   `Volver a uso" lo habilita de nuevo. Así entran SOLD-06, 07, 08 y 11 del layout. Las capas ` +
                   `nuevas pueden ser de puntos o de bloques (zonas, sectores).<br><br>` +
                   `<b>Matafuegos de la planilla</b>: en modo edición, "⤓ Cargar planilla de matafuegos" carga ` +
                   `los 22 (con marca, tipo, capacidad, N° de fábrica, año, N° UTN y los vencimientos de carga ` +
                   `y prueba hidráulica). Los de Guardia, Pañol, Cabina de pintura y Baño perforado aparecen ` +
                   `en su sector: arrastralos al lugar exacto. Los demás quedan en el recuadro <b>"Sin ubicar ` +
                   `en el plano"</b>: tocá uno › "📍 Ubicar en el plano" › tocá el lugar. Los de vehículos (C1 a ` +
                   `C5: móviles, camión, autoelevador) pueden quedar sin ubicar: igual avisan los ` +
                   `vencimientos. La prueba hidráulica figura solo con el año en la planilla: se toma el ` +
                   `31/12; si sabés la fecha exacta, corregila en ✏ Editar. En ✏ Editar, "Datos del equipo" ` +
                   `tiene ubicación, marca, tipo, capacidad, serie, año y certificado; el buscador también ` +
                   `busca por esos datos (ej. el N° UTN o la marca).<br><br>` +
                   `<b>Íconos</b>: cada tipo tiene su dibujo (matafuego, cámara, tablero, puente grúa, aparejo, ` +
                   `percha, desagüe, botiquín, luz de emergencia). El borde del círculo es el estado (rojo, ` +
                   `amarillo, verde, gris) y el dibujo tiene el color de la capa. Al acercarse con el zoom los ` +
                   `íconos se agrandan. En "+ Capa" o ✎ se elige el ícono de cada capa.<br><br>` +
                   `<b>Mover un elemento</b> (para que no se corra nada por error): tocá el elemento › en su ` +
                   `ficha "✥ Mover en el plano" › arrastralo y soltalo en el lugar nuevo. Solo ese se puede ` +
                   `mover; "Cancelar" lo deja como estaba. Después de moverlo aparece "↶ Deshacer" por si te ` +
                   `equivocaste. La ficha se abre a la derecha del plano, con el título y la ✕ arriba.`
          },
          {
            titulo: "Tomar las asignaciones de los retiros del pañol",
            texto: `En "Puestos y asignación", botón <b>"⤓ Tomar de los retiros"</b>: arma una tabla con ` +
                   `cada puesto y la última máquina con la que el pañol entregó en ese puesto. Revisala: ` +
                   `"se asignaría" = puesto sin máquina y máquina libre; "ya" = ya estaba así; "máquina ` +
                   `en …" = esa máquina figura en otro puesto (si de verdad se movió, hacelo con ⇄). ` +
                   `Tocá "Asignar" para guardar las que dicen "se asignaría". Se puede usar las veces que ` +
                   `haga falta: lo que ya está asignado no cambia.`
          },
          {
            titulo: "Cerrar o completar una intervención",
            texto: `En Intervenciones, filtrá por máquina, tipo o estado; con ✎ se abre la ` +
                   `intervención para agregar repuestos (salen en ese momento del depósito), horas, ` +
                   `descripción, y pasarla a CERRADA. Al cerrar una intervención con la máquina parada, ` +
                   `la máquina vuelve a ACTIVO y se puede elegir otra vez en el pañol. Los repuestos ` +
                   `que ya se sacaron no se devuelven al editar: si se sacó de más, hacer un ajuste de ` +
                   `stock con el motivo.`
          },
          {
            titulo: "📅 Plan de preventivos: cómo se arma",
            texto: `Pestaña <b>Plan de preventivos</b>. El sistema reparte los preventivos de lunes a viernes de 7 a 12 (se ` +
                   `planifica el 85 % para dejar lugar a imprevistos), según el tiempo estándar de cada tipo (ACC-HERRAJES del ` +
                   `Consolidado) y el <b>uso real</b>: una amoladora muy usada (entregas del pañol) o una soldadora de un puesto con ` +
                   `muchas horas (TIEMPOS) llega antes a su preventivo; la poco usada se estira hasta 6 meses; la que no se usó queda ` +
                   `"fuera del plan" hasta que se use o tenga un correctivo. Cada intervención cerrada (preventivo o correctivo) ` +
                   `vuelve el contador a cero. La torcha y el regulador van con su máquina de soldar; los tableros, juntos por zona ` +
                   `en las franjas de desayuno o almuerzo (corte de energía). Lo atrasado pasa a los primeros días. Arriba se ` +
                   `ven los <b>avisos</b>: tipos con tiempo sin medir (tomar cronómetro), prefijos repetidos o sin tipo, repuestos ` +
                   `sin stock. Calendario: cada preventivo es un recuadro (borde rojo = criticidad A, ⏰ atrasado, 📌 fijado a mano, ` +
                   `🕘 en franja); tocándolo se ve por qué está ese día y se puede <b>reprogramar</b> o <b>registrar</b>.`
          },
          {
            titulo: "📅 El día a día del preventivo",
            texto: `(1) El día hábil anterior, desde las 14 h, el sistema genera solo las <b>OT de preventivo</b> del día siguiente: ` +
                   `la intervención abierta en Mantenimiento y la OT al final de TAREAS 2026 (número consecutivo), que el técnico usa ` +
                   `en Carga de Tiempos; también se pueden generar con "Generar OT" (Plan del día). (2) El <b>pañol</b> ve en ` +
                   `Herramientas › <b>Preventivos programados</b> las herramientas que tiene que separar: "✔ Separada" (si la tiene un ` +
                   `operario, elegí la de reserva que se le entrega), "No se encuentra" (pasa al día siguiente con aviso de faltante) ` +
                   `o "Está rota" (pasa a correctivo). (3) El técnico abre <b>Plan del día</b>, toca <b>Registrar</b> en cada máquina, ` +
                   `completa la lista de control y cierra; con "Traer la OT en curso del técnico" queda anotada la OT de ` +
                   `Carga de Tiempos. (4) Si no se pudo hacer, tocá el preventivo › <b>Reprogramar</b> al día que corresponda. ` +
                   `(5) "🖨 Imprimir semana" saca la planilla de la semana para el técnico y los encargados de puesto.`
          },
          {
            titulo: "Cerrar un correctivo: el preventivo es obligatorio",
            texto: `Al pasar un correctivo a <b>Cerrada</b> aparece el cuadro <b>Preventivo de la máquina</b>: elegí el estado ` +
                   `de cada punto de la lista de control (o "sin novedades") y los minutos. Sin eso no se guarda. El sistema ` +
                   `registra ese preventivo (o cierra el que estaba programado) y el plan arranca de cero para esa máquina.`
          },
          {
            titulo: "Horómetro y kilometraje (generadores, compresores, autoelevador, rodados)",
            texto: `En <b>Configuración por tipo</b> poné la fuente de uso en <b>LECTURA</b>, la unidad (horas o km) y en "Hs / km ` +
                   `entre prev." cada cuántas horas o kilómetros toca el preventivo (ej. 250 hs, 10.000 km). Desde ahí, al registrar ` +
                   `una intervención de esas máquinas aparece el campo <b>Horómetro (hs)</b> o <b>Kilometraje (km)</b> con la última ` +
                   `lectura; también se puede cargar suelta desde la ficha de la máquina ("Cargar hs / km"). El plan calcula el ` +
                   `ritmo de uso con las lecturas y programa el preventivo cuando se llega a la lectura del último control + el ` +
                   `intervalo. Si se carga una lectura menor que la anterior pregunta si se cambió el horómetro o el tablero.`
          },
          {
            titulo: "Configurar el plan",
            texto: `<b>Configuración por tipo</b>: minutos (vacío = el estándar del Consolidado), de dónde sale el uso, % de uso, ` +
                   `período (90 días), horas entre preventivos (vacío = automático), mínimo y máximo de días, franja, agrupar por ` +
                   `zona, criticidad y activo; "Sugerido" propone un período según las roturas del último año. Si cambiaron tiempos ` +
                   `o se cargaron códigos nuevos en el Consolidado, <b>↻ Releer tiempos y prefijos del Consolidado</b> los toma al momento ` +
                   `(si no, se releen solos cada 6 horas) y agrega los tipos que falten. <b>Máquinas</b>: ` +
                   `criticidad A/B/C, zona (para los tableros) y si entra al plan. <b>Horario, técnicos y franjas</b>: horario, ` +
                   `% a planificar, cuántos días se puede adelantar o demorar para nivelar, hora de generar las OT, técnico de ` +
                   `preventivos y de correctivos críticos, franjas (desayuno, almuerzo y las que hagan falta) y feriados propios. ` +
                   `Un puesto marcado "Sin uso" en el Plano de planta saca del plan a sus máquinas. <b>Cómo se elige el tipo de ` +
                   `cada máquina</b>: primero el <b>prefijo</b> con renglón propio (TO → 5160, CP → 5170); si el prefijo no tiene, el ` +
                   `<b>tipo de la hoja Maquinas</b> (columna MAQUINA: HERRAMIENTAS ACCESORIOS → 5561, MAQUINAS HERRAMIENTAS → 5560); por ` +
                   `último el nombre (una PS-MS1 cuyo tipo es MAQUINA DE SOLDAR va con "Maquina de soldar - MS"). Las <b>torchas (TO) y ` +
                   `reguladores (RE)</b> no van solos: se controlan junto con la máquina de soldar o plasma de su puesto (o la de MONTADO EN), ` +
                   `en el mismo preventivo, sumando sus minutos. Un tipo de máquina ` +
                   `puede llevarse también prefijos que tienen renglón propio con "+ prefijos" en Configuración por tipo (MAQUINAS ` +
                   `HERRAMIENTAS ya trae AB, FR, LI, PR, PM, RA, RO, SS, SE, TR: todas con la 5560; "-" = ninguno). Las que no encuentran tipo aparecen arriba en ` +
                   `<b>"Máquinas sin tipo de preventivo"</b>, agrupadas por tipo de máquina: elegí la tarea del Consolidado (o cargá los ` +
                   `minutos) y tocá <b>Agregar</b>, o <b>Sin preventivo</b> si no llevan (se corrige en Horario, técnicos y franjas).`
          }
        ]
      }
    },
    {
      id: "tiempos-estandar",
      categoria: "Ejecución en Planta",
      nombre: "Tiempos Estándar / Desviaciones / Errores",
      estado: "activo",
      resumen: "Matriz de tiempos estándar editable, cruce de desviaciones (TIEMPOS + F-CA-26) con sugerencias automáticas, seguimiento de pendientes, y detector de errores en TAREAS 2026.",
      tecnico: {
        intro: "Un solo proyecto de Apps Script con 2 archivos <code>.gs</code> (<code>Codigo_TiemposEstandar.gs</code> con el <code>doGet</code> y la Comparativa/Editar; <code>Codigo_COMPLETO_Desviaciones_y_Errores.gs</code> con Desviaciones/Seguimiento/Errores Tareas) y 2 HTML (<code>FormularioTiemposEstandar</code>, la app principal; <code>FormularioEditarTiempo</code>, un modal chico para editar directo desde el menú de Sheets). 5 pestañas: Comparativa, Editar Tiempo, Desviaciones, Seguimiento, Errores Tareas 2026.",
        bloques: [
          {
            titulo: "Fuente única editable — el resto son fórmulas",
            texto: "El \"cuadro\" (8 hojas: D, DI, ST, MONOPOSTE-RURAL, D Al, DI Al, MONOPOSTE-RURAL Al, ACC-HERRAJES) es la <b>única</b> fuente editable de Tiempos Estándar. \"Consolidado\" y \"Matriz_Comparativa\" son siempre fórmulas — nunca se escribe ahí directamente. Toda edición pasa por <code>actualizarTiempoEstandar()</code>, que revalida el token, escribe en el cuadro real, y deja constancia en la hoja \"Historial_Cambios\"."
          },
          {
            titulo: "Pestaña Comparativa — la matriz completa",
            texto: "Tabla Modelo × Tarea armada desde <code>Matriz_Comparativa</code> (fórmula). Filtros: buscar por modelo (texto parcial), buscar por tarea (código o parte de la descripción), y chips por familia (mostrar/ocultar D, DI, ST, etc. — con botones \"Mostrar todas\"/\"Ocultar todas\"). Las columnas Herrajes/Accesorios/Mantenimiento se separan como familias propias en el filtro, aunque en la hoja física estén unificadas bajo \"ACC-HERRAJES\". Las celdas con historial de cambios se resaltan; un click abre el detalle de modificaciones anteriores."
          },
          {
            titulo: "Pestaña Editar Tiempo — buscar y corregir un valor puntual",
            texto: "Buscar por Modelo + Código de Tarea, ver el valor actual (con hoja de origen y descripción de la tarea) y su historial completo, cargar el nuevo valor y guardar. <code>localizarCeldaCuadro_()</code> encuentra la celda real recorriendo las 8 hojas del cuadro. Al guardar, si había un pendiente \"Corregir Estándar\" abierto para ese Modelo+Tarea en la pestaña Seguimiento, <b>se cierra solo automáticamente</b>."
          },
          {
            titulo: "Pestaña Desviaciones — el análisis cruzado",
            texto: "Cruza dos fuentes: <b>TIEMPOS</b> (tiempo real cargado en producción, ya con su Tiempo Estándar de referencia grabado por fila) y <b>F-CA-26/Registro</b> (cronometrajes de campo — la \"verdad de terreno\", sin fecha pero con número de registro correlativo como orden cronológico). Por cada código Modelo+Tarea con actividad, calcula: desviación del promedio real vs. el estándar, variabilidad entre operarios (coeficiente de variación), y si hubo un salto entre cronometrajes viejos y recientes de F-CA-26 (posible cambio de procedimiento, umbral 15%)."
          },
          {
            titulo: "Las 7 sugerencias automáticas — con prioridad",
            texto: "Primero se filtran los 3 problemas de <b>carga de datos</b> (siempre tienen prioridad sobre el resto): <code>dato_invalido</code> (tiempo ≤0 en TIEMPOS), <code>codigo_invalido</code> (el Modelo+Tarea no existe en Consolidado — puede ser un typo), <code>ot_invalida</code> (OT vacía o con formato raro). Si no hay ninguno de esos, la sugerencia depende de la combinación de señales: dentro de ±5% → <code>ok</code> (sin acción); si el cronometraje de campo contradice al estándar (>±5%) → <code>editar_estandar</code>; si la desviación es pareja contra el estándar pero varía mucho entre operarios (>20% coef. variación) → <code>revisar_operario</code> (el estándar está bien, el problema es de una persona); si no hay dato de campo para comparar → <code>tomar_tiempo</code>; si nada de lo anterior explica la desviación → <code>revisar_general</code>."
          },
          {
            titulo: "Drill-down por operario y acciones",
            texto: "Cada fila de la tabla es expandible — muestra el detalle por operario (ordenado de mayor a menor tiempo), y las tablas separadas de registros con problema (inválidos/sin estándar/OT inválida), cada una con link directo a la fila real y botón \"✏️ Corregir\" (abre el modal de corrección en línea, sin salir de la página). Según la sugerencia, aparece un botón de acción: \"📌 Marcar pendiente\" (Corregir Estándar) o \"🕐 Tomar tiempo\" / \"👤 Seguimiento operario\" — todos escriben en la hoja \"Pendientes_Desviaciones\"."
          },
          {
            titulo: "Corrección en línea — sin salir de Desviaciones",
            texto: "Permite corregir Modelo, Código de Tarea, Cantidad, Operario, horas de inicio/fin y tiempo de parada directo desde el modal. El OT se muestra solo como referencia (no editable — está ligado al estado \"Completado\" de TAREAS 2026, tocarlo por acá podría desincronizar esa referencia). Al guardar, dispara automáticamente <code>TIEMPOSLib.recalcularBloqueDesdeFila()</code> sobre el bloque completo de esa tarea."
          },
          {
            titulo: "Pestaña Seguimiento — con auto-detección de resolución",
            texto: "3 tipos de pendiente, cada uno con su propio chequeo automático al cargar la pestaña: <b>Toma de tiempo</b> (se guarda el máximo Nº de registro de F-CA-26 para ese código como línea base — si aparece un registro más nuevo, se marca \"Posiblemente resuelto\"); <b>Seguimiento operario</b> (compara por fecha, cruzando TIEMPOS de ese operario en la misma tarea — código solamente, sin importar el modelo — desde que se creó el pendiente; si el promedio de desviación de los registros posteriores baja de ±10%, se marca resuelto); <b>Corregir Estándar</b> (no se re-chequea acá — se cierra en el momento exacto de editar ese Modelo+Tarea desde la pestaña Editar Tiempo)."
          },
          {
            titulo: "Pestaña Errores Tareas 2026 — 5 tipos de error estructural",
            texto: "Analiza la hoja TAREAS buscando: OC vacío (con Modelo/Tarea cargados), Modelo o Código de Tarea vacío, OT+Tarea duplicada (misma tarea de la misma cuba cargada más de una vez), Completado (X) sin OT asignado (contradicción real), y Cantidad inconsistente dentro de una misma OT (distinto de OC completo — es normal que un mismo OC+Modelo se reparta en varias OT con cantidades chicas distintas; lo raro es que DENTRO de una sola OT las tareas tengan cantidades distintas cargadas). Excluye a propósito las filas \"PLANILLA EN BLANCO\" (plantilla intencional) y Herrajes/Accesorios del chequeo de cantidad (no representan \"cubas\", varían normalmente)."
          },
          {
            titulo: "⚠ Bug real del día — ID de F-CA-26 apuntaba a una copia vieja",
            texto: "<code>ID_FCA26</code> tenía cargado el ID de una copia anterior de la planilla (de antes de que se pasara a \"Copia de Walter\") — <code>leerCronometradosFCA26_()</code> terminaba cruzando contra datos viejos/vacíos, y como esa función no tenía su propio <code>try/catch</code>, cualquier fallo ahí tiraba abajo toda la pestaña de Desviaciones. Corregido al ID real, y blindadas las 3 funciones que abren F-CA-26 con <code>try/catch</code> propio — un problema puntual con esa planilla ya no puede romper el resto del análisis."
          },
          {
            titulo: "⚠ Bug real del día — Infinity rompía toda la respuesta",
            texto: "Con el ID correcto, algunos cronometrajes de campo con tiempo cargado en 0 (mismo tipo de dato sucio que se viene encontrando en F-CA-26) producían <code>Infinity</code> al calcular <code>desviacionEstandarVsCronometrado</code> (división por ese cero). <code>google.script.run</code> no tolera <code>Infinity</code>/<code>NaN</code> en la respuesta — a diferencia de un <code>JSON.stringify()</code> normal (que los convierte a <code>null</code> sin problema), Apps Script puede romper el armado de <b>toda</b> la respuesta con uno solo, sin importar cuán anidado esté. El servidor terminaba \"Completada\" en el panel de Ejecuciones, pero el navegador recibía <code>null</code> — mismo patrón de falla silenciosa que ya se había visto en el Diagnóstico de F-CA-26. Se corrigió la división puntual, y se agregó <code>sanearNumeros_()</code> — recorre todo el árbol de resultado y convierte cualquier valor no finito a <code>null</code> antes de devolver, como red de seguridad general para el futuro."
          },
          {
            titulo: "Botón Manual y el token — mismo criterio aprendido hoy",
            texto: "Al agregar el botón, se evitó <code>createTemplateFromFile</code> a propósito (el mecanismo que rompió F-CA-26 el mismo día) — el <code>doGet</code> usa <code>createHtmlOutputFromFile</code> simple, y el token se lee del lado del cliente con <code>URLSearchParams(window.location.search)</code>. El email de sesión (mostrado en el header) se resuelve con una función chica y liviana (<code>obtenerEmailSesion</code>), en vez de inyectarlo por plantilla."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Comparativa — ver la matriz completa", texto: "Buscar por modelo o tarea, o usar los chips de familia para mostrar/ocultar. Click en una celda con historial (resaltada) para ver los cambios anteriores." },
          { titulo: "Editar un tiempo estándar puntual", texto: "Pestaña \"Editar Tiempo\" → cargar Modelo y Código de Tarea → \"Buscar valor actual\" → escribir el nuevo valor → \"Guardar cambio\"." },
          { titulo: "Revisar desviaciones", texto: "Pestaña \"Desviaciones\" — filtrar por modelo, tarea, o tipo de sugerencia. El gráfico de arriba muestra las 15 peores desviaciones de un vistazo." },
          { titulo: "Ver el detalle de una fila", texto: "Click en la fila (no en los botones) para expandir el desglose por operario y, si corresponde, las tablas de registros con problema." },
          { titulo: "Actuar sobre una sugerencia", texto: "Según el tipo: \"📌 Marcar pendiente\" para corregir el estándar, \"🕐 Tomar tiempo\" si falta dato de campo, \"👤 Seguimiento operario\" si el problema parece de una persona puntual, o \"✏️ Corregir\" directo en los registros con problema de carga." },
          { titulo: "Revisar pendientes", texto: "Pestaña \"Seguimiento\" — se auto-detectan como \"Posiblemente resuelto\" los que ya tienen actividad nueva. \"✅ Confirmar resuelto\" los cierra a mano." },
          { titulo: "Revisar errores de carga en TAREAS 2026", texto: "Pestaña \"Errores Tareas 2026\" — filtrar por tipo de error o buscar por OC/OT, cada fila con link directo para corregirla en la planilla real." }
        ]
      }
    },

    // =================================================================
    // GESTIÓN Y ANÁLISIS FINANCIERO
    // =================================================================
    {
      id: "seguimiento-compras",
      categoria: "Gestión y Análisis Financiero",
      nombre: "Seguimiento de Compras",
      estado: "activo",
      resumen: "Carga de facturas/recibos/remitos, impresión por rango de comprobantes y reporte de gastos por rubro.",
      tecnico: {
        intro: `Permiso AuthLib: <code>"compras"</code>. A diferencia de la mayoría de ` +
               `los módulos del sistema, <b>no es un proyecto standalone</b>: el código ` +
               `(<code>Codigo.gs</code> + <code>Modal.html</code>) vive PEGADO DENTRO del ` +
               `mismo proyecto de Apps Script atado (bound) a la planilla "doc. Villa ` +
               `Maria", junto con <code>Compras_Validaciones.gs</code> (que agrega el menú ` +
               `"🔒 Compras — Validación" a esa hoja). Decisión explícita de Walter: ` +
               `"siempre tenemos todo dentro de la misma planilla" — se descartó a ` +
               `propósito el patrón de deployment independiente que usan Carga de ` +
               `Tiempos/Toma de Tiempos. Al estar atado a la planilla, el backend usa ` +
               `<code>SpreadsheetApp.getActiveSpreadsheet()</code> en vez de un ` +
               `<code>SPREADSHEET_ID</code> fijo — nunca puede terminar apuntando a otra ` +
               `planilla por error. Base de datos: hoja <b>Hoja1</b> de "doc. Villa Maria" ` +
               `(32.235+ filas históricas desde 2001, resultado de una limpieza extensa de ` +
               `catálogos de Proveedor/Rubro hecha antes de construir este módulo), más ` +
               `las hojas de catálogo <b>Proveedores</b> y <b>Rubros</b>, y dos hojas que ` +
               `el propio módulo genera solo: <b>Registro de Impresiones</b> (auditoría de ` +
               `impresiones) y "Proveedores nuevos (a revisar)" (cola de revisión de altas).`,
        bloques: [
          {
            titulo: "Arquitectura: un solo proyecto, sin colisión de nombres",
            texto: `Tres archivos conviven en el mismo proyecto atado a "doc. Villa ` +
                   `Maria": <code>Codigo.gs</code> (backend de Compras, define ` +
                   `<code>doGet</code>), <code>Modal.html</code> (frontend, servido por ` +
                   `<code>createTemplateFromFile('Modal')</code> — el nombre del archivo ` +
                   `tiene que ser exactamente <code>Modal</code>, sin extensión escrita a ` +
                   `mano al crearlo) y <code>Compras_Validaciones.gs</code> (define ` +
                   `<code>onOpen</code>, agrega el menú de validación a la hoja). Un ` +
                   `proyecto de Apps Script solo admite una <code>doGet</code> y una ` +
                   `<code>onOpen</code> en total — se verificó explícitamente que ningún ` +
                   `nombre de función o variable de nivel superior se repite entre los dos ` +
                   `<code>.gs</code> antes de unificarlos en un solo proyecto.`
          },
          {
            titulo: "Seguridad: gate de AuthLib en cada punto de entrada",
            texto: `Tanto <code>doGet</code> (carga del modal) como TODAS las funciones ` +
                   `de <code>google.script.run</code> que leen o escriben datos ` +
                   `(<code>guardarFactura</code>, <code>obtenerRangoPendienteImpresion</code>, ` +
                   `<code>obtenerFilasParaImprimir</code>, <code>registrarImpresion</code>, ` +
                   `<code>listarImpresionesAnteriores</code>, <code>obtenerAniosDisponibles</code>, ` +
                   `<code>obtenerResumenGastosPorAnio</code>, <code>obtenerDetalleGastosPorRubro</code>) ` +
                   `revalidan <code>AuthLib.validarSesion(token)</code> y ` +
                   `<code>AuthLib.tienePermiso(email, "compras")</code> del lado del ` +
                   `servidor. No alcanza con que un botón esté oculto en el HTML: si la ` +
                   `sesión venció o no hay permiso, el servidor rechaza la operación igual, ` +
                   `devolviendo siempre <code>{ ok:false, errores:[...] }</code> en el mismo ` +
                   `formato que ya espera el frontend. El <code>doGet</code>/patrón de gate ` +
                   `es el bloque real usado por Órdenes/Materiales/Despachos/Tablero/Costos, ` +
                   `pegado tal cual por Walter, no una reconstrucción.`
          },
          {
            titulo: "Estructura de Hoja1 (columnas, mapeadas por nombre de encabezado)",
            texto: `El backend NUNCA asume una letra de columna fija: en cada request lee ` +
                   `la fila de encabezados real y mapea cada clave lógica a su posición ` +
                   `(<code>mapearIndices_</code>). Si falta una columna todavía no ` +
                   `importada, esa clave queda <code>null</code> y el resto sigue ` +
                   `funcionando sin romperse (por ejemplo, las columnas "(corregido)" o ` +
                   `las de auditoría antes de agregarlas a mano).`,
            tabla: [
              ["Id", "Autoincremental, cacheado en Propiedades del script (evita reescanear ~32.000 filas en cada carga)"],
              ["Rubro de Gasto / Fecha / Firma", "Datos originales del registro histórico (Firma = nombre de proveedor tal cual se tipeaba antes del modal)"],
              ["Liq De P / Recibo / Nota de Credito / Remito / Factura", "Las 5 columnas de \"tipo de comprobante\" — solo una tiene valor por fila, ahí se identifica tipo + número"],
              ["Importe", "Formato argentino (punto de miles, coma decimal); ~14% de filas históricas sin importe cargado (grupos \"Recibos, doc. Varios\"/\"Varios (no especificados)\"), tratado como dato válido, no como error"],
              ["Proveedor (corregido) / Rubro (corregido) / Fecha (corregida)", "Resultado de la limpieza de catálogos previa a este módulo (unificación de ~3.300 variantes de proveedor a ~800, fechas con año typeado corregidas). El backend usa SIEMPRE el valor corregido cuando existe y cae al original si no (helper valorPreferido_), en carga, impresión y reportes por igual"],
              ["Usuario / Fecha y Horario de Carga", "Columnas de auditoría agregadas para el modal — hay que crearlas a mano en Hoja1 con ese texto exacto de encabezado (Walter pidió que vayan a partir de la columna O). El backend las completa solo si existen; nunca inventa una posición"]
            ]
          },
          {
            titulo: "Pestaña Carga — reglas de negocio",
            texto: `Fecha con selector de calendario nativo (<code>&lt;input type="date"&gt;</code>, ` +
                   `siempre ISO internamente, convertido a dd/mm/aaaa recién al mandar al ` +
                   `backend), con alerta visible (no tooltip) si el año cae fuera de ` +
                   `2001–año actual y checkbox de confirmación explícita para guardar ` +
                   `igual. Proveedor y Rubro son combos buscables (mismo patrón ` +
                   `AutocompleteOperario del resto del sistema): Proveedor admite cargar ` +
                   `uno nuevo como texto libre (queda anotado en "Proveedores nuevos (a ` +
                   `revisar)" para la próxima limpieza de catálogo, nunca se agrega solo), ` +
                   `Rubro es un catálogo cerrado. Importe es opcional automáticamente para ` +
                   `los rubros "Recibos, doc. Varios" y "Varios (no especificados)". Cada ` +
                   `guardado inserta la fila arriba de Hoja1 (orden descendente) y, si las ` +
                   `columnas de auditoría existen, registra el email ya validado por ` +
                   `AuthLib (nunca un dato que mande el navegador) y el timestamp real del ` +
                   `guardado — la fecha del comprobante y la fecha de carga son dos ` +
                   `datos independientes a propósito.`
          },
          {
            titulo: "Pestaña Impresión — por rango de N° de registro (Id), sin guardar nada en Drive",
            texto: `Walter necesitaba controlar/enviar los comprobantes físicos en ` +
                   `tandas, imprimiendo el detalle desde cierto Id en adelante. Antes de ` +
                   `programar esto se investigaron las 3 técnicas de PDF ya usadas en el ` +
                   `sistema (html2pdf client-side de RG-CA-02, <code>window.print()</code> ` +
                   `nativo de F-CA-26, y <code>getAs('application/pdf')</code> server-side ` +
                   `+ guardado en Drive de Cubas/Despachos). Walter contestó que la ` +
                   `server-side es la que mejor le anduvo, pero para ESTA función se usó ` +
                   `<code>window.print()</code> igual, por dos motivos que se le explicaron ` +
                   `directamente: (1) la server-side guarda el PDF en el Drive como parte ` +
                   `de cómo funciona, y Walter pidió explícitamente <b>no generar más ` +
                   `archivos en el Drive</b>; (2) no hay garantía de que el conversor a ` +
                   `PDF de Apps Script respete el modo horizontal (apaisado) para una ` +
                   `tabla ancha, mientras que <code>@page { size: landscape }</code> en ` +
                   `CSS de impresión de navegador es estándar. <code>Desde</code> se ` +
                   `sugiere solo (último "Hasta" ya registrado + 1, o el Id máximo actual ` +
                   `la primera vez), <code>Hasta</code> = Id máximo actual — ambos ` +
                   `editables a mano, para poder reimprimir cualquier tramo viejo. La hoja ` +
                   `"Registro de Impresiones" (se crea sola) guarda Desde/Hasta/Cantidad/ ` +
                   `Fecha y horario/Usuario de CADA impresión (incluidas las reimpresiones, ` +
                   `cada una como evento propio) — nunca el archivo. El PDF impreso muestra ` +
                   `solo columnas de comprobante (Id, Fecha, Proveedor, Rubro, Detalle, ` +
                   `Tipo+Número, Importe con total), nunca Usuario/Fecha de Carga.`
          },
          {
            titulo: "Pestaña Gastos por Rubro — acordeón con filtro de año/mes",
            texto: `Agrupa Hoja1 por Rubro (usando siempre el valor "(corregido)" cuando ` +
                   `existe) con total y cantidad de comprobantes, desglosado en 12 ` +
                   `posiciones mensuales para que cambiar el filtro de mes no pida nada ` +
                   `nuevo al servidor. Dos reglas de datos confirmadas explícitamente por ` +
                   `Walter antes de programar esto: las filas sin Rubro asignado no se ` +
                   `ocultan, van a un acordeón aparte "Sin rubro asignado" (siempre al ` +
                   `final del ranking, para no competir con rubros reales) — así ningún ` +
                   `comprobante queda invisible del reporte; las filas sin Importe cargado ` +
                   `se siguen contando en la cantidad de ese rubro pero suman $0 al total. ` +
                   `La pestaña arranca en el año en curso con los 12 meses sumados, sin ` +
                   `que haya que elegir nada primero (también confirmado con Walter). El ` +
                   `detalle de cada rubro (la lista de comprobantes) se pide recién al ` +
                   `abrir su acordeón, no junto con el resumen — evita traer de entrada el ` +
                   `detalle de los ~35 rubros a la vez — y queda cacheado del lado del ` +
                   `navegador mientras no cambie el filtro. El resumen por año se cachea ` +
                   `30 minutos en <code>CacheService</code> (una sola lectura de Hoja1 + ` +
                   `reduce en memoria por año, no un recorrido por cada rubro).`,
            tabla: [
              ["obtenerAniosDisponibles(token)", "Años con al menos un comprobante con fecha reconocible + el año en curso siempre incluido. Cache 6 hs."],
              ["obtenerResumenGastosPorAnio(anio, token)", "Total y cantidad por rubro, con desglose de 12 meses cada uno. Cache 30 min por año."],
              ["obtenerDetalleGastosPorRubro(rubro, anio, mes, token)", "Filas de comprobante de un rubro puntual (mes=0 o vacío = todo el año). Sin cache de servidor — se pide a demanda al abrir el acordeón."]
            ]
          },
          {
            titulo: "Compras_Validaciones.gs — validación de datos en Hoja1 (edición directa en la planilla)",
            texto: `Script aparte (mismo proyecto) para quien edita Hoja1 directo en ` +
                   `Sheets, no solo desde el modal. Menú "🔒 Compras — Validación → ` +
                   `Aplicar / actualizar validación de datos": la columna Rubro de Gasto ` +
                   `(y "Rubro (corregido)" si existe) queda CERRADA — Sheets rechaza ` +
                   `cualquier valor fuera de la hoja "Rubros". La columna Firma/Proveedor ` +
                   `(y "Proveedor (corregido)") queda en modo AVISO, no bloqueo — permite ` +
                   `altas de proveedor genuinamente nuevas directo en la hoja (mismo ` +
                   `criterio que el modal), marcándolas con el triángulo de advertencia de ` +
                   `Sheets; hay un flag <code>PROVEEDOR_BLOQUEA_INVALIDOS</code> para ` +
                   `volverlo estricto si Walter lo prefiere. Las listas apuntan a rango ` +
                   `abierto de los catálogos, así que un proveedor/rubro nuevo agregado ` +
                   `más adelante se reconoce solo, sin volver a correr el menú.`
          }
        ]
      },
      operativo: {
        pasos: [
          {
            titulo: "Abrir el módulo",
            texto: `Desde el botón "Seguimiento de Compras" del Tablero — el link ya ` +
                   `trae el token de sesión, no hace falta loguearse de nuevo dentro del ` +
                   `módulo. Si el botón no aparece, el permiso "compras" no está dado de ` +
                   `alta para tu usuario en Control de Accesos.`
          },
          {
            titulo: "Pestaña Carga — cargar un comprobante nuevo",
            texto: `Elegí la Fecha con el calendario (por defecto es hoy, pero se puede ` +
                   `elegir cualquier otra), buscá el Proveedor y el Rubro escribiendo en ` +
                   `los combos (si el proveedor no existe todavía, se puede usar el texto ` +
                   `tipeado como proveedor nuevo), completá Detalle si hace falta, elegí ` +
                   `Tipo de comprobante + Número, y el Importe (el sistema avisa si el ` +
                   `rubro no exige importe). "Guardar" agrega la fila arriba de Hoja1 y la ` +
                   `muestra al toque en "Últimas cargas".`
          },
          {
            titulo: "Pestaña Impresión — imprimir un tramo de comprobantes",
            texto: `La pestaña ya sugiere un rango "Desde/Hasta" con lo que falta ` +
                   `imprimir desde la última vez. Se puede editar ese rango a mano para ` +
                   `imprimir cualquier otro tramo. "Generar impresión (PDF)" abre el ` +
                   `diálogo de impresión del navegador con la hoja horizontal lista — ahí ` +
                   `elegís "Guardar como PDF" (queda en tu computadora, no en el Drive del ` +
                   `sistema) o mandarlo a una impresora física. El tramo impreso queda ` +
                   `anotado en "Impresiones anteriores".`
          },
          {
            titulo: "Reimprimir un tramo anterior",
            texto: `En "Impresiones anteriores", tocá "Reimprimir" en la fila que ` +
                   `corresponda — vuelve a traer esos mismos comprobantes con los datos ` +
                   `actuales de Hoja1 (por si algo se corrigió después) y abre de nuevo el ` +
                   `diálogo de impresión. Queda anotado como una impresión nueva, con su ` +
                   `propia fecha.`
          },
          {
            titulo: "Pestaña Gastos por Rubro — consultar gastos",
            texto: `Arranca mostrando el año en curso, todos los meses. Cambiá el Año o ` +
                   `el Mes para acotar el período. Tocá un rubro para desplegar el detalle ` +
                   `de sus comprobantes; volvé a tocarlo para cerrarlo. Los comprobantes ` +
                   `sin rubro asignado aparecen en "Sin rubro asignado" al final de la ` +
                   `lista, marcado en amarillo.`
          },
          {
            titulo: "Validación de datos en Hoja1 (solo si editás la planilla directo)",
            texto: `Si necesitás cambiar algo directo en Sheets en vez de usar el modal: ` +
                   `menú "🔒 Compras — Validación → Aplicar / actualizar validación de ` +
                   `datos" (una sola vez, o de nuevo si cambiaste columnas). Rubro queda ` +
                   `bloqueado a la lista cerrada; Proveedor solo avisa si escribís algo ` +
                   `fuera del catálogo, pero deja guardar igual.`
          }
        ]
      }
    }
,
    {
      id: "analisis-costos",
      categoria: "Gestión y Análisis Financiero",
      nombre: "Análisis de Costos y Rendimiento de Planta",
      estado: "activo",
      resumen: "Cruza producción despachada, dotación, retrabajo, desviaciones de tiempo y tiempo muerto en un solo índice de $/hora, comparable mes a mes contra 2024 y 2025. Pensado para mostrarle a los ejecutivos si la planta rinde o se está alejando de su propio histórico.",
      tecnico: {
        intro: "Vive dentro del mismo proyecto de Apps Script que Cubas (<code>doGet</code>, <code>?v=costos</code>), archivo <code>Modulo8_Backend.gs</code> + <code>FormularioCostos.html</code>, permiso AuthLib <code>\"costos\"</code>. Son <b>6 pestañas encadenadas</b> (Cuadro 1 a 6): cada una calcula algo por su cuenta, y el Cuadro 6 no recalcula nada de cero — llama directo a las funciones de los 5 anteriores y solo cruza los resultados por período (<code>\"YYYY-MM\"</code>). Esto garantiza que un número nunca difiera entre pestañas por haberlo calculado dos veces con criterios ligeramente distintos.",
        bloques: [
          {
            titulo: "Fuentes de datos por Cuadro",
            tabla: [
              ["Cuadro 1", "Producción y Costo", "Cubas (despachos) × Lista de Precios (histórico de precios por fecha, columna vigente detectada dinámicamente)"],
              ["Cuadro 2", "Dotación y Horas", "RRHH — Legajos (Ingreso/Egreso/Categoría) + hoja Feriados"],
              ["Cuadro 3", "Retrabajos", "TIEMPOS (código de tarea 5320) cruzado con TAREAS 2026 (OC vacía = retrabajo externo de cuba de cliente; OC con valor = retrabajo interno)"],
              ["Cuadro 4", "Desviaciones de Tiempo", "TIEMPOS — columnas nativas Tiempo Estándar (R) y Desviación % (U), ya calculadas fila por fila por el propio sistema"],
              ["Cuadro 5", "Tiempos Muertos", "TIEMPOS — huecos entre tareas cargadas dentro de las ventanas horarias esperadas"],
              ["Cuadro 6", "Índice de Rendimiento", "Combina los 5 anteriores + hoja propia \"Costo_Hora_Mensual\" (dentro de Lista de Precios) para valorizar en $ el retrabajo y las faltas"]
            ]
          },
          {
            titulo: "Herrajes despachados (26/10)",
            texto: "Cuadro 1 suma una tarjeta <b>🔩 Herrajes despachados por mes</b> (unidades, remitos, importe y unidades sin precio) y la tabla Control de Gastos vs. Producción del Cuadro 6 una columna <b>Herrajes Desp.</b>. Desde el 27/10 los herrajes son <b>ingreso</b>, parte de lo despachado: en Cuadro 1 el Detalle Mensual y la Comparativa por Año tienen las columnas <b>Cubas</b>, <b>Herrajes</b> (tocando el importe se abren los códigos despachados ese mes / año con unidades e importe) y <b>Total Despachado</b>; los KPIs muestran Total Despachado (cubas + herrajes) y Herrajes; el gráfico dibuja el Total y las Cubas punteadas; \"Generar PDF\" usa <code>generarPdfAnalisisCostoDespachoConHerrajes(resumen, fecha, herrajesPorMes)</code> (Modulo8_Hierro.gs) con las mismas columnas y total. En el Cuadro 6, % Cobertura = (Costo Desp. + Herrajes Desp.) ÷ Total Gastos y Diferencia = (Costo Desp. + Herrajes Desp.) − Total Gastos (se recalcula en la pantalla; el servidor sigue devolviendo el dato solo de cubas). Ejemplo 2026-03: 147.005.122 + 29.108.519 contra 161.708.891 de gastos → 108,9 % y +14.404.750 (antes 90,9 % y −14.703.769). El rendimiento $/hs del Cuadro 6 sigue siendo solo de cubas. Fuente: <code>obtenerHerrajesDespachadosPorMes()</code> (Modulo5_Herrajes.gs) sobre Expediciones_Herrajes: importe guardado al despachar (lista de Herrajes de ese momento) y, en los envíos viejos del Tablero sin precio, cantidad × lista vigente (por código o por el vínculo de la pieza)."
          },
          {
            titulo: "Hierro Utilizado automático (Modulo8_Hierro.gs, 25/10)",
            texto: "En el modal <b>💰 Cargar Gastos del Mes</b>, Hierro Utilizado ya no se carga a mano: <code>calcularHierroDesdeDespachos(periodo)</code> toma las cubas despachadas del mes (las mismas de Cuadro 1, <code>obtenerAnalisisCostoDespacho('actual').modelosPorMes</code>, hoja Cubas columnas C / P / S, con su caché de 5 min) y las multiplica por el costo de hierro de cada modelo de la hoja <b>Costo_Hierro_Modelos</b> (Lista de Precios cubas), que publica el modal de Producto (insumos 1000-1999 de todo el árbol × precio de InsumosCod). Un modelo que no está en la tabla o tiene el árbol incompleto no suma y se lista como faltante con la cantidad de cubas; uno con algún insumo sin precio suma lo que tiene y se marca con ⚠. Siempre se precarga el calculado: en un mes sin Hierro se carga al Guardar; en un mes que ya tenía Hierro se avisa el valor anterior y al Guardar se reemplaza, salvo que se toque <b>Mantener el guardado</b> (campo en blanco = no tocar). La tabla del Cuadro 6 muestra siempre lo guardado, así que el valor de un mes no cambia solo aunque cambien los precios (26/10: antes un mes con Hierro guardado dejaba el campo en blanco y Guardar no lo cambiaba). Después de Guardar el Cuadro 6 se recarga sin caché y se controla que muestre el Hierro guardado; si no, avisa y no cierra el modal. \"ver detalle\" muestra modelo, cubas, hierro c/u y subtotal, y los faltantes. Solo lectura: lo único que escribe es Guardar (<code>guardarGastosMensuales</code>, sin cambios)."
          },
          {
            titulo: "Cuadro 1 — Producción y Costo Mensual",
            texto: "Cruza despachos de Cubas (columna Fecha Envío) contra la Lista de Precios. Dos modos de precio: <b>Actual</b> (precio vigente hoy, aplicado retroactivamente a todo despacho — sirve para comparar meses entre sí sin ruido de inflación) y <b>Real</b> (precio vigente en la fecha exacta de cada despacho — sirve para saber cuánto facturó realmente ese mes). El Cuadro 6 usa siempre <b>modo Actual</b> para sus cálculos, por la razón de comparabilidad recién explicada. Modelos sin precio cargado quedan en un acordeón de discrepancias, con 3 acciones: cargar precio nuevo, corregir el modelo mal tipeado en Cubas, o marcarlo como \"especial\" (con o sin precio de referencia) — nunca se inventa un precio."
          },
          {
            titulo: "Cuadro 2 — Dotación y Horas Disponibles",
            texto: "Segmenta legajo &lt;800 = <b>Producción</b>, 800-999 = <b>Oficina/Técnico</b> (incluye pasantes, jornada 4hs en vez de 8,80hs). Reconstruye la dotación día por día (no es una foto de un solo día): para cada día hábil (L-V, sin feriados) cuenta cuántos legajos tenían Ingreso ≤ ese día y (sin Egreso o Egreso ≥ ese día). <b>Horas Netas</b> = Horas Disponibles − Horas de Falta, y es la que usa el Cuadro 6 como denominador del Rendimiento. Mensual desde 2026-01 (día a día real); 2024 y 2025 quedan como bloque <b>anual</b> ponderado por días-hábiles realmente trabajados por cada persona dentro de ese año (no una foto de diciembre)."
          },
          {
            titulo: "Cuadro 3 — Retrabajos",
            texto: "Código de tarea <b>5320</b> en TIEMPOS = retrabajo, en ambas fuentes. Para saber si es interno o externo se cruza con TAREAS 2026 por OT (normalizado a solo dígitos, porque TAREAS guarda \"OT56625\" como texto y TIEMPOS guarda 56625 como número): si la fila de TAREAS tiene OC vacía, es una cuba de cliente que volvió (reparación externa, vía el mecanismo de OT en blanco); si tiene OC, es un retrabajo interno de producción propia. Las OT de TIEMPOS sin match en TAREAS quedan en una lista aparte \"Sin Clasificar\", nunca se les asigna un tipo a ciegas."
          },
          {
            titulo: "Cuadro 4 — Desviaciones de Tiempo (corregido dos veces)",
            texto: "Versión final: lee directo las columnas nativas de TIEMPOS — <b>Tiempo Estándar</b> (col. R, índice 17) y <b>Desviación %</b> (col. U, índice 20) — que ya vienen calculadas por el sistema al cerrar cada bloque de tarea (solo la última fila de un bloque multi-etapa las tiene pobladas; las intermedias quedan vacías, y por eso alcanza con filtrar \"no vacío\" sin necesidad de agrupar a mano). Se descartan Tiempo Estándar = 1 (placeholder \"sin configurar\") y |Desviación| &gt; 300% (dato con pinta de error de carga). Se corrigió una primera versión que recalculaba contra la hoja \"Consolidado\" (solo 23% de cobertura real) y una segunda que la cruzaba en vivo (podía aplicar el estándar de HOY a tareas viejas si el estándar cambió después). <b>Dos métricas, a propósito</b>, porque dan números distintos y ambas son correctas: <b>Desviación Ponderada</b> = (horas reales totales − horas esperadas totales) ÷ horas esperadas (pesa más una tarea de 300hs que una de 5 min — la que usa el Cuadro 6); <b>Desviación Promedio Simple</b> = promedio del % de cada bloque con igual peso (coincide con el tablero externo \"Desempeño de Tiempos\", que promedia por bloque en vez de ponderar por horas)."
          },
          {
            titulo: "Cuadro 5 — Tiempos Muertos",
            texto: "Lógica <b>portada tal cual</b> desde el tablero \"Desempeño de Tiempos\" (mismo criterio, sin reinterpretarlo, para no generar dos números distintos del mismo concepto entre módulos). Busca huecos entre tareas cargadas en TIEMPOS dentro de: jornada normal L-V 7:00-15:48 (\"normal\"), o sábado 7:00-12:00 / feriado 6:00-15:00 / extensión antes-después de la jornada (\"extra\"). Descuenta automáticamente los descansos institucionales fijos (9:00-9:15 y 13:00-13:30) y huecos menores a 10 minutos. <b>Dato incompleto para años previos a 2026</b> a propósito — algunos huecos pueden deberse a una OT perdida o una tarea sin cargar, no a tiempo muerto real; por eso en el Cuadro 6 se muestra como contexto informativo, nunca restado del número principal."
          },
          {
            titulo: "Cuadro 6 — La ecuación del Índice de Rendimiento",
            formula: {
              texto: "Rendimiento Neto = [Costo Despachado (precio Actual) ÷ Horas Netas de Producción] × (1 − %Retrabajo)",
              partes: [
                { pct: "Numerador", lbl: "Costo Despachado del mes, precio Actual (revalorizado) — Cuadro 1" },
                { pct: "÷", lbl: "Horas Netas de Producción (ya sin faltas) — Cuadro 2, segmento Producción únicamente" },
                { pct: "× (1−x)", lbl: "% de esas horas que se fueron en Retrabajo — Cuadro 3" }
              ]
            },
            textoExtra: "Decisión clave, corregida en el camino: <b>no se compara plata contra plata</b> (facturación vs. costo de mano de obra), porque el precio de venta incluye materiales, consumibles e impuestos que hoy no se analizan — mezclarlo daría una falsa sensación de \"cobertura de costos\". Todo queda en términos de <b>$ por hora de producción disponible</b>, un índice comparable mes a mes y contra el histórico, no una cuenta de rentabilidad. Tiempo Muerto y Desviación de Operarios (Cuadros 4 y 5) se muestran como <b>contexto, no se restan una segunda vez</b> — su efecto ya está reflejado en que el Rendimiento Bruto sale más bajo cuando hubo mucho de eso ese mes."
          },
          {
            titulo: "Años Base (2024 y 2025) — la vara de comparación",
            texto: "Cuadro 1 tiene despachos desde 2002, pero el Rendimiento solo se calcula para <b>2024 y 2025</b> (mismos años que <code>ANIOS_AJUSTE_ANUAL</code> del Cuadro 2, los únicos con dotación reconstruida con precisión diaria/anual). Sirven de referencia fija: cada mes de 2026 se compara contra ambos, con badges compactos ▲/▼ (el % exacto va en el <code>title</code>/tooltip, para no saturar la tabla en mobile) y el color de fondo de \"Rendimiento Neto\" se banda específicamente contra el promedio de 2025 (verde &gt;+5%, ámbar dentro de ±5%, rojo &lt;-5%)."
          },
          {
            titulo: "% Faltas — alarma para RRHH, no métrica de Producción",
            texto: "Decisión de diseño explícita: las horas de falta se pagan igual (carpeta médica) aunque no produzcan nada, pero <b>investigar el motivo le corresponde a RRHH, no a Producción</b>. Por eso el indicador ⚠ % Faltas se muestra siempre en rojo, separado del cálculo de Rendimiento — el % principal que se ve es sobre <b>horas netas</b> (cuánto pesa el ausentismo sobre lo que Producción efectivamente logró), y en el tooltip aparece también el % sobre horas totales/brutas, las horas y el $ perdido — los datos que RRHH necesitaría para investigar (operarios con carpetas recurrentes, etc.), sin que Producción tenga que resolverlo."
          },
          {
            titulo: "Costo de Hora Mensual — configuración editable, no dato sincronizado",
            texto: "Vive en una pestaña chica dentro de la Lista de Precios (\"Costo_Hora_Mensual\": Mes, CostoHora, Usuario, FechaActualizacion), mismo criterio que \"Modelos_Sin_Precio_Referencia\" — se carga a mano por mes porque la inflación no permite un valor fijo, y se usa para valorizar en $ tanto el Retrabajo como las Faltas. <b>Bug real que hubo y cómo quedó blindado:</b> Google Sheets auto-convierte un string tipo \"2026-01\" a fecha si la columna no está forzada a texto — eso rompía la búsqueda por mes (comparaba texto contra fecha y nunca coincidía), y generaba filas duplicadas del mismo mes. Se corrigió forzando <code>setNumberFormat(\"@\")</code> en cada acceso a la hoja, y con <code>_normalizarClaveMes_()</code> que reconoce el mes tanto si quedó guardado como texto como si quedó como fecha (por los intentos viejos). Además, <code>_deduplicarCostoHoraMensual_()</code> corre sola en cada lectura/escritura: si encuentra más de una fila del mismo mes, se queda con la <b>última</b> y borra el resto — no hace falta limpiar la planilla a mano."
          },
          {
            titulo: "Rendimiento — cacheo con CacheService",
            texto: "<code>obtenerCuadro6Resumen()</code> cachea su resultado 3 minutos (<code>CacheService.getScriptCache()</code>, clave <code>cuadro6_resumen_v1</code>) para que reabrir la pestaña o generar el PDF poco después no vuelva a recalcular todo desde cero. El cache se invalida automáticamente (<code>cache.remove()</code>, en un bloque <code>finally</code>) apenas se guarda un costo de hora nuevo, para nunca servir un resumen con datos viejos. Si el JSON cacheable pesa más de ~95KB (límite real de CacheService es 100KB) directamente no se cachea esa vez — no rompe nada, solo no acelera esa corrida puntual."
          },
          {
            titulo: "Performance — TIEMPOS se lee una sola vez",
            texto: "TIEMPOS tiene 100.000+ filas. Los Cuadros 3, 4 y 5 la necesitan completa cada uno — antes la leían por separado (3 lecturas completas por cada apertura del Cuadro 6). Se corrigió con <code>_leerDatosTiempos_()</code>: una función que lee la hoja una vez, y las tres funciones (<code>obtenerCuadro3Retrabajos</code>, <code>obtenerCuadro4Desviaciones</code>, <code>obtenerTiemposMuertos</code>) ahora aceptan ese array ya leído como parámetro opcional — si se los llama solas (desde su propia pestaña) lo leen ellas mismas, si se los llama desde <code>obtenerCuadro6Resumen()</code> reciben el array compartido. Pendiente identificado, no resuelto todavía: cada una sigue <i>procesando</i> (no solo leyendo) esas 100k filas por su cuenta — fusionar los tres recorridos en uno solo sería la siguiente optimización, más invasiva."
          },
          {
            titulo: "PDF — una limitación real del conversor HTML→PDF",
            texto: "Confirmado con capturas reales: el conversor de <code>crearArchivoPdfEnCarpetaEspecifica()</code> <b>no respeta <code>background-color</code> ni <code>color</code>/<code>border-left</code> puestos directo sobre un <code>&lt;td&gt;</code> o <code>&lt;th&gt;</code></b> — solo respeta el color cuando está en un <code>&lt;span&gt;</code> envolviendo el texto. Por eso todo el color del PDF (badge de % Faltas, flechas ▲/▼ de vs24/vs25, y el punto ● de Rendimiento Neto) usa la función <code>badgeColorPdf(texto, colorHex)</code>, que arma ese <code>&lt;span&gt;</code> — nunca aplicar color directo a una celda de tabla en este PDF. Los headers de tabla, por la misma razón, usan borde inferior grueso en vez de fondo de color (<code>thPdf()</code>). El gráfico de Rendimiento se incluye como <b>imagen capturada del navegador</b> (<code>canvas.toDataURL(\"image/png\")</code>, Chart.js corre del lado del cliente y no se puede redibujar en el servidor) — se manda como parámetro a <code>generarPdfCuadro6(imagenGraficoBase64)</code>."
          },
          {
            titulo: "Tarjeta \"Rendimiento de Planta\" en el Tablero General (Hub) — agregada octubre 2026",
            texto: "El Hub (<code>index.html</code> del repo público, tarjeta superior donde antes había un cuadro estático de \"Eficiencia de Planta (OEE)\" con un 87,4% fijo que nunca estuvo conectado a ningún dato real) ahora muestra una tarjeta viva de Rendimiento, alimentada por una función nueva <code>obtenerRendimientoHubKpis()</code> agregada al mismo archivo <code>Código.gs</code> del proyecto Cubas (el que ya tenía <code>doGet</code>, <code>obtenerMetricasDashboardM6()</code>, <code>obtenerCuadro4Desviaciones()</code> y <code>obtenerCuadro6Resumen()</code>), expuesta por un nuevo branch <code>?v=rendimiento-hub</code> del mismo <code>doGet</code>, consumido por el Hub vía JSONP igual que los demás KPIs de esa pantalla (<code>kpis</code>, <code>calidad-kpis</code>). <b>No recalcula nada nuevo</b>: combina, por período, tres funciones que ya existían — <code>desviacionPctPonderada</code> de Cuadro 4, <code>rendimientoBrutoHorasReales</code> de Cuadro 6, y el total de cubas despachadas de Módulo 6 — y arma una serie de los últimos 6 meses más un bloque \"último mes cerrado\" con su tendencia % contra el mes anterior."
          },
          {
            titulo: "Por qué usa la Desviación Ponderada y no la Simple",
            texto: "La tarjeta muestra <code>desviacionPctPonderada</code> (la misma que usa el Cuadro 6 para calcular el Rendimiento Neto), no el promedio simple por bloque que usa el tablero \"Desempeño de Tiempos\". Es a propósito: esta tarjeta resume el rendimiento de <b>toda la planta</b>, y para eso conviene pesar más las tareas que realmente consumen más horas — una desviación en una tarea de 300 horas afecta mucho más el resultado real que una de 5 minutos, y el promedio simple las trataría como iguales. Por eso, al lado del número, la tarjeta aclara <code>(ponderada por horas)</code> — para que quien la mira no la confunda con el número del Dashboard de Tiempos si los ve uno al lado del otro y no coinciden (ver explicación completa de ambos métodos en el bloque de Cuadro 4 más arriba)."
          },
          {
            titulo: "El signo de la Desviación está invertido respecto al resto de la tarjeta",
            texto: "En casi todos los KPIs del Hub, \"más alto\" es mejor y se pinta verde. En Desviación de tiempos es al revés: <b>negativo</b> significa que la planta tardó menos que el tiempo estándar (más eficiente — se pinta verde), y <b>positivo</b> significa que tardó más (menos eficiente — rojo). Por eso el frontend usa una función de color propia, <code>pintarDesviacionRend()</code>, en vez de reutilizar la función genérica de tendencia (<code>pintarTendenciaRend()</code>) que usan los demás números de la tarjeta — evita que un -13,9% (buena noticia) se pinte como si fuera malo."
          }
        ]
      },
      operativo: {
        pasos: [
          { titulo: "Navegar entre los 6 Cuadros", texto: "Pestañas arriba de la pantalla. Cada una carga sus datos recién la primera vez que se abre (\"carga diferida\"), no todas de una — por eso la primera vez que entrás a una pestaña puede tardar unos segundos (el Cuadro 6 en particular combina las otras 5, así que es la más pesada)." },

          { titulo: "Cuadro 1 — filtros disponibles", texto: "Arriba de todo: filtro de año (Ctrl+click para elegir varios a la vez) y filtro de mes, más un selector de <b>modo de precio</b>: \"Actual\" (revalorizado a hoy — sirve para comparar meses entre sí sin ruido de inflación) o \"Real\" (el precio vigente en la fecha exacta de cada despacho — sirve para saber cuánto facturó ese mes con la plata de ese momento)." },
          { titulo: "De dónde sale el costo unitario de cada modelo", texto: "De la planilla <b>Lista de Precios cubas</b> (Hoja2, una columna por fecha; herrajes en la pestaña Herrajes), que se carga desde <b>Producto</b>. Recalcular en Producto <b>no alcanza</b>: después hay que \"Cargar precios en la planilla\" (Cubas y Herrajes). El paso a paso está en Producto › \"📋 Procedimiento completo: actualizar costos y precios de lista\". Un modelo con \"(referencia)\" no está en la lista y usa el precio cargado a mano como especial: se corrige cargando la lista con \"Agregar los que faltan\"." },
          { titulo: "Cuadro 1 — qué muestra", texto: "4 KPIs arriba (Cantidad Total, Costo Total, Reparaciones, Fecha de la Lista de Precios usada + modo elegido), después una <b>tabla mensual</b> y una <b>tabla comparativa anual</b>. En ambas, click en el número de Cantidad o de Reparaciones de una fila abre un drill-down con el detalle por modelo de ese período — no hace falta ir a otro lado a buscarlo." },
          { titulo: "Cuadro 1 — resolver discrepancias de precio", texto: "Acordeón aparte, ordenado de más reciente a más viejo, con los modelos que aparecieron despachados pero no tienen precio cargado en la lista. Tres botones por modelo: 💲 cargar el precio real, ✏️ corregir el modelo si está mal tipeado en Cubas, o ⭐ marcarlo como \"especial\" (con precio de referencia opcional) si es un caso que no tiene lista de precios estándar — nunca se completa solo, siempre hay que decidir una de las tres." },
          { titulo: "Cuadro 1 — PDF liviano", texto: "Botón \"📄 Generar PDF\" propio de esta pestaña: solo la tabla mensual básica (Mes, Cantidad, Costo, Reparaciones, Estado), respetando el filtro de año/mes que tengas puesto en pantalla en ese momento. No es el informe completo — para eso está el del Cuadro 6." },

          { titulo: "Cuadro 2 — sub-pestañas y qué muestra", texto: "Tres vistas dentro de la misma pantalla: <b>Total</b>, <b>🏭 Producción</b>, <b>🖥️ Oficina-Técnico</b> (legajos 800-999, jornada de 4hs por ser mayormente pasantes). 4 KPIs del último mes cargado (Dotación Promedio, Horas Disponibles, Horas Falta, Horas Netas), un gráfico de barras apiladas (Disponibles + Netas), tabla mensual desde 2026-01, y una tabla aparte con los años 2024/2025 en bloque anual, que incluye \"Personas Distintas en el año\" (no es la misma cuenta que la dotación promedio, porque gente entra y sale durante el año)." },
          { titulo: "Cuadro 2 — lo que todavía no incluye", texto: "Hay un cartel visible aclarando que las horas extra (sábados, feriados) todavía no están en el cálculo — quedan pendientes hasta que exista una planilla de carga por quincena con ese detalle." },

          { titulo: "Cuadro 3 — qué muestra", texto: "4 KPIs (Horas de retrabajo Externo, Interno, Sin Clasificar, y Total), un gráfico de barras apiladas con los tres colores, y una tabla mensual — con alerta de color si un mes tiene muchas horas \"Sin Clasificar\" (avisa que hay que revisar esos casos a mano)." },
          { titulo: "Cuadro 3 — investigar los \"Sin Clasificar\"", texto: "Tabla aparte, debajo de la mensual, con el detalle de cada OT que no se pudo clasificar como interna o externa (OT, Modelo, Horas, Última Fecha) — son los casos que no tuvieron match contra TAREAS 2026 y necesitan revisión manual en esa planilla." },

          { titulo: "Cuadro 4 — qué muestra", texto: "4 KPIs (% de Cobertura de datos, Horas Reales, Horas Esperadas, Desviación total), un gráfico de barras Real vs. Esperado por mes, y la <b>tabla de ranking de operarios</b> — coloreada: naranja para desviación &gt;+15% (más lento que el estándar), celeste para &lt;-15% (más rápido), ambos casos catalogados como \"fuera de rango\" y candidatos a revisar." },
          { titulo: "Cuadro 4 — combinaciones sin estándar configurado", texto: "Tabla aparte con las combinaciones Modelo+Tarea que todavía no tienen un Tiempo Estándar cargado en el sistema, ordenadas por cantidad de ocurrencias — sirve para priorizar qué cronometrar primero, en vez de adivinar." },

          { titulo: "Cuadro 5 — filtro y qué muestra", texto: "Selector de mes arriba (o \"Todos los meses\"). 4 KPIs (Tiempo Muerto Normal, Tiempo Muerto Extra, Operario con más tiempo muerto, Días con algún hueco detectado), dos gráficos de ranking horizontal (uno para horas normales, otro para horas extra), y una tabla de detalle por operario con los cuatro números juntos." },
          { titulo: "Cuadro 5 — cómo leer un hueco", texto: "Un \"hueco\" es tiempo entre tareas cargadas donde no hay ninguna tarea registrada en TIEMPOS, dentro del horario esperado de esa persona ese día. No todo hueco es necesariamente tiempo perdido real — puede ser una OT que no se cargó — por eso este Cuadro se trata como información a revisar, no como un número 100% definitivo (más detalle en la vista Técnico)." },

          { titulo: "Cuadro 6 — ejemplo real de un mes", texto: "Julio 2026: 60 cubas despachadas, $143.054.533 (precio actual), 3.660,8 horas disponibles de Producción → Rendimiento Bruto = $39.077/hs. Con 4,7% de retrabajo ese mes → Rendimiento Neto = $37.241/hs. Contra el promedio de 2025 ($30.125/hs) eso es +23,6% — la celda sale verde." },
          { titulo: "Cuadro 6 — cargar el Costo de Hora del mes", texto: "Arriba de la tabla de Años Base: elegí el mes en el desplegable, escribí el valor, \"Guardar\". El botón queda bloqueado con una ruedita mientras guarda y recalcula todo — no hace falta (ni conviene) volver a apretar. Sin este valor cargado, las columnas \"$ Perdido en Retrabajo\" y \"$ Perdido en Faltas\" muestran \"sin costo/hora\" en vez de inventar un número." },
          { titulo: "Cuadro 6 — leer el ranking de operarios", texto: "Muestra directo el Top 10 mejores y Top 10 a revisar (mismo ranking del Cuadro 4, ordenado por desviación ponderada absoluta), sin tener que ir a esa otra pestaña a buscarlo." },
          { titulo: "Cuadro 6 — generar el PDF completo", texto: "Botón \"📄 Generar PDF Completo\" — trae la tabla de Años Base, el detalle mensual coloreado, el gráfico, y el detalle de cada uno de los Cuadros 1 a 5 en tablas separadas. Solo muestra 2024 en adelante (aunque Cuadro 1 internamente tenga historial desde 2002). No respeta ningún filtro de fecha que tengas puesto en pantalla en ese momento — siempre trae el histórico completo desde 2024." },
          { titulo: "Cuadro 6 — interpretar el % Faltas", texto: "Siempre en rojo con ⚠ — es una alarma para pasarle a RRHH, no algo para resolver desde este módulo. Pasá el mouse por el número para ver el detalle: horas, $ perdido, y el % alternativo sobre horas totales." },
          { titulo: "Leer la tarjeta \"Rendimiento de Planta\" del Tablero General (Hub)", texto: "Reemplaza el viejo cuadro fijo de \"Eficiencia de Planta (OEE)\". El número grande es el Rendimiento Bruto Real del último mes cerrado ($/hora), con su tendencia % contra el mes anterior. Debajo, dos datos secundarios: Desviación de tiempos (ponderada por horas — recordar que negativo es bueno, está en verde; positivo es malo, en rojo) y cantidad de cubas despachadas ese mes. El botón de flecha expande un detalle con 3 gráficos de los últimos 6 meses: $/hora, desviación, y cubas despachadas." }
        ]
      }
    },
    // =================================================================
    // PAÑOL OPERATIVO Y DEPÓSITO E INSUMOS (octubre 2026)
    // =================================================================
    {
      id: "panol",
      categoria: "Ejecución en Planta",
      nombre: "Pañol — Egreso de EPP y consumibles",
      estado: "activo",
      resumen: "El encargado de pañol registra cada retiro de EPP y consumibles con la OT y la tarea en curso del operario. Antes de descontar, el sistema controla si el retiro se sale de lo normal y, si es así, exige motivo y observación.",
      tecnico: {
        intro: `Proyecto de Apps Script <b>atado (bound) a la planilla "consumos"</b> ` +
               `(hoja de movimientos gid 1310385527), archivos <code>Panol_Modal.gs</code> + ` +
               `<code>PanolModal.html</code>, junto con <code>Panol_Menu.gs</code> ` +
               `(<code>onOpen</code>/<code>doGet</code>), <code>Panol_Migracion.gs</code> ` +
               `(pruebas e importación de la consola vieja) y <code>Panol_Preparacion.gs</code> ` +
               `(<code>MAPEO_OPERARIOS</code> / <code>resolverOperario_()</code>, que tiene que ` +
               `quedar en el proyecto). Permiso AuthLib <code>"panol"</code> (encargado de ` +
               `pañol). Se abre desde el botón <b>"Pañol"</b> del Tablero (fila de Ejecución en ` +
               `Planta, antes de Mantenimiento), que arma la URL <code>/exec?token=…</code> sin ` +
               `<code>?v=</code>. El mismo deployment sirve también el modal de administración ` +
               `(ver módulo "Depósito e Insumos"): <code>panolDoGet</code> deriva a ` +
               `<code>depositoDoGet</code> cuando llega <code>?v=insumo</code>, ` +
               `<code>?v=insumos</code> o <code>?v=deposito</code>; cualquier otro caso abre el ` +
               `modal del pañol. Cada cambio de código requiere <b>Implementar › Gestionar ` +
               `implementaciones › Nueva versión</b> para que lo vea el Tablero.`,
        bloques: [
          {
            titulo: "Planillas que usa y quién escribe en cada una",
            tabla: [
              ["consumos", "Hoja de movimientos (gid 1310385527)", "Hoja de movimientos: cada egreso, recepción de pase, ajuste y compra es una fila nueva. La escribe el modal (encargado y administración); nunca se edita a mano"],
              ["Insumos", "InsumosCod", "Catálogo y stock: la columna Stock es el stock del pañol OPERATIVO. El modal la descuenta/suma en cada movimiento. Columna K (Deposito) = 1 decide qué insumos ve el encargado"],
              ["Insumos", "InsumosCod_propuesto", "Solo lectura: Familia / Tipo de cada insumo"],
              ["RRHH", "Legajos", "Solo lectura: lista de operarios (legajo, nombre, puesto, activo)"],
              ["TIEMPOS", "TIEMPOS", "Solo lectura: minutos trabajados por operario y tarea (para comparar con sus pares)"],
              ["TIEMPOS", "EN_CURSO", "Solo lectura: OT y tarea que el operario tiene abiertas en este momento"],
              ["Consolidado", "TAREAS", "Solo lectura: descripción de cada código de tarea según la familia del modelo"],
              ["consumos", "Alertas_Panol", "La crea el modal sola. Una fila por cada retiro con desvío o ajuste de stock; administración cambia su estado"]
            ]
          },
          {
            titulo: "Columnas de la hoja de movimientos (consumos)",
            texto: `Se mapean siempre por <b>nombre de encabezado</b>, nunca por letra fija. Las ` +
                   `columnas A–M son las mismas que usaba la consola vieja (ID, FECHA, HORA, ` +
                   `CODIGO INSUMO, DESCRIPCION, CANTIDAD, SALDO, OPERADOR, OPERADOR_CONSOLA, ` +
                   `LOTE, PESO, NUMERO_TUBO, OBSERVACIONES); el modal agrega las columnas ` +
                   `nuevas a partir de N. La planilla tiene unas 150.000 filas: el modal ` +
                   `nunca la lee entera, la consulta con la Query de Google (gviz) usando ` +
                   `<code>UrlFetchApp</code> + <code>ScriptApp.getOAuthToken()</code>.`,
            tabla: [
              ["N", "OPERADOR (corregido)", "Legajo - Apellido, Nombre del operario que retira, normalizado contra RRHH"],
              ["O / P", "OT / TAREA", "OT y código de tarea en la que se usa el material (tomadas de EN_CURSO o cargadas a mano)"],
              ["Q", "TIPO MOVIMIENTO", "EGRESO, AJUSTE, PASE A OPERATIVO, COMPRA, INVENTARIO, etc."],
              ["R", "ORIGEN", "MODAL PAÑOL, CONSOLA (importado), etc. — de dónde vino la fila"],
              ["S", "MOTIVO EXCEPCION", "Motivo elegido cuando el control previo dio alerta"],
              ["T", "DEPOSITO", "OPERATIVO o MAYORISTA. Las estadísticas de consumo excluyen MAYORISTA (compras y pases no cuentan como consumo), salvo la ENTREGA DIRECTA del mayorista a un operario, que sí es consumo"]
            ]
          },
          {
            titulo: "Catálogo visible para el encargado",
            texto: `El encargado solo ve los insumos con <b>Deposito = 1</b> en la columna K de ` +
                   `InsumosCod. Así se sacan del pañol, sin borrarlos, los insumos que ` +
                   `temporalmente no se usan. Administración lo prende o apaga desde el ` +
                   `tilde "Pañol" del modal Depósito e Insumos. La descripción que se muestra ` +
                   `es <b>Descripción + Medida</b> (columna D), porque muchos insumos tienen el ` +
                   `mismo detalle y cambia justamente la medida. Las listas desplegables ` +
                   `muestran todos los insumos autorizados (antes cortaban en 80 ítems y el ` +
                   `historial llegaba solo hasta el código 1110 — corregido). El catálogo ` +
                   `queda en caché (<code>pnl_cat_v2</code>); el menú "Limpiar caché del ` +
                   `pañol" lo fuerza a releer.`
          },
          {
            titulo: "Control previo al descuento: reglas de desvío",
            texto: `Al tocar "Verificar retiro" se evalúan todas las reglas juntas ` +
                   `(<code>panolEvaluarEgreso</code>) <b>antes</b> de descontar el stock. Si ` +
                   `alguna da <b>alerta</b>, el egreso exige elegir un motivo y escribir una ` +
                   `observación; recién ahí se puede confirmar, y queda una fila en ` +
                   `<code>Alertas_Panol</code> para que administración la revise. Los ` +
                   `umbrales están en <code>PANOL_CFG</code> y se pueden ajustar.`,
            tabla: [
              ["R1", "Repetición", "Retira el mismo material antes de la mitad de su intervalo habitual"],
              ["R2", "Pares", "Consumo cada 1000 minutos trabajados (TIEMPOS, últimos 180 días) mayor al doble de la mediana de los operarios que hacen la misma tarea. Si no tiene minutos en TIEMPOS, avisa que no se puede comparar"],
              ["R3", "Propio", "Su ritmo de los últimos 30 días es más del doble que el de los 150 días anteriores"],
              ["R4", "Cantidad", "La cantidad pedida es mayor a la habitual por retiro"],
              ["R5", "Stock", "El sistema no tiene stock suficiente (alerta). Aviso si después del retiro el pañol queda por debajo de su mínimo = consumo de la semana del pase (egresos de 90 días): se genera la alerta REPONER OPERATIVO para administración. En la entrega directa del mayorista, aviso si el mayorista queda en el stock crítico"],
              ["R6", "Lote vencido", "Se entrega un lote de pintura vencido"],
              ["R7", "Máquina", "El insumo de Soldadura y Plasma no está entre los consumibles de la máquina elegida (Puestos y máquinas). Si sí lo es y el operario cambió de máquina o de puesto, las alertas R2 y R3 por material distinto bajan a aviso"]
            ],
            textoExtra: "Motivos disponibles: Falla del material, Se rompió, Pérdida / extravío, Cambio de tarea, Trabajo especial / mayor volumen, Desgaste normal anticipado, Otro."
          },
          {
            titulo: "Minutos de TIEMPOS: consulta rápida y lectura de respaldo",
            texto: `Los minutos por operario y tarea (para R2, R3 y los historiales) se ` +
                   `calculan en <code>pnlMinutos_()</code>. Primero se piden con gviz; si la ` +
                   `consulta falla o vuelve vacía, se lee la hoja TIEMPOS directo ` +
                   `(<code>pnlMinutosDirecto_()</code>). Un resultado vacío nunca se guarda en ` +
                   `caché (clave <code>pnl_min_v2</code>, 30 minutos). Solo se suman etapas ` +
                   `cerradas (PARCIAL &gt; 0): las filas de etapas en curso tienen el PARCIAL ` +
                   `negativo y antes restaban minutos. Este arreglo salió porque el historial ` +
                   `de un operario (legajo 373) mostraba 0 minutos en 30 y 180 días aunque ` +
                   `TIEMPOS tenía sus registros hasta el día anterior. Para diagnosticar ` +
                   `desde el editor: <code>panolDiagnosticoMinutos('373')</code> muestra en ` +
                   `el registro de ejecución lo que devuelve cada vía de lectura.`
          },
          {
            titulo: "Encargado de pañol y operario",
            texto: `El encargado se elige una vez arriba a la derecha; queda recordado por ` +
                   `usuario en ScriptProperties (<code>pnl_encargado_&lt;email&gt;</code>) y se ` +
                   `graba en cada movimiento. Sin encargado elegido no se puede registrar ` +
                   `nada. El operario sale de RRHH; al elegirlo, el modal trae su OT y tarea ` +
                   `en curso desde EN_CURSO (ACTIVA primero) o, si no tiene nada abierto, la ` +
                   `última tarea registrada en TIEMPOS en los últimos 7 días. Si no hay ` +
                   `ninguna, la OT y la tarea se cargan a mano.`
          },
          {
            titulo: "Recepción de pases del depósito mayorista",
            texto: `El encargado ya no carga compras: todo lo que entra al pañol operativo ` +
                   `llega por un <b>pase</b> que envía administración desde el depósito ` +
                   `mayorista (pestaña "Recepción de pases", reemplazó a la vieja pestaña ` +
                   `Ingreso). El pase queda PENDIENTE en la hoja <code>Pases_Panol</code> ` +
                   `hasta que el encargado cuenta lo que llegó y confirma ` +
                   `(<code>panolConfirmarPase</code>): recién ahí se suma al Stock operativo. ` +
                   `<b>Lo que falta no se cierra</b> (desde el 19/10): cada renglón acumula lo recibido ` +
                   `en CANTIDAD RECIBIDA y guarda lo que falta en CANTIDAD PENDIENTE. Estados: ` +
                   `<b>PENDIENTE</b> (no llegó nada), <b>RECIBIDO PARCIAL</b> (llegó una parte; lo que falta ` +
                   `sigue en la recepción del pañol y se carga cuando llegue, cuantas veces haga falta), ` +
                   `<b>RECIBIDO</b> (llegó todo), <b>CON DIFERENCIA</b> (cerrado distinto de lo enviado: llegó ` +
                   `de más, o administración cerró el faltante como FALTANTE) y <b>ANULADO</b> (no llegó nada ` +
                   `y administración lo devolvió al mayorista). Solo administración cierra lo que falta, con ` +
                   `un motivo obligatorio (<code>depositoCerrarPendientePase</code>): "VUELVE AL MAYORISTA" ` +
                   `(no salió del depósito: movimiento DEVOLUCION PASE que repone el Stock Mayorista) o ` +
                   `"FALTANTE" (se perdió); queda en las columnas CIERRE, MOTIVO CIERRE, CERRADO POR y FECHA ` +
                   `CIERRE. Las recepciones con menos o más de lo enviado, y cada cierre, generan una alerta ` +
                   `DIFERENCIA PASE (aviso si es parcial, alerta si llegó de más o es faltante). Si no llegó ` +
                   `nada de un insumo la primera vez, la observación es obligatoria; en las siguientes ` +
                   `recepciones lo pendiente viene en 0 y no hace falta escribir nada si sigue sin llegar. ` +
                   `<b>Pases cerrados antes del 19/10</b> con faltante (CON DIFERENCIA sin motivo de cierre): ` +
                   `en Depósito › Pases › "Con diferencia", botón "↺ Reabrir faltante" ` +
                   `(<code>depositoReabrirPase</code>), o desde el editor ` +
                   `<code>panolReabrirPaseEditor('PS-…')</code>; vuelven a RECIBIDO PARCIAL / PENDIENTE.`
          },
          {
            titulo: "Menos alertas y con prioridad: producción, pase del viernes y crítico semanal (6/11)",
            texto: `Walter: con tantas alertas se perdía el control de las importantes. Desde la versión 2026-11-06 a: ` +
                   `<b>(1) Materiales de producción</b>: los insumos <b>1000-1999</b> (<code>PANOL_CFG.PRODUCCION_DESDE/HASTA</code>) se consumen según la OT: ` +
                   `al retirarlos no se evalúan R1 a R4 (queda la regla R0 \"Material de producción\") y no generan DESVIO; solo se controla el stock. ` +
                   `<b>(2) Reposición del operativo</b>: el pase se hace los <b>viernes</b> (<code>PANOL_CFG.DIA_PASE = 5</code>). R5 ya no avisa por quedar debajo del consumo de la semana ` +
                   `(eso lo cubre el pase tentativo, la regla dice \"Se repone el viernes\"): la alerta REPONER OPERATIVO sale solo si el operativo queda en <b>0</b> o ` +
                   `si con el consumo diario (90 días, sin entregas directas) <b>no llega al pase del viernes</b> (motivo \"PASE ANTES DEL VIERNES\" o \"SIN STOCK EN MAYORISTA\"). ` +
                   `<code>pnlDiasHastaPase_()</code> cuenta los días corridos hasta el viernes; el viernes cuenta 0 hasta que se envía el pase y después mira el viernes siguiente ` +
                   `(el pase guarda la fecha en ScriptProperties <code>pnl_ult_pase</code>). Al recibir el pase en el pañol, las REPONER OPERATIVO de lo que llegó se cierran solas (estado <b>RESUELTA</b>). ` +
                   `<b>(3) Stock crítico del mayorista</b>: ya no hay una alerta por código cada vez que baja; <b>STOCK_CRITICO</b> sale solo cuando el mayorista queda en <b>0</b> ` +
                   `(se cierra sola al comprar). Todo lo que está en el crítico o debajo va en <b>una sola</b> alerta <b>CRITICO SEMANAL</b> (<code>depResumenCritico_</code>), que se arma al enviar el pase, ` +
                   `se actualiza con cada compra, ajuste o cambio de críticos y se cierra sola cuando no queda ninguno; en pantalla muestra además la lista de hoy y el botón Plan de compras. ` +
                   `<b>Cambio del 19/11 (versión 2026-11-19 a): el crítico se compara con el STOCK TOTAL</b> (operativo del pañol + mayorista, <code>pnlTotalCritico_</code> / <code>depEnCritico_</code>), no solo con el mayorista: hay materiales que no tienen stock mayorista y el pañol igual los entrega (ej. 3150 Alambre MIG: operativo 975, mayorista 0, crítico 924 → no está en el crítico). ` +
                   `STOCK_CRITICO (\"En el crítico y sin mayorista — comprar ya\") sale cuando el total queda en el crítico o debajo <b>y</b> el mayorista está en 0; también lo puede disparar un retiro del pañol. En un pase, lo que va en camino al pañol sigue contando en el total. ` +
                   `CRITICO SEMANAL lista los insumos con el total en el crítico. Se cierran solas (o las descarta la limpieza) cuando el total supera el crítico. En Stock real la columna se llama \"Crítico (total)\" y se marca en rojo el Total real. ` +
                   `<b>Insumos que se cargan directo en el operativo</b> (versión 2026-11-19 b): tienen el mayorista siempre en 0. Si el insumo tiene crítico, ya no se crea \"No llega al pase del viernes\" (REPONER OPERATIVO, que no tiene sentido sin mayorista para hacer el pase): la compra la avisa el crítico sobre el total. La limpieza 🧹 descarta las que quedaron pendientes. Sin crítico cargado sigue avisando \"reponer\". ` +
                   `<b>(4) Pestaña Alertas agrupada</b> (\"Ver: Agrupadas\", por defecto; \"Lista\" es la vista de siempre): un grupo por tipo y, en los desvíos, por las reglas que saltaron ` +
                   `(R2, R3, R2 + R4…), ordenados por importancia: Mayorista en 0, No llega al pase del viernes, Resumen de stock crítico, Desvíos, Diferencias de pase, Ajustes. ` +
                   `Cada grupo tiene cantidad, insumos, operarios y fechas, \"Ver n\" para desplegar las filas (con tilde cada una) y un comentario para marcar todas las tildadas ` +
                   `como Revisadas, Informadas o Descartadas de una vez (<code>depositoActualizarAlertas(ids, estado, comentario)</code>, comentario obligatorio, queda \"[en grupo, n]\"). ` +
                   `<b>(5) 🧹 Limpiar las que ya no corresponden</b> (<code>depositoLimpiarAlertas({simular})</code>): muestra las pendientes que con estas reglas sobran ` +
                   `(desvíos de 1000-1999, reponer que hoy llegan al viernes, stock crítico con el mayorista sobre 0) con el porqué, y las descarta juntas ` +
                   `(\"Limpieza (reglas 6/11): …\", dos clics para confirmar); deja armado el resumen de críticos. Estado nuevo en el filtro: \"Resueltas solas\".`
          },
          {
            titulo: "Alertas de stock que se cierran solas al abrir la pestaña (11/11)",
            texto: `Caso 3487 (bolsas de residuos): alerta STOCK_CRITICO del 03/11 \"Mayorista 0 ≤ crítico 1\" seguía pendiente con el mayorista en 10. ` +
                   `Desde la versión 2026-11-11 a, cada vez que se abre o actualiza la pestaña Alertas del Depósito (<code>depositoAlertas</code> → <code>depAutoCerrarAlertas_</code>) ` +
                   `se marcan <b>RESUELTA</b> las de stock que hoy ya no corresponden, sin importar cómo se repuso (compra, ajuste, inventario, devolución de un pase o carga a mano en la planilla): ` +
                   `STOCK_CRITICO cuando el mayorista ya tiene stock (si sigue en el crítico pasa al resumen semanal) y REPONER OPERATIVO cuando el operativo llega al pase del viernes. ` +
                   `Un aviso dice cuántas se cerraron; se ven con el filtro \"Resueltas solas\" y el comentario dice el stock que tenían.`
          },
          {
            titulo: "Hora de las alertas corrida (6/11)",
            texto: `Walter vio a las 12:55 alertas \"de las 14:37\". Causa: la hora se escribe como texto \"14:37\" y la planilla la convierte en una celda de HORA (30/12/1899) en <b>su</b> zona horaria; ` +
                   `al leerla el script la formateaba con la zona de Córdoba, y en fechas de 1899 cada zona tiene su hora local media (desfasajes raros, ~1 h 42 si la planilla está en una zona de EE.UU.). ` +
                   `Desde la versión 2026-11-06 b las celdas solo-hora se leen con la zona horaria de la planilla de consumos (<code>pnlTzPlanilla_</code>, <code>pnlTexto_</code>, <code>pnlHoraCelda_</code>): se ven igual que en la hoja; ` +
                   `las alertas nuevas guardan la hora como texto. Para ver la zona: correr <code>panolDiagnosticoHora()</code> desde el editor (muestra la zona del script y de la planilla y cómo se leen las últimas alertas). ` +
                   `Conviene que la planilla de consumos esté en Archivo › Configuración › Zona horaria = (GMT-03:00) Córdoba.`
          },
          {
            titulo: "Alertas: quién las ve y quién las revisa",
            texto: `Desde el 13/10/2026 la pestaña Alertas está solo en el modal de ` +
                   `<b>Depósito e Insumos</b> (administración, permiso <code>insumos</code>, ` +
                   `<code>insumo</code> o <code>admin</code>): ahí se ven todas las alertas de la hoja ` +
                   `<code>Alertas_Panol</code> (desvíos del pañol y de la entrega directa, ` +
                   `diferencias de pases, ajustes) y se cambia su estado ` +
                   `(<code>depositoAlertas</code> / <code>depositoActualizarAlerta</code>); el ` +
                   `servidor lo controla, no solo la pantalla. El pañol operativo ya no tiene la ` +
                   `pestaña: al registrar un retiro con desvío solo avisa que generó una alerta ` +
                   `para administración. <b>Alertas de stock (desde 13/10):</b> el pañol ` +
                   `operativo se maneja por <b>consumo</b> y el mayorista por el <b>stock crítico</b>. ` +
                   `<b>REPONER OPERATIVO</b>: un egreso deja el pañol por debajo de su mínimo ` +
                   `(consumo de las semanas del pase, <code>PNL_DEP.SEMANAS_PASE</code>, según los ` +
                   `egresos de 90 días sin entregas directas ni ajustes; <code>pnlConsumoOperativo_</code>) ` +
                   `o en 0 → acción PASE si el mayorista tiene, o SIN STOCK EN MAYORISTA. ` +
                   `<b>STOCK_CRITICO</b>: el mayorista queda en el crítico o debajo después de un ` +
                   `pase, una entrega directa, un ajuste o un inventario → acción COMPRA ` +
                   `(<code>pnlAlertaStock_</code>). Una sola pendiente por código y tipo. En la ` +
                   `pestaña se ve además el stock de HOY y los botones "+ pase" o "Plan de compras". ` +
                   `El operativo ya no se compara con el crítico. Estados: PENDIENTE, ` +
                   `REVISADA, INFORMADA, DESCARTADA. Al cambiarlo quedan grabados quién la ` +
                   `revisó, la fecha y un comentario.`
          },
          {
            titulo: "Pase desde la consola vieja (corte)",
            texto: `La consola vieja trabaja en otro sistema y no escribe en esta planilla, ` +
                   `así que no conviven: el pase es por <b>corte</b>. En un momento dado se ` +
                   `importan los últimos registros de la consola (a partir del ID 151202) ` +
                   `y desde ahí se usa solo el modal. Funciones de <code>Panol_Migracion.gs</code>, ` +
                   `se ejecutan desde el editor: <code>panolPruebaIntegral()</code> (solo ` +
                   `lectura, resultado en la hoja Panol_Pruebas), <code>panolPruebaEscritura()</code> ` +
                   `(un egreso y un ingreso de prueba que después se borran), ` +
                   `<code>panolImportarSimular()</code> (lee la hoja Importar_Consola y muestra ` +
                   `qué haría, sin escribir) y <code>panolImportarConsola()</code> (importa con ` +
                   `ORIGEN "CONSOLA (importado)"). En la planilla real dieron "18 OK" y "todo OK". Al ` +
                   `05/10 (último ID 151201) el Stock coincidía con el último SALDO en 177 de ` +
                   `198 códigos; las diferencias eran de insumos viejos. <b>Corrección del 13/10:</b> ` +
                   `la hoja consumos estaba ordenada al revés (lo más nuevo arriba) y el modal ` +
                   `tomaba el ID de las últimas filas, que eran registros de 2007: numeró sus ` +
                   `movimientos desde 8742. <code>panolCorregirIdsSimular()</code> muestra el plan ` +
                   `en la hoja Correccion_IDs y <code>panolCorregirIds()</code> renumera los ` +
                   `movimientos del modal a continuación del último registro de la consola, en orden ` +
                   `de fecha y hora, corrige las referencias (Alertas_Panol, Pases_Panol, Tubos_Gas) ` +
                   `y ordena la hoja por ID de menor a mayor (no corre si encuentra fórmulas en ` +
                   `consumos o si ya estaba corregido). Orden recomendado: primero importar los ` +
                   `registros que quedaron en la consola después del 151201 (conservan su ID: ` +
                   `151202 a 151298) y después corregir, así el modal sigue desde 151299. Desde ` +
                   `entonces el ID nuevo no depende del orden de la hoja (mira las primeras y ` +
                   `últimas filas y el último ID entregado). La importación conserva el ID de la ` +
                   `consola si está libre; si ya lo usa otro registro le da uno nuevo y el de la ` +
                   `consola queda en OBSERVACIONES ("[ID consola 151205]"), así no se importa dos ` +
                   `veces. La importación <b>no cambia el Stock</b> de InsumosCod ` +
                   `(<code>PNL_MIG.STOCK_IMPORTAR = 'NO'</code>): esos movimientos ya estaban ` +
                   `contemplados en el stock; el SALDO de la consola se muestra solo como ` +
                   `comparación. La primera importación del 13/10 los había sumado por error: ` +
                   `<code>panolRevertirStockImportacionSimular()</code> / ` +
                   `<code>panolRevertirStockImportacion()</code> restan a cada código lo importado ` +
                   `después del 151201 (sin perder los movimientos posteriores del modal), con ` +
                   `reporte en la hoja Panol_Reversion_Stock; se puede hacer una sola vez.`
          },
          {
            titulo: "Botón \"📘 Manual\" de los modales",
            texto: `Los dos modales (Pañol y Depósito e Insumos) tienen arriba a la derecha ` +
                   `el botón "📘 Manual ▾" con dos opciones: Manual general y Manual técnico. ` +
                   `Abren <code>wbonfigli.github.io/tableromayocba/manual/?modo=operativo</code> ` +
                   `o <code>?modo=tecnico</code>, con el token de la sesión y el ancla del ` +
                   `módulo (<code>#panol</code> o <code>#deposito-insumos</code>). El ` +
                   `<code>index.html</code> del manual lee <code>?modo=</code> para abrir ` +
                   `directo en esa vista (sin parámetro sigue abriendo en Operativo). La ` +
                   `vista Técnica sigue controlada por el permiso <code>manual-tecnico</code> ` +
                   `de AuthLib: el botón no la habilita, solo la abre. Si el modal se abrió ` +
                   `desde el menú de la planilla (sin token), el manual técnico aparece ` +
                   `bloqueado.`
          },
          {
            titulo: "Diagnóstico de instalación (?v=diag) y nombres de los archivos HTML",
            texto: `Los tres modales se abren con <code>pnlPlantilla_(nombre)</code>, que acepta ` +
                   `el archivo HTML aunque se haya creado con otra combinación de mayúsculas ` +
                   `(<code>PreciosModal</code>, <code>preciosModal</code>, <code>Preciosmodal</code>…): la ` +
                   `tarjeta de descarga del chat muestra los nombres con otras mayúsculas ` +
                   `("Preciosmodal html") y eso ya causó dos errores de "No se ha encontrado el ` +
                   `archivo HTML". La primera línea de cada archivo entregado repite su nombre ` +
                   `exacto. Para revisar una instalación sin tocar datos: abrir la URL de la ` +
                   `implementación con <code>?v=diag</code>. Muestra la versión del código ` +
                   `(<code>PANOL_VERSION</code>), si existen <code>PanolModal</code>, ` +
                   `<code>DepositoModal</code> y <code>PreciosModal</code>, con qué nombre los ` +
                   `encontró, su tamaño, si alguno está casi vacío o tiene pegado el contenido ` +
                   `de otro, y si están cargadas las funciones de cada módulo. La misma ` +
                   `implementación responde <code>?v=producto</code> con un aviso de "en ` +
                   `desarrollo" hasta que exista el modal de Producto.`
          },
          {
            titulo: "Trazabilidad de tubos de gas y lotes de pintura (Panol_Trazabilidad.gs)",
            texto: `<b>Tubos de gas</b> (3050-3079; los códigos de tubo vacío 3080-3089 quedaron sin uso el 13/10): cada tubo físico ` +
                   `es un renglón de la hoja <code>Tubos_Gas</code> (planilla consumos) con N° de ` +
                   `tubo, capacidad (por defecto la Medida del insumo, ej. 10,6 m3) y fecha de ` +
                   `llenado. Ciclo: <b>LLENO</b> (entra por Compra en el Depósito, un N° por ` +
                   `unidad) → <b>EN USO</b> (egreso del pañol o entrega directa: se marca el ` +
                   `tubo; queda el operario, OT y tarea) → <b>VACIO</b> ("Tubo que devuelve vacío" ` +
                   `en el egreso o "Marcar vacío": solo cambia el estado; si figuraba LLENO —cargado en ` +
                   `el inventario sin entregar— descuenta 1 del stock operativo) → <b>DEVUELTO</b> ("Devolver al proveedor" con remito). El ` +
                   `stock del código del gas son los tubos llenos (se muestra como "2 tubos · 54 kg" ` +
                   `con la capacidad de los tubos registrados). Si el mismo N° vuelve lleno, empieza un ` +
                   `ciclo nuevo. Un N° no puede estar en dos ciclos activos. <b>Pinturas</b> ` +
                   `(3300-3330): cada lote es un renglón de <code>Lotes_Pintura</code> con N° de ` +
                   `lote, vencimiento, cantidad ingresada y saldo; en la Compra el lote y el ` +
                   `vencimiento son obligatorios (el mismo lote suma). Al entregar se elige el ` +
                   `lote: se sugiere el próximo a vencer que no está vencido; entregar un lote ` +
                   `vencido es el desvío <b>R6</b> (motivo y observación). Los movimientos de ` +
                   `consumos llevan el N° de tubo en NUMERO_TUBO o el lote en LOTE. Si al ` +
                   `entregar no hay tubos o lotes cargados, se escribe el N° y queda registrado ` +
                   `en ese momento. "Cargar inventario" (Depósito, permiso insumos) registra lo ` +
                   `que ya está en planta (y, si se elige, suma al stock operativo o mayorista con un movimiento INVENTARIO): tubos llenos, en uso (con legajo) o ` +
                   `vacíos, varios N° separados por coma, y lotes con vencimiento y lo que queda. ` +
                   `<b>Capacidad por tubo:</b> con el mismo código pueden entrar tubos de distinta ` +
                   `capacidad (ej. 27 y 32 m3); cada tubo guarda la suya en CAPACIDAD, y cada ` +
                   `movimiento (compra, egreso, entrega directa, vuelve vacío) lleva en ` +
                   `<b>PESO</b> la suma de las capacidades de sus tubos y en la observación el ` +
                   `detalle por tubo: es la base del control de consumo de gas. <b>Latas por ` +
                   `lote:</b> un mismo lote puede venir en latas de distinto tamaño; la columna ` +
                   `<code>ENVASES</code> de Lotes_Pintura guarda cuántas latas quedan de cada ` +
                   `tamaño (<code>20:2|4:3</code> = 2 latas de 20 y 3 de 4). En la compra las latas ` +
                   `son obligatorias y su total es la cantidad; al entregar de un lote con latas ` +
                   `se eligen las latas y tienen que sumar la cantidad. Los lotes cargados antes ` +
                   `(sin latas) siguen funcionando solo con la cantidad. La columna ENVASES se ` +
                   `agrega sola a la hoja existente.`,
            tabla: [
              ["Tubos_Gas", "NUMERO TUBO / CAPACIDAD / UNIDAD / FECHA LLENADO", "Identificación del tubo"],
              ["Tubos_Gas", "PROVEEDOR / REMITO INGRESO / FECHA INGRESO", "Cómo entró (Compra, INVENTARIO o registrado al entregar)"],
              ["Tubos_Gas", "ESTADO / FECHA ESTADO", "LLENO, EN USO, VACIO o DEVUELTO y desde cuándo"],
              ["Tubos_Gas", "LEGAJO / OPERARIO / OT / TAREA / ID MOV ENTREGA", "A quién se entregó"],
              ["Tubos_Gas", "FECHA VACIO / FECHA DEVOLUCION / REMITO DEVOLUCION", "Vuelta vacío y devolución al proveedor"],
              ["Lotes_Pintura", "LOTE / VENCIMIENTO / CANTIDAD INGRESADA / SALDO / ESTADO", "Cada lote, lo que queda y si está VIGENTE o AGOTADO"],
              ["Tubos_Gas", "ESTADO ANTERIOR", "Estado antes de Volvió vacío / Devolver: para deshacer (trazabilidadCorregirTubo); trazabilidadEditarTubo corrige N°, capacidad y fecha (administración)"],
              ["Lotes_Pintura", "ENVASES", "Latas que quedan por tamaño (20:2|4:3)"],
              ["consumos", "PESO", "En tubos de gas: suma de las capacidades de los tubos del movimiento"]
            ]
          },
          {
            titulo: "Puestos de trabajo y máquinas (Panol_Puestos.gs)",
            texto: `Dos hojas en la planilla consumos, leídas y escritas <b>por encabezado</b> (no por ` +
                   `posición: si se agrega o mueve una columna no se rompe; las que faltan se agregan ` +
                   `solas). La hoja se encuentra aunque tenga otro nombre parecido ("Puestos de ` +
                   `trabajo", "PUESTOS", "Maquinas de soldar"); la vieja <code>Maquinas_Soldar</code> se ` +
                   `renombra sola a <code>Maquinas</code>. Se guardan en caché 2 minutos ` +
                   `(<code>pnl_pue_v2</code>); "↻ Actualizar datos" la borra. <b>Una sola asignación ` +
                   `puesto ↔ máquina</b>, siempre en las dos hojas a la vez (<code>pueAsignar_</code>): ` +
                   `Puestos_Trabajo.MAQUINA HABITUAL = máquina y Maquinas.PUESTO = puesto; si la máquina ` +
                   `estaba en otro puesto, ese queda sin máquina, y la máquina que tenía el puesto queda sin ` +
                   `puesto. <b>Cómo se asigna una máquina a un puesto</b> (cualquiera de estas formas ` +
                   `deja lo mismo guardado y se ve igual en Pañol, Depósito y Mantenimiento): (1) desde ` +
                   `la tabla de puestos ("— asignar máquina —", solo puestos sin máquina y máquinas ` +
                   `libres); (2) <b>sola, al entregar en el pañol o en la entrega directa</b> ` +
                   `(<code>pueAsignarDesdeRetiro_</code>, desde 16/10): si el puesto no tiene máquina —o ` +
                   `la suya está en reparación o de baja— y la máquina elegida no está en otro puesto; si ` +
                   `está en otro puesto NO se mueve sola (un error del encargado no desarma las ` +
                   `asignaciones); (3) <b>"⤓ Tomar de los retiros"</b> (<code>puestosTomarDeRetiros</code>): ` +
                   `revisa los retiros del último año en consumos (PUESTO TRABAJO + MAQUINA SOLDAR), toma ` +
                   `para cada puesto la última máquina usada, muestra qué haría y aplica con las mismas ` +
                   `reglas que (2) — sirve para los retiros hechos antes del 16/10; (4) con ✎ o ⇄ ` +
                   `(cambios de una asignación existente: <b>exigen motivo</b>). <b>Al entregar</b> ` +
                   `(<code>pueAplicar_</code>): con puestos cargados el puesto es obligatorio; en Soldadura y ` +
                   `Plasma la máquina es obligatoria; si el puesto tiene máquina usable, se usa esa aunque ` +
                   `el navegador mande otra; solo se aceptan máquinas ACTIVO con PAÑOL = SI. Se escribe ` +
                   `en consumos (PUESTO TRABAJO, MAQUINA SOLDAR) y se recuerda como último puesto del ` +
                   `operario (ScriptProperties <code>pnl_ult_puesto</code>) para proponerlo la próxima vez. ` +
                   `<b>Puestos que guardan varias máquinas</b> (desde 16/10 e): columna <code>VARIAS MAQUINAS</code> ` +
                   `= SI en Puestos_Trabajo (si está vacía, lo son <b>PANOL</b> y <b>MANT</b>). PANOL guarda las ` +
                   `máquinas nuevas sin usar y las de reserva (de seguridad); MANT, las que están en reparación o ` +
                   `en preventivo. En esos puestos no se usa MAQUINA HABITUAL: las máquinas son las que tienen ` +
                   `ese puesto en Maquinas.PUESTO, sin límite. <code>puestosMoverMaquina({maquina, destino, ` +
                   `estado, motivo})</code> lleva una máquina a un puesto de guarda, a un puesto de trabajo sin ` +
                   `máquina o la deja sin puesto, y puede cambiar su estado; pide motivo si sale de un puesto de ` +
                   `trabajo; un puesto de trabajo que ya tiene máquina se cambia solo con ⇄. En ⇄ ` +
                   `(<code>puestosCambiarMaquina</code>, parámetro <code>destino</code>) la que sale va por defecto ` +
                   `a MANT si queda en reparación, a PANOL si queda disponible y sin puesto si es baja; la que ` +
                   `entra puede venir de PANOL. Una máquina en reparación no puede ir a un puesto de trabajo ` +
                   `(se pasa a Activa al moverla). Un retiro nunca asigna a un puesto de guarda; si la máquina ` +
                   `elegida estaba guardada en PANOL, sale de ahí y queda en el puesto del retiro. No se puede ` +
                   `quitar "varias máquinas" a un puesto que todavía tiene máquinas.`,
            tabla: [
              ["Puestos_Trabajo", "CODIGO, NOMBRE, SECTOR, MAQUINA HABITUAL, ESTADO, OBSERVACION, VARIAS MAQUINAS, ACTUALIZADO, USUARIO", "36 puestos: SOLD-01…SOLD-23, PLEG, CPLEG, MATR, MANT, HERR, BALA, ROLA, CPAN, PERF, PINT, PANOL, OFIC, CALI. ESTADO vacío = ACTIVO; BAJA = no se elige. VARIAS MAQUINAS = SI (o vacío en PANOL y MANT): guarda varias máquinas"],
              ["Maquinas", "CODIGO, MAQUINA, N° INT, N° SERIE, MODELO, FUERZA MOTRIZ, MARCA, POTENCIA, RPM MOTOR", "Inventario general de la planta (102 máquinas en la carga inicial)"],
              ["Maquinas", "INGRESO, Nº FACTURA, PROVEEDOR, OBSERVACIONES", "Compra de la máquina"],
              ["Maquinas", "PAÑOL (SI/NO), PROCESO (MIG, PLASMA…), PUESTO, CONSUMIBLES", "PAÑOL = SI se puede elegir al entregar; CONSUMIBLES = códigos separados por coma (regla R7)"],
              ["Maquinas", "ESTADO (ACTIVO / REPARACION / BAJA), ACTUALIZADO, USUARIO", "REPARACION y BAJA no se pueden elegir al entregar"],
              ["Historial_Puestos", "FECHA, HORA, USUARIO, TIPO, CODIGO, CAMPO, VALOR ANTERIOR, VALOR NUEVO", "Cada alta, cambio de campo, CAMBIO MAQUINA (con MOTIVO) y MANTENIMIENTO; nunca se borra"],
              ["Código automático", "MS soldar, CP plasma, AM amoladora, AB amoladora de banco, BA balancín, CB calienta bulones, CO compresor, PL plegadora, PR prensa, RO roscadora, SI sierra, PE perforadora, PG puente grúa, AP aparejo, GE generador, TO torno, FR fresadora, OR orbital", "Prefijo + N° interno (MS-15); si falta o está usado, el primero libre; otros tipos: 3 primeras letras"]
            ]
          },
          {
            titulo: "Cómo se cuenta el consumo (lectura de la hoja consumos)",
            texto: `Desde el 15/10 todas las cuentas de consumo leen la hoja de movimientos <b>directo</b> ` +
                   `(antes se usaba la consulta gviz, que deja afuera las celdas cuyo tipo no coincide con ` +
                   `el de la mayoría de la columna —códigos o fechas guardados como texto— y por eso el ` +
                   `historial del 3161 mostraba 1 retiro y el Plan de compras consumo 0). ` +
                   `<code>pnlMovsRecientes_(dias)</code> busca desde el final de la hoja la primera fila ` +
                   `más vieja que el corte (50 filas seguidas viejas = ya pasó) y lee de ahí al final; la ` +
                   `fila de inicio se guarda en caché 6 h. <code>pnlMovConsumo_</code> decide si una fila es ` +
                   `consumo: cantidad negativa, TIPO que no sea INVENTARIO, AJUSTE, PASE A OPERATIVO, PASE ` +
                   `RECIBIDO, INGRESO, COMPRA, CORRECCION TUBO, INGRESO MANTENIMIENTO, AJUSTE MANTENIMIENTO, ` +
                   `MANTENIMIENTO o DEVOLUCION, y DEPOSITO que no sea MAYORISTA ni MANTENIMIENTO (salvo ` +
                   `ENTREGA DIRECTA, que sí es consumo). Las fechas se aceptan como fecha o como texto ` +
                   `("6-ene-26", 06/01/2026, 2026-01-06). Usan esta misma lectura: Historial insumo, ` +
                   `Historial operario, las reglas R1-R5 del egreso, REPONER OPERATIVO, Stock crítico, Plan ` +
                   `de compras y el sugerido del pase. <b>Para revisar un código</b>: desde el editor ` +
                   `<code>panolDiagnosticoCodigo('3161')</code> muestra en el registro las filas del código ` +
                   `(como número y como texto), los retiros del historial, los egresados en 90 días y el ` +
                   `consumo 30/90/365 que usa el Plan de compras: los números tienen que coincidir.`
          },
          {
            titulo: "Funciones para ejecutar desde el editor de Apps Script",
            texto: `Se eligen en la lista de funciones de arriba del editor y se toca Ejecutar; el ` +
                   `resultado sale en el "Registro de ejecución". Las de carga se pueden correr más de una ` +
                   `vez sin duplicar nada; las que tienen versión "Simular" conviene correrlas primero.`,
            tabla: [
              ["panolVerificarArchivos", "Panol_Menu", "Dice si falta algún archivo del proyecto o quedó mal pegado (Panol_Modal, Panol_Deposito, Panol_Puestos, Panol_Trazabilidad, Panol_Mantenimiento, Panol_Precios, Panol_Producto)"],
              ["depositoPrepararColumnas", "Panol_Deposito", "Crea columnas y hojas del depósito mayorista (también en el menú Pañol)"],
              ["puestosImportarMaquinasSimular / puestosImportarMaquinas", "Panol_Maquinas_Carga", "Carga inicial de las 102 máquinas (ya hecha)"],
              ["puestosImportarPuestosSimular / puestosImportarPuestos", "Panol_Maquinas_Carga", "Carga inicial de los 36 puestos (ya hecha)"],
              ["puestosAsignarDesdeConsumosSimular / puestosAsignarDesdeConsumos", "Panol_Puestos", "Lo mismo que el botón \"⤓ Tomar de los retiros\""],
              ["puestosDiagnostico", "Panol_Puestos", "Qué hojas de puestos y máquinas encuentra, sus encabezados y cuántos lee; borra la caché"],
              ["panolVerificarArchivos (Panol_Herramientas)", "Panol_Menu", "Desde el 21/10 también controla que esté el archivo Panol_Herramientas (amoladoras)"],
              ["planoInit, planoGuardarElemento, planoRegistrarControl, planoCargarLayoutInicial…", "Panol_Plano", "Plano de planta de Mantenimiento (21/10 b): capas, elementos, vencimientos y alertas. panolVerificarArchivos también controla que esté Panol_Plano"],
              ["mantenimientoPrepararHojas", "Panol_Mantenimiento", "Crea ya Repuestos_Ficha, Repuestos_Vinculos, Mant_Intervenciones y Mant_Fotos y la carpeta de fotos (pide autorizar Drive). Sin esto se crean al guardar el primer dato"],
              ["panolDiagnosticoCodigo('código')", "Panol_Modal", "Compara las cuentas de consumo de un código (ver bloque anterior)"],
              ["panolLimpiarCache", "Panol_Modal", "Borra todas las cachés (catálogo, operarios, minutos, consumos, puestos)"]
            ]
          },
          {
            titulo: "Errores frecuentes y qué significan",
            tabla: [
              ["\"panolDoGet no está definido (Panol_Menu)\"", "El archivo Panol_Modal no está cargado (pegado incompleto o en otro archivo, por ejemplo en el HTML PanolModal)", "Volver a pegar Panol_Modal completo, guardar y nueva versión. Desde el 16/10 la Web App muestra una página con el archivo que falta"],
              ["\"No se ha encontrado el archivo HTML\"", "El HTML se creó con otro nombre", "Abrir ?v=diag; los nombres van como dice la primera línea de cada archivo"],
              ["Error 404 en el celular y en la PC anda", "El celular tiene guardada la versión vieja del Tablero", "Borrar los datos del sitio / reinstalar el acceso directo"],
              ["Un cambio no se ve en el Tablero", "Falta la nueva versión de la implementación", "Implementar › Administrar implementaciones › ✎ › Nueva versión. ?v=diag muestra la versión del código"],
              ["Consumos o historial que no coinciden con la planilla", "Caché vieja o versión anterior al 15/10", "↻ Actualizar datos o panolLimpiarCache; revisar con panolDiagnosticoCodigo"],
              ["Una máquina no aparece al entregar", "PAÑOL no está en SI, o está EN REPARACION o BAJA", "Tildar Pañol en la tabla de máquinas o cerrar la intervención"],
              ["El puesto no muestra la máquina con la que se retiró", "Retiro anterior al 16/10, o la máquina ya estaba en otro puesto", "\"⤓ Tomar de los retiros\"; si está en otro puesto, ⇄ con motivo"],
              ["\"Elegí la máquina\" o \"Elegí el puesto\"", "Insumo de Soldadura/Plasma sin máquina, o hay puestos cargados y no se eligió", "Completar puesto y máquina en 2 · OT y tarea"]
            ]
          },
          {
            titulo: "Menú \"Pañol\" de la planilla consumos",
            tabla: [
              ["Pañol ›", "Egreso / Ingreso de pañol", "Abre el modal del encargado dentro de la planilla"],
              ["Pañol ›", "Depósito mayorista (administración)", "Abre el modal Depósito e Insumos"],
              ["Pañol ›", "Preparar depósito mayorista (una vez)", "Crea las columnas y hojas nuevas; se puede repetir sin romper nada"],
              ["Pañol ›", "Completar OPERADOR (corregido) de la consola", "Completa la columna N en filas viejas de la consola"],
              ["Pañol ›", "Limpiar caché del pañol", "Borra catálogos, operarios y minutos guardados en caché para que se relean"]
            ]
          }
        ]
      },
      operativo: {
        intro: `Lo usa el <b>encargado de pañol</b> (permiso "panol"). El operario no ` +
               `carga nada: pide el material y el encargado lo registra. Administración ` +
               `(permiso "insumos") ve además el link "Depósito e Insumos ↗" arriba.`,
        pasos: [
          {
            titulo: "Abrir el pañol",
            texto: `Desde el botón "Pañol" del Tablero (fila Ejecución en Planta). El link ` +
                   `ya trae la sesión. Si el botón no aparece, falta el permiso "panol" para ` +
                   `tu usuario en Control de Accesos (catálogo en la hoja Modulos; permiso ` +
                   `en la hoja de permisos con Email, ModuloKey, Permitido y Nivel). ` +
                   `Después de dar un permiso nuevo, cerrá sesión y volvé a entrar.`
          },
          {
            titulo: "Ver este manual desde el modal",
            texto: `Botón "📘 Manual ▾" arriba a la derecha: "Manual general" abre este ` +
                   `paso a paso y "Manual técnico" abre la vista Técnica (solo con el ` +
                   `permiso manual-tecnico; sin permiso se ve bloqueada). Se abre en una ` +
                   `pestaña nueva, directo en este módulo.`
          },
          {
            titulo: "Elegir el encargado (una sola vez)",
            texto: `Arriba a la derecha, "Encargado de pañol…": buscá tu nombre. Queda ` +
                   `recordado para la próxima vez. Sin encargado elegido el modal no deja ` +
                   `registrar nada.`
          },
          {
            titulo: "Egreso — 1 · Operario y 2 · OT y tarea",
            texto: `Elegí el operario que retira. Aparece su OT y tarea en curso (o la ` +
                   `última de la semana) y sus retiros de los últimos 60 días. Si tiene ` +
                   `varias tareas, tocá la que corresponde; si no tiene ninguna, escribí la ` +
                   `OT y la tarea a mano.`
          },
          {
            titulo: "Egreso — 3 · Material y 4 · Control previo",
            texto: `Elegí el insumo (la descripción incluye la medida) y la cantidad, y tocá ` +
                   `"Verificar retiro". Si todo está normal, "Confirmar y descontar". Si sale ` +
                   `alguna alerta (repetición, pares, propio, cantidad o stock), elegí el ` +
                   `motivo y escribí la observación — son obligatorios — y recién ahí ` +
                   `confirmá. Con "Cancelar" no se descuenta nada.`
          },
          {
            titulo: "Recepción de pases",
            texto: `Cuando administración envía un pase, aparece un número en la pestaña ` +
                   `"Recepción de pases". Cada insumo muestra lo enviado, lo que ya recibiste y lo que ` +
                   `falta. Contá lo que llegó físicamente, escribilo en "Llegó ahora" y confirmá: recién ` +
                   `ahí se suma a tu stock. <b>Si llegó menos</b>, poné lo que llegó (0 si no llegó nada) y ` +
                   `escribí la observación: <b>lo que falta queda pendiente en el mismo pase</b> (marcado ` +
                   `"parcial") y lo cargás cuando llegue; mientras tanto el número de la pestaña lo sigue ` +
                   `contando. En las recepciones siguientes lo pendiente viene en 0: cambiá solo lo que ` +
                   `llegó. Si algo no va a llegar, avisá a administración: solo ellos lo cierran, con un ` +
                   `motivo. Si llegó de más, se registra y se avisa.`
          },
          {
            titulo: "Ajuste de stock",
            texto: `Si al contar el pañol el stock no coincide: elegí el insumo, escribí el ` +
                   `stock contado, el motivo (Inventario físico, Error de carga anterior, ` +
                   `Material dañado en depósito, Devolución de operario, Otro) y la ` +
                   `observación (obligatoria). El sistema registra la diferencia y avisa a ` +
                   `administración.`
          },
          {
            titulo: "Historial operario",
            texto: `Elegí el operario y el período (30, 90, 180 o 365 días) y tocá "Ver". ` +
                   `Muestra minutos trabajados (30 y 180 días), tarea principal, último ` +
                   `registro en TIEMPOS, materiales sobre 2× sus pares, las tareas que ` +
                   `desempeñó y su consumo de cada material comparado con sus pares y con la ` +
                   `planta. Si no tiene minutos recientes, avisa la fecha de su último ` +
                   `registro; si TIEMPOS no se pudo leer, lo dice en vez de mostrar 0.`
          },
          {
            titulo: "↻ Actualizar datos",
            texto: `Para que el pañol responda rápido, los retiros, consumos y minutos de TIEMPOS se ` +
                   `guardan un rato en memoria (se renuevan solos con cada movimiento del modal). Si ` +
                   `se corrigió algo a mano en las planillas (por ejemplo, cambiar un código en ` +
                   `consumos), tocá "↻ Actualizar datos" arriba: vuelve a leer todo. Si un código ` +
                   `sigue sin aparecer, desde el editor de Apps Script ejecutá ` +
                   `panolDiagnosticoCodigo('3112'): dice si hay filas con el código guardado como ` +
                   `texto (la consulta no las ve).`
          },
          {
            titulo: "Historial insumo",
            texto: `Elegí el insumo y tocá "Ver": consumo de 30 y 90 días, cuántos días ` +
                   `alcanza el stock, el ranking de operarios por consumo cada 1000 minutos ` +
                   `trabajados (180 días, comparado con la mediana) y los últimos 30 retiros ` +
                   `con fecha, operario, OT, tarea y motivo.`
          },
          {
            titulo: "Puesto de trabajo y máquina",
            texto: `En "2 · OT y tarea" se elige el <b>puesto de trabajo</b> (obligatorio) y la ` +
                   `<b>máquina</b> (obligatoria en Soldadura y Plasma). Solo aparecen las máquinas ` +
                   `habilitadas para el pañol. Viene propuesto el último puesto del operario. Cada ` +
                   `máquina está fija en su puesto: al elegir el puesto, la máquina se completa sola y ` +
                   `no se puede cambiar. En un puesto sin máquina se elige a mano y, si esa máquina no está en ` +
                   `otro puesto, <b>queda asignada a ese puesto</b> (se ve en Mantenimiento › Puestos y ` +
                   `asignación y en el próximo retiro ya viene fija). Si la máquina ya está en otro puesto, ` +
                   `no se mueve sola: el cambio lo hace mantenimiento con ⇄. Si el alambre, el gas, el disco o el consumible no es de la ` +
                   `máquina elegida, se avisa en rojo y el control pide motivo (R7). Si es de la ` +
                   `máquina y el operario cambió de máquina o de puesto, las alertas por material ` +
                   `distinto quedan como aviso. Quedan registrados en consumos (PUESTO TRABAJO y ` +
                   `MAQUINA SOLDAR). Mientras no haya puestos cargados, no se piden.`
          },
          {
            titulo: "Entregar un tubo de gas o una pintura",
            texto: `En el control previo del Egreso aparece el recuadro: para los gases, ` +
                   `marcá el N° de tubo que se lleva (uno por unidad; si el tubo no está en ` +
                   `la lista, escribilo en "Otro N° de tubo", y si sabés la capacidad, así: ` +
                   `<code>B-12=32</code>); debajo se ve la capacidad total marcada. ` +
                   `<b>Cambio de tubo:</b> en "Tubo que devuelve vacío" se escribe (o se elige de la ` +
                   `lista) el N° del tubo que se terminó. La lista trae <b>todos los tubos en uso</b>, ` +
                   `de cualquier proveedor (se puede entregar un CO2 de Indura y devolver uno de Air ` +
                   `Liquide), con su gas, la máquina y el operario; primero (★) los de la máquina ` +
                   `elegida. Como una máquina nunca tiene dos tubos del mismo gas, si la máquina ya ` +
                   `tiene uno de ese gas viene propuesto solo. Al registrar, el lleno queda En uso en ` +
                   `esa máquina y el otro pasa a Vacío. Si se escribe un tubo que figuraba Lleno ` +
                   `(cargado en el inventario) se descuenta 1 del stock. Para las ` +
                   `pinturas, el N° de lote (viene elegido el que vence primero; si está vencido ` +
                   `se pide motivo) y, si el lote tiene latas registradas, cuántas latas de cada ` +
                   `tamaño se lleva: vienen propuestas las que suman justo la cantidad; si no ` +
                   `coinciden, avisa en rojo.`
          },
          {
            titulo: "Tubos y lotes: marcar vacío y devolución",
            texto: `Lo habitual es hacer el cambio en el Egreso ("Tubo que devuelve vacío"). Si un ` +
                   `tubo se terminó sin entregar otro, en la pestaña "Tubos y lotes" marcalo y tocá ` +
                   `<b>"Marcar vacío"</b>: si estaba En uso solo cambia el estado; si figuraba Lleno ` +
                   `(cargado en el inventario) además descuenta 1 del stock. Cuando se lo lleva el proveedor, marcá los ` +
                   `vacíos, escribí el remito y tocá "Devolver al proveedor". Arriba se ve la ` +
                   `cantidad de tubos llenos y en uso con su capacidad total (m3 / kg). Ahí ` +
                   `también se ven los lotes de pintura con su vencimiento, lo que queda y las ` +
                   `latas de cada tamaño. <b>Si se marcó por error:</b> el botón ↶ del tubo deshace ` +
                   `"Marcar vacío" (el tubo vuelve a En uso o Lleno; si vuelve a Lleno se repone el 1 ` +
                   `descontado) o ` +
                   `"Devolver al proveedor" (vuelve a Vacío); pide el motivo y queda anotado. ` +
                   `Administración tiene además el ✎ para corregir N°, capacidad, fecha de llenado u ` +
                   `observación del tubo (no cambia el estado ni el stock).`
          },
          {
            titulo: "Herramientas: entregar y recibir amoladoras",
            texto: `Pestaña <b>Herramientas</b> (con el encargado elegido arriba). <b>Entregar</b>: elegí el ` +
                   `operario (viene propuesto el titular) y el puesto donde va a trabajar, y confirmá. Al ` +
                   `terminar el día: si la devuelve, <b>Devolver</b> (queda en el pañol); si la deja en el ` +
                   `puesto, <b>Queda en el puesto</b> (sigue a su cargo) y al otro día, cuando la vuelve a ` +
                   `usar, <b>Retira (entregar)</b>. No se puede entregar una que tiene otro operario sin ` +
                   `devolver, ni una en reparación. Los recuadros de arriba cuentan cuántas hay en el pañol, ` +
                   `en uso, en los puestos y sin registrar (tocalos para filtrar). 🕘 muestra el historial de ` +
                   `cada una.`
          },
          {
            titulo: "Ver otras máquinas y mandar una a mantenimiento",
            texto: `En Herramientas las máquinas están agrupadas por tipo: tocá un tipo (Amoladora, Máquina de soldar, Torcha, Torno…) para abrirlo; al buscar se abren solos. Arriba, \"⚠ Avisos de mantenimiento\" muestra lo que está en el taller (con la falla y los días) y lo que ya está listo para volver; lo mismo se ve en Mantenimiento. Las dadas de baja no aparecen. ` +
                   `Para mandar una máquina al taller: <b>🔧 A mantenimiento</b> (o, al entregar, elegí el puesto \"MANT · Mantenimiento\"), elegí <b>Correctivo</b> (falla) o <b>Preventivo</b>, escribí el detalle de la falla y, si querés, quién la trajo, y confirmá. ` +
                   `Queda \"EN MANTENIMIENTO\" (no se puede entregar) y a mantenimiento le aparece como intervención abierta. Cuando mantenimiento la cierra, figura \"LISTA EN MANTENIMIENTO\": las herramientas de mano se reciben con <b>Volvió al pañol</b>.`
          },
          {
            titulo: "Elegir qué máquinas ve el pañol (Mantenimiento)",
            texto: `En Mantenimiento, pestaña Herramientas, abrí \"⚙ Qué tipos de máquina ve el pañol\", tildá los tipos que el pañol tiene que ver (destildá impresoras, autoelevador, etc.) y tocá Guardar. Mantenimiento sigue viendo todas.`
          },
          {
            titulo: "La máquina queda guardada en el puesto",
            texto: `Cuando entregás con un puesto que todavía no tiene máquina y elegís una máquina que ` +
                   `no está en otro puesto, al registrar aparece el aviso "MS-15 quedó asignada al puesto ` +
                   `SOLD-18". Desde ese momento esa máquina es la del puesto: en el próximo retiro, al ` +
                   `elegir SOLD-18 la máquina aparece sola y bloqueada "(fija del puesto)", y Mantenimiento ` +
                   `la ve en su listado. Si la máquina que elegís ya está en otro puesto, el retiro se ` +
                   `registra igual pero la asignación no cambia: avisá a mantenimiento para que haga el ` +
                   `cambio con ⇄ (motivo: mantenimiento, rotura, reemplazo). Si una máquina no aparece en ` +
                   `la lista, está en reparación, de baja o no habilitada para el pañol. Si elegís una ` +
                   `máquina que estaba guardada en el Pañol (nueva o de reserva) para un puesto sin máquina, ` +
                   `sale del Pañol y queda en ese puesto.`
          },
          {
            titulo: "Si aparece \"El proyecto del Pañol está incompleto\"",
            texto: `Es la página que muestra el sistema cuando a la instalación le falta un archivo. No ` +
                   `se puede registrar nada hasta que administración lo corrija: avisá con el nombre del ` +
                   `archivo que figura en la página.`
          }
        ]
      }
    },
    {
      id: "deposito-insumos",
      categoria: "Gestión y Análisis Financiero",
      nombre: "Depósito e Insumos — Mayorista, pases, compras e inventario",
      estado: "activo",
      resumen: "Administración ve el stock real (pañol operativo + depósito mayorista), arma los pases semanales al pañol, genera el plan de compras y los pedidos por proveedor, registra las compras con su precio, entrega material del mayorista directo a los operarios, da de alta insumos nuevos y hace el inventario.",
      tecnico: {
        intro: `Mismo proyecto atado a "consumos" que el Pañol: archivos ` +
               `<code>Panol_Deposito.gs</code> + <code>DepositoModal.html</code> (el nombre ` +
               `del archivo HTML tiene que ser exactamente <code>DepositoModal</code>; si ` +
               `no, da "No se ha encontrado el archivo HTML denominado DepositoModal"). ` +
               `Permiso AuthLib <code>"insumos"</code> (plural, como está en el catálogo ` +
               `de la hoja Modulos; el backend acepta también <code>insumo</code> y ` +
               `<code>admin</code>). Se abre desde el botón <b>"Depósito e Insumos"</b> del ` +
               `Tablero (después de Seguimiento de Compras), que arma ` +
               `<code>/exec?v=insumos&amp;token=…</code>, o desde el link "Depósito e Insumos ↗" ` +
               `del modal del pañol. Todo se maneja desde el Tablero.`,
        bloques: [
          {
            titulo: "Dos depósitos: operativo y mayorista",
            texto: `El pañol tiene dos depósitos físicos. El <b>mayorista</b> recibe todas ` +
                   `las compras y abastece semanalmente al pañol; lo maneja administración. ` +
                   `El <b>operativo</b> es el pañol donde trabaja el encargado, que ve solo ` +
                   `sus cantidades físicas. Administración ve el total real (operativo + ` +
                   `mayorista) y registra los pases de uno a otro. En InsumosCod, ` +
                   `<code>Stock</code> sigue siendo el operativo y se agregaron columnas ` +
                   `nuevas; en consumos, la columna <code>DEPOSITO</code> (T) indica en qué ` +
                   `depósito ocurrió cada movimiento.`,
            tabla: [
              ["InsumosCod", "Stock", "Stock del pañol OPERATIVO"],
              ["InsumosCod", "Stock Mayorista", "Stock del depósito MAYORISTA"],
              ["InsumosCod", "Compra Minima", "Cantidad mínima que se le puede pedir al proveedor"],
              ["InsumosCod", "Multiplo Compra", "Se compra de a cajas o pallets: el pedido se redondea a este múltiplo"],
              ["InsumosCod", "Meses Stock", "Meses de stock propios del insumo (por ejemplo alambres por pallet), si son más que el objetivo general"],
              ["InsumosCod", "Deposito (col K)", "1 = visible en el modal del encargado"],
              ["InsumosCod", "Stock Critico", "Mínimo del depósito MAYORISTA: en el crítico o debajo hay que comprar (el pañol operativo se repone por consumo con el pase). Conviene que sea al menos el consumo de un mes. -1 = no entra en los críticos (insumo que no se consume habitualmente o de compra puntual)"]
            ]
          },
          {
            titulo: "Preparación (una sola vez)",
            texto: `<code>depositoPrepararColumnas</code> (menú "Preparar depósito mayorista ` +
                   `(una vez)" o el botón del propio modal si faltan columnas) crea las ` +
                   `columnas nuevas de InsumosCod, la columna DEPOSITO en consumos y las hojas ` +
                   `Pases_Panol, Pedidos_Compra e Inventario_Mayorista. Se puede repetir sin ` +
                   `romper nada: lo que ya existe no se toca. Después de instalar una versión ` +
                   `nueva conviene correrlo de nuevo.`
          },
          {
            titulo: "Hojas que genera el módulo (en la planilla consumos)",
            tabla: [
              ["consumos", "Pases_Panol", "Un renglón por insumo de cada pase (ID PS-…): enviado, recibido acumulado, CANTIDAD PENDIENTE, estado (PENDIENTE, RECIBIDO PARCIAL, RECIBIDO, CON DIFERENCIA, ANULADO) y, si administración cerró un faltante, CIERRE / MOTIVO CIERRE / CERRADO POR / FECHA CIERRE"],
              ["consumos", "Pedidos_Compra", "Pedidos a proveedores (ID PC-yyyyMMdd-HHmm-n), uno por proveedor. Estados: PENDIENTE, RECIBIDO PARCIAL, RECIBIDO, ANULADO"],
              ["consumos", "Inventario_Mayorista", "Planilla para cargar el conteo inicial del mayorista desde la hoja (movimiento INVENTARIO INICIAL)"],
              ["consumos", "Historial_Cambios_Insumos", "Cada cambio hecho desde la ficha ✎: fecha, usuario, código, campo, valor anterior y nuevo"],
              ["consumos", "Historial_Precios", "Cada precio de compra y cada cambio manual de precio: fecha, hora, usuario, código, descripción, proveedor, precio unitario, cantidad, precio anterior, variación %, origen (COMPRA / MANUAL), remito, pedido y si actualizó la lista"]
            ]
          },
          {
            titulo: "Pase semanal tentativo",
            texto: `Al abrir "Armar pase" con el carrito vacío, el modal arma solo un pase ` +
                   `<b>tentativo</b>: para cada insumo, el consumo de 1 semana menos lo que ya ` +
                   `hay en el operativo, limitado a lo que hay en el mayorista. Administración ` +
                   `corrige, agrega o quita y envía. Al enviar (<code>depositoCrearPase</code>) ` +
                   `se descuenta del mayorista (movimiento PASE A OPERATIVO, DEPOSITO = ` +
                   `MAYORISTA) y el pase queda PENDIENTE. El operativo recién sube cuando el ` +
                   `encargado lo confirma. Si el mayorista no tiene suficiente o un código ` +
                   `está repetido, el pase se rechaza entero.`
          },
          {
            titulo: "Stock crítico = consumo de N meses (depositoCriticosPropuestos / depositoAplicarCriticos)",
            texto: `El stock crítico es el mínimo del depósito <b>mayorista</b> (por debajo hay que ` +
                   `comprar). En Plan de compras › "Stock crítico = consumo de un mes" se propone para ` +
                   `cada insumo de 4 dígitos (salvo los -1) el <b>consumo mensual</b> = el mayor entre ` +
                   `egresos de 90 días ÷ 3 y de 12 meses ÷ 12 (incluye entregas directas; no cuenta ` +
                   `pases ni ajustes) × los meses elegidos (por defecto 1). Redondeo: entero hacia ` +
                   `arriba, o un decimal si es menos de 1; sin consumo en 12 meses = 0 (queda sin ` +
                   `crítico). Aplicar (insumo nivel edición) escribe la columna Stock Critico de ` +
                   `InsumosCod de una sola vez, deja cada cambio en Historial_Cambios_Insumos ` +
                   `("Stock Critico (consumo de N mes/es)") y, si se tilda, pasa a DESCARTADA las ` +
                   `alertas STOCK_CRITICO pendientes cuyo mayorista ya está por encima del crítico ` +
                   `nuevo (comentario "Crítico ajustado…"). Las celdas con fórmula no se tocan.`
          },
          {
            titulo: "Plan de compras y pedidos",
            texto: `"Plan de compras" arma un pedido tentativo. <b>Sugerido</b> = consumo ` +
                   `mensual (el mayor entre 3 y 12 meses, o el que se elija) × meses objetivo ` +
                   `(3, 4, 6 u otro; o los "meses de stock" propios del insumo si son más), ` +
                   `sin bajar del stock crítico, menos el stock total y lo ya pedido, ` +
                   `redondeado hacia arriba a la compra mínima y al múltiplo (caja/pallet). ` +
                   `Mínimo general: 3 meses de stock. Proveedor y cantidad se pueden editar ` +
                   `en la grilla. "Generar pedidos" (<code>depositoCrearPedidos</code>) crea ` +
                   `<b>un pedido por proveedor</b> en Pedidos_Compra, con PDF para mandarle. ` +
                   `Lo pedido y no recibido se descuenta del próximo sugerido. Un pedido se ` +
                   `puede anular con motivo, entero (<code>depositoAnularPedido</code>) o un solo renglón ` +
                   `(<code>depositoAnularRenglon(idPedido, codigo, motivo)</code>, desde 2026-12-21 a: si ya se ` +
                   `había recibido una parte, se anula lo que falta y queda anotado en OBSERVACION). En el plan, ` +
                   `un insumo con cantidad 0 queda en la lista y no se pide.`
          },
          {
            titulo: "Compra (ingreso), precio y proveedor",
            texto: `Toda compra entra al <b>mayorista</b> (<code>depositoRegistrarCompra</code>). ` +
                   `Si viene de un pedido, suma lo recibido y lo pasa a RECIBIDO PARCIAL o ` +
                   `RECIBIDO. Se carga el <b>precio unitario pagado</b> (viene prellenado con el ` +
                   `de lista o el del pedido) y el modal muestra la variación contra el ` +
                   `precio anterior, resaltada si es de 30% o más. Con el tilde "Actualizar ` +
                   `precio y proveedor en la planilla de insumos" (activado por defecto) se ` +
                   `pisan Precio y Proveedor en InsumosCod. Destildado, la lista no cambia ` +
                   `(útil para compras chicas de excepción). En los dos casos la compra queda ` +
                   `en Historial_Precios con fecha y usuario. El proveedor y el precio que se ` +
                   `editan en el Plan de compras afectan solo al pedido: la lista se actualiza ` +
                   `recién al recibir. <b>El costo de los productos no se recalcula solo</b>: ` +
                   `eso queda para el modal de Producto (gerencia), todavía no desarrollado.`
          },
          {
            titulo: "Ficha del insumo (✎) y visibilidad",
            texto: `Campos editables (<code>PNL_DEP_EDITABLES</code>): visible en el pañol, ` +
                   `stock crítico, unidad, medida, proveedor, precio, descripción, compra ` +
                   `mínima, múltiplo y meses de stock. Cada cambio se escribe en InsumosCod ` +
                   `y queda en Historial_Cambios_Insumos; un cambio manual de precio queda ` +
                   `además en Historial_Precios con origen MANUAL. La ficha muestra el ` +
                   `historial de precios y los últimos cambios. El tilde "Pañol" de la grilla ` +
                   `Stock real cambia directamente la columna K (Deposito).`
          },
          {
            titulo: "Historial insumo del depósito: todos los insumos (versión 2026-11-16 a)",
            texto: `Pestaña <b>Historial insumo</b> de Depósito e Insumos. El combo trae <b>todos</b> los códigos de InsumosCod (el catálogo del depósito, <code>depCatalogo_</code>), también los que no ve el pañol (columna K ≠ 1), como materiales de producción, repuestos o chapas. ` +
                   `Servidor: <code>depositoHistorialInsumo(codigo)</code> (acceso de depósito: permiso insumo/insumos/admin) usa el mismo armado que el historial del pañol, ahora en <code>pnlHistorialInsumo_(codigo, completo)</code> (<code>panolHistorialInsumo</code> sigue igual), y con <code>completo</code> agrega <code>pnlMovimientosCodigo_</code>: ` +
                   `stock mayorista, operativo, crítico y proveedor; <b>todos los movimientos</b> del código de los últimos 365 días (compras, pases, recepciones, entregas directas, retiros del pañol, ajustes, inventarios…), del más nuevo al más viejo (se muestran los últimos 150), con tipo, depósito, cantidad, saldo, operario o proveedor, OT, tarea, observación y quién lo registró; ` +
                   `el <b>resumen por tipo</b> (cantidad de movimientos y suma) y las <b>compras por mes</b> de 12 meses. Además, igual que en el pañol: consumo por mes (retiros del pañol y entregas directas), consumo 30 y 90 días, cobertura del operativo y el consumo por operario cada 1000 minutos trabajados contra la mediana de la planta. ` +
                   `Lee la hoja de movimientos una sola vez por consulta (el mismo bloque de 365 días que usa el pañol).`
          },
          {
            titulo: "Inventario: PDF para contar y carga de lo contado",
            texto: `<code>depositoPdfInventario</code> genera un PDF (tabla HTML convertida ` +
                   `con <code>Utilities.newBlob(html,'text/html').getAs('application/pdf')</code>) ` +
                   `para contar a mano: mayorista, operativo o ambos, por familia, con o sin ` +
                   `las cantidades del sistema (conteo a ciegas) y con o sin los ocultos al ` +
                   `pañol. Lo contado se carga después desde la PC ` +
                   `(<code>depositoCargarConteos</code>): se registra <b>solo la diferencia</b> ` +
                   `con el sistema, como movimiento INVENTARIO en el depósito que ` +
                   `corresponda. Se puede cargar por partes y repetir.`
          },
          {
            titulo: "Estadísticas sin el mayorista",
            texto: `Compras y pases son movimientos del mayorista y no son consumo. Todas ` +
                   `las estadísticas (cobertura, sugeridos, reglas de desvío del pañol) ` +
                   `filtran <code>DEPOSITO &lt;&gt; 'MAYORISTA'</code> ` +
                   `(<code>pnlFiltroOperativo_</code>), <b>salvo</b> las filas con TIPO ` +
                   `MOVIMIENTO = <code>ENTREGA DIRECTA</code>, que son consumo de un operario ` +
                   `y entran (historial del operario, reglas de desvío, consumo del plan de ` +
                   `compras). La cobertura de la grilla Stock real son los días que alcanza el ` +
                   `stock al ritmo de egresos de los últimos 90 días. El pase tentativo usa el ` +
                   `consumo de 90 días <b>menos</b> las entregas directas (lo entregado desde ` +
                   `el mayorista no se repone en el pañol operativo).`
          },
          {
            titulo: "Entrega directa del mayorista al operario",
            texto: `Pestaña <b>Entrega directa</b>: para el material que el pañol operativo no ` +
                   `maneja (no es visible en su modal) y se entrega directo desde el ` +
                   `mayorista. Mismo flujo que el egreso del pañol: operario ` +
                   `(<code>depositoContextoOperario</code> trae la OT y tarea en curso de ` +
                   `EN_CURSO / TIEMPOS y sus últimos retiros), material de todo el catálogo de ` +
                   `4 dígitos con su stock mayorista, cantidad, OT y tarea. ` +
                   `<code>depositoEvaluarEntrega</code> aplica las mismas reglas de desvío del ` +
                   `pañol (R1 repetición, R2 pares, R3 propio, R4 cantidad, R5 stock) pero ` +
                   `contra el <b>Stock Mayorista</b>; con alerta pide motivo y observación y ` +
                   `deja la alerta para administración. <code>depositoRegistrarEntrega</code> ` +
                   `(con lock) descuenta Stock Mayorista y escribe en consumos: CANTIDAD ` +
                   `negativa, SALDO = mayorista que queda, OPERADOR y OPERADOR (corregido) = el ` +
                   `operario, OPERADOR_CONSOLA = el usuario que entrega, OT, TAREA, TIPO ` +
                   `MOVIMIENTO = <b>ENTREGA DIRECTA</b>, DEPOSITO = <b>MAYORISTA</b>, ORIGEN = ` +
                   `MODAL DEPÓSITO. Si el mayorista queda en el stock crítico o debajo, se ` +
                   `genera la alerta STOCK_CRITICO (comprar). Permiso: <code>insumos</code> (cualquier ` +
                   `nivel).`
          },
          {
            titulo: "Alta de insumos nuevos",
            texto: `Pestaña <b>Nuevo insumo</b>, visible solo con el permiso ` +
                   `<code>insumo</code>/<code>insumos</code> en nivel <code>edicion</code> (o ` +
                   `<code>admin</code>); el servidor lo vuelve a controlar ` +
                   `(<code>depAcceso_(token, {crear:true})</code>). Código de 4 dígitos ` +
                   `<b>sugerido y editable</b>: se elige un insumo parecido y ` +
                   `<code>depositoSugerirCodigo</code> propone los próximos libres en la misma ` +
                   `centena (ej. 3201 → 3210, 3211…), después en el mismo millar, y trae su ` +
                   `familia y tipo. Libre = que no esté en InsumosCod ni en la planilla Código. ` +
                   `<code>depositoCrearInsumo</code> agrega una fila al final de InsumosCod con ` +
                   `descripción, medida, unidad, proveedor, código del proveedor, precio (en ` +
                   `pesos, o en dólares convertido con la cotización vigente del modal de ` +
                   `Precios: Moneda, Precio Moneda, Fecha y Cotización Precio), stock crítico ` +
                   `(vacío = -1, no entra en críticos), compra mínima, múltiplo, meses de ` +
                   `stock, visible en el pañol (columna Deposito = 1 o 0) y Stock / Stock ` +
                   `Mayorista en 0. Si InsumosCod_propuesto tiene Familia y Tipo, agrega ahí el ` +
                   `código con su familia. Queda en <code>Historial_Cambios_Insumos</code> ` +
                   `(CAMPO = ALTA, con el resumen y la observación) y, si tiene precio, en ` +
                   `<code>Historial_Precios</code> (origen ALTA INSUMO). El stock entra después ` +
                   `por Compra.`
          }
        ]
      },
      operativo: {
        intro: `Lo usa <b>administración</b> (permiso "insumos"). El encargado de pañol ` +
               `no ve este modal: solo recibe los pases y los confirma en el suyo.`,
        pasos: [
          {
            titulo: "Abrir el módulo",
            texto: `Desde el botón "Depósito e Insumos" del Tablero (fila Gestión y ` +
                   `Planificación). Si no aparece, falta el permiso "insumos" en Control de ` +
                   `Accesos; después de darlo, volver a iniciar sesión. Si al abrir sale el ` +
                   `aviso de que el depósito no está preparado, tocar "Preparar depósito ` +
                   `mayorista" (una sola vez).`
          },
          {
            titulo: "Ver este manual desde el modal",
            texto: `Botón "📘 Manual ▾" arriba a la derecha: "Manual general" abre este ` +
                   `paso a paso y "Manual técnico" abre la vista Técnica (solo con el ` +
                   `permiso manual-tecnico; sin permiso se ve bloqueada). Se abre en una ` +
                   `pestaña nueva, directo en este módulo.`
          },
          {
            titulo: "Stock real",
            texto: `Grilla con operativo, mayorista, total real, crítico, egresos de 30 ` +
                   `días, cobertura y sugerido de pase. El operativo en ámbar = tiene menos que el ` +
                   `consumo de la semana (hay que armar el pase); el mayorista en rojo = está en el ` +
                   `stock crítico o debajo (hay que comprar). Arriba se cuentan los dos casos. El tilde "Pañol" muestra u oculta el ` +
                   `insumo en el modal del encargado. "Mostrar también los ocultos al pañol" ` +
                   `trae los que hoy no se ven. El ✎ abre la ficha del insumo.`
          },
          {
            titulo: "Editar un insumo (ficha ✎)",
            texto: `Se puede cambiar visible, stock crítico (-1 = no entra en críticos), ` +
                   `unidad, medida, compra mínima, múltiplo, meses de stock, proveedor, ` +
                   `descripción y precio. "Guardar cambios" lo escribe en la planilla de ` +
                   `insumos y queda registrado con fecha y usuario. Abajo se ven el ` +
                   `historial de precios y los últimos cambios.`
          },
          {
            titulo: "Armar y enviar el pase semanal",
            texto: `Pestaña "Armar pase": ya viene armado un pase tentativo. Corregí ` +
                   `cantidades, agregá o quitá insumos, escribí una observación si hace ` +
                   `falta y tocá "Enviar pase". "Regenerar sugerido" lo vuelve a armar; ` +
                   `"Vaciar" lo limpia. En "Pases" se sigue el estado: Pendientes de ` +
                   `recibir (incluye los recibidos en parte, con la columna Falta), Solo recibidos ` +
                   `parcialmente, Con diferencia (cerrados), Recibidos, Anulados y Todos.`
          },
          {
            titulo: "Cerrar lo que falta de un pase (o reabrirlo)",
            texto: `Lo que el pañol no recibió queda pendiente hasta que llegue. Si no va a llegar, en ` +
                   `"Pases" › renglón pendiente › <b>Cerrar faltante</b>: elegí "No salió del mayorista: ` +
                   `vuelve a su stock" (se suma de nuevo al Stock Mayorista) o "Se perdió / faltante ` +
                   `definitivo", escribí el motivo y confirmá. El motivo, quién cerró y cuándo se ven en la ` +
                   `columna "Recibió / cierre" y quedan en la planilla. Los pases que se cerraron con ` +
                   `diferencia antes de este cambio muestran <b>↺ Reabrir faltante</b> en "Con diferencia": ` +
                   `lo que faltaba vuelve a la recepción del pañol.`
          },
          {
            titulo: "Ajustar el stock crítico al consumo de un mes",
            texto: `Pestaña "Plan de compras", arriba: dejá 1 en "Meses de consumo" (o los que ` +
                   `quieras) y tocá "Calcular propuesta". Para cada insumo se ve el consumo de 90 días, ` +
                   `de 12 meses, el mensual, el crítico actual y el propuesto, y si con el propuesto ` +
                   `queda en crítico (hay que comprar) o deja de estarlo. Vienen tildados todos los que ` +
                   `cambian: destildá los que no quieras tocar (por ejemplo repuestos de compra ` +
                   `puntual) y tocá "Aplicar". Con el tilde "Descartar las alertas…" se cierran solas ` +
                   `las alertas de stock crítico que ya no corresponden (requiere nivel edición).`
          },
          {
            titulo: "Plan de compras → pedidos",
            texto: `Elegí el stock objetivo (3, 4, 6 meses u otro) y el consumo base. ` +
                   `Revisá el sugerido de cada insumo, corregí "A pedir" o el proveedor si ` +
                   `hace falta, y tocá "Generar pedidos (uno por proveedor)". Para <b>no comprar</b> ` +
                   `un insumo sin sacarlo de la lista, tocá <b>0</b> al lado de su cantidad (con <b>↺</b> ` +
                   `vuelve al sugerido); <b>Poner en 0 los que se ven</b> deja en 0 todos los que muestra la ` +
                   `lista con la búsqueda o la familia elegida (por ejemplo, todo un proveedor). "Vaciar" ` +
                   `sigue borrando todo el listado. En la pestaña "Pedidos" se descarga el PDF de cada ` +
                   `pedido para el proveedor, se recibe, o se anula con motivo: <b>Anular</b> en un renglón ` +
                   `anula solo ese insumo (el resto del pedido sigue abierto) y <b>Anular todo el pedido</b> ` +
                   `anula todos sus renglones abiertos.`
          },
          {
            titulo: "Registrar una compra",
            texto: `Desde "Pedidos" tocá "Recibir" (trae insumo, cantidad pendiente, ` +
                   `proveedor y precio del pedido) o cargala directo en "Compra (ingreso)": ` +
                   `insumo, cantidad, proveedor, precio unitario, remito o factura y, para ` +
                   `gases, lote, peso y N° de tubo. Revisá la variación de precio que ` +
                   `muestra el modal. Dejá tildado "Actualizar precio y proveedor…" para ` +
                   `que la planilla de insumos quede al día, o destildalo si es una compra ` +
                   `de excepción. "Registrar compra" suma al mayorista.`
          },
          {
            titulo: "Entregar material del mayorista a un operario",
            texto: `Pestaña "Entrega directa": 1 · elegí el operario (aparece su OT y tarea en ` +
                   `curso; si no tiene, cargalas a mano). 2 · elegí el material y la ` +
                   `cantidad, y tocá "Verificar entrega". Si está dentro de lo normal, ` +
                   `"Confirmar entrega"; si aparecen desvíos, elegí el motivo, escribí la ` +
                   `observación y "Justificar y descontar". Se descuenta del mayorista y queda ` +
                   `como consumo del operario.`
          },
          {
            titulo: "Compra de tubos de gas o pintura",
            texto: `En "Compra (ingreso)", al elegir un gas aparece enseguida el renglón del ` +
                   `primer tubo ("+ otro tubo" agrega más y ✕ quita; la Cantidad se completa sola ` +
                   `con la cantidad de renglones, o poné la cantidad y aparecen los renglones): N° de tubo, ` +
                   `<b>capacidad de ese tubo</b> (viene la Medida del insumo; cambiala si el tubo ` +
                   `es de otra capacidad, ej. uno de 27 y otro de 32 m3) y fecha de llenado; ` +
                   `debajo se ve la capacidad total. Para una pintura: N° de lote, vencimiento y ` +
                   `las <b>latas</b>, un renglón por tamaño (tamaño de lata y cantidad de latas; ` +
                   `"+ otra medida" agrega otro tamaño). El total de las latas se pone solo en ` +
                   `Cantidad. Si entran dos lotes distintos, cargá dos compras.`
          },
          {
            titulo: "Cargar el inventario de tubos y lotes",
            texto: `Pestaña "Tubos y lotes" › "Cargar inventario": elegí el gas, el estado ` +
                   `(lleno, en uso o vacío; si están en uso, el legajo del operario) y escribí los ` +
                   `N° de tubo uno por renglón con su capacidad: <code>220289=27</code>. También se ` +
                   `pueden pegar dos columnas de una planilla (N° y capacidad). Abajo se ve cuántos ` +
                   `tubos son, la capacidad total y si hay repetidos; se pueden cargar muchos de una ` +
                   `vez (los que no traen capacidad toman la del campo Capacidad). Para las pinturas: lote, vencimiento y las latas como ` +
                   `tamaño x cantidad (<code>20x2, 4x3</code> = 52); si no se cargan latas, la ` +
                   `cantidad que queda. En "Suma al stock de" elegí pañol operativo o mayorista: ` +
                   `cada tubo lleno suma 1 al código del gas; los vacíos y los que están en uso ` +
                   `se registran pero no suman (queda un movimiento INVENTARIO).`
          },
          {
            titulo: "Crear un insumo nuevo (nivel edición)",
            texto: `Pestaña "Nuevo insumo" (solo con permiso insumo en nivel edición). Buscá ` +
                   `un insumo parecido: el sistema propone el próximo código libre (podés ` +
                   `tocar otro de los sugeridos o escribirlo) y completa familia, unidad y ` +
                   `proveedor. Completá descripción, medida, precio (en pesos o dólares), ` +
                   `stock crítico y, si corresponde, compra mínima, múltiplo y meses de stock. ` +
                   `Tildá "Visible en el pañol operativo" solo si lo va a entregar el pañol; si ` +
                   `no, se entrega desde el mayorista. "Crear insumo" lo agrega con stock 0: ` +
                   `entra por "Compra (ingreso)".`
          },
          {
            titulo: "Ver el historial de cualquier insumo",
            texto: `Pestaña <b>Historial insumo</b>: buscá el insumo por código o descripción (aparecen todos, también los que el pañol no ve) y elegilo. ` +
                   `Se ve el stock del mayorista y del operativo, el consumo y las compras de cada mes, cuántos movimientos hubo de cada tipo, la lista de todos los movimientos del último año (compras, pases, entregas directas, retiros, ajustes) y qué operarios lo consumen.`
          },
          {
            titulo: "Ajuste del mayorista",
            texto: `Si el mayorista no coincide: insumo, stock contado, motivo y ` +
                   `observación (obligatoria). Se registra la diferencia y queda una alerta.`
          },
          {
            titulo: "Inventario con planilla en papel",
            texto: `1 · Elegí qué depósito contar, si mostrar las cantidades del sistema y ` +
                   `si incluir los ocultos, y tocá "Generar PDF" → "Descargar PDF". ` +
                   `Imprimilo y contá anotando a mano. 2 · Después, en la PC, completá ` +
                   `"Contado operativo" y/o "Contado mayorista" solo de lo que contaste y ` +
                   `tocá "Guardar conteo". Se registra únicamente la diferencia.`
          },
          {
            titulo: "Puestos de trabajo y máquinas",
            texto: `Pestaña "Puestos y máquinas" (administración, permiso insumos): "+ Nuevo puesto" ` +
                   `(código, nombre, sector). Cada máquina queda <b>fija en su puesto</b>: en un puesto sin ` +
                   `máquina se asigna desde la tabla. Si se rompe o va a mantenimiento: botón ` +
                   `<b>⇄ Cambiar máquina</b> del puesto → motivo (mantenimiento, rotura, reemplazo ` +
                   `definitivo u otro), detalle y la máquina que entra; la que sale queda <b>en ` +
                   `reparación</b> (no se puede elegir al entregar), disponible o de baja. Cuando vuelve ` +
                   `reparada se pone con el mismo botón. Todo queda en Historial_Puestos con el motivo. Las asignaciones también se guardan solas cuando el pañol entrega con un puesto sin máquina y una máquina libre, y el botón <b>⤓ Tomar de los retiros</b> carga las de los retiros anteriores (ver Pañol › Puestos de trabajo y máquinas). <b>Pañol y Mantenimiento guardan varias máquinas</b> (aparecen primero en la tabla): en Pañol, las nuevas sin usar y las de reserva; en Mantenimiento, las que están en reparación o preventivo. Cada una tiene <b>Mover</b> (a otro puesto libre, al pañol, a mantenimiento o sin puesto, con estado y motivo) y el puesto tiene <b>+ Agregar máquina</b>. Con ⇄ la que sale va sola a Mantenimiento (si queda en reparación) o al Pañol (si queda disponible), y la que entra se puede tomar del Pañol. Cualquier otro puesto puede guardar varias: ✎ del puesto › "Guarda varias máquinas". <b>Máquinas</b> es el inventario general ` +
                   `de la planta (también para mantenimiento): máquina, N° interno, serie, marca, modelo, ` +
                   `potencia, RPM, fuerza motriz, ingreso, factura y proveedor. El código se arma solo ` +
                   `(MS-14 máquina de soldar 14, CP-3 cortadora de plasma 3, AM-12 amoladora 12…). ` +
                   `La casilla <b>Pañol</b> decide si se puede elegir al entregar consumibles; se tilda o ` +
                   `destilda directo en la tabla (con el buscador y "Solo las del pañol" para filtrar). ` +
                   `En cada máquina se cargan sus <b>consumibles</b>: se tildan los de Soldadura y Plasma ` +
                   `—alambre, gas, toberas, picos— y se agregan otros códigos (discos, mechas). Con ✎ se ` +
                   `modifica o se da de baja. Cada cambio queda en la hoja Historial_Puestos. Las hojas ` +
                   `Puestos_Trabajo y Maquinas están en la planilla consumos (archivo Panol_Puestos.gs); ` +
                   `la carga inicial del listado se hizo con Panol_Maquinas_Carga.`
          },
          {
            titulo: "Revisar las alertas",
            texto: `Pestaña "Alertas" del Depósito (el número rojo son las pendientes): ` +
                   `desvíos de los retiros del pañol y de las entregas directas, diferencias al ` +
                   `recibir pases y ajustes de stock. Filtrá por estado, escribí un comentario y ` +
                   `marcá cada una como Revisada, Informada o Descartada. Queda registrado quién ` +
                   `la revisó y cuándo. <b>REPONER OPERATIVO</b> = el pañol quedó con menos que el ` +
                   `consumo de la semana: muestra el stock de hoy y el botón "+ pase" (lo agrega a ` +
                   `Armar pase), o avisa que el mayorista no tiene. <b>STOCK_CRITICO</b> = el ` +
                   `mayorista llegó a su stock crítico: muestra el mayorista de hoy, lo ya pedido y ` +
                   `el botón "Plan de compras". Si ya se resolvió, lo indica.`
          },
          {
            titulo: "Tratar varias alertas juntas y limpiar las que sobran",
            texto: `En Alertas, con \"Ver: Agrupadas\" cada grupo (por ejemplo \"Desvío en el retiro · R3\") muestra cuántas son; tocá \"Ver n\" para revisarlas, destildá las que quieras dejar aparte, escribí un comentario y tocá Revisadas, Informadas o Descartadas: se marcan todas juntas. ` +
                   `El botón \"🧹 Limpiar las que ya no corresponden\" lista las pendientes que con las reglas nuevas ya no hacen falta (materiales 1000-1999, reponer que llegan al viernes, crítico con stock en el mayorista) y las descarta con un clic de confirmación. ` +
                   `Lo que tiene el stock total (operativo + mayorista) en el crítico se ve en un solo renglón \"Resumen de stock crítico\" con la lista de hoy y el botón Plan de compras; solo los que además no tienen nada en el mayorista tienen alerta propia (\"En el crítico y sin mayorista — comprar ya\"). Un insumo sin mayorista pero con el total sobre el crítico (porque está en el pañol) no da alerta.`
          }
        ]
      }
    },
    {
      id: "precios-insumos",
      categoria: "Gestión y Análisis Financiero",
      nombre: "Precios de Insumos — pesos, dólares y cambios por proveedor",
      estado: "activo",
      resumen: "Administración carga el precio de cada insumo en pesos o en dólares, confirma la cotización del dólar para recalcular automáticamente los precios en pesos, y aplica cambios en bloque por proveedor (por ejemplo, un aumento de lista del 3%).",
      tecnico: {
        intro: `Mismo proyecto atado a "consumos" que el Pañol y el Depósito: archivos ` +
               `<code>Panol_Precios.gs</code> + <code>PreciosModal.html</code> (se arma desde ` +
               `<code>precios_src.html</code> con el CSS del Pañol; el nombre del archivo HTML ` +
               `en el proyecto tiene que ser exactamente <code>PreciosModal</code>). Permiso ` +
               `AuthLib: el mismo de Depósito e Insumos (<code>"insumos"</code>; también ` +
               `acepta <code>insumo</code> y <code>admin</code>). Se abre desde el botón ` +
               `<b>"Precios de Insumos"</b> del Tablero (Gestión y Planificación, debajo de ` +
               `Depósito e Insumos), que arma <code>/exec?v=precios&amp;token=…</code>; ` +
               `<code>panolDoGet</code> deriva <code>?v=precios</code> a ` +
               `<code>preciosDoGet</code>. Alcance: solo los insumos de <b>4 dígitos</b> de ` +
               `InsumosCod (1.211 códigos); las piezas de 9 dígitos, productos y tareas de ` +
               `mano de obra no entran.`,
        bloques: [
          {
            titulo: "Columnas nuevas en InsumosCod",
            texto: `Las crea <code>preciosPrepararColumnas</code> (botón "Preparar columnas" ` +
                   `del propio modal, una sola vez; se puede repetir sin tocar datos). La ` +
                   `columna <b>Precio</b> sigue siendo SIEMPRE el precio en <b>pesos</b>: es la ` +
                   `que usan el depósito, los pedidos y el costeo de productos, así que nada ` +
                   `de lo existente cambia de lugar.`,
            tabla: [
              ["InsumosCod", "Precio", "Precio en pesos. En los insumos en dólares = Precio Moneda × cotización"],
              ["InsumosCod", "Moneda", "ARS o USD (vacío = ARS)"],
              ["InsumosCod", "Precio Moneda", "Precio en la moneda de origen (en dólares para los USD)"],
              ["InsumosCod", "Fecha Precio", "Última vez que cambió el precio (también la completan las compras y la ficha del Depósito)"],
              ["InsumosCod", "Cotizacion Precio", "Cotización con la que se pasó a pesos (solo USD)"]
            ]
          },
          {
            titulo: "Cotización del dólar",
            texto: `<code>preciosBuscarCotizacion</code> trae el dólar <b>oficial vendedor</b> ` +
                   `(Banco Nación) de DolarApi (<code>dolarapi.com/v1/dolares/oficial</code>) y, si ` +
                   `falla, de Bluelytics; no guarda nada. El usuario lo ve, lo puede corregir y ` +
                   `confirma. Al confirmar se guarda en ScriptProperties ` +
                   `(<code>pnl_cotizacion_usd</code>: valor, fuente, fecha y usuario), se ` +
                   `registra en la hoja <code>Historial_Cotizaciones</code> y se recalcula el ` +
                   `precio en pesos de todos los insumos en dólares. Si el valor difiere más de ` +
                   `50% de la cotización vigente, pide una confirmación extra (para evitar un ` +
                   `error de tipeo). Si la cotización vigente no es de hoy y hay insumos en ` +
                   `dólares, el modal muestra un aviso para actualizarla.`
          },
          {
            titulo: "Simular antes de aplicar",
            texto: `Todas las operaciones pasan primero por <code>preciosSimular</code>, que ` +
                   `devuelve cada insumo con su precio antes y después (en su moneda y en ` +
                   `pesos) y la variación, sin escribir nada. <code>preciosAplicar</code> vuelve ` +
                   `a calcular sobre los datos vivos de la hoja, con lock, escribe y registra. ` +
                   `Si la celda Precio o Proveedor de un insumo tiene fórmula, ese insumo no se ` +
                   `toca y se informa.`,
            tabla: [
              ["porcentaje", "Aumento / rebaja", "Se aplica en la moneda del insumo: a los USD se les cambia el precio en dólares y se recalcula en pesos. Los insumos sin precio no cambian"],
              ["moneda", "Pasar a dólares / a pesos", "A dólares: Precio Moneda = Precio ÷ cotización (el valor en pesos no cambia). A pesos: queda fijo el precio en pesos actual"],
              ["proveedor", "Asignar proveedor", "Cambia el proveedor de todos los seleccionados"],
              ["item", "Edición de un insumo", "Moneda, precio en esa moneda y proveedor"],
              ["cotizacion", "Nueva cotización", "Recalcula el precio en pesos de todos los insumos en dólares"]
            ]
          },
          {
            titulo: "Registro de cada cambio (fecha y usuario)",
            texto: `Cada insumo cuyo precio o moneda cambia agrega una fila en ` +
                   `<code>Historial_Precios</code> (la misma hoja de las compras del Depósito) con ` +
                   `fecha, hora, usuario, precio anterior y nuevo en pesos, variación % y el ` +
                   `origen (por ejemplo "PRECIOS: +3% · Caños Cordoba" o "COTIZACION USD 1450 ` +
                   `(DolarApi · Oficial BNA)"). Se agregaron 3 columnas al final de esa hoja: ` +
                   `MONEDA, PRECIO MONEDA y COTIZACION. Los cambios de proveedor quedan en ` +
                   `<code>Historial_Cambios_Insumos</code> (campo "Proveedor (precios)").`
          },
          {
            titulo: "Compras y ficha del Depósito con insumos en dólares",
            texto: `Cuando el Depósito cambia el precio en pesos de un insumo (compra con ` +
                   `"Actualizar precio" o ficha ✎), <code>depAplicarCambios_</code> llama a ` +
                   `<code>preTrasCambioPrecio_</code>: pone la Fecha Precio y, si el insumo está ` +
                   `en dólares, recalcula Precio Moneda = precio pagado ÷ cotización vigente. ` +
                   `Así el próximo recálculo por cotización no pisa el precio de la última ` +
                   `compra.`
          },
          {
            titulo: "Botón del Tablero con el mismo permiso",
            texto: `"Depósito e Insumos" y "Precios de Insumos" usan el mismo permiso ` +
                   `<code>insumos</code>. Como el Tablero armaba el <code>?v=</code> con el ` +
                   `nombre del permiso, se agregó el atributo opcional <code>data-v</code> en ` +
                   `<code>aplicarPermisosBotones</code>: si un botón lo tiene, se usa ese valor ` +
                   `(<code>?v=precios</code>); si no, sigue igual que antes. También quedó en el ` +
                   `menú "Pañol" de la planilla: "Precios de insumos (administración)".`
          },
          {
            titulo: "Dónde se usa un insumo (árbol de productos)",
            texto: `En la ficha del insumo (✎), "📍 Ver en qué códigos y modelos se usa" llama a ` +
                   `<code>preciosDondeSeUsa(codigo)</code> (Panol_Precios.gs), que usa el índice y la función ` +
                   `<code>prdDondeSeUsa_</code> de <code>Panol_Producto.gs</code> (mismo proyecto; si falta ese ` +
                   `archivo, avisa). Muestra cuántos códigos de la planilla Código lo tienen cargado (con su ` +
                   `cantidad) y, subiendo por el árbol, cada modelo que lo termina usando: cantidad por unidad ` +
                   `de modelo (producto de las cantidades del camino, sumando si llega por varios caminos), ` +
                   `importe a precio de hoy, <b>incidencia</b> en el costo calculado del modelo y el camino ` +
                   `(subconjuntos intermedios). Sirve para medir el impacto de un cambio de precio: un modelo ` +
                   `varía aproximadamente su incidencia × la variación del precio. El reemplazo por otro ` +
                   `insumo se hace en el modal de Producto.`
          },
          {
            titulo: "Lo que no hace (todavía)",
            texto: `El costo de los productos <b>no se recalcula solo</b> al cambiar precios de ` +
                   `insumos: eso queda para el modal de Producto (gerencia), con simulación y ` +
                   `aprobación. Este modal solo actualiza la planilla de insumos.`
          }
        ]
      },
      operativo: {
        intro: `Lo usa <b>administración</b> (permiso "insumos", el mismo de Depósito e ` +
               `Insumos). Todo cambio se simula primero y queda registrado con fecha y ` +
               `usuario.`,
        pasos: [
          {
            titulo: "Abrir el módulo",
            texto: `Desde el botón "Precios de Insumos" del Tablero (Gestión y ` +
                   `Planificación). La primera vez aparece un aviso para "Preparar columnas": ` +
                   `tocalo una sola vez.`
          },
          {
            titulo: "Ver este manual desde el modal",
            texto: `Botón "📘 Manual ▾" arriba a la derecha: "Manual general" abre este paso ` +
                   `a paso y "Manual técnico" la vista Técnica (con el permiso manual-tecnico).`
          },
          {
            titulo: "Buscar y agrupar por proveedor",
            texto: `La lista aparece agrupada por proveedor. Tocá el nombre de un proveedor ` +
                   `para desplegar sus insumos. Arriba podés buscar por código o descripción, ` +
                   `elegir un proveedor, una familia, solo pesos o solo dólares, y ver solo ` +
                   `los que no tienen precio o no tienen proveedor.`
          },
          {
            titulo: "Confirmar la cotización del dólar",
            texto: `"💲 Cotización del dólar": el modal busca solo el dólar oficial vendedor ` +
                   `y lo propone. Corregilo si hace falta, tocá "Simular recálculo" para ver ` +
                   `cómo quedan los insumos en dólares y después "Confirmar y recalcular". Si ` +
                   `la cotización no es de hoy, aparece un aviso para actualizarla.`
          },
          {
            titulo: "Después de cambiar la cotización o los precios: seguir en Producto",
            texto: `Cambiar acá el dólar o los precios <b>no cambia solo</b> el costo de los productos ni la lista de ` +
                   `precios que usa Análisis de Costo. Hay que seguir en Producto con el "📋 Procedimiento completo: ` +
                   `actualizar costos y precios de lista" (recalcular, cargar la lista de Cubas y de Herrajes y publicar ` +
                   `el hierro). En Producto, arriba, se ve con qué dólar está calculando.`
          },
          {
            titulo: "Aumento de lista de un proveedor",
            texto: `En la fila del proveedor tocá "Cambio al proveedor…", elegí "Aumento o ` +
                   `rebaja de lista", escribí el porcentaje (3 para +3%, -5 para una rebaja) y ` +
                   `tocá "Simular". Revisá la tabla (antes, después y variación) y tocá ` +
                   `"Aplicar cambios".`
          },
          {
            titulo: "Cambios a una selección",
            texto: `Tildá los insumos (o el ☐ de un proveedor para tomarlos todos) y tocá ` +
                   `"Cambio en bloque…" en la barra de abajo. Además del porcentaje, podés ` +
                   `pasarlos a dólares, a pesos o asignarles un proveedor. Siempre se simula ` +
                   `antes de aplicar.`
          },
          {
            titulo: "Editar un insumo",
            texto: `Tocá ✎ (o el precio) en la fila del insumo: elegí la moneda, escribí el ` +
                   `precio y el proveedor. Si es en dólares, el modal muestra al lado cuánto ` +
                   `da en pesos con la cotización vigente. Abajo se ve su historial de precios.`
          },
          {
            titulo: "Ver en qué productos se usa un insumo",
            texto: `En la ficha del insumo (✎), abajo de todo, tocá <b>📍 Ver en qué códigos y modelos se ` +
                   `usa</b>. Aparece en cuántos códigos está cargado y la lista de modelos que lo usan, ` +
                   `ordenada por incidencia (cuánto pesa en el costo del modelo), con la cantidad por unidad, ` +
                   `el importe a precio de hoy y por qué subconjuntos llega. Hay un filtro para buscar un ` +
                   `modelo. Para cambiarlo por otro insumo: modal de Producto › "Dónde se usa / reemplazos".`
          },
          {
            titulo: "Cotizaciones usadas",
            texto: `La pestaña "Cotizaciones usadas" muestra cada cotización confirmada: ` +
                   `fecha, usuario, valor, fuente y cuántos insumos se recalcularon.`
          }
        ]
      }
    },
    {
      id: "producto",
      categoria: "Ejecución en Planta",
      nombre: "Producto — árbol técnico, planos y costos",
      estado: "activo",
      resumen: "Cada producto con su árbol completo (subconjuntos, piezas, materiales y tareas), los planos PDF de cualquier parte con su vigencia desde/hasta, y en una segunda pestaña, con permiso de costos, el costo calculado, el recálculo de todos los productos y los informes.",
      tecnico: {
        intro: `Mismo proyecto atado a "consumos" que Pañol, Depósito y Precios: archivos ` +
               `<code>Panol_Producto.gs</code> + <code>ProductoModal.html</code> (se arma desde ` +
               `<code>producto_src.html</code> con el CSS del Pañol; el HTML en el proyecto se ` +
               `llama exactamente <code>ProductoModal</code>). Se abre desde el botón ` +
               `<b>"Producto"</b> del Tablero (Ejecución en Planta, entre Tablero de Producción ` +
               `y Pañol), que arma <code>/exec?v=producto&amp;token=…</code>; ` +
               `<code>panolDoGet</code> lo deriva a <code>productoDoGet</code>. Datos: planilla ` +
               `<b>Código</b> (Hoja1: Codigo Amper, Codigo AyE, Codigo EPEC, Descripción, Costo ` +
               `Villa Maria, Costo Anterior y 14 pares CodigoInsumoN / CantidadN) + ` +
               `<b>InsumosCod</b> (descripción, unidad y precio en pesos) + ` +
               `<b>TIEMPOS_DE_CUBAS_consolidado › Consolidado</b> (Código (Modelo+Tarea), ` +
               `Tiempo Estándar, Descripción Tarea). Las tres se leen enteras una vez y quedan ` +
               `en caché 6 horas (<code>prd_idx_v2</code>); el recálculo y cada cambio de ` +
               `cantidad la vacían.`,
        bloques: [
          {
            titulo: "Hierro por modelo para Análisis de Costo (Panol_Hierro.gs)",
            texto: `Desde el 25/10, en Recalcular costos e informes › <b>Hierro por modelo → Análisis de Costo ` +
                   `(Cuadro 6)</b>. Para cada modelo de cuba (1000000-2000000) se recorre su árbol completo y se ` +
                   `suman los insumos <b>1000 a 1999</b> (cantidad acumulada × precio de InsumosCod; si uno de ` +
                   `esos insumos tuviera árbol propio se toma su costo armado). Estados: OK, SIN PRECIO (algún ` +
                   `insumo de hierro con precio 0), ARBOL INCOMPLETO (subconjuntos sin componentes o cantidades ` +
                   `en 0), SIN ARBOL. Con la copia del 25/10: 228 modelos, 159 completos, 13 con insumo sin ` +
                   `precio (1060, 1710, 1230/1231), 48 con árbol incompleto y 8 sin árbol. ` +
                   `<code>productoHierroModelos</code> (vista previa), <code>productoHierroDetalle(cod)</code>, ` +
                   `<code>productoHierroPublicar</code> (costos nivel edición) escribe en la planilla Lista de ` +
                   `Precios cubas las hojas <b>Costo_Hierro_Modelos</b> (CODIGO, DESCRIPCION, COSTO HIERRO, KG ` +
                   `HIERRO, INSUMOS, ESTADO, DETALLE ESTADO, ACTUALIZADO, USUARIO, COSTO 10 + 22) y ` +
                   `<b>Costo_Hierro_Detalle</b> (insumo por insumo). "COSTO 10 + 22" es Materia Prima + Plegados ` +
                   `como referencia: no incluye los insumos 1000-1999 de Elementos Complementarios 20/21 (chapa ` +
                   `rolada 1504, plegada N°16 1404, caños, ángulos, planchuelas); en 1002513 da $153.556 contra ` +
                   `$177.510 del árbol completo. Publicación nocturna opcional (4 h, ` +
                   `<code>productoHierroProgramarNocturno</code>). Análisis de Costo cruza esta tabla con las ` +
                   `cubas despachadas de cada mes para el componente Hierro Utilizado (precio al publicar; al ` +
                   `guardar el mes queda fijo; los modelos faltantes se avisan y el mes suma lo que hay).`
          },
          {
            titulo: "Permisos: dos pestañas, dos accesos y dos niveles",
            texto: `Para entrar alcanza con <code>producto</code>, <code>costos</code> o ` +
                   `<code>admin</code> (el botón del Tablero se muestra con <code>producto</code>). ` +
                   `La pestaña <b>Técnico</b> no tiene precios: el servidor directamente no los ` +
                   `envía. Las pestañas <b>Costos</b> y <b>Recalcular costos e informes</b> ` +
                   `aparecen solo con el permiso <code>costos</code> (el mismo de Análisis de ` +
                   `Costo de Producción) o <code>admin</code>. Además cuenta la columna ` +
                   `<b>Nivel</b> de Control_de_Accesos › Accesos (<code>lectura</code> o ` +
                   `<code>edicion</code>; vacío = lectura), que se lee con ` +
                   `<code>AuthLib.obtenerNivel</code>. <code>prdAcceso_</code> vuelve a controlar ` +
                   `todo del lado del servidor en cada función. Arriba a la derecha se ve el ` +
                   `nivel del usuario en cada módulo.`,
            tabla: [
              ["producto · lectura", "Ver", "Árbol, materiales, mano de obra, planos y ficha técnica"],
              ["producto · edicion", "Modificar", "Además cambia cantidades del árbol y sube / anula planos"],
              ["costos · lectura", "Ver costos", "Pestañas Costos y Recalcular: simular e informes, sin aplicar"],
              ["costos · edicion", "Aplicar", "Además aplica el recálculo (escribe Código e InsumosCod) y cambia el % de Gastos Generales"],
              ["admin", "Todo", "Habilita todo en los dos módulos"]
            ]
          },
          {
            titulo: "Cómo se arma el árbol",
            texto: `Cada código de Código es un producto cuyos componentes son los pares ` +
                   `CodigoInsumoN / CantidadN; si un componente también está en Código, es un ` +
                   `subconjunto y se abre a su vez (las cubas llegan a 4 niveles). La cantidad ` +
                   `total de cada parte = producto de las cantidades del camino (ej. 2 patas × ` +
                   `5,95 kg de chapa = 11,9 kg). Se marcan: <b>cantidad 0 o vacía</b> (no suma), ` +
                   `códigos que <b>no existen</b> en Código ni en InsumosCod y códigos que se ` +
                   `<b>contienen a sí mismos</b>. "Se usa en" lista los productos que llevan ese ` +
                   `código. Tope de 4.000 renglones por árbol.`,
            tabla: [
              ["7-8 dígitos", "Modelo", "Producto terminado (ej. 1002513 Cuba 25 kVA 13 kV)"],
              ["9 dígitos", "Subconjunto", "Partes del modelo (Materia Prima, Plegados, Mano de Obra, Trabajos de Terceros…) y piezas (tapa, fondo, patas)"],
              ["4 dígitos", "Pieza / insumo", "Insumo comprado o pieza fabricada (si está en Código tiene su propio árbol)"],
              ["11 dígitos", "Tarea", "Modelo + código de tarea: minutos desde Consolidado; la cabecera (x100) suma sus subtareas"],
              ["5000", "Minuto", "Mano de Obra por Minuto: su precio en InsumosCod es el valor del minuto"]
            ]
          },
          {
            titulo: "Tareas de mano de obra: minutos desde Consolidado",
            texto: `Cada tarea es un código <b>modelo + tarea</b> (11 dígitos) que cuelga del ` +
                   `subconjunto 50 (Mano de Obra). Sus minutos salen de la planilla ` +
                   `<b>TIEMPOS_DE_CUBAS_consolidado › Consolidado</b>: se busca el código en ` +
                   `"Código (Modelo+Tarea)" y se toma el <b>Tiempo Estándar</b> (y la ` +
                   `descripción de "Descripción Tarea"). Las tareas <b>cabecera</b> (x100, ej. ` +
                   `10100135100 Preparación de materiales) suman los minutos de sus subtareas; ` +
                   `el 1 que tienen en Consolidado no se usa. Costo de la tarea = minutos × ` +
                   `precio del 5000. Ej. 1010013: 5140 Soldado de Fondo 30 min, 5230 Puesta en ` +
                   `Escuadra 50, 5901 163; la cabecera 5500 Armado de Tapa suma 311 min y el ` +
                   `modelo 997 min. Avisos en el árbol: <b>sin medir</b> = la subtarea tiene 1 ` +
                   `minuto en Consolidado (hay que tomar el tiempo real y cargarlo ahí); ` +
                   `<b>sin dato en Consolidado</b> = no tiene número en Consolidado y se usa la ` +
                   `cantidad del 5000 de su renglón en Código; <b>sin minutos</b> = no tiene ` +
                   `minutos en ningún lado y se usa su precio de InsumosCod. Pasando el mouse ` +
                   `por los minutos se ve de dónde salen y si Código tiene otro valor. Una ` +
                   `subtarea que está en Consolidado pero no cuelga de ninguna cabecera en ` +
                   `Código (ej. 10100135902) no entra en el árbol.`
          },
          {
            titulo: "Edición de cantidades del árbol",
            texto: `Con nivel <code>edicion</code> en <code>producto</code>, en la pestaña ` +
                   `Técnico las cantidades editables aparecen con ✎: los componentes de los ` +
                   `subconjuntos del modelo terminados en <b>10</b> (Materia Prima), <b>20 / ` +
                   `21</b> (Elementos Complementarios), <b>22</b> (Plegados) y <b>60</b> ` +
                   `(Trabajos de Terceros), y los de sus piezas (01 a 09). El <b>50</b> (Mano de ` +
                   `Obra) y las tareas no se editan: sus minutos vienen de Consolidado. ` +
                   `<code>productoEditarCantidad</code> trabaja con lock, vuelve a leer Código, ` +
                   `controla que en esa posición siga el mismo componente (si la planilla ` +
                   `cambió, pide volver a abrir el producto), escribe la celda CantidadN del ` +
                   `renglón del conjunto, deja una fila en la hoja <code>Historial_Arbol</code> ` +
                   `de la planilla Código y vacía la caché. El costo registrado no cambia hasta ` +
                   `el próximo recálculo. Desde el 29/10 las cantidades con ✎ son las de <b>cualquier nivel</b> ` +
                   `(modelo, subconjuntos, piezas, herrajes…) salvo dentro de la Mano de Obra (50) y de las ` +
                   `tareas. Para agregar o quitar componentes y crear códigos nuevos: ver "Editor del árbol y ` +
                   `códigos nuevos".`,
            tabla: [
              ["Historial_Arbol", "FECHA / HORA / USUARIO", "Quién hizo el cambio"],
              ["Historial_Arbol", "PRODUCTO / SUBCONJUNTO / DESCRIPCION", "Renglón de Código que se modificó"],
              ["Historial_Arbol", "COMPONENTE / DESCRIPCION COMPONENTE", "Componente cuya cantidad cambió (5000 = minutos copiados desde Consolidado en un recálculo)"],
              ["Historial_Arbol", "CANTIDAD ANTERIOR / CANTIDAD NUEVA", "Valor antes y después"]
            ]
          },
          {
            titulo: "Planos con vigencia desde / hasta",
            texto: `<code>productoSubirPlano</code> guarda el PDF o la imagen (hasta 20 MB) en la ` +
                   `carpeta de Drive <b>Planos Producto</b> (se crea sola; su id queda en ` +
                   `ScriptProperties <code>prd_carpeta_planos</code>) y registra una fila en la ` +
                   `hoja <code>Planos_Producto</code> de la planilla Código. Se puede adjuntar a ` +
                   `cualquier parte del árbol. Si esa parte ya tiene una revisión <b>vigente</b> ` +
                   `del mismo plano (mismo nombre, sin importar mayúsculas), queda ` +
                   `REEMPLAZADA con "vigente hasta" = el día anterior a la nueva; la nueva no ` +
                   `puede empezar antes que la vigente. Con la fecha "Planos vigentes al" se ` +
                   `ven los planos que regían cuando se fabricó una unidad o para una ` +
                   `reparación. "Anular" (con motivo) es para cargas por error: si la anulada ` +
                   `había reemplazado a otra, la anterior vuelve a quedar vigente. "Descargar" ` +
                   `trae el archivo por el script (no hace falta permiso en Drive); "Abrir en ` +
                   `Drive" necesita que la carpeta esté compartida con esa persona. ` +
                   `El visor del modal dibuja los PDF con pdf.js (cdnjs, versión 2.16.105) a partir del archivo que trae <code>productoDescargarPlano</code>; las imágenes se muestran directo. <b>Primera vez:</b> el proyecto necesita el permiso de Google Drive. Si ` +
                   `appsscript.json tiene "oauthScopes" explícitos, agregar ` +
                   `<code>https://www.googleapis.com/auth/drive</code>; después ejecutar ` +
                   `<code>productoPrepararPlanos</code> desde el editor (pide autorizar, crea la ` +
                   `carpeta y prueba escribir) y publicar una versión nueva. Sin eso, "Subir" ` +
                   `muestra "Falta autorizar Google Drive para guardar planos".`,
            tabla: [
              ["Planos_Producto", "ID / CODIGO / DESCRIPCION", "Identificador PL-…, parte del árbol y su descripción"],
              ["Planos_Producto", "PLANO / REVISION", "Nombre o número del plano y revisión"],
              ["Planos_Producto", "VIGENTE DESDE / HASTA", "Vigencia (hasta vacío = vigente en adelante)"],
              ["Planos_Producto", "ARCHIVO / FILE ID / URL", "Archivo en la carpeta Planos Producto"],
              ["Planos_Producto", "SUBIDO POR / FECHA SUBIDA / OBSERVACION / ESTADO", "Quién y cuándo; ESTADO = VIGENTE, REEMPLAZADO o ANULADO"]
            ]
          },
          {
            titulo: "Costo de un producto",
            texto: `<code>prdCalculador_</code>: costo = Σ cantidad × costo del componente; los ` +
                   `componentes que están en Código se calculan por su árbol, los insumos toman ` +
                   `InsumosCod › Precio (siempre en pesos; los insumos en dólares ya vienen ` +
                   `convertidos por el modal de Precios), las tareas sus minutos × valor del ` +
                   `minuto (minutos de Consolidado; la cabecera suma sus subtareas) y el 5000 el valor del minuto. La pestaña Costos muestra el ` +
                   `costo calculado hoy contra el registrado (Costo Villa Maria) y el anterior, ` +
                   `el desglose materiales / mano de obra, el árbol con costo unitario y ` +
                   `subtotal, los insumos sin precio (cuentan $ 0) y el historial de ` +
                   `recálculos.`
          },
          {
            titulo: "Incidencias: proveedores, Mano de Obra y materiales",
            texto: `<code>productoIncidencias</code> (permiso <code>costos</code>) reparte el ` +
                   `<b>costo calculado hoy</b> de un producto recorriendo su árbol hasta los ` +
                   `insumos: cada insumo se agrupa por su <b>Proveedor</b> de InsumosCod. Se ` +
                   `eligen uno o varios proveedores de la lista (ej. Plegado Centro SRL, Caños ` +
                   `Córdoba) y para cada uno se informa Kg, importe e incidencia %; después la ` +
                   `<b>Mano de Obra</b> (minutos, importe e incidencia) y el resto de los ` +
                   `materiales. Proveedores + Mano de Obra + resto = costo calculado. ` +
                   `<b>Kg</b> = suma de los insumos cuya unidad en InsumosCod es Kg (Kg, kg, ` +
                   `Kg.); los que van en unidad, metro, etc. se muestran con su unidad. ` +
                   `También muestra la incidencia de cada subconjunto del producto (Materia ` +
                   `Prima, Plegados, Mano de Obra…), el detalle de insumos de cada proveedor ` +
                   `elegido y los 12 insumos de mayor incidencia. Ej. 1002513: Plegado Centro ` +
                   `SRL 58,7 kg = 35,6 %, Mano de Obra 999 min = 55,1 %. Los proveedores ` +
                   `elegidos se recuerdan en ese navegador y se usan también en la hoja de ` +
                   `costos PDF y en la lista de modelos (hasta 4 columnas, Kg e incidencia por ` +
                   `proveedor + minutos e incidencia de Mano de Obra). Un insumo sin proveedor ` +
                   `cargado cae en "resto de materiales".`
          },
          {
            titulo: "Tareas nuevas: carga automática (Panol_Tareas.gs)",
            texto: `Fuente: <b>TIEMPOS_DE_CUBAS_consolidado › TAREAS</b> (columna A desde la fila ` +
                   `3). <code>tareasRevisar</code> compara y <code>tareasSincronizar</code> ` +
                   `(producto nivel <code>edicion</code>, con lock) completa en cadena: ` +
                   `<b>1 ·</b> hojas de familia D, DI, ST, MONOPOSTE-RURAL, ACC-HERRAJES, D Al, DI ` +
                   `Al y MONOPOSTE-RURAL Al (fila 1 = modelos; columna A = tareas): inserta el ` +
                   `renglón en orden de código con 1 (sin medir) en todos los modelos; las ` +
                   `fórmulas que apuntan a la grilla se corren solas. <b>2 ·</b> Consolidado: un ` +
                   `renglón por modelo + tarea al final, con las mismas fórmulas (Código = ` +
                   `Modelo&amp;Tarea, Tiempo Estándar = celda de la hoja de familia, Descripción ` +
                   `por TAREAS); si TAREAS pasa la fila que mira la fórmula de descripción ` +
                   `($A$3:$A$56), se amplía en toda la columna. <b>3 ·</b> Código: renglón ` +
                   `modelo+tarea con 5000 × minutos y Costo Villa María = minutos × minuto, ` +
                   `enganchado en el primer par libre de su cabecera x100 (si es cabecera, en el ` +
                   `subconjunto 50). <b>4 ·</b> InsumosCod: renglón con unidad, precio y stock 0. ` +
                   `Solo modelos con Mano de Obra (modelo+50) en Código; 9090101, 9090201 y ` +
                   `9090301 quedan solo en tiempos. También completa lo que ya faltaba (ej. 5902 ` +
                   `en 192 modelos y 5905 en todos menos ST). Avisa sin tocar: cabeceras con los ` +
                   `14 lugares ocupados y Manos de Obra con tareas de otro modelo (ej. 155000150 ` +
                   `con las de 1550003). Cada aplicación queda en Código › ` +
                   `<code>Sincronizacion_Tareas</code>. La corrida nocturna ` +
                   `(<code>tareasSincronizarNoche</code>, 3 h) se activa desde el modal ` +
                   `(<code>tareasProgramarNocturno</code>). No agrega el código nuevo en ` +
                   `Matriz_Comparativa ni en las listas viejas que están debajo de cada grilla.`,
            tabla: [
              ["Sincronizacion_Tareas", "FECHA / HORA / USUARIO / ORIGEN", "Quién o qué la corrió: MODAL o NOCHE (AUTOMATICO)"],
              ["Sincronizacion_Tareas", "HOJAS DE FAMILIA / CONSOLIDADO / CODIGO / ENGANCHES / INSUMOSCOD", "Renglones agregados en cada nivel"],
              ["Sincronizacion_Tareas", "AVISOS / DETALLE", "Lo que no se pudo hacer y el detalle por tarea"]
            ]
          },
          {
            titulo: "Con qué dólar están los precios (versión 2026-12-03 b)",
            texto: `Producto calcula con los precios en pesos de InsumosCod, que guarda en su índice (caché de 6 h). Arriba, al lado del usuario, se ve ` +
                   `<b>"Precios de insumos al dd/mm hh:mm · US$ 1 = $ …"</b>: la hora en que se leyeron y la cotización guardada en Precios de Insumos en ese momento. ` +
                   `Si después se cambió la cotización aparece en amarillo "la cotización vigente es …". <b>↻ Releer precios</b> (<code>productoReleerPrecios</code>) vuelve a leer ` +
                   `InsumosCod, Código y Consolidado. Desde esta versión, aplicar un cambio en Precios de Insumos (cotización, % por proveedor, etc.), una compra o ficha con precio ` +
                   `nuevo en el Depósito, o editar InsumosCod a mano borran el índice (<code>pnlInsumosCambiaron_</code>), así el próximo recálculo ya usa los precios nuevos. ` +
                   `Antes Producto podía seguir hasta 6 h con los precios del dólar anterior: un recálculo simulado después de cambiar la cotización casi no mostraba variaciones. ` +
                   `Índice <code>prd_idx_v4</code> (guarda <code>dolar</code> y <code>preciosAl</code>).`
          },
          {
            titulo: "Gastos Generales: porcentaje y precio final",
            texto: `<b>Un porcentaje por grupo de productos</b>, según el código (desde el 19/10; ` +
                   `antes había uno solo). Grupos en <code>PNL_PROD.GG_GRUPOS</code>, extremos incluidos: ` +
                   `<b>Cubas</b> = códigos 1000000 a 2000000; <b>Herrajes</b> = códigos 2010000 a 2999999 (ampliado el 19/10 para incluir los 25xxxxx). ` +
                   `Los códigos que no caen en ningún rango (2000001 a 2009999 y desde 3000000: por ejemplo las ` +
                   `cubas de pozo 34xxxxx, los conectores 40xxxxx y todos los de 8 dígitos, como las jabalinas ` +
                   `25010001 o las contratuercas 99010001) <b>no llevan Gastos Generales</b> ` +
                   `(precio final = costo) y se muestran como "sin GG". ` +
                   `<b>Precio final = costo × (1 + % del grupo ÷ 100)</b>. Se muestra arriba de la pestaña ` +
                   `Costos (una tarjeta por grupo con el porcentaje vigente, desde cuándo, quién, por qué ` +
                   `y si hay uno programado), en dos indicadores ` +
                   `del producto (precio final sobre el costo registrado y sobre el calculado ` +
                   `hoy, con el nombre del grupo), en la hoja de costos PDF y en la lista de modelos ` +
                   `(columna GG con el % de cada modelo y "Precio final (+GG)" = registrado + %). ` +
                   `<b>No se escribe en Código</b>. Lo cambia quien tiene ` +
                   `<code>costos</code> con nivel <code>edicion</code> ` +
                   `(<code>productoGuardarGastosGenerales</code>: porcentaje entre 0 y 500, motivo ` +
                   `obligatorio, fecha "vigente desde"); con nivel lectura se ve el vigente y el ` +
                   `historial. Cada cambio es una fila en la hoja <code>Gastos_Generales</code> de ` +
                   `la planilla Código con la columna <b>GRUPO</b> (CUBAS o HERRAJES; se agrega sola a la ` +
                   `hoja existente y las filas cargadas antes, sin grupo, cuentan como Cubas). En cada ` +
                   `grupo rige el de "vigente desde" más reciente que no sea futuro ` +
                   `(si hay dos el mismo día, el último cargado). Con una fecha futura queda ` +
                   `<b>programado</b> y se avisa. Mientras un grupo no tenga ninguno cargado, se calcula ` +
                   `con 0 %. Para cambiar o agregar un rango se modifica <code>GG_GRUPOS</code> en <code>Panol_Producto.gs</code>.`,
            tabla: [
              ["Gastos_Generales", "FECHA / HORA / USUARIO", "Quién cargó el cambio y cuándo"],
              ["Gastos_Generales", "PORCENTAJE ANTERIOR / PORCENTAJE NUEVO", "El que regía en esa fecha y el nuevo"],
              ["Gastos_Generales", "VIGENTE DESDE", "Desde qué día rige (puede ser futuro: programado)"],
              ["Gastos_Generales", "MOTIVO", "Por qué se cambió"],
              ["Gastos_Generales", "GRUPO", "CUBAS o HERRAJES (vacío en las filas viejas = CUBAS)"]
            ]
          },
          {
            titulo: "Valor del minuto desde RRHH",
            texto: `<code>prdValorMinutoRrhh_</code> lee RRHH › <code>Valores_Categoria</code> y ` +
                   `toma el valor hora vigente hoy (fecha de vigencia más reciente que no sea ` +
                   `futura) de <b>OFICIAL MULTIPLE SUPERIOR (CNC)</b>; valor del minuto = valor ` +
                   `hora × 1,5 × 1,5 ÷ 60 (ej. $ 7.428,88 desde 01/10/2026 → $ 278,58). En el ` +
                   `recálculo se elige mantener el actual (código 5000), usar el de RRHH u otro ` +
                   `valor.`
          },
          {
            titulo: "Recálculo de todos los productos: simulación, límite y aplicación",
            texto: `<code>productoSimularRecalculo</code> recalcula los 13.682 productos sin ` +
                   `escribir. Con un <b>límite de variación</b> (30 % por defecto), lo que ` +
                   `cambiaría más que eso o no tenía costo queda <b>a revisar</b>: conserva su ` +
                   `costo registrado y sus conjuntos se calculan con ese valor (se repite ` +
                   `hasta que no aparezcan nuevos). Las <b>subtareas nunca quedan a revisar</b>: ` +
                   `sus minutos son los medidos en Consolidado; las cabeceras sí (por ej. si ` +
                   `todavía tienen subtareas sin medir), y las cabeceras a revisar conservan sus ` +
                   `minutos registrados y siguen al valor del minuto. Aplicar requiere nivel ` +
                   `<code>edicion</code> en <code>costos</code>. <code>productoAplicarRecalculo</code> vuelve a ` +
                   `calcular con lock y escribe: Código › <b>Costo Villa Maria</b> (el valor ` +
                   `que tenía pasa a <b>Costo Anterior</b>), InsumosCod › Precio de los códigos ` +
                   `fabricados que también están en Código (subconjuntos, piezas, tareas), y el ` +
                   `5000 si cambió el minuto (con ` +
                   `fila en Historial_Precios, origen "VALOR MINUTO (RRHH)"). También copia ` +
                   `los minutos de Consolidado a la cantidad del 5000 de cada subtarea en ` +
                   `Código, para que la planilla quede igual (cada uno con fila en ` +
                   `Historial_Arbol); la simulación muestra cuántas son. Cada producto ` +
                   `que cambia queda en la hoja <code>Historial_Costos</code> de Código. Las ` +
                   `celdas con fórmula no se tocan. Las piezas de 4 dígitos que tienen árbol ` +
                   `toman su precio del árbol: si se les cambia el precio a mano en el modal de ` +
                   `Precios, el próximo recálculo lo vuelve a calcular.`,
            tabla: [
              ["Historial_Costos", "FECHA / HORA / USUARIO", "Quién aplicó el recálculo"],
              ["Historial_Costos", "CODIGO / DESCRIPCION", "Producto"],
              ["Historial_Costos", "COSTO ANTERIOR / COSTO NUEVO / VARIACION %", "Costo Villa Maria antes y después"],
              ["Historial_Costos", "VALOR MINUTO / ORIGEN", "Minuto usado; origen RECALCULO PRODUCTO"]
            ]
          },
          {
            titulo: "Informes PDF",
            texto: `Se generan con HTML convertido a PDF (<code>Utilities.newBlob(html, ` +
                   `'text/html').getAs('application/pdf')</code>) y se descargan en el navegador. ` +
                   `<b>Ficha técnica</b> (<code>productoPdfFicha</code>, sin precios): árbol, ` +
                   `materiales totales, mano de obra y planos vigentes a la fecha elegida. ` +
                   `<b>Hoja de costos</b> (<code>productoPdfCostos</code>, permiso costos): ` +
                   `costo calculado, registrado, diferencia, desglose, Gastos Generales con ` +
                   `el precio final, incidencias (proveedores elegidos, Mano de Obra, ` +
                   `subconjuntos e insumos de mayor incidencia) y árbol de costos. ` +
                   `<b>Lista de costos de modelos</b> (<code>productoPdfLista</code>): anterior, ` +
                   `registrado, variación, calculado hoy, diferencia (resaltada desde 5 %) y ` +
                   `% de Gastos Generales del grupo de cada modelo y precio final; con proveedores elegidos, además Kg e ` +
                   `incidencia de cada uno y minutos e incidencia de Mano de Obra. Desde el 19/10 sale ` +
                   `en <b>hoja horizontal</b> (A4 apaisada, <code>prdHtmlPdf_(…, true)</code>), porque en ` +
                   `vertical las columnas de incidencia quedaban cortadas a la derecha. Recibe los ` +
                   `<b>códigos elegidos</b> en el modal (<code>{codigos, titulo}</code>) o un texto ` +
                   `(<code>prdElegirModelos_</code>): un <b>número</b> es prefijo de código (10 → solo los ` +
                   `10xxxxx; antes también traía los que decían "100kVA" o "1000kVA" en la descripción) y, ` +
                   `si no es prefijo de ningún modelo, es la <b>potencia en kVA</b> leída de la descripción ` +
                   `(<code>prdPotencia_</code>: 315 → 1031513, 1231533, 1431513, 1531533, 1831513, 1931533…; ` +
                   `no toma el 1531503 de 3150 kVA); un texto busca en la descripción.`
          },
          {
            titulo: "Lista de precios de Cubas o Herrajes (PDF y Excel)",
            texto: `<code>productoListaPrecios({grupo, formato: 'pdf' | 'xlsx' | 'datos', conCosto, codigos, titulo, filtro})</code> (permiso costos, ` +
                   `lectura alcanza). Toma los <b>modelos</b> (códigos de 7 u 8 dígitos) del rango del grupo ` +
                   `elegido (Cubas 1000000-2000000, Herrajes 2010000-2999999), ordenados por código, y calcula ` +
                   `<b>precio final = Código › Costo Villa María (registrado) × (1 + % de Gastos Generales ` +
                   `vigente del grupo)</b>. Columnas: código, código EPEC, código AyE, descripción y precio final; ` +
                   `con "Mostrar también el costo" se agregan el costo y el % de GG (para uso interno). Los ` +
                   `modelos sin costo registrado no figuran y se informa cuántos y cuáles son (solo los de la ` +
                   `selección). Los modelos llegan elegidos desde el modal (<code>codigos</code>, mismo selector ` +
                   `que la lista de costos: tipo, potencia, tensión, texto y casillas) o con un texto ` +
                   `(<code>prdElegirModelos_</code>). <b>datos</b> (desde el 19/10 f): devuelve los renglones para ` +
                   `verlos en pantalla, sin generar archivo. <b>PDF</b>: igual que los demás informes. <b>Excel</b> ` +
                   `(<code>prdListaXlsx_</code>): crea una planilla temporal de Google en Drive, carga los datos ` +
                   `con formato de moneda y %, la exporta a .xlsx (<code>UrlFetchApp</code> a ` +
                   `<code>/export?format=xlsx</code> con el token del script) y la manda a la papelera. ` +
                   `El nombre del archivo es Lista_precios_Cubas_(filtros)_aaaammdd_hhmm (o Herrajes).`
          },
          {
            titulo: "Carga en la planilla \"Lista de Precios cubas 2025-12\"",
            texto: `Planilla histórica de precios de cubas (ID ` +
                   `<code>1opKBTEO2Q09nsFNW21B4QrLpZnUXiNneyRRQ1iriXps</code>, hoja <b>Hoja2</b>, configurada ` +
                   `en <code>PNL_PROD.LISTA_CUBAS</code>): código Amper en A, código EPEC en B, AyE en C, ` +
                   `descripción en D y, desde E, un par de columnas por cada actualización: el precio (fecha en ` +
                   `la fila 1, encabezado en la 2: "Costo V MxGG" = costo Villa María con Gastos Generales) y el % ` +
                   `contra el precio anterior (fórmula <code>=((nuevo/anterior)-1)*100</code>). Los modelos ` +
                   `empiezan en la fila 3. <b>Control</b> (<code>productoListaCubasControl</code>, no escribe): ` +
                   `busca la última columna de precios (la última usada; si es la de %, la anterior), propone la ` +
                   `nueva (dos a la derecha: hoy AX → AZ con el % en BA) y cruza los códigos con Código: los ` +
                   `modelos de Cubas con costo que <b>faltan</b> en la planilla, los de la planilla <b>sin precio ` +
                   `nuevo</b> ("sin costo en Código", "no existe en Código" o "fuera del rango de Cubas"), los ` +
                   `<b>repetidos</b>, las filas que no son modelos (ej. la nota RN7640 de la fila 234) y la ` +
                   `variación de cada uno contra el precio anterior. <b>Carga</b> ` +
                   `(<code>productoListaCubasAplicar({fecha, agregarFaltantes})</code>, costos nivel edición, ` +
                   `con confirmación): escribe la fecha en la fila 1, "Costo V MxGG" y "%" en la fila 2, el precio ` +
                   `final de cada código y la fórmula de % solo donde hay precio anterior; los códigos sin costo ` +
                   `quedan vacíos. Si se tilda, los modelos que faltaban se agregan debajo del último modelo (se ` +
                   `insertan filas para no pisar las notas de abajo) con sus códigos y descripción. No deja cargar ` +
                   `dos veces la misma fecha. La celda del encabezado queda con una nota: quién cargó, cuándo y con ` +
                   `qué % de Gastos Generales. Las demás hojas de esa planilla (Gastos_Mensuales, ` +
                   `Costo_Hora_Mensual, Modelos_Sin_Precio_Referencia) no se tocan.<br><br>` +
                   `<b>27/10 — lista de Herrajes en su propia pestaña.</b> El historial de precios de herrajes ` +
                   `(archivo "Lista de Precios 2026-08-01": 529 códigos 2010001-4010011, 38 columnas con fecha de ` +
                   `01/04/2015 a 03/08/2026 más las viejas con nombre de mes) va en la pestaña <b>Herrajes</b> de la ` +
                   `misma planilla, con la misma estructura que Hoja2 (fecha en la fila 1, "Precio" / "%" en la 2, ` +
                   `código en A desde la fila 3; <code>PNL_PROD.LISTA_HERRAJES</code>). No va debajo de las cubas ` +
                   `porque cada lista se actualiza en fechas distintas: cada carga agrega su propia columna sin ` +
                   `tocar la otra. Se importa una sola vez con el archivo <b>Herrajes_para_importar.xlsx</b> ` +
                   `(Archivo › Importar › Subir › "Insertar hojas nuevas"; la hoja tiene que llamarse Herrajes). El ` +
                   `recuadro de la planilla tiene un selector <b>Lista: Cubas / Herrajes</b>; ` +
                   `<code>productoListaCubasControl({grupo})</code> y <code>productoListaCubasAplicar({grupo, ` +
                   `fecha, agregarFaltantes})</code> trabajan sobre la pestaña del grupo (sin grupo = Cubas). ` +
                   `Análisis del archivo: los 201 herrajes con precio en la última columna valen exactamente costo ` +
                   `de Código × 1,25 (25 % de Gastos Generales); 152 herrajes con costo en Código nunca tuvieron ` +
                   `precio en la lista; 5 códigos de Código no están en el archivo; los 40100xx (conectores) están ` +
                   `en la lista pero fuera del rango de Herrajes (sin GG).<br><br>` +
                   `<b>27/10 (b) — herrajes activos / inactivos.</b> Hay herrajes que ya no se fabrican y tienen ` +
                   `costos de proveedor muy viejos: para que no aparezcan precios que confundan, cada herraje tiene ` +
                   `un tilde <b>Activo</b>. Recuadro <b>Herrajes activos / inactivos</b> en Recalcular costos e ` +
                   `informes › "Ver herrajes": KPIs (en Código, activos, inactivos, % GG), filtro Todos / Activos / ` +
                   `Inactivos / Inactivos con costo, buscador por código, AyE o descripción, y por fila el tilde, ` +
                   `código, AyE, descripción, costo, precio calculado ("no se publica" si está inactivo) y último ` +
                   `precio de la lista con su fecha. Los cambios quedan marcados con ● hasta tocar "Guardar cambios ` +
                   `(n)" (costos nivel edición). Se guarda en la hoja <b>Herrajes_Activos</b> de la planilla Lista ` +
                   `de Precios cubas (CODIGO, ACTIVO SI/NO, USUARIO, FECHA), que se crea sola la primera vez: ` +
                   `activos = los que tienen precio en la última columna de la pestaña Herrajes (hoy 201), ` +
                   `inactivos = el resto (323, de los cuales 152 tienen costo); un código que no figura en la hoja ` +
                   `se toma activo. Un herraje <b>inactivo</b>: sigue en todas las listas de códigos (Técnico, ` +
                   `Código, Dónde se usa, la lista para vincular en Despachos); al cargar la pestaña Herrajes queda ` +
                   `"inactivo (no se le carga precio)" y su celda vacía; no figura en la lista de precios de ` +
                   `Herrajes (pantalla, PDF, Excel; la nota dice cuántos inactivos se omitieron) ni en ` +
                   `<b>Lista_Precios_Herrajes</b> (precio calculado para Despachos). Si se vuelve a fabricar, se ` +
                   `tilda y en la próxima actualización toma precio = costo × (1 + GG). Funciones: ` +
                   `<code>productoHerrajesActivos(token)</code> (costos lectura), ` +
                   `<code>productoHerrajesGuardarActivos([{codigo, activo}], token)</code>, ` +
                   `<code>hieActivos_</code> / <code>hieEsActivo_</code> (Panol_Hierro.gs), usadas por ` +
                   `<code>prdFilasLista_</code>.`
          },
          {
            titulo: "Dónde se usa y reemplazo de un componente",
            texto: `Pestaña "Dónde se usa / reemplazos" (desde el 20/10). <b>Búsqueda</b>: ` +
                   `<code>productoCodigosBusqueda</code> lista los insumos de InsumosCod y los productos de ` +
                   `Código (sin las tareas de 11 dígitos), con cuántos códigos los tienen cargados. ` +
                   `<b>Dónde se usa</b>: <code>productoDondeSeUsa(codigo)</code> → <code>prdDondeSeUsa_</code>: ` +
                   `con el mapa hijo → padres (<code>prdPadres_</code>, todos los pares CodigoInsumoN / ` +
                   `CantidadN de Código) devuelve los <b>directos</b> (códigos que lo tienen cargado, con la ` +
                   `cantidad y la posición del par) y, subiendo hasta los <b>modelos</b> (o hasta un código que ` +
                   `no está dentro de otro), la cantidad por unidad de modelo = producto de las cantidades del ` +
                   `camino, sumando todos los caminos; hasta 4 caminos distintos por modelo. Con permiso costos ` +
                   `agrega importe (cantidad × costo unitario calculado) e incidencia sobre el costo calculado ` +
                   `del modelo. Se corta a los 20.000 pasos (avisa). El "Se usa en" de la pestaña Técnico sigue ` +
                   `mostrando solo los directos y tiene el enlace "📍 ver en todos los modelos / reemplazar". ` +
                   `<b>Reemplazo</b>: <code>productoSimularReemplazo({actual, nuevo, factor, padres})</code> ` +
                   `(<code>prdPlanReemplazo_</code>): en cada código elegido cambia el par del actual por el ` +
                   `nuevo con cantidad = anterior × factor (si el nuevo ya estaba en ese código, la cantidad se ` +
                   `suma a la suya y el par del actual se borra); no permite el 5000 (minutos) ni un nuevo que ` +
                   `contenga al código donde se pone (ciclo). Calcula el costo de cada modelo afectado antes y ` +
                   `después con dos calculadores (árbol actual y árbol con el cambio). ` +
                   `<code>productoAplicarReemplazo</code> (producto nivel edición, motivo obligatorio, con ` +
                   `bloqueo): vuelve a armar el plan con Código recién leído, controla que cada celda siga ` +
                   `teniendo el código actual, escribe código y cantidad en la planilla Código y deja dos ` +
                   `renglones por código en <b>Historial_Arbol</b> ("REEMPLAZO → nuevo · motivo" y "REEMPLAZO ← ` +
                   `actual"). No cambia Costo Villa María: el costo nuevo se registra al recalcular.`
          },
          {
            titulo: "Editor del árbol y códigos nuevos (29/10)",
            texto: `Con nivel <code>edicion</code> en <code>producto</code> (archivo nuevo <b>Panol_Arbol.gs</b>). ` +
                   `<b>✎ Editar árbol</b> (Técnico, al lado de Subir plano): edita el código de la fila marcada en ` +
                   `el árbol o, sin fila marcada, el producto; el selector "Código a editar" lista el producto y ` +
                   `todos sus conjuntos (sin la Mano de Obra). Se cambia descripción, AyE y EPEC y la lista de ` +
                   `componentes: cada renglón es <b>código + cantidad</b> por unidad del conjunto; se agregan ` +
                   `(＋ Agregar renglón, buscador por código o descripción de Código e InsumosCod), se quitan ` +
                   `(✕), se reordenan (↑ ↓) y se cambian cantidades. Un componente puede ser un insumo, un código ` +
                   `con su propio árbol (subconjunto, pieza, herraje…) o un <b>código nuevo</b>: un número que no ` +
                   `existe, con su descripción, se crea vacío al guardar y después se le carga su árbol ` +
                   `eligiéndolo en el selector. Controles: motivo obligatorio; no deja repetidos, tareas de 11 ` +
                   `dígitos (van en la MO) ni ciclos (un código que ya contiene al que se edita); si otro usuario ` +
                   `cambió ese árbol mientras se editaba, pide volver a abrir; avisa cuando el código se usa en ` +
                   `varios lugares (el cambio vale para todos). Si un código necesita más de los pares que tiene ` +
                   `la planilla (hoy 14), se agregan columnas <b>CodigoInsumo15 / Cantidad15</b>… al final de la ` +
                   `hoja Código (todo el sistema las lee por encabezado); los pares que sobran quedan vacíos. ` +
                   `<b>＋ Código nuevo</b> (arriba, al lado del buscador): <b>Vacío</b> (código, descripción, AyE, ` +
                   `EPEC y opcionalmente "Colgarlo de" un padre con su cantidad; al crearlo se abre el editor) o ` +
                   `<b>con el código de un insumo</b> (desde 2026-11-25 b): un insumo de InsumosCod que se fabrica ` +
                   `—ej. 1713 juego de ruedas, común a varios modelos, al que se le hacen tareas y se le agregan ` +
                   `materiales— se crea en Código con el <b>mismo código</b> y la descripción de InsumosCod; sigue ` +
                   `siendo insumo (los modelos que lo usan no cambian). Mientras su árbol está vacío vale el precio ` +
                   `de InsumosCod; con árbol, su costo sale del árbol y el recálculo actualiza su Precio en ` +
                   `InsumosCod. Historial_Arbol: "CREADO (insumo de InsumosCod con árbol propio)". También se puede ` +
                   `usar como destino de una copia. ` +
                   `<b>Copiando el árbol de otro código</b> ("Revisar" muestra la lista de códigos a crear): los ` +
                   `códigos propios del base (base + 10/20/21/22/50/60, piezas 01-09 y tareas de 11 dígitos) se ` +
                   `crean con el número nuevo y el árbol de hoy; insumos, herrajes y piezas de otros códigos se ` +
                   `usan igual. Con "Copiar también la Mano de Obra" se crean el 50 y sus tareas (descripción sin ` +
                   `el modelo del final + " p/ <nuevo>") y los minutos de Consolidado del base quedan en el 5000 ` +
                   `de cada subtarea hasta que el modelo nuevo tenga los suyos en Consolidado (tienen prioridad). ` +
                   `El código nuevo tiene que tener los mismos dígitos que el base y ninguno de los códigos a ` +
                   `crear puede existir. Ej.: copiar 1002513 → 1002599 crea 67 códigos (52 tareas) y el costo da ` +
                   `igual que el base. Funciones: <code>productoArbolLeer</code>, <code>productoArbolGuardar({codigo, ` +
                   `desc, aye, epec, componentes, nuevos, antes, motivo})</code>, <code>productoArbolCrear({codigo, ` +
                   `desc, aye, epec, componentes, padre, cantidadPadre, motivo})</code>, <code>productoArbolCopiar({base, ` +
                   `nuevo, desc, conManoDeObra, simular, motivo})</code>. Todo queda en <b>Historial_Arbol</b> ` +
                   `(AGREGADO, QUITADO, cantidad anterior / nueva, DESCRIPCION, CREADO, CREADO copiando…). Los ` +
                   `códigos nuevos no tienen Costo Villa María hasta el próximo recálculo, y un modelo nuevo ` +
                   `todavía no está en TAREAS / Consolidado.<br><br>` +
                   `<b>2/11 — copiar a un código que ya existe y por subcódigos.</b> El botón pasó a ser <b>＋ Código ` +
                   `nuevo / copiar árbol</b> y en el editor hay <b>⧉ Completar / copiar desde otro código…</b> (abre la ` +
                   `copia con el destino = el código que se está editando). El destino puede ser nuevo o existir: ` +
                   `con un modelo a medias (ej. 1350033, que tiene solo los primeros pasos) se elige el base ` +
                   `(1450033) y con <b>Completar lo que falta</b> se crean los códigos que le faltan, se llenan los ` +
                   `que están vacíos y a los que ya tienen componentes se les agregan solo los renglones que faltan, ` +
                   `sin cambiar cantidades ni quitar nada; con <b>Reemplazar</b> cada código copiado queda igual al ` +
                   `base (pide confirmación). El destino conserva su descripción, AyE y EPEC. También se copia un ` +
                   `solo subconjunto: 145003322 → 135003322 (y lo que cuelga de él). Los códigos propios del base ` +
                   `(los que empiezan con su modelo) pasan al número del destino y, en los que se crean, la ` +
                   `descripción toma el modelo destino: se reemplaza lo que va después de "p/" o "p/ la" (lo que ` +
                   `más se repite en los códigos del base, ej. D2513) por lo del destino (lo que más se repite en ` +
                   `los suyos; si es un modelo nuevo, su EPEC o el código). "Revisar" muestra cada código con su ` +
                   `acción (Crear, Llenar, Agregar renglones +n, Reemplazar, Ya está igual) y la cantidad de ` +
                   `componentes antes → después. Queda en Historial_Arbol como CREADO / COMPLETADO / REEMPLAZADO ` +
                   `copiando… <code>productoArbolCopiar({base, destino, modo: 'completar' | 'reemplazar', ` +
                   `conManoDeObra, simular, motivo})</code>; base y destino con los mismos dígitos y de modelos ` +
                   `distintos.`
          },
          {
            titulo: "Límite del costo final de los modelos y Modelos a revisar (4/11)",
            texto: `El "Límite de variación" del recálculo actúa de abajo hacia arriba sobre cada producto con árbol ` +
                   `(piezas, subconjuntos, tareas cabecera): con un límite chico muchas cosas quedan "a revisar" y los ` +
                   `modelos se calculan con valores viejos (ej. 1010033 da −19,2 % con límite 100 y −2,9 % aplicando ` +
                   `todo). Por eso hay un segundo límite, <b>Límite del costo final de cada modelo (%)</b>: se aplica ` +
                   `todo lo demás y los <b>modelos</b> (cubas y cajas cubrebornes) cuyo costo final varía más que ese ` +
                   `porcentaje <b>no se actualizan</b> (ni sus códigos propios: subconjuntos, piezas, tareas y caja, ` +
                   `modelo + sufijo), conservan su costo registrado y quedan con alerta. En la simulación: tarjeta ` +
                   `"Modelos que NO se actualizan" con registrado, calculado, variación, motivo y sus <b>pares</b> ` +
                   `para comparar (potencia anterior y siguiente con la misma tensión y la misma potencia con otra ` +
                   `tensión, costo calculado hoy; ej. 1302533 contra 1302513 y 1304033), con "Act. igual" para ` +
                   `actualizar uno que está bien; en la tabla de Modelos, "No act." para dejar uno sin actualizar ` +
                   `aunque no supere el límite (después se vuelve a simular). Al aplicar, cada retenido queda en la ` +
                   `hoja <b>Revision_Modelos</b> de la planilla Código (FECHA, USUARIO, MODELO, DESCRIPCION, COSTO ` +
                   `REGISTRADO, COSTO CALCULADO, VARIACION %, MOTIVO, LIMITE %, ESTADO, REVISADO POR, FECHA REVISION, ` +
                   `NOTA) como PENDIENTE (si ya había uno pendiente se actualiza). Recalcular › <b>Modelos a ` +
                   `revisar</b>: lista los pendientes con el calculado de hoy y sus pares, abre el modelo en Técnico ` +
                   `y "✔ Revisado" con una nota (costos edición); en Técnico el modelo muestra el aviso "Modelo a ` +
                   `revisar". En el próximo recálculo se actualiza si ya no supera el límite. Funciones ` +
                   `<code>prdRecalcular_</code> (o.limiteModelos, o.excluirModelos, o.forzarModelos), ` +
                   `<code>prdParesModelo_</code>, <code>productoRevisiones</code>, <code>productoRevisionMarcar</code>. En la ` +
                   `<b>lista de precios</b> (pantalla, PDF y Excel), con el tilde "Poner EN REVISIÓN…" (viene marcado), los ` +
                   `modelos con alerta pendiente (y su caja cubrebornes) salen con <b>EN REVISIÓN</b> en lugar del ` +
                   `precio, y la nota dice cuántos son; al marcarlo Revisado vuelve a salir el precio. Sin el tilde se ` +
                   `imprime el precio registrado. "📄 PDF para Calidad" (<code>productoRevisionesPdf</code>, apaisado): los ` +
                   `pendientes con registrado, calculado hoy, variación, alerta, pares y una columna en blanco de ` +
                   `Observaciones de Calidad, con espacio para firma de quien revisó, fecha y aprobación.`
          },
          {
            titulo: "Aletado interno o externo en costos y listas (versión 2026-11-18 a)",
            texto: `Desde noviembre 2026 el aletado (paneles) puede entrar terminado de afuera o fabricarse en planta. El <b>árbol de Código no se modifica</b>: sigue describiendo la fabricación interna, así se conservan el costo y la mano de obra históricos. ` +
                   `La variante <b>EXTERNO</b> se calcula al vuelo (<code>prdIndiceExterno_</code>) para cada modelo que lleva chapa LF en rollo (1196 y 1210 a 1220, <code>PNL_PROD.CHAPAS_ALETADO</code>): en el renglón donde está la chapa, sus kg pasan a ser kg del insumo <b>1221 Aletado terminado</b> (precio por kg, <code>PNL_PROD.ALETADO.CODIGO_EXT</code>), el hierro redondo 1003 / 1004 de ese renglón no va, y las tareas <b>5210</b> (plegado), <b>5220</b> (cierre) y <b>5230</b> (escuadra y soldadura) no suman porque vienen hechas. ` +
                   `La <b>5235</b> pasa a ser el <b>retrabajo de paneles externos</b>: en la variante externa no suma a la lista (como la 5320); su tiempo real queda para el análisis de costos. La 5240 (corte y pulido), la 5250 y el resto de las tareas suman siempre. Un modelo sin chapa LF no cambia. ` +
                   `<b>Lista de precios</b> (pantalla, PDF, Excel y ampliada) y <b>Planilla de lista de precios</b>: selector "Aletado (cubas)" Externo / Interno. Como la lista usa el costo REGISTRADO (Código › Costo Villa María, que es el interno), en externo el costo de cada modelo con aletado = registrado + la diferencia calculada hoy entre las dos variantes (<code>prdDeltaExterno_</code>); el título y la nota lo dicen. ` +
                   `Al cargar la columna en la planilla histórica, la variante queda en la nota del encabezado y en la pestaña <b>Historial_Listas</b> de la planilla Código (fecha, usuario, grupo, columna, ALETADO, códigos cargados, GG %). ` +
                   `<b>Costos del modelo</b>: recuadro "Aletado: interno o externo" con el costo, materiales, mano de obra y minutos de cada variante, los kg de aletado, el hierro que no va, las tareas que salen y la diferencia (<code>prdComparacionAletado_</code>); también en el PDF de costos. "Recalcular costos" sigue trabajando sobre el árbol (interno). ` +
                   `Hay que crear el insumo <b>1221</b> en InsumosCod (unidad Kg) y cargarle el precio por kg del proveedor: mientras no exista, la variante externa lo cuenta en $ 0 y la ficha lo avisa. ` +
                   `<b>Dónde se usa</b> (versión 2026-11-18 b): al buscar el <b>1221</b> se muestran los renglones y modelos donde entra en la variante externa (con kg, importe e incidencia), con un aviso de que no está cargado en el árbol; desde ahí no se reemplaza. ` +
                   `<b>Aletado por kg (versión 2026-11-18 c)</b>: <code>prdAletadoPorKg_</code> calcula cuánto sale el aletado fabricándolo adentro: chapa LF + hierro redondo 1003/1004 + mano de obra de 5210/5220/5230 (minutos × valor del minuto), dividido por los kg de chapa, para compararlo con el precio por kg del 1221. Se ve en la ficha de Costos (recuadro del aletado: $/kg interno con su apertura chapa / hierro / mano de obra, $/kg externo y la diferencia). ` +
                   `<b>Lista comparativa</b>: en Lista de precios, "Aletado (cubas)" = <b>Comparar interno y externo</b> (<code>prdListaComparativa_</code>): solo los modelos con aletado, con kg de aletado, precio final INTERNO y EXTERNO, diferencia en $ y %, y el aletado por kg interno y externo; arriba el promedio ponderado del $/kg interno y cuántas cubas salen más caras o más baratas con el externo. Se ve en pantalla (ordenable, con buscador), en PDF y en Excel. No combina con la lista ampliada.`
          },
          {
            titulo: "Lista de precios ampliada: kg, US$ y US$/kg (4/11)",
            texto: `En Producto › Lista de precios, el tilde <b>"Lista ampliada"</b> agrega a la lista de cubas (pantalla, ` +
                   `PDF apaisado y Excel) por cada modelo: <b>kg</b> = suma de los materiales que van en Kg del árbol ` +
                   `(lo mismo que "Materiales … kg" de Incidencias; ej. 1010013 ≈ 116 kg, 1080013 ≈ 616 kg), ` +
                   `<b>precio en $</b> (el mismo precio de lista de siempre, con GG/utilidad), <b>precio en US$</b> y ` +
                   `<b>US$/kg</b>. El dólar es la <b>cotización guardada en Precios</b> (la del dólar billete que ya ` +
                   `usa la lista); si no hay una guardada avisa y no arma la lista ampliada. No se cambia el precio ni se ` +
                   `usa la divisa. La <b>barra de composición</b> es sobre el <b>costo</b> (sin GG: son el mismo % para todos): ` +
                   `azul = <b>materiales en Kg</b>, naranja = <b>materiales en otras unidades</b> (u, m, l…: bulones, ` +
                   `juntas, pintura…; su costo en $ en la columna "Otras unid. $"), rojo = <b>mano de obra</b>, con los %; ` +
                   `salen del desglose calculado del árbol (misma proporción que Incidencias) aplicada al costo registrado. ` +
                   `Cada modelo se agrupa por <b>tipo</b> (Distribución, Potencia, Aluminio…, según la descripción) y ` +
                   `abajo hay una tabla <b>"US$ por kg por tipo"</b> con promedio, mínimo, máximo y MO % promedio: es ` +
                   `<b>nuestro valor de referencia</b>. La columna <b>vs tipo</b> dice cuánto se aparta cada modelo del ` +
                   `promedio de su tipo (los que tienen más MO % suelen dar más US$/kg). Opcional: <b>Importación ` +
                   `US$/kg</b> → columna "vs importación" (+ = el nuestro es más caro que importar) para ver qué ` +
                   `modelos convendría importar. Los modelos EN REVISIÓN siguen saliendo así. Las columnas de pantalla ` +
                   `se ordenan tocando el encabezado. Si Chrome dice "Se necesita permiso para continuar con la descarga", abajo a la izquierda queda el botón "⬇ nombre del archivo" para bajarlo con un clic (o permitir las descargas automáticas del sitio en Chrome). Se imprime en <b>PDF</b> (apaisado, letra de 10 y filas más altas, todo dentro del ancho de la hoja; la barra se dibuja con 25 bloques de color = 100 % del costo, con la leyenda arriba y la columna "% MO" a la derecha; los tipos con error de tipeo como "Sub Estmacion" se agrupan con "Sub Estacion") o en Excel: hojas "Ampliada" (Materiales en Kg $, Otras unidades $, Mano de obra $, GG $ y sus %) y "US$ por kg por tipo". Funciones ` +
                   `<code>prdAmpliada_</code>, <code>prdAmpliadaHtml_</code>, <code>prdAmpliadaXlsx_</code> ` +
                   `(productoListaPrecios con o.ampliada, o.importacion).`
          },
          {
            titulo: "Lista ampliada: grupos por tamaño y % de MO, referencia y alertas de datos (4/11)",
            texto: `Además de "US$/kg por tipo", la lista ampliada (pantalla, PDF y Excel) agrupa los modelos <b>por tamaño</b> ` +
                   `(menos de 100 kg, 100 a 150, 150 a 250, 250 a 400, 400 a 600 y 600 kg o más) y <b>por % de mano de obra</b> ` +
                   `sobre el costo (menos de 30 %, 30 a 35, 35 a 40, 40 a 45, 45 a 50 y 50 % o más), con cantidad de modelos, ` +
                   `US$/kg promedio, mínimo, máximo, % MO y kg promedio. Lo que se ve: a más % de mano de obra, más US$/kg, ` +
                   `pero las dos cosas dependen del tamaño (una cuba chica lleva casi la misma soldadura, armado y prueba ` +
                   `con mucha menos chapa). Por eso la referencia para comparar (por ejemplo con importación) es <b>"vs ` +
                   `tamaño"</b>: el desvío del US$/kg contra el promedio de su rango de kg ("vs tipo" sigue estando). ` +
                   `<b>Subestaciones</b>: se separan en <b>Sub Estacion Aletada</b> (el aletado va incluido en la cuba: el ` +
                   `árbol lleva alguna chapa LF en rollo de aletado 1196, 1210, 1211, 1212, 1213, 1214, 1215, 1218, 1219 o ` +
                   `1220, lista PNL_PROD.CHAPAS_ALETADO) y <b>Sub Estacion con Radiadores</b> (sin esa chapa: los ` +
                   `radiadores se agregan aparte, no se fabrican internamente ni están en los insumos). Las de menos de ` +
                   `1000 kVA sin chapa de aletado son <b>Sub Estacion sin Refrigeracion</b>: por el tamaño no necesitan ` +
                   `aletado ni radiadores (ej. 1502533, 1506333, 1510033); ` +
                   `las con radiadores se comparan sólo contra su tipo y no entran en los grupos (igual que las cajas ` +
                   `cubrebornes), porque llevan arenado, ruedas y pintura con muy poca chapa propia. <b>Alertas de ` +
                   `datos</b>: mano de obra menor al 10 % del costo ("casi sin mano de obra en el árbol": faltan los ` +
                   `minutos), sin kg de materiales, o US$/kg más de 30 % fuera de su referencia (calculada primero con la ` +
                   `mediana para que un dato muy errado no la corra). Los modelos con alerta y los EN REVISIÓN no entran ` +
                   `en ningún promedio. En pantalla, la tarjeta "Alertas de datos" trae tildados los de casi sin mano de ` +
                   `obra y sin kg; con <b>"Poner a revisar los tildados"</b> (dos clics para confirmar; costos nivel ` +
                   `edición) pasan a <b>Modelos a revisar</b> con el motivo "Lista ampliada: …", la lista los muestra EN ` +
                   `REVISIÓN y salen en el PDF para Calidad hasta marcarlos Revisado. Excel: hojas "Por tamaño (kg)", ` +
                   `"Por % de mano de obra" y "Alertas de datos", y columnas "vs tamaño %", "Rango kg" y "Alerta de ` +
                   `datos". Configuración en PNL_PROD: AMP_CORTES_KG, AMP_CORTES_MO, AMP_MO_MINIMO, AMP_DESVIO, ` +
                   `AMP_TIPOS_PROPIOS. Funciones <code>prdAmpliada_</code>, <code>prdRango_</code>, ` +
                   `<code>prdSubEstacionRadiadores_</code>, <code>productoRevisionAgregar</code>.`
          },
          {
            titulo: "Minutos 0 y 1 en Consolidado (4/11)",
            texto: `En Consolidado (TIEMPOS_DE_CUBAS_consolidado › Consolidado) el Tiempo Estándar de una tarea ` +
                   `Modelo+Tarea significa: <b>0</b> = esa tarea no se realiza en ese modelo → vale 0 minutos y $0, y en ` +
                   `el árbol se marca "0 en Consolidado: no se realiza" (antes un 0 se tomaba como "sin dato" y se ` +
                   `usaban los minutos viejos de Código: ej. 19160135555 Corte de tapa con oxicorte cargaba 26 min); ` +
                   `<b>1</b> = sin medir o a controlar ("sin medir (1 min en Consolidado)"); sin fila o vacío = no ` +
                   `hay dato y se usan los minutos del 5000 de esa tarea en Código ("sin dato en Consolidado"). Lo ` +
                   `mismo vale al copiar un árbol (un 0 del base pasa como 0). <code>prdMinPropios_</code>.`
          },
          {
            titulo: "Tareas reemplazadas: 5701 / 5801 → 5901 (3/11)",
            texto: `La 5901 (Prueba hermética y Terminación de Cuba) unificó la 5701 (Prueba) y la 5801 (Terminación). ` +
                   `Las viejas se dejaron activas por el historial de TIEMPOS, pero en el árbol de cada cuba estaban las ` +
                   `tres y la lista de precios sumaba dos veces el mismo trabajo (1002513: 80 + 125 + 205 = 410 min en ` +
                   `lugar de 205, $45.100 de más). Regla <code>PNL_PROD.TAREAS_REEMPLAZADAS</code> (5700 / 5701 / 5800 / ` +
                   `5801 → 5901): en cada modelo de cuba donde la 5901 tiene minutos (más de 1, de Consolidado o, en un ` +
                   `modelo copiado, los del base en Código), la 5700 / 5800 y sus subtareas no suman minutos ni costo; ` +
                   `se ven en el árbol como "histórico: reemplazada por la 5901". Donde la 5901 no está medida (1 min) ` +
                   `siguen sumando. Cuando la 5901 no coincide con 5701 + 5801 (15 modelos con la copia del 3/11) manda ` +
                   `la 5901 de Consolidado (tiempos cronometrados / actualizados). No se borra nada de Código, TIEMPOS ni ` +
                   `Consolidado. Recalcular costos e informes › <b>Tareas reemplazadas</b>: "Revisar" ` +
                   `(<code>productoTareasReemplazadas({simular})</code>) muestra por modelo 5701, 5801, la suma, la 5901, si ` +
                   `aplica y cuánto baja la cuba (filtros: donde aplica, la 5901 no coincide, sin 5901 medida); ` +
                   `"Corregir descripciones en Código" (producto edición) deja la 5900 / 5901 como "Prueba hermética y ` +
                   `Terminación de Cuba p/ la …" (en Código decía la versión vieja "Pintura de cuba") y agrega ` +
                   `"(histórico, reemplazada por 5901)" a las viejas de los modelos donde aplica; queda en ` +
                   `Historial_Arbol. Los precios de la lista cambian en el próximo recálculo. Pendiente: ver en el ` +
                   `tablero de desempeño los registros viejos 5701 / 5801 como la 5901 unificada (tabla de ` +
                   `equivalencias). Funciones <code>prdMotivoFuera_</code>, <code>prdUnificadaMedida_</code> ` +
                   `(Panol_Producto.gs), <code>arbPlanReemplazadas_</code> (Panol_Arbol.gs).`
          },
          {
            titulo: "Caja cubrebornes como producto aparte y 5320 fuera de la lista (2/11)",
            texto: `La caja cubrebornes no la llevan todas las cubas y su armado (tarea <b>5340</b>, "Armado de Caja ` +
                   `Cubrebornes" en Distribución y Potencia) es muy largo: con la copia del 2/11 llegaba a 840-965 ` +
                   `minutos (1910013: $184.800 = 25,5 % de la cuba; 1716001, 1416013, 1916013, 1025013) y 1 minuto en ` +
                   `los modelos donde todavía no se hizo ninguna. Recalcular costos e informes › <b>Cajas ` +
                   `cubrebornes</b> › "Revisar" (<code>productoCajasCubrebornes({simular, incluirRurales})</code>) lista ` +
                   `por modelo de cuba la caja a crear, los minutos de la 5340, el costo de la cuba hoy y sin la caja, ` +
                   `lo que baja (rojo desde 5 %) y el costo de la caja; "Crear las cajas…" (producto edición, con ` +
                   `confirmación): por cada modelo 1xxxxxx (sin los Rurales 11xxxxx, donde la 5340 no es caja, salvo ` +
                   `que se tilde "Incluir Rurales") crea en Código la <b>caja = modelo + 80</b> (ej. 101001380, ` +
                   `"Caja Cubrebornes p/ la <modelo>", tipo "Caja cubrebornes") con la tarea modelo+5340 × 1, saca ` +
                   `la 5340 de los conjuntos de la cuba donde estaba colgada (Armado de cuba x5300) y corrige su ` +
                   `descripción ("Armado de Cancamo…" → "Armado de Caja Cubrebornes p/ la …"). Todo en ` +
                   `Historial_Arbol. Después cada caja recibe sus materiales con ✎ Editar árbol (en una caja se ` +
                   `permite la tarea 5340 de su modelo como componente). La caja va en la lista de precios de ` +
                   `<b>Cubas</b>, debajo de su modelo y con el % de Gastos Generales de Cubas; los precios de la lista ` +
                   `cambian en el próximo recálculo (que registra el costo de la cuba sin la caja y el de la caja). ` +
                   `El Tablero ya trataba la 5340 como accesorio (Caja Cubrebornes, despacho aparte por OC). ` +
                   `<b>5320 (Reparación de cuba):</b> <code>PNL_PROD.TAREAS_FUERA_LISTA</code>: en las cubas no suma ` +
                   `minutos ni costo al precio de lista (ej. 1310001 tenía 450 min = $99.000); se ve en el árbol con ` +
                   `la marca "no suma a la lista de precios (retrabajo)" y los valores reales siguen sirviendo para el ` +
                   `análisis de costos y desviaciones (Tiempo Real, Análisis de Costo). Funciones ` +
                   `<code>prdFueraDeLista_</code>, <code>prdEsCaja_</code> (Panol_Producto.gs), <code>arbPlanCajas_</code> ` +
                   `(Panol_Arbol.gs). Si la OC de la caja se carga en TAREAS con Modelo = caja (101001380) y Cod Tarea ` +
                   `5340, Control de Tiempos registra esos tiempos con ese modelo y Consolidado los guarda como ` +
                   `1010013805340 (caja + tarea): <code>prdIndice_</code> toma esos minutos como los de la tarea de la ` +
                   `caja (10100135340). Las cajas se generan solas: para los modelos que ya existen, una vez con el botón ` +
                   `"Crear las cajas…"; para un modelo nuevo copiado de uno que ya tiene caja (＋ Código nuevo / copiar ` +
                   `árbol), la copia crea también su caja (modelo nuevo + 80, con su 5340 y los materiales del base) y la ` +
                   `cuba nueva nace sin la 5340. Si el modelo nuevo se arma vacío, se vuelve a tocar "Revisar" / "Crear ` +
                   `las cajas…" una vez que tenga su 5340.`
          },
          {
            titulo: "Dónde se usa una tarea en todos los modelos (29/10)",
            texto: `Las tareas de mano de obra tienen 11 dígitos = modelo (7) + tarea (4): la 5190 "Corte de refuerzos ` +
                   `para tapa" de la D2513 es 10025135190, la de la D4013 es 10040135190, y cada una cuelga de la ` +
                   `cabecera x5100 de su modelo. Por eso buscar 18315135190 mostraba un solo ítem (y además esa no ` +
                   `está colgada de ningún árbol). Ahora el buscador de "Dónde se usa" tiene cada código de tarea de ` +
                   `4 dígitos como <b>Tarea (todos los modelos)</b> (con la descripción sin el modelo del final y en ` +
                   `cuántos modelos está), y al abrir una tarea de 11 dígitos aparece "ver la tarea 5190 en todos los ` +
                   `modelos →". <code>productoDondeSeUsaTarea(tarea, token)</code> (<code>prdTareasPorCodigo_</code> ` +
                   `junta las de 11 dígitos de Código, InsumosCod y Consolidado; <code>prdDescTareaGenerica_</code>) ` +
                   `devuelve por cada modelo que la usa: código de tarea, minutos (Consolidado; "(C)" = los de Código), ` +
                   `costo de la tarea (minutos × valor del 5000), cantidad en el árbol, importe, incidencia sobre el ` +
                   `costo del modelo y estado (ok · cantidad 0 en el árbol: no suma · sin minutos · es la tarea de ` +
                   `otro modelo). KPIs: modelos, minutos promedio / mínimo / máximo, costo promedio, mínimo a máximo y ` +
                   `valor del minuto (importes solo con permiso costos). Filtro, orden por modelo / minutos / importe / ` +
                   `incidencia, "Descargar CSV" (separado por ; con coma decimal, para Excel), y dos listas ` +
                   `desplegables: las tareas que no suman en ningún modelo (no colgadas del árbol, solo en InsumosCod ` +
                   `o solo en Consolidado) y los modelos con mano de obra cargada que no tienen esa tarea. Con la copia ` +
                   `del 29/10, la 5190: 222 códigos, 196 modelos, 172 ok, 21 con cantidad 0, 31 sueltas, 7 modelos sin ` +
                   `la tarea, $ 220 a $ 6.600 por modelo (1 a 30 minutos).`
          },
        ]
      },
      operativo: {
        intro: `Pestaña <b>Técnico</b>: producción, oficina técnica y calidad (permiso ` +
               `"producto"); sin precios. Pestañas de <b>Costos</b>: gerencia (permiso ` +
               `"costos"). Con nivel "lectura" se mira; con nivel "edicion" además se ` +
               `modifican cantidades y planos (producto) o se aplica el recálculo (costos).`,
        pasos: [
          {
            titulo: "Abrir el módulo y elegir el producto",
            texto: `Botón "Producto" del Tablero (Ejecución en Planta). Arriba, buscá por ` +
                   `código, descripción, código AyE o EPEC (ej. "cuba 25kva 13kv"). Para ver ` +
                   `el manual, botón "📘 Manual ▾".`
          },
          {
            titulo: "Recorrer el árbol",
            texto: `Se abre hasta el segundo nivel. ▸ / ▾ abre o cierra cada conjunto, o ` +
                   `"Expandir todo". Para cada parte se ve la cantidad por conjunto y la ` +
                   `cantidad total por producto. Arriba están los avisos: cantidades en 0, ` +
                   `códigos que no existen y subtareas sin medir. Abajo, el total de ` +
                   `materiales, la mano de obra en minutos y en qué otros productos se usa.`
          },
          {
            titulo: "Ver los planos",
            texto: `Tocá una parte del árbol para ver solo sus planos (las partes con planos ` +
                   `tienen 📄 y la cantidad). Con "Planos vigentes al" elegís la fecha: así ves ` +
                   `con qué revisión se fabricó una unidad o qué plano usar para una ` +
                   `reparación. "Ver todas las revisiones" muestra el historial. "👁 Ver ` +
                   `plano" (o tocar el nombre del plano) lo abre en la <b>mitad derecha</b> de ` +
                   `la pantalla (en el celular, en la mitad de abajo) y los datos del árbol ` +
                   `quedan a la izquierda para controlarlos contra el plano; se puede seguir ` +
                   `usando el árbol con el plano abierto. Arrastrando el borde rojo se cambia el ` +
                   `tamaño (queda recordado). "+" y "−" para acercar, "Hoja entera" o "Ajustar ` +
                   `al ancho", y "Cerrar" (o Esc). "Descargar" baja el archivo.`
          },
          {
            titulo: "Subir un plano o una nueva revisión",
            texto: `Con nivel edición. Elegí la parte en el árbol y tocá "⬆ Subir plano": nombre o número del ` +
                   `plano, revisión, desde qué fecha rige, qué cambió y el archivo (PDF o ` +
                   `imagen, hasta 20 MB). Si ya había una revisión vigente del mismo plano, ` +
                   `queda cerrada el día anterior. Si te equivocaste, "Anular" con el motivo.`
          },
          {
            titulo: "Modificar una cantidad (nivel edición)",
            texto: `En el árbol, las cantidades que se pueden cambiar tienen ✎ (Materia ` +
                   `Prima, Elementos Complementarios, Plegados, Trabajos de Terceros y sus ` +
                   `piezas). Tocá el número, escribí la cantidad nueva por unidad del conjunto ` +
                   `(con coma, ej. 7,5) y "Guardar". Se graba en la planilla Código y queda en ` +
                   `"Últimos cambios de cantidades" con fecha, usuario, valor anterior y nuevo. ` +
                   `La Mano de Obra no se cambia acá: los minutos se cargan en Consolidado.`
          },
          {
            titulo: "Ficha técnica en PDF",
            texto: `"📄 Ficha técnica PDF" baja el árbol, los materiales, la mano de obra y ` +
                   `los planos vigentes a la fecha elegida, sin precios, para entregar en ` +
                   `planta.`
          },
          {
            titulo: "Costos del producto (permiso costos)",
            texto: `Pestaña "Costos": costo calculado hoy, costo registrado y anterior, ` +
                   `diferencia, materiales y mano de obra, el árbol de costos y el historial. ` +
                   `"📄 Hoja de costos PDF" baja el detalle.`
          },
          {
            titulo: "Ver la incidencia de un proveedor y de la Mano de Obra",
            texto: `En la pestaña "Costos", con el producto abierto, en "Incidencias" buscá ` +
                   `el proveedor en "Agregar proveedor" y elegilo (podés sumar varios; la ✕ ` +
                   `lo quita). Se ven sus Kg, el importe y qué % del costo representa, la Mano ` +
                   `de Obra en minutos y %, el resto de los materiales, la incidencia de cada ` +
                   `subconjunto y los insumos que más pesan. Los mismos proveedores salen en la ` +
                   `hoja de costos PDF y, en "Informes", en la lista de modelos.`
          },
          {
            titulo: "Agregar una tarea nueva en todos los modelos",
            texto: `Cargá el código y su descripción en la hoja TAREAS de ` +
                   `TIEMPOS_DE_CUBAS_consolidado. Después, en el modal de Producto, pestaña ` +
                   `"Tareas nuevas": "Revisar qué falta" muestra cuántos renglones faltan en ` +
                   `cada nivel y los avisos; "Sincronizar ahora" (nivel edición) lo carga en las ` +
                   `hojas de familia, Consolidado, Código e InsumosCod con 1 minuto (sin ` +
                   `medir). Con "Sincronizar sola todas las noches" se hace automático. Después ` +
                   `hay que cargar los minutos reales en la hoja de familia.`
          },
          {
            titulo: "Cambiar el % de Gastos Generales (costos, nivel edición)",
            texto: `Arriba de la pestaña "Costos" hay una tarjeta para <b>Cubas</b> (códigos 1000000 a ` +
                   `2000000) y otra para <b>Herrajes</b> (2010000 a 2999999), cada una con su porcentaje ` +
                   `vigente. Tocá "Cambiar % de Cubas" o "Cambiar % de Herrajes", escribí el porcentaje ` +
                   `nuevo (con coma, ej. 18,5), desde qué fecha rige y el motivo, y "Guardar" (en la ` +
                   `ventana se puede cambiar el grupo). Si hay un producto abierto de ese grupo, antes ` +
                   `de guardar se ve cómo quedaría su precio final. Los productos con código fuera de ` +
                   `esos rangos no llevan Gastos Generales. "Ver historial" muestra todos los cambios con ` +
                   `fecha, grupo, usuario, porcentaje anterior y nuevo. Una fecha futura deja el cambio ` +
                   `programado.`
          },
          {
            titulo: "📋 Procedimiento completo: actualizar costos y precios de lista (cambio de dólar o de precios de insumos)",
            texto: `Hacerlo <b>en este orden</b>, cada vez que cambia el dólar, entra un aumento de un proveedor o se ` +
                   `corrigen precios de insumos. Si se saltea un paso, Análisis de Costo sigue mostrando los precios viejos.<br>` +
                   `<b>1) Precios de Insumos</b> (botón del Tablero): "💲 Cotización del dólar", controlar el valor, "Simular recálculo" y <b>Confirmar y recalcular</b>; ` +
                   `si hay aumentos de proveedores, aplicarlos también. Así quedan al día los precios en pesos de InsumosCod.<br>` +
                   `<b>2) Producto › arriba, al lado del usuario</b>: tiene que decir <b>"US$ 1 = $"</b> con la cotización que ` +
                   `aplicaste. Si dice otra o aparece en amarillo "la cotización vigente es…", tocá <b>↻ Releer precios</b>.<br>` +
                   `<b>3) Gastos Generales</b> (pestaña Costos): revisar que Cubas y Herrajes tengan el % vigente (hoy 16 % ` +
                   `Cubas y 25 % Herrajes). El precio de lista = costo × (1 + %).<br>` +
                   `<b>4) Recalcular costos</b> (pestaña "Recalcular costos e informes"): valor del minuto, límite de ` +
                   `variación y <b>Simular</b>. Revisar los modelos que más cambian y los "a revisar"; tildar la confirmación ` +
                   `y <b>Aplicar recálculo</b>. Esto actualiza el costo en Código (Costo Villa María) y el precio de los ` +
                   `fabricados en InsumosCod. <b>Todavía no cambia la lista de precios.</b><br>` +
                   `<b>5) Cargar la lista de Cubas</b> (recuadro "Planilla \"Lista de Precios\" (Cubas o Herrajes)"): elegir <b>Cubas</b> y ` +
                   `el <b>Aletado</b> (externo o interno), <b>Controlar</b>, revisar variaciones, faltantes y sin precio, ` +
                   `dejar tildado <b>"Agregar al final los … modelo(s) que faltan"</b> (los modelos que no estaban, como las subestaciones, ` +
                   `pasan a tener precio de lista y Análisis de Costo deja de usar el precio "de referencia"), tildar la ` +
                   `confirmación y <b>Cargar precios en la planilla</b>. Se crea una columna nueva con la fecha.<br>` +
                   `<b>6) Cargar la lista de Herrajes</b>: lo mismo eligiendo <b>Herrajes</b> (pestaña Herrajes de la ` +
                   `misma planilla; los inactivos no reciben precio).<br>` +
                   `<b>7) Hierro y lista de herrajes para Análisis / Despachos</b> (recuadro "Hierro por modelo"): ` +
                   `<b>Revisar</b> y <b>Publicar para Análisis de Costo</b> (actualiza el hierro de cada modelo y la ` +
                   `hoja Lista_Precios_Herrajes que usan Despachos).<br>` +
                   `<b>8) Controlar en Análisis de Costo</b>: Cuadro 1 en modo <b>"Actual"</b> toma la última columna de la ` +
                   `lista (los precios nuevos); en modo <b>"Real"</b> cada mes queda con el precio vigente en la fecha del ` +
                   `despacho (por eso un mes viejo no cambia, y está bien). Los datos se guardan 5 minutos: si no ves el ` +
                   `cambio, esperá y volvé a abrir.<br>` +
                   `No se puede cargar dos veces la lista con la misma fecha: si hay que corregir algo el mismo día, ` +
                   `elegí otra fecha o borrá la columna a mano en la planilla.`
          },
          {
            titulo: "Recalcular todos los costos",
            texto: `Pestaña "Recalcular costos e informes": elegí el valor del minuto ` +
                   `(actual, el de RRHH u otro) y el límite de variación (30 % por defecto), ` +
                   `y tocá "Simular". Revisá los modelos que cambian y la lista "a revisar" ` +
                   `(tocá un renglón para abrirlo en Técnico). Para aplicar, tildá la ` +
                   `confirmación y "Aplicar recálculo" (hace falta nivel edición en costos; ` +
                   `con lectura solo se simula): se actualizan Código (costos y minutos de las ` +
                   `subtareas) e InsumosCod y queda el historial con fecha y usuario.`
          },
          {
            titulo: "Lista de costos de modelos",
            texto: `En la misma pestaña, "Informes": elegí los modelos con los filtros, que se combinan: ` +
                   `<b>Grupo</b> (Cubas, Herrajes, Otros), <b>Tipo</b> (en cubas los dos primeros dígitos: 10 ` +
                   `Distribución, 11 Rural, 12 y 13 Distribución Aluminio, 14 Llenado Integral, 15 Sub ` +
                   `Estación, 16 y 17 Reactor de Neutro, 18 Monoposte Aluminio, 19 Monoposte; en herrajes los ` +
                   `tres primeros: 203 Bulones, 206 Crucetas…), <b>Potencia</b> (kVA), <b>Tensión</b> (kV) y ` +
                   `<b>texto</b> (un número es el inicio del código —10 trae solo los 10xxxxx— o, si ningún ` +
                   `código empieza así, la potencia: 315 trae todas las cubas de 315 kVA de los tipos 10, 12, ` +
                   `13, 14, 15, 18 y 19; una palabra busca en la descripción, ej. Monoposte). Abajo aparecen ` +
                   `los modelos con una casilla: desmarcá los que no quieras ("Marcar todos" / "Ninguno"); se ` +
                   `ve cuántos van marcados. Si querés las columnas de incidencia, agregá hasta 4 proveedores. ` +
                   `"📄 Generar" baja el PDF en hoja horizontal; el nombre del archivo lleva los filtros (ej. ` +
                   `Lista_costos_Cubas_33kV_315). La "Lista de precios" tiene su propio selector con los ` +
                   `mismos filtros.`
          },
          {
            titulo: "Lista con aletado externo o interno",
            texto: `En la lista de precios y en la carga de la planilla de precios elegí <b>Aletado (cubas)</b>: <b>Externo</b> (el aletado entra terminado de afuera) o <b>Interno</b> (se fabrica en planta). En externo, las cubas con aletado toman el aletado comprado por kg en lugar de la chapa y no suman las tareas de paneles 5210, 5220 y 5230 ni el retrabajo 5235. En la ficha de costos de cada modelo se ven las dos variantes, la diferencia y cuánto sale el aletado por kg fabricado adentro contra el externo. Para ver todas las cubas juntas elegí <b>Comparar interno y externo</b>: la lista muestra los dos precios y la diferencia de cada modelo, sin tener que abrirlos uno por uno.`
          },
          {
            titulo: "Lista de precios para Cubas o Herrajes",
            texto: `Pestaña "Recalcular costos e informes" › recuadro "Lista de precios": elegí <b>Cubas</b> ` +
                   `o <b>Herrajes</b> (abajo se ve el rango de códigos y el % de Gastos Generales que se aplica) y ` +
                   `los modelos con los <b>mismos filtros que la lista de costos</b>: Tipo, Potencia, Tensión y ` +
                   `texto (10 = códigos que empiezan con 10; 315 = cubas de 315 kVA; una palabra busca en la ` +
                   `descripción). Abajo aparecen los modelos con casillas para desmarcar los que no quieras ` +
                   `("Marcar todos" / "Ninguno") y cuántos van marcados. Después: <b>👁 Ver en pantalla</b> ` +
                   `muestra la lista debajo de los recuadros (se ordena tocando el encabezado de cada columna, ` +
                   `tiene un buscador y "Cerrar"; si cambiás los filtros se cierra para que la vuelvas a pedir), ` +
                   `o <b>📄 PDF</b> / <b>📊 Excel</b> para bajarla con esa misma selección. ` +
                   `La lista trae código, código EPEC, código AyE, descripción y el <b>precio final</b> (costo ` +
                   `registrado + Gastos Generales). Para uso interno tildá "Mostrar también el costo y el %". ` +
                   `Abajo avisa cuántos modelos se listaron y cuántos quedaron afuera por no tener costo ` +
                   `registrado (hay que recalcularlos o terminar su árbol).`
          },
          {
            titulo: "Cargar los precios nuevos en la planilla de cubas",
            texto: `Misma pestaña, recuadro "Planilla Lista de Precios cubas": tocá <b>Controlar</b>. Muestra ` +
                   `en qué columna está el último precio y en cuál se cargaría el nuevo, el % de Gastos ` +
                   `Generales de Cubas, cuántos códigos tiene la planilla, cuántos tendrán precio nuevo, los ` +
                   `modelos de Cubas que <b>faltan</b> en la planilla, los que quedan <b>sin precio</b> (con el ` +
                   `motivo), los repetidos y una vista previa con el precio anterior, el nuevo y la variación ` +
                   `(en rojo si es de 30 % o más). Si está bien, elegí la fecha de la columna, dejá tildado ` +
                   `"Agregar los que faltan" si querés sumarlos, tildá la confirmación y tocá <b>Cargar precios en ` +
                   `la planilla</b> (hace falta costos nivel edición). Antes de cargar conviene recalcular los ` +
                   `costos y revisar los Gastos Generales, porque el precio sale del costo registrado. Para los ` +
                   `herrajes, lo mismo eligiendo <b>Herrajes</b>. Ver el "📋 Procedimiento completo" más arriba.`
          },
          {
            titulo: "Ver dónde se usa un insumo o una pieza",
            texto: `Pestaña <b>"Dónde se usa / reemplazos"</b> (o, en Técnico, el enlace "📍 ver en todos ` +
                   `los modelos / reemplazar" al lado de "Se usa en"). Buscá el código o la descripción: sirve ` +
                   `para insumos (ej. 1413 Corte y Plegado Chapa 3/16"), piezas, subconjuntos o tareas. ` +
                   `Arriba: en cuántos códigos está cargado, en cuántos modelos se usa y su costo de hoy. A la ` +
                   `izquierda, <b>"Lo tienen cargado"</b>: cada código con la cantidad. A la derecha, ` +
                   `<b>"Modelos que lo usan"</b>: cantidad por unidad de modelo y, con permiso de costos, el ` +
                   `importe y la incidencia (se puede ordenar por código, incidencia o importe) y el camino de ` +
                   `subconjuntos por el que llega. Tocando un código se abre en Técnico.`
          },
          {
            titulo: "Reemplazar un insumo o proceso por otro",
            texto: `En la misma pestaña, debajo, "Reemplazar … por otro": (1) en "Lo tienen cargado" marcá ` +
                   `dónde reemplazar ("Marcar todos" para todos, "Ninguno" y marcás a mano, o filtrás); (2) ` +
                   `elegí el código <b>nuevo</b>; (3) el <b>factor de cantidad</b> (1 = la misma cantidad; ` +
                   `1,25 si del nuevo hace falta un 25 % más); (4) <b>Simular</b>: muestra los renglones que ` +
                   `cambian (cantidad antes y nueva) y el costo de cada modelo afectado antes y después, con la ` +
                   `diferencia y el %. Si conviene, escribí el <b>motivo</b>, tildá la confirmación y ` +
                   `<b>Aplicar reemplazo</b> (producto nivel edición): se modifica la planilla Código y queda ` +
                   `en el historial del árbol. Después hay que <b>recalcular los costos</b> para que el costo ` +
                   `registrado de los modelos tome el cambio.`
          }
        ]
      }
    }
  ]
};
