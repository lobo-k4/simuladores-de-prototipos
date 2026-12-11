const stages = [...document.querySelectorAll(".stage")];
const startButton = document.querySelector("#start-button");
const resetButton = document.querySelector("#reset-button");
const turbidityInput = document.querySelector("#turbidity");
const flowInput = document.querySelector("#flow");
const turbidityValue = document.querySelector("#turbidity-value");
const flowValue = document.querySelector("#flow-value");
const status = document.querySelector("#system-status");
const statusText = document.querySelector("#status-text");
const processMessage = document.querySelector("#process-message");
const stageCounter = document.querySelector("#stage-counter");
const progressTrack = document.querySelector(".progress-track");
const progressValue = document.querySelector("#progress-value");
const progressBar = document.querySelector("#progress-bar");
const waterFlow = document.querySelector(".water-flow");

let currentStage = 0;
let timer = null;
let isPaused = false;
let focusedStage = -1;
const getStageDuration = () => Math.round(2700 - Number(flowInput.value) * 600);

function sync3D(activeStage, completedCount, isRunning) {
  if (!window.water3D) return;
  window.water3D.setSimulationState({
    activeStage,
    completedCount,
    isRunning,
    turbidity: Number(turbidityInput.value),
    flowRate: Number(flowInput.value),
  });
}

function setStageState(index, state) {
  const stage = stages[index];
  const stateLabel = stage.querySelector(".stage-state");
  stage.classList.toggle("is-active", state === "active");
  stage.classList.toggle("is-done", state === "done");
  if (stateLabel) {
    stateLabel.textContent = state === "active" ? "En proceso" : state === "done" ? "Completado" : "Pendiente";
  }
}

function updateInputs() {
  turbidityValue.value = `${turbidityInput.value} NTU`;
  flowValue.value = `${Number(flowInput.value).toFixed(1)} L/min`;
  const running = timer !== null && !isPaused;
  const activeIdx = running || isPaused ? (currentStage < stages.length ? currentStage : -1) : -1;
  sync3D(activeIdx, currentStage, running);
}

function updateProgress(completed) {
  const percent = Math.round((completed / stages.length) * 100);
  progressValue.textContent = `${percent}%`;
  progressBar.style.width = `${percent}%`;
  progressTrack.setAttribute("aria-valuenow", String(percent));
  stageCounter.innerHTML = `${completed} <span>/ ${stages.length} etapas</span>`;
  if (waterFlow) {
    const flowProgress = Math.min(100, Math.max(0, (completed / (stages.length - 1)) * 100));
    waterFlow.style.strokeDashoffset = String(1000 - flowProgress * 10);
    waterFlow.classList.toggle("is-moving", completed > 0 && completed < stages.length);
  }
}

function setStatus(state, message) {
  status.className = "system-status";
  if (state) status.classList.add(`is-${state}`);
  statusText.textContent = message;
}

function completeStage() {
  if (isPaused) return;

  setStageState(currentStage, "done");
  currentStage += 1;
  updateProgress(currentStage);

  if (currentStage === stages.length) {
    clearInterval(timer);
    timer = null;
    startButton.disabled = true;
    startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6V4Z"/></svg> Simulación finalizada';
    resetButton.disabled = false;
    setStatus("complete", "Simulación completada");
    processMessage.textContent = "Recorrido finalizado. Revisa las etapas del modelo.";
    sync3D(-1, stages.length, false);
    return;
  }

  setStageState(currentStage, "active");
  processMessage.textContent = `Etapa ${currentStage + 1} de ${stages.length}: tratamiento en curso.`;
  sync3D(currentStage, currentStage, true);
}

function startSimulation() {
  if (currentStage >= stages.length) return;

  if (isPaused) {
    isPaused = false;
    setStatus("running", "Simulación en curso");
    startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4h3v12H6zm5 0h3v12h-3z"/></svg> Pausar';
    startButton.setAttribute("aria-label", "Pausar simulación");
    sync3D(currentStage, currentStage, true);
    timer = window.setInterval(completeStage, getStageDuration());
    return;
  }

  if (currentStage === 0) {
    setStageState(0, "active");
    processMessage.textContent = `Procesando agua de entrada (${turbidityInput.value} NTU).`;
  } else {
    isPaused = true;
    setStatus("paused", "Simulación en pausa");
    startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6V4Z"/></svg> Continuar';
    startButton.setAttribute("aria-label", "Continuar simulación");
    clearInterval(timer);
    timer = null;
    sync3D(currentStage, currentStage, false);
    return;
  }

  setStatus("running", "Simulación en curso");
  startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4h3v12H6zm5 0h3v12h-3z"/></svg> Pausar';
  startButton.setAttribute("aria-label", "Pausar simulación");
  turbidityInput.disabled = true;
  flowInput.disabled = true;
  resetButton.disabled = false;
  sync3D(0, 0, true);
  timer = window.setInterval(completeStage, getStageDuration());
}

function resetSimulation() {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  currentStage = 0;
  isPaused = false;
  focusedStage = -1;

  stages.forEach((_, idx) => setStageState(idx, "pending"));
  updateProgress(0);
  setStatus("", "Listo para iniciar");
  processMessage.textContent = "Inicia para ver avanzar el agua por cada etapa.";
  startButton.disabled = false;
  startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6V4Z"/></svg> Iniciar simulación';
  startButton.setAttribute("aria-label", "Iniciar simulación");
  turbidityInput.disabled = false;
  flowInput.disabled = false;
  resetButton.disabled = true;
  sync3D(-1, 0, false);
  if (window.water3D) window.water3D.resetView();
}

stages.forEach((stage, idx) => {
  const focus = () => {
    if (!window.water3D) return;
    focusedStage = focusedStage === idx ? -1 : idx;
    window.water3D.focusStage(focusedStage);
  };
  stage.addEventListener("click", focus);
  stage.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      focus();
    }
  });
});

turbidityInput.addEventListener("input", updateInputs);
flowInput.addEventListener("input", updateInputs);
startButton.addEventListener("click", startSimulation);
resetButton.addEventListener("click", resetSimulation);
updateInputs();
