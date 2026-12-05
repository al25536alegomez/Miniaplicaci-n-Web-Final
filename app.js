const STORAGE_KEY = "edec_gestor_entregas_v1";

// Estado de la aplicación
let actividades = cargarDesdeStorage();

// Referencias del DOM
const taskForm = document.getElementById("task-form");
const titleInput = document.getElementById("task-title");
const subjectSelect = document.getElementById("task-subject");
const prioritySelect = document.getElementById("task-priority");
const dateInput = document.getElementById("task-date");
const hoursInput = document.getElementById("task-hours");
const formFeedback = document.getElementById("form-feedback");

const filterSearch = document.getElementById("filter-search");
const filterStatus = document.getElementById("filter-status");
const filterSubject = document.getElementById("filter-subject");
const clearCompletedBtn = document.getElementById("clear-completed-btn");

const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const emptyTitle = document.getElementById("empty-title");

const metricTotal = document.getElementById("metric-total");
const metricPending = document.getElementById("metric-pending");
const metricDone = document.getElementById("metric-done");
const metricHours = document.getElementById("metric-hours");
const progressText = document.getElementById("progress-text");
const progressBar = document.getElementById("progress-bar");
const progressFill = document.getElementById("progress-fill");

// 1. PERSISTENCIA SEGURA EN LOCALSTORAGE
function cargarDesdeStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Error al leer localStorage:", error);
    return [];
  }
}

function guardarEnStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(actividades));
  } catch (error) {
    console.error("No se pudo guardar en localStorage:", error);
    mostrarFeedback("Advertencia: el almacenamiento local del navegador no está disponible.", "error");
  }
}

// 2. VALIDACIÓN DE ENTRADAS
function validarFormulario(datos) {
  if (!datos.titulo || datos.titulo.length < 3) {
    return "El título debe tener al menos 3 caracteres.";
  }
  if (datos.titulo.length > 80) {
    return "El título no puede exceder los 80 caracteres.";
  }
  if (/[<>]/.test(datos.titulo)) {
    return "El título contiene caracteres no permitidos (< o >).";
  }
  if (!datos.materia) {
    return "Debes seleccionar una materia.";
  }
  if (!datos.fecha) {
    return "Debes indicar una fecha límite.";
  }
  if (Number.isNaN(datos.horas) || datos.horas < 0.5 || datos.horas > 40) {
    return "Las horas estimadas deben estar entre 0.5 y 40.";
  }
  return null;
}

function mostrarFeedback(mensaje, tipo) {
  formFeedback.textContent = mensaje;
  formFeedback.className = `feedback ${tipo}`;
  formFeedback.hidden = false;
}

// 3. CÁLCULOS Y FILTRADO
function obtenerActividadesFiltradas() {
  const texto = filterSearch.value.trim().toLowerCase();
  const estado = filterStatus.value;
  const materia = filterSubject.value;

  return actividades
    .filter((act) => {
      const coincideTexto = act.titulo.toLowerCase().includes(texto);
      const coincideEstado =
        estado === "todas" ||
        (estado === "pendientes" && !act.completada) ||
        (estado === "completadas" && act.completada);
      const coincideMateria = materia === "todas" || act.materia === materia;

      return coincideTexto && coincideEstado && coincideMateria;
    })
    .toSorted((a, b) => a.fecha.localeCompare(b.fecha));
}

function actualizarMetricas() {
  const total = actividades.length;
  const completadas = actividades.filter((a) => a.completada).length;
  const pendientes = total - completadas;
  const horasPendientes = actividades
    .filter((a) => !a.completada)
    .reduce((acc, a) => acc + a.horas, 0);

  const porcentaje = total === 0 ? 0 : Math.round((completadas / total) * 100);

  metricTotal.textContent = total;
  metricPending.textContent = pendientes;
  metricDone.textContent = completadas;
  metricHours.textContent = `${horasPendientes} h`;

  progressText.textContent = `Avance general: ${porcentaje}%`;
  progressBar.setAttribute("aria-valuenow", porcentaje);
  progressFill.style.width = `${porcentaje}%`;
}

// 4. RENDERIZADO SEGURO DEL DOM (Prevención de XSS usando textContent)
function renderizar() {
  actualizarMetricas();
  const visibles = obtenerActividadesFiltradas();
  taskList.innerHTML = "";

  if (visibles.length === 0) {
    emptyTitle.textContent =
      actividades.length === 0
        ? "No hay actividades registradas aún."
        : "Ninguna actividad coincide con los filtros actuales.";
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;
  const fragmento = document.createDocumentFragment();

  visibles.forEach((act) => {
    const li = document.createElement("li");
    li.className = `task-item ${act.completada ? "completed" : ""}`;
    li.dataset.id = act.id;

    const mainDiv = document.createElement("div");
    mainDiv.className = "task-main";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-check";
    checkbox.checked = act.completada;
    checkbox.setAttribute("aria-label", `Marcar "${act.titulo}" como completada`);

    const infoDiv = document.createElement("div");

    const titleSpan = document.createElement("span");
    titleSpan.className = "task-title";
    titleSpan.textContent = act.titulo;

    const metaDiv = document.createElement("div");
    metaDiv.className = "task-meta";

    const badge = document.createElement("span");
    badge.className = `priority-tag priority-${act.prioridad}`;
    badge.textContent = act.prioridad;

    const detailsText = document.createTextNode(
      `${act.materia} • Entrega: ${act.fecha} • ${act.horas} h`
    );

    metaDiv.append(badge, detailsText);
    infoDiv.append(titleSpan, metaDiv);
    mainDiv.append(checkbox, infoDiv);

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-delete";
    deleteBtn.textContent = "Eliminar";
    deleteBtn.setAttribute("aria-label", `Eliminar "${act.titulo}"`);

    li.append(mainDiv, deleteBtn);
    fragmento.appendChild(li);
  });

  taskList.appendChild(fragmento);
}

// 5. MANEJADORES DE EVENTOS
taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const nuevaActividad = {
    id: crypto.randomUUID(),
    titulo: titleInput.value.trim(),
    materia: subjectSelect.value,
    prioridad: prioritySelect.value,
    fecha: dateInput.value,
    horas: Number.parseFloat(hoursInput.value),
    completada: false
  };

  const error = validarFormulario(nuevaActividad);
  if (error) {
    mostrarFeedback(error, "error");
    return;
  }

  actividades.push(nuevaActividad);
  guardarEnStorage();
  renderizar();

  taskForm.reset();
  hoursInput.value = "2";
  mostrarFeedback("Actividad agregada correctamente.", "success");
  titleInput.focus();
});

// Delegación de eventos para completar o eliminar
taskList.addEventListener("click", (event) => {
  const itemLi = event.target.closest(".task-item");
  if (!itemLi) return;
  const id = itemLi.dataset.id;

  if (event.target.classList.contains("task-check")) {
    const actividad = actividades.find((a) => a.id === id);
    if (actividad) {
      actividad.completada = event.target.checked;
      guardarEnStorage();
      renderizar();
    }
  }

  if (event.target.classList.contains("btn-delete")) {
    actividades = actividades.filter((a) => a.id !== id);
    guardarEnStorage();
    renderizar();
  }
});

clearCompletedBtn.addEventListener("click", () => {
  const antes = actividades.length;
  actividades = actividades.filter((a) => !a.completada);
  if (actividades.length !== antes) {
    guardarEnStorage();
    renderizar();
  }
});

filterSearch.addEventListener("input", renderizar);
filterStatus.addEventListener("change", renderizar);
filterSubject.addEventListener("change", renderizar);

// Inicialización
renderizar();