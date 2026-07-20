/* ============================================================
   Clínica Dental Vergel — lógica de agenda
   Todo el estado vive en el cliente; no hay backend real.
   Al final del archivo se conecta con formulario y DOM.
   ============================================================ */

const NUMERO_WHATSAPP = "584247536744";

// Citas ya tomadas. En una integración real esto vendría de un servidor.
const citasReservadas = [
    { fecha: proximoDiaHabil(1), hora: "10:00" },
    { fecha: proximoDiaHabil(1), hora: "15:30" },
    { fecha: proximoDiaHabil(2), hora: "09:00" },
];

/* ---------- Utilidades de fecha ---------- */

function proximoDiaHabil(diasHaciaAdelante) {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + diasHaciaAdelante);
    return formatearFechaISO(fecha);
}

function formatearFechaISO(fecha) {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");
    return `${anio}-${mes}-${dia}`;
}

function formatearFechaLegible(fechaISO) {
    const [anio, mes, dia] = fechaISO.split("-").map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    return fecha.toLocaleDateString("es-VE", { weekday: "long", day: "numeric", month: "long" });
}

function obtenerDiaSemana(fechaISO) {
    const [anio, mes, dia] = fechaISO.split("-").map(Number);
    return new Date(anio, mes - 1, dia).getDay(); // 0 = domingo, 6 = sábado
}

/* ---------- Generación de horarios según el día ---------- */

// Devuelve los horarios de atención disponibles para una fecha,
// respetando el cierre de mediodía y el horario reducido de sábado.
function obtenerHorariosDelDia(fechaISO) {
    const diaSemana = obtenerDiaSemana(fechaISO);
    if (diaSemana === 0) return []; // domingo cerrado

    const horaInicio = 8;
    const horaFin = diaSemana === 6 ? 13 : 18;
    const horarios = [];

    for (let hora = horaInicio; hora < horaFin; hora++) {
        for (const minutos of [0, 30]) {
            if (hora === 12 || hora === 13) continue; // pausa de mediodía, lunes a viernes
            if (diaSemana === 6 && hora >= 13) continue;
            horarios.push(`${String(hora).padStart(2, "0")}:${String(minutos).padStart(2, "0")}`);
        }
    }
    return horarios;
}

function horaEstaReservada(fechaISO, hora) {
    return citasReservadas.some((cita) => cita.fecha === fechaISO && cita.hora === hora);
}

/* ---------- Estado del formulario ---------- */

const estadoCita = {
    servicio: "",
    fecha: "",
    hora: "",
};

/* ---------- Referencias al DOM ---------- */

const formulario = document.getElementById("formulario-cita");
const grupoServicio = document.getElementById("grupo-servicio");
const campoServicio = document.getElementById("servicio");
const campoFecha = document.getElementById("fecha");
const campoHora = document.getElementById("hora");
const contenedorFranjas = document.getElementById("franjas-horarias");
const bloqueConfirmacion = document.getElementById("confirmacion-cita");
const resumenCita = document.getElementById("resumen-cita");
const botonNuevaCita = document.getElementById("boton-nueva-cita");
const botonCalendario = document.getElementById("boton-calendario");

const calendarioMesEl = document.getElementById("calendario-mes");
const calendarioGrillaEl = document.getElementById("calendario-grilla");
const botonMesAnterior = document.getElementById("mes-anterior");
const botonMesSiguiente = document.getElementById("mes-siguiente");

const MESES_HACIA_ADELANTE_PERMITIDOS = 2;
const hoy = new Date();
let mesVisible = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

/* ---------- Selección de tipo de servicio ---------- */

grupoServicio.addEventListener("click", (evento) => {
    const chip = evento.target.closest(".chip");
    if (!chip) return;

    grupoServicio.querySelectorAll(".chip").forEach((elemento) => elemento.setAttribute("aria-pressed", "false"));
    chip.setAttribute("aria-pressed", "true");

    estadoCita.servicio = chip.dataset.valor;
    campoServicio.value = chip.dataset.valor;
    document.getElementById("error-servicio").hidden = true;
});

/* ---------- Calendario visual de días ---------- */

const NOMBRES_DIA_SEMANA_LUNES_PRIMERO = (fecha) => (fecha.getDay() + 6) % 7; // 0 = lunes ... 6 = domingo

function fechaCompleta(fechaISO) {
    const horariosDelDia = obtenerHorariosDelDia(fechaISO);
    if (horariosDelDia.length === 0) return false;
    const reservasDelDia = citasReservadas.filter((cita) => cita.fecha === fechaISO).length;
    return reservasDelDia >= horariosDelDia.length;
}

function renderizarCalendario() {
    const anio = mesVisible.getFullYear();
    const mes = mesVisible.getMonth();
    const primerDiaDelMes = new Date(anio, mes, 1);
    const diasEnMes = new Date(anio, mes + 1, 0).getDate();
    const columnaInicial = NOMBRES_DIA_SEMANA_LUNES_PRIMERO(primerDiaDelMes);

    calendarioMesEl.textContent = primerDiaDelMes.toLocaleDateString("es-VE", { month: "long", year: "numeric" });

    const mesActualISO = formatearFechaISO(hoy).slice(0, 7);
    const mesVisibleISO = formatearFechaISO(mesVisible).slice(0, 7);
    botonMesAnterior.disabled = mesVisibleISO <= mesActualISO;

    const limiteFecha = new Date(hoy.getFullYear(), hoy.getMonth() + MESES_HACIA_ADELANTE_PERMITIDOS, 1);
    botonMesSiguiente.disabled = mesVisible >= limiteFecha;

    calendarioGrillaEl.innerHTML = "";

    for (let i = 0; i < columnaInicial; i++) {
        const relleno = document.createElement("span");
        relleno.className = "calendario__dia calendario__dia--vacio";
        calendarioGrillaEl.appendChild(relleno);
    }

    for (let dia = 1; dia <= diasEnMes; dia++) {
        const fechaISO = formatearFechaISO(new Date(anio, mes, dia));
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "calendario__dia";
        boton.textContent = dia;

        const esPasado = fechaISO < formatearFechaISO(hoy);
        const diaSemana = obtenerDiaSemana(fechaISO);
        const esCerrado = diaSemana === 0;
        const esCompleto = !esPasado && !esCerrado && fechaCompleta(fechaISO);

        if (esPasado) {
            boton.classList.add("calendario__dia--pasado");
            boton.disabled = true;
        } else if (esCerrado) {
            boton.classList.add("calendario__dia--cerrado");
            boton.disabled = true;
            boton.title = "Cerrado los domingos";
        } else if (esCompleto) {
            boton.classList.add("calendario__dia--completo");
            boton.disabled = true;
            boton.title = "Sin horas disponibles";
        } else {
            boton.classList.add("calendario__dia--disponible");
            if (fechaISO === estadoCita.fecha) boton.classList.add("calendario__dia--seleccionado");
            boton.addEventListener("click", () => seleccionarFecha(fechaISO));
        }

        calendarioGrillaEl.appendChild(boton);
    }
}

function seleccionarFecha(fechaISO) {
    estadoCita.fecha = fechaISO;
    estadoCita.hora = "";
    campoFecha.value = fechaISO;
    campoHora.value = "";
    renderizarCalendario();
    renderizarFranjasHorarias(fechaISO);
}

botonMesAnterior.addEventListener("click", () => {
    mesVisible = new Date(mesVisible.getFullYear(), mesVisible.getMonth() - 1, 1);
    renderizarCalendario();
});

botonMesSiguiente.addEventListener("click", () => {
    mesVisible = new Date(mesVisible.getFullYear(), mesVisible.getMonth() + 1, 1);
    renderizarCalendario();
});

renderizarCalendario();

/* ---------- Badge de "próxima cita disponible" ---------- */

function encontrarProximaDisponible() {
    for (let i = 0; i <= 60; i++) {
        const fecha = new Date(hoy);
        fecha.setDate(fecha.getDate() + i);
        const fechaISO = formatearFechaISO(fecha);
        const horariosDelDia = obtenerHorariosDelDia(fechaISO);

        for (const hora of horariosDelDia) {
            if (!horaEstaReservada(fechaISO, hora)) {
                return { fecha: fechaISO, hora };
            }
        }
    }
    return null;
}

function formatearHora12(hora) {
    const [horas, minutos] = hora.split(":").map(Number);
    const periodo = horas >= 12 ? "p. m." : "a. m.";
    const horas12 = horas % 12 === 0 ? 12 : horas % 12;
    return `${horas12}:${String(minutos).padStart(2, "0")} ${periodo}`;
}

function mostrarProximaDisponible() {
    const elementoBadge = document.getElementById("proxima-disponible");
    if (!elementoBadge) return;

    const proxima = encontrarProximaDisponible();
    if (!proxima) {
        elementoBadge.textContent = "Escríbenos para coordinar tu cita";
        return;
    }

    const [anio, mes, dia] = proxima.fecha.split("-").map(Number);
    const fechaCorta = new Date(anio, mes - 1, dia).toLocaleDateString("es-VE", {
        weekday: "short",
        day: "numeric",
        month: "short",
    });

    elementoBadge.textContent = `Próxima cita disponible: ${fechaCorta} · ${formatearHora12(proxima.hora)}`;
}

mostrarProximaDisponible();

function renderizarFranjasHorarias(fechaISO) {
    contenedorFranjas.innerHTML = "";

    const horariosDelDia = obtenerHorariosDelDia(fechaISO);

    if (horariosDelDia.length === 0) {
        contenedorFranjas.innerHTML = `<p class="franjas-horarias__vacio">No atendemos ese día. Elige otra fecha.</p>`;
        return;
    }

    horariosDelDia.forEach((hora) => {
        const reservada = horaEstaReservada(fechaISO, hora);

        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "hora-slot";
        boton.textContent = hora;
        boton.setAttribute("aria-pressed", "false");

        if (reservada) {
            boton.disabled = true;
            boton.title = "Horario no disponible";
        } else {
            boton.addEventListener("click", () => seleccionarHora(boton, hora));
        }

        contenedorFranjas.appendChild(boton);
    });
}

function seleccionarHora(botonSeleccionado, hora) {
    contenedorFranjas.querySelectorAll(".hora-slot").forEach((boton) => boton.setAttribute("aria-pressed", "false"));
    botonSeleccionado.setAttribute("aria-pressed", "true");
    estadoCita.hora = hora;
    campoHora.value = hora;
}

/* ---------- Envío del formulario ---------- */

formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();

    if (!validarFormulario()) return;

    const datosCita = recopilarDatosFormulario();

    // Bloquea el horario para que no se pueda volver a elegir en esta sesión.
    citasReservadas.push({ fecha: datosCita.fecha, hora: datosCita.hora });
    renderizarCalendario();
    renderizarFranjasHorarias(datosCita.fecha);
    mostrarProximaDisponible();

    abrirWhatsAppConCita(datosCita);
    mostrarConfirmacion(datosCita);
});

function validarFormulario() {
    let esValido = formulario.checkValidity();

    const errorServicio = document.getElementById("error-servicio");
    if (!estadoCita.servicio) {
        errorServicio.hidden = false;
        esValido = false;
    } else {
        errorServicio.hidden = true;
    }

    if (!esValido) {
        formulario.reportValidity();
    }

    return esValido;
}

function recopilarDatosFormulario() {
    const datosFormulario = new FormData(formulario);

    return {
        servicio: datosFormulario.get("servicio"),
        nombre: datosFormulario.get("nombre").trim(),
        telefono: datosFormulario.get("telefono").trim(),
        edad: datosFormulario.get("edad"),
        tipoPaciente: datosFormulario.get("tipo-paciente"),
        descripcion: datosFormulario.get("descripcion").trim(),
        referencia: datosFormulario.get("referencia") || "No indicó",
        preferenciaHorario: datosFormulario.get("preferencia-horario") || "Sin preferencia",
        odontologo: datosFormulario.get("odontologo") || "Sin preferencia",
        fecha: datosFormulario.get("fecha"),
        hora: datosFormulario.get("hora"),
    };
}

/* ---------- Envío a WhatsApp ---------- */

function construirMensajeWhatsApp(datos) {
    const lineas = [
        "Nueva solicitud de cita — Clínica Dental Vergel",
        `Servicio: ${datos.servicio}`,
        `Nombre: ${datos.nombre}`,
        `Teléfono: ${datos.telefono}`,
        `Edad: ${datos.edad}`,
        `Tipo de paciente: ${datos.tipoPaciente}`,
        `Cómo nos conoció: ${datos.referencia}`,
        `Preferencia de horario: ${datos.preferenciaHorario}`,
        `Odontólogo preferido: ${datos.odontologo}`,
        `Fecha: ${formatearFechaLegible(datos.fecha)}`,
        `Hora: ${datos.hora}`,
        `Descripción del caso: ${datos.descripcion}`,
    ];
    return lineas.join("\n");
}

function abrirWhatsAppConCita(datos) {
    const mensaje = construirMensajeWhatsApp(datos);
    const enlace = `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
    window.open(enlace, "_blank", "noopener");
}

/* ---------- Pantalla de confirmación ---------- */

function mostrarConfirmacion(datos) {
    formulario.hidden = true;
    bloqueConfirmacion.hidden = false;

    resumenCita.innerHTML = `
    <dt>Servicio</dt><dd>${datos.servicio}</dd>
    <dt>Fecha</dt><dd>${formatearFechaLegible(datos.fecha)}</dd>
    <dt>Hora</dt><dd>${datos.hora}</dd>
  `;

    bloqueConfirmacion.dataset.fecha = datos.fecha;
    bloqueConfirmacion.dataset.hora = datos.hora;
    bloqueConfirmacion.dataset.servicio = datos.servicio;

    bloqueConfirmacion.scrollIntoView({ behavior: "smooth", block: "start" });
}

botonNuevaCita.addEventListener("click", () => {
    formulario.reset();
    formulario.hidden = false;
    bloqueConfirmacion.hidden = true;

    estadoCita.servicio = "";
    estadoCita.fecha = "";
    estadoCita.hora = "";

    grupoServicio.querySelectorAll(".chip").forEach((chip) => chip.setAttribute("aria-pressed", "false"));
    contenedorFranjas.innerHTML = `<p class="franjas-horarias__vacio">Elige primero un día en el calendario.</p>`;

    mesVisible = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    renderizarCalendario();

    formulario.scrollIntoView({ behavior: "smooth", block: "start" });
});

// Punto de extensión: aquí se conectaría más adelante con la API de
// Google Calendar. Por ahora genera un archivo .ics descargable con los
// datos de la cita, para simular el flujo completo sin backend.
botonCalendario.addEventListener("click", () => {
    const { fecha, hora, servicio } = bloqueConfirmacion.dataset;
    descargarEventoCalendario(fecha, hora, servicio);
});

function descargarEventoCalendario(fechaISO, hora, servicio) {
    const [anio, mes, dia] = fechaISO.split("-");
    const [horas, minutos] = hora.split(":");
    const inicio = `${anio}${mes}${dia}T${horas}${minutos}00`;

    const contenidoICS = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "BEGIN:VEVENT",
        `SUMMARY:Cita odontológica — ${servicio}`,
        `DTSTART:${inicio}`,
        "DESCRIPTION:Cita en Clínica Dental Vergel (demo)",
        "END:VEVENT",
        "END:VCALENDAR",
    ].join("\n");

    const enlaceDescarga = document.createElement("a");
    enlaceDescarga.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(contenidoICS)}`;
    enlaceDescarga.download = "cita-clinica-vergel.ics";
    enlaceDescarga.click();
}