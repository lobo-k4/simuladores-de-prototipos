(function initIndustrialSimulator() {
  const root = document.querySelector("#industrial-simulator");
  if (!root) return;

  const stages = [...root.querySelectorAll(".industrial-stage")];
  const startButton = root.querySelector("#industrial-start-button");
  const resetButton = root.querySelector("#industrial-reset-button");
  const turbidityInput = root.querySelector("#ind-lab-turbidity-in");
  const flowInput = root.querySelector("#industrial-flow");
  const hoursInput = root.querySelector("#industrial-hours");
  const linesInput = root.querySelector("#industrial-lines");
  const boilCheckbox = root.querySelector("#industrial-boil");
  const chlorineCheckbox = root.querySelector("#industrial-chlorine");

  const status = root.querySelector("#industrial-status");
  const statusText = root.querySelector("#industrial-status-text");
  const processMessage = root.querySelector("#industrial-process-message");
  const stageCounter = root.querySelector("#industrial-stage-counter");
  const progressTrack = root.querySelector(".industrial-progress-track");
  const progressValue = root.querySelector("#industrial-progress-value");
  const progressBar = root.querySelector("#industrial-progress-bar");
  const waterFlow = root.querySelector(".industrial-water-flow");

  const kpiLitersDay = root.querySelector("#ind-kpi-liters-day");
  const kpiLitersMonth = root.querySelector("#ind-kpi-liters-month");
  const kpiPeople = root.querySelector("#ind-kpi-people");
  const kpiWaterUse = root.querySelector("#ind-kpi-water-use");
  const kpiInitialInvest = root.querySelector("#ind-kpi-initial-invest");
  const kpiMonthlyCost = root.querySelector("#ind-kpi-monthly-cost");
  const kpiCostLiter = root.querySelector("#ind-kpi-cost-liter");

  const costInputs = [
    "#ind-cost-cotton",
    "#ind-cost-carbon",
    "#ind-cost-sand",
    "#ind-cost-coco",
    "#ind-cost-gravel",
    "#ind-cost-tanks",
    "#ind-cost-thermal",
    "#ind-cost-labor",
  ].map((sel) => root.querySelector(sel));
  const refillInput = root.querySelector("#ind-cost-monthly-refill");
  const electricityInput = root.querySelector("#ind-cost-electricity");
  const chlorineDoseInput = root.querySelector("#ind-cost-chlorine-dose");
  const yearsInput = root.querySelector("#ind-cost-years");

  let currentStage = 0;
  let timer = null;
  let isPaused = false;
  let focusedStage = -1;

  const num = (el, fallback = 0) => {
    const val = Number(el && el.value);
    return Number.isFinite(val) && val >= 0 ? val : fallback;
  };
  const fmt = (val, decimals = 0) => val.toLocaleString("es-BO", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const getFlowRate = () => Math.min(100, Math.max(1, num(flowInput, 25)));
  const getTurbidity = () => Math.min(120, Math.max(5, num(turbidityInput, 45)));
  const getStageDuration = () => Math.max(900, Math.round(2100 - Math.min(50, getFlowRate()) * 16));

  function sync3D(activeStage, completedCount, isRunning) {
    if (!window.industrial3D) return;
    window.industrial3D.setSimulationState({
      activeStage,
      completedCount,
      isRunning,
      turbidity: getTurbidity(),
      flowRate: getFlowRate(),
    });
  }

  function updateCalculations() {
    const flowLMin = num(flowInput, 25);
    const hours = Math.min(24, num(hoursInput, 12));
    const lines = Math.max(1, num(linesInput, 2));

    const litersDay = flowLMin * 60 * hours * lines;
    const litersMonth = litersDay * 30;
    const people = litersDay / 3;

    if (kpiLitersDay) kpiLitersDay.textContent = `${fmt(litersDay, litersDay % 1 === 0 ? 0 : 1)} L`;
    if (kpiLitersMonth) kpiLitersMonth.textContent = `${fmt(litersMonth, 0)} L`;
    if (kpiPeople) kpiPeople.textContent = fmt(people, people % 1 === 0 ? 0 : 1);

    const safeDrink = Boolean((boilCheckbox && boilCheckbox.checked) || (chlorineCheckbox && chlorineCheckbox.checked));
    if (kpiWaterUse) {
      kpiWaterUse.textContent = safeDrink ? "Para beber, con control" : "Solo uso industrial o riego";
      kpiWaterUse.classList.toggle("is-warning", !safeDrink);
    }

    const baseCost = costInputs.reduce((sum, el) => sum + num(el, 0), 0);
    const initialInvest = baseCost * lines;
    const monthlyOperating = (num(refillInput, 0) + num(electricityInput, 0) + num(chlorineDoseInput, 0)) * lines;
    const years = Math.max(0.5, num(yearsInput, 5));
    const monthlyCost = initialInvest / (years * 12) + monthlyOperating;
    const costPerLiter = litersMonth > 0 ? monthlyCost / litersMonth : 0;

    if (kpiInitialInvest) kpiInitialInvest.textContent = `Bs ${fmt(initialInvest, 0)}`;
    if (kpiMonthlyCost) kpiMonthlyCost.textContent = `Bs ${fmt(monthlyCost, 1)}`;
    if (kpiCostLiter) kpiCostLiter.textContent = `Bs ${fmt(costPerLiter, 3)}`;

    const running = timer !== null && !isPaused;
    const activeIdx = running || isPaused ? (currentStage < stages.length ? currentStage : -1) : -1;
    sync3D(activeIdx, currentStage, running);
  }

  function setStageState(index, state) {
    const stage = stages[index];
    if (!stage) return;
    const stateLabel = stage.querySelector(".stage-state");
    stage.classList.toggle("is-active", state === "active");
    stage.classList.toggle("is-done", state === "done");
    if (stateLabel) {
      stateLabel.textContent = state === "active" ? "En proceso" : state === "done" ? "Completado" : "Pendiente";
    }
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
      processMessage.textContent = "Planta industrial en régimen: distribución de agua potable activa.";
      sync3D(-1, stages.length, false);
      return;
    }

    setStageState(currentStage, "active");
    processMessage.textContent = `Etapa ${currentStage + 1} de ${stages.length}: operación industrial en curso.`;
    sync3D(currentStage, currentStage, true);
  }

  function startSimulation() {
    if (currentStage >= stages.length) return;

    if (isPaused) {
      isPaused = false;
      setStatus("running", "Simulación en curso");
      startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4h3v12H6zm5 0h3v12h-3z"/></svg> Pausar';
      startButton.setAttribute("aria-label", "Pausar simulación industrial");
      sync3D(currentStage, currentStage, true);
      timer = window.setInterval(completeStage, getStageDuration());
      return;
    }

    if (currentStage === 0) {
      setStageState(0, "active");
      processMessage.textContent = `Captando agua de río (${getTurbidity()} NTU) y lluvia hacia la rejilla.`;
    } else {
      isPaused = true;
      setStatus("paused", "Simulación en pausa");
      startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6V4Z"/></svg> Continuar';
      startButton.setAttribute("aria-label", "Continuar simulación industrial");
      clearInterval(timer);
      timer = null;
      sync3D(currentStage, currentStage, false);
      return;
    }

    setStatus("running", "Simulación en curso");
    startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4h3v12H6zm5 0h3v12h-3z"/></svg> Pausar';
    startButton.setAttribute("aria-label", "Pausar simulación industrial");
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
    processMessage.textContent = "Inicia para seguir el tratamiento industrial desde la captación hasta la red potable.";
    startButton.disabled = false;
    startButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6V4Z"/></svg> Iniciar simulación';
    startButton.setAttribute("aria-label", "Iniciar simulación industrial");
    resetButton.disabled = true;
    sync3D(-1, 0, false);
    if (window.industrial3D) window.industrial3D.resetView();
  }

  stages.forEach((stage, idx) => {
    const focus = () => {
      if (!window.industrial3D) return;
      focusedStage = focusedStage === idx ? -1 : idx;
      window.industrial3D.focusStage(focusedStage);
    };
    stage.addEventListener("click", focus);
    stage.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        focus();
      }
    });
  });

  [turbidityInput, flowInput, hoursInput, linesInput, refillInput, electricityInput, chlorineDoseInput, yearsInput, ...costInputs]
    .filter(Boolean)
    .forEach((el) => el.addEventListener("input", updateCalculations));
  [boilCheckbox, chlorineCheckbox]
    .filter(Boolean)
    .forEach((el) => el.addEventListener("change", updateCalculations));

  startButton.addEventListener("click", startSimulation);
  resetButton.addEventListener("click", resetSimulation);
  updateCalculations();
})();
