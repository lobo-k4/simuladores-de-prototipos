(function initIndustrial3D() {
  const container = document.getElementById("industrial-3d-canvas");
  const labelsLayer = document.getElementById("industrial-labels");
  const wrap = document.getElementById("industrial-stage-wrap");
  if (!container || !wrap || typeof THREE === "undefined") return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch (err) {
    wrap.classList.add("is-fallback");
    return;
  }

  wrap.classList.add("has-webgl");
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = createIndustrialSkyTexture();

  const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 180);
  const DEFAULT_CAM = { pos: new THREE.Vector3(0.5, 5.2, 26.8), target: new THREE.Vector3(0.2, 4.1, 0.2) };
  camera.position.copy(DEFAULT_CAM.pos);

  const controls = typeof THREE.OrbitControls === "function"
    ? new THREE.OrbitControls(camera, renderer.domElement)
    : null;

  if (controls) {
    controls.target.copy(DEFAULT_CAM.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 6.0;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minPolarAngle = 0.16;
    controls.update();
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = createStudioEnvMap(pmrem);

  const hemiLight = new THREE.HemisphereLight(0xedf7ff, 0x736c62, 0.55);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.32);
  sunLight.position.set(14, 24, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 70;
  sunLight.shadow.camera.left = -20;
  sunLight.shadow.camera.right = 20;
  sunLight.shadow.camera.top = 15;
  sunLight.shadow.camera.bottom = -6;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xbbe3ff, 0.36);
  rimLight.position.set(-16, 10, -12);
  scene.add(rimLight);

  // Shared materials
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2da,
    metalness: 0.84,
    roughness: 0.24,
    envMapIntensity: 1.15,
    map: createBrushedMetalTexture(),
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x4b5a66,
    metalness: 0.78,
    roughness: 0.35,
  });
  const bluePipeMat = new THREE.MeshStandardMaterial({
    color: 0x1076db,
    metalness: 0.25,
    roughness: 0.28,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xf0be18,
    metalness: 0.22,
    roughness: 0.34,
    envMapIntensity: 0.15,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf7ff,
    transparent: true,
    opacity: 0.2,
    roughness: 0.08,
    metalness: 0.05,
  });

  // 10 Stage Focus Camera Presets
  const stageFocusTargets = [
    { pos: new THREE.Vector3(-9.5, 5.2, 12.2), target: new THREE.Vector3(-10.8, 3.6, 0.0) },
    { pos: new THREE.Vector3(-6.4, 4.6, 8.6), target: new THREE.Vector3(-7.2, 3.4, 0.0) },
    { pos: new THREE.Vector3(-4.4, 4.6, 8.6), target: new THREE.Vector3(-5.1, 3.4, 0.0) },
    { pos: new THREE.Vector3(-2.3, 4.6, 8.6), target: new THREE.Vector3(-3.0, 3.4, 0.0) },
    { pos: new THREE.Vector3(-0.2, 4.6, 8.4), target: new THREE.Vector3(-0.9, 3.3, 0.0) },
    { pos: new THREE.Vector3(2.1, 4.8, 8.8), target: new THREE.Vector3(1.4, 3.6, 0.0) },
    { pos: new THREE.Vector3(4.5, 4.6, 8.6), target: new THREE.Vector3(3.8, 3.4, 0.0) },
    { pos: new THREE.Vector3(7.4, 4.8, 9.0), target: new THREE.Vector3(6.8, 3.6, 0.0) },
    { pos: new THREE.Vector3(-5.0, 2.0, 8.8), target: new THREE.Vector3(-5.2, 1.25, 2.6) },
    { pos: new THREE.Vector3(6.2, 2.6, 10.5), target: new THREE.Vector3(6.0, 1.3, 2.4) },
  ];

  const animState = {
    activeStage: -1,
    completedCount: 0,
    flowRate: 25,
    turbidity: 45,
    isRunning: false,
    autoFocus: false,
    showLabels: true,
  };

  // Build World
  buildIndustrialGround(scene);
  const intakeRig = buildRiverAndRainIntake(scene, steelMat, darkSteelMat, bluePipeMat);
  const buildingRig = buildIndustrialBuilding(scene, steelMat, darkSteelMat, bluePipeMat, yellowMat);
  const plantRig = buildIndustrialPlantDeck(scene, steelMat, darkSteelMat, bluePipeMat, yellowMat, glassMat);
  const fgRig = buildForegroundControlAndDistribution(scene, darkSteelMat, bluePipeMat);
  const flowRig = buildIndustrialFlowParticles(scene);
  const stageRings = buildDeckHighlights(scene);

  // Projected Labels matching the reference image
  const labelSpecs = [
    { text: "Captación<br><small>de agua de lluvia</small>", pos: new THREE.Vector3(-9.7, 9.75, 0.4), stage: 0 },
    { text: "Río<br><small>(Agua de entrada)</small>", pos: new THREE.Vector3(-12.7, 3.85, 0.6), stage: 0 },
    { text: "Rejilla<br><small>para sólidos grandes</small>", pos: new THREE.Vector3(-10.1, 3.45, 0.6), stage: 0 },
    { text: "Grava <small>(arriba)</small><br>Arena <small>(abajo)</small>", pos: new THREE.Vector3(-7.3, 5.35, 0.5), stage: 1 },
    { text: "Fibra<br>de coco <small>(arriba)</small>", pos: new THREE.Vector3(-5.15, 6.05, 0.5), stage: 2 },
    { text: "Carbón <small>(arriba)</small><br>Algodón <small>(abajo)</small>", pos: new THREE.Vector3(-3.0, 5.35, 0.5), stage: 3 },
    { text: "Cloración", pos: new THREE.Vector3(-0.9, 6.0, 0.5), stage: 4 },
    { text: "Ebullición en<br>horno térmico", pos: new THREE.Vector3(1.4, 5.6, 0.5), stage: 5 },
    { text: "Enfriamiento", pos: new THREE.Vector3(3.85, 6.0, 0.5), stage: 6 },
    { text: "Tanque de<br>almacenamiento", pos: new THREE.Vector3(6.8, 5.55, 0.5), stage: 7 },
    { text: "Distribución<br><small>de agua potable</small>", pos: new THREE.Vector3(6.2, 2.05, 2.75), stage: 9, kind: "sign" },
  ];

  const labelEls = labelSpecs.map((spec) => {
    const el = document.createElement("div");
    el.className = spec.kind === "sign" ? "industrial-label label-sign" : "industrial-label label-pill";
    el.dataset.stage = String(spec.stage);
    el.innerHTML = spec.text;
    labelsLayer.appendChild(el);
    return { el, spec };
  });

  // Camera Glide
  let glideGoal = null;
  if (controls) {
    controls.addEventListener("start", () => {
      glideGoal = null;
    });
  }

  function glideTo(preset) {
    glideGoal = { pos: preset.pos.clone(), target: preset.target.clone() };
  }

  const resetViewBtn = document.getElementById("industrial-btn-reset");
  const autoFocusBtn = document.getElementById("industrial-btn-autofocus");
  const labelsBtn = document.getElementById("industrial-btn-labels");

  if (resetViewBtn) resetViewBtn.addEventListener("click", () => glideTo(DEFAULT_CAM));
  if (autoFocusBtn) {
    autoFocusBtn.addEventListener("click", () => {
      animState.autoFocus = !animState.autoFocus;
      autoFocusBtn.classList.toggle("is-on", animState.autoFocus);
      autoFocusBtn.setAttribute("aria-pressed", String(animState.autoFocus));
      if (animState.autoFocus && animState.activeStage >= 0) {
        glideTo(stageFocusTargets[animState.activeStage]);
      }
    });
  }
  if (labelsBtn) {
    labelsBtn.addEventListener("click", () => {
      animState.showLabels = !animState.showLabels;
      labelsBtn.classList.toggle("is-on", animState.showLabels);
      labelsBtn.setAttribute("aria-pressed", String(animState.showLabels));
      labelsLayer.classList.toggle("is-hidden", !animState.showLabels);
    });
  }

  window.industrial3D = {
    setSimulationState({ activeStage, completedCount, isRunning, turbidity, flowRate }) {
      const stageChanged = animState.activeStage !== activeStage;
      animState.activeStage = activeStage;
      animState.completedCount = completedCount;
      animState.isRunning = isRunning;
      animState.turbidity = turbidity;
      animState.flowRate = flowRate;

      const turbRatio = Math.min(1, Math.max(0, (turbidity - 10) / 110));
      intakeRig.waterMat.color.copy(new THREE.Color(0x1a9fe4)).lerp(new THREE.Color(0x527b7e), turbRatio * 0.6);

      if (stageChanged && animState.autoFocus) {
        if (activeStage >= 0 && stageFocusTargets[activeStage]) {
          glideTo(stageFocusTargets[activeStage]);
        } else if (completedCount >= 10) {
          glideTo(DEFAULT_CAM);
        }
      }
    },
    focusStage(index) {
      if (index >= 0 && stageFocusTargets[index]) {
        glideTo(stageFocusTargets[index]);
      } else {
        glideTo(DEFAULT_CAM);
      }
    },
    resetView() {
      glideTo(DEFAULT_CAM);
    },
  };

  function resize() {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener("resize", resize);
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(resize).observe(wrap);
  resize();

  const clock = new THREE.Clock();
  const projVec = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    const speed = 0.7 + Math.min(4, animState.flowRate * 0.08);

    if (glideGoal && controls) {
      camera.position.lerp(glideGoal.pos, 0.08);
      controls.target.lerp(glideGoal.target, 0.08);
      if (camera.position.distanceTo(glideGoal.pos) < 0.06) glideGoal = null;
    }
    if (controls) controls.update();

    // River & waterfall & rain animation
    intakeRig.waterTex.offset.x += dt * 0.45 * speed;
    intakeRig.cascadeTex.offset.y -= dt * 1.9 * speed;
    intakeRig.arrow.position.y = 2.65 + Math.sin(t * 3.5) * 0.06;

    intakeRig.rainDrops.forEach((drop, idx) => {
      drop.position.y -= dt * 7.5;
      drop.position.x -= dt * 1.4;
      if (drop.position.y < 3.6) {
        drop.position.y = 10.6 + (idx % 5) * 0.45;
        drop.position.x = -12.6 + (idx % 9) * 0.72;
      }
    });

    // Furnace flames & gauges
    const ovenHot = animState.activeStage === 5 || animState.completedCount >= 6;
    plantRig.flames.forEach((f, i) => {
      const s = (ovenHot ? 1.18 : 0.85) + Math.sin(t * 11 + i * 2.1) * 0.18;
      f.scale.set(1, s, 1);
    });
    plantRig.fireLight.intensity = ovenHot ? 2.2 + Math.sin(t * 10) * 0.5 : 1.05;
    plantRig.gauges.forEach((needle, i) => {
      needle.rotation.z = -0.5 + (ovenHot ? 0.6 + Math.sin(t * 7 + i) * 0.07 : 0.15);
    });

    // Cooling fan rotation
    const coolingOn = animState.activeStage === 6 || animState.completedCount >= 7;
    plantRig.fan.rotation.z -= dt * (coolingOn ? 11 : 2.5);

    // Control room screens & distribution flow arrows
    const scadaActive = animState.activeStage === 8 || animState.isRunning || animState.completedCount >= 9;
    fgRig.screens.forEach((scr, i) => {
      scr.material.emissiveIntensity = scadaActive ? 0.85 + Math.sin(t * 4 + i) * 0.18 : 0.45;
    });
    const distOn = animState.activeStage === 9 || animState.completedCount >= 10;
    fgRig.distArrow.position.x = 9.8 + Math.sin(t * (distOn ? 5 : 2)) * 0.15;

    // Deck highlight rings
    stageRings.forEach((ring, idx) => {
      const isActive = animState.activeStage === idx;
      const isDone = idx < animState.completedCount;
      ring.visible = isActive || isDone;
      if (isActive) {
        ring.material.color.setHex(idx === 5 ? 0xf27b1d : 0x148ce8);
        ring.material.opacity = 0.55 + Math.sin(t * 4.5) * 0.2;
      } else if (isDone) {
        ring.material.color.setHex(0x28996c);
        ring.material.opacity = 0.32;
      }
    });

    // Animated water beads along industrial pipeline
    const maxProg = animState.completedCount >= 10
      ? 1
      : Math.max(0.05, (animState.completedCount + (animState.activeStage >= 0 ? 0.85 : 0)) / 10);

    flowRig.mainBeads.forEach((bead) => {
      const rate = (animState.isRunning || animState.completedCount > 0) ? 0.08 * speed : 0.025;
      bead.userData.t = (bead.userData.t + dt * rate) % maxProg;
      bead.position.copy(flowRig.mainCurve.getPointAt(bead.userData.t));
      bead.visible = bead.userData.t <= maxProg;
    });

    // Projected labels
    if (animState.showLabels) {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      labelEls.forEach(({ el, spec }) => {
        projVec.copy(spec.pos).project(camera);
        if (projVec.z > 1) {
          el.style.opacity = "0";
          return;
        }
        const x = (projVec.x * 0.5 + 0.5) * w;
        const y = (-projVec.y * 0.5 + 0.5) * h;
        el.style.opacity = "1";
        el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.classList.toggle("is-active", animState.activeStage === spec.stage);
        el.classList.toggle("is-done", spec.stage < animState.completedCount);
      });
    }

    renderer.render(scene, camera);
  }

  animate();

  // ---------------- Scene Builders ----------------

  function buildIndustrialGround(targetScene) {
    // Lower paved industrial apron
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(28, 1.4, 11.5),
      new THREE.MeshStandardMaterial({ color: 0xc2c7cd, roughness: 0.86, envMapIntensity: 0.08, map: createTileTexture() })
    );
    apron.position.set(0.2, -0.7, 1.2);
    apron.receiveShadow = true;
    targetScene.add(apron);

    // Concrete elevated process deck (y = 0..1.75, ends at z=+1.45 behind control room)
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xaeb5bd,
      roughness: 0.88,
      envMapIntensity: 0.08,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(19.2, 1.75, 4.0), deckMat);
    deck.position.set(0.2, 0.88, -0.55);
    deck.receiveShadow = true;
    targetScene.add(deck);

    // Distant green trees & lawn edges
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(30, 1.3, 4.0),
      new THREE.MeshStandardMaterial({ color: 0x52a33d, roughness: 0.9, envMapIntensity: 0.05 })
    );
    lawn.position.set(0, -0.68, 5.2);
    targetScene.add(lawn);

    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x428f2f, roughness: 0.85, envMapIntensity: 0.06 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x5db03f, roughness: 0.85, envMapIntensity: 0.06 });
    [
      [-13.5, 4.8, -4.6, 2.2], [-11.5, 5.4, -4.8, 2.4], [11.6, 3.8, -3.5, 2.2],
      [13.4, 2.8, -2.5, 1.8], [-9.2, 0.4, 3.6, 0.45], [-2.5, 0.4, 3.6, 0.42],
      [3.2, 0.4, 3.6, 0.45], [9.4, 0.4, 3.6, 0.45],
    ].forEach(([x, y, z, r], i) => {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), i % 2 === 0 ? leafMat1 : leafMat2);
      b.position.set(x, y, z);
      targetScene.add(b);
    });
  }

  function buildRiverAndRainIntake(targetScene, sMat, dMat, pMat) {
    const group = new THREE.Group();
    const waterTex = createWaterTexture();
    waterTex.repeat.set(3, 2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1a9fe4,
      roughness: 0.18,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9,
      map: waterTex,
    });

    // Upper river channel feeding waterfall + grille
    const upperRiver = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 7.6), waterMat);
    upperRiver.position.set(-12.5, 1.45, -0.5);
    group.add(upperRiver);

    const cascadeTex = createWaterTexture();
    const cascade = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x3bc2ff, transparent: true, opacity: 0.86, map: cascadeTex })
    );
    cascade.position.set(-12.3, 1.0, 2.6);
    cascade.rotation.x = -0.35;
    group.add(cascade);

    const lowerPool = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.65, 3.8), waterMat);
    lowerPool.position.set(-12.5, 0.15, 2.8);
    group.add(lowerPool);

    // Intake grille ("Rejilla para sólidos grandes")
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x8f979f, roughness: 0.78, envMapIntensity: 0.08 });
    const grilleBox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.55, 1.7), boxMat);
    grilleBox.position.set(-10.1, 2.15, 0.1);
    group.add(grilleBox);

    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8), dMat);
      bar.position.set(-10.95 + i * 0.18, 2.15, 0.7);
      group.add(bar);
    }

    // Blue intake pipe from grille to Tank 1
    const inCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-9.3, 2.25, 0),
      new THREE.Vector3(-8.4, 2.25, 0),
      new THREE.Vector3(-8.4, 3.3, 0),
      new THREE.Vector3(-7.7, 3.3, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(inCurve, 24, 0.15, 12, false), pMat));

    const arrow = createBlueArrowMesh();
    arrow.position.set(-11.4, 2.65, 0.9);
    arrow.rotation.z = -0.18;
    group.add(arrow);

    // Elevated Rainwater Collector Tank ("Captación de agua de lluvia") at upper-left
    const towerStand = new THREE.Group();
    towerStand.position.set(-9.7, 6.3, 0);
    addTankLegs(towerStand, 0.68, 1.15, dMat, dMat);
    const rainTank = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 1.55, 28), sMat);
    rainTank.position.y = 1.9;
    rainTank.castShadow = true;
    towerStand.add(rainTank);
    const rainCone = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.2, 0.35, 24), sMat);
    rainCone.position.y = 0.98;
    towerStand.add(rainCone);
    group.add(towerStand);

    // Blue vertical rainwater downpipe tying into intake manifold
    const rainPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-8.9, 8.35, 0),
      new THREE.Vector3(-8.45, 8.35, 0),
      new THREE.Vector3(-8.45, 3.3, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(rainPipeCurve, 28, 0.13, 10, false), pMat));

    // Animated rain streaks in upper-left sky
    const rainGeo = new THREE.BoxGeometry(0.03, 0.45, 0.03);
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.72 });
    const rainDrops = [];
    for (let i = 0; i < 36; i++) {
      const drop = new THREE.Mesh(rainGeo, rainMat);
      drop.position.set(-12.6 + (i % 9) * 0.72, 4.0 + (i % 6) * 1.15, 0.9 - (i % 3) * 0.4);
      drop.rotation.z = -0.18;
      group.add(drop);
      rainDrops.push(drop);
    }

    targetScene.add(group);
    return { group, waterMat, waterTex, cascadeTex, arrow, rainDrops };
  }

  function buildIndustrialBuilding(targetScene, sMat, dMat, pMat, yMat) {
    const group = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xd9dfe5,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.06,
    });
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0xbac2ca,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.06,
    });
    const officeWallMat = new THREE.MeshStandardMaterial({
      color: 0xe6dccb,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.06,
    });

    // Main plant deck back wall (y = 1.75 .. 6.2)
    const deckBack = new THREE.Mesh(new THREE.BoxGeometry(18.6, 4.5, 0.35), wallMat);
    deckBack.position.set(0.2, 4.0, -2.15);
    group.add(deckBack);

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.2, 3.8), wallMat);
    rightPillar.position.set(9.4, 5.4, -0.5);
    group.add(rightPillar);

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 3.8), wallMat);
    leftPillar.position.set(-8.9, 4.1, -0.5);
    group.add(leftPillar);

    // Mezzanine floor slab (y = 6.2)
    const mezz = new THREE.Mesh(new THREE.BoxGeometry(18.8, 0.36, 4.1), slabMat);
    mezz.position.set(0.25, 6.25, -0.45);
    group.add(mezz);

    // Yellow safety railings along deck front (y=1.75) and mezzanine (y=6.4)
    [[1.75, 1.95], [6.43, 1.5]].forEach(([ry, rz]) => {
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.07, 0.07), yMat);
      railTop.position.set(0.25, ry + 0.55, rz);
      group.add(railTop);
      for (let px = -8.6; px <= 9.0; px += 1.6) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), yMat);
        post.position.set(px, ry + 0.27, rz);
        group.add(post);
      }
    });

    // Upper mezzanine back wall + lab/office compartments
    const upperBack = new THREE.Mesh(new THREE.BoxGeometry(18.6, 3.0, 0.3), officeWallMat);
    upperBack.position.set(0.25, 7.85, -2.1);
    group.add(upperBack);

    // Miniature stainless lab tanks on upper-left mezzanine
    [-6.2, -4.4, -1.6, 1.8].forEach((lx) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.35, 18), sMat);
      tank.position.set(lx, 7.15, -0.7);
      group.add(tank);
    });

    // Upper-right office monitors
    [5.6, 7.0, 8.2].forEach((ox) => {
      const scr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.06), new THREE.MeshBasicMaterial({ color: 0x3eaef2 }));
      scr.position.set(ox, 7.35, -1.2);
      group.add(scr);
    });

    // Industrial steel roof slopes + chimneys
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3d5570, roughness: 0.65, envMapIntensity: 0.15 });
    const leftRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 4.6), roofMat);
    leftRoof.position.set(-4.5, 9.75, -0.35);
    leftRoof.rotation.z = 0.14;
    group.add(leftRoof);

    const rightRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 4.6), roofMat);
    rightRoof.position.set(5.0, 9.75, -0.35);
    rightRoof.rotation.z = -0.14;
    group.add(rightRoof);

    [4.4, 5.5].forEach((cx) => {
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.75, 16), sMat);
      chimney.position.set(cx, 10.6, -1.1);
      group.add(chimney);
    });

    // Facade Banner Signboard: "Planta Industrial de Purificación de Agua"
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.55, 0.18),
      new THREE.MeshBasicMaterial({ map: createIndustrialSignTexture() })
    );
    signBoard.position.set(0.2, 8.75, 1.55);
    group.add(signBoard);

    // Blue overflow/rain roof tie-in pipe on upper-right into Storage tank
    const roofPipe = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.6, 9.2, 1.4),
      new THREE.Vector3(4.6, 6.0, 1.4),
      new THREE.Vector3(6.8, 5.7, 0.4),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(roofPipe, 24, 0.11, 10, false), pMat));

    targetScene.add(group);
    return { group };
  }

  function buildIndustrialPlantDeck(targetScene, sMat, dMat, pMat, yMat, gMat) {
    const group = new THREE.Group();
    const deckY = 1.75; // sits on top of concrete deck!

    // Tank 1: Grava / Arena
    const t1 = createCutawayMediaTank(-7.2, deckY, sMat, dMat, gMat, [
      { key: "gravel", y: 2.12, h: 0.95 },
      { key: "sand", y: 1.15, h: 0.95 },
    ]);
    group.add(t1);

    // Tank 2: Fibra de coco
    const t2 = createCutawayMediaTank(-5.1, deckY, sMat, dMat, gMat, [
      { key: "coco", y: 1.63, h: 1.9 },
    ]);
    group.add(t2);

    // Tank 3: Carbón activado / Algodón
    const t3 = createCutawayMediaTank(-3.0, deckY, sMat, dMat, gMat, [
      { key: "carbon", y: 2.12, h: 0.95 },
      { key: "cotton", y: 1.15, h: 0.95 },
    ]);
    group.add(t3);

    // Tank 4: Cloración
    const t4 = new THREE.Group();
    t4.position.set(-0.9, deckY, 0);
    addTankLegs(t4, 0.56, 0.4, sMat, dMat);
    const cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.85, 32), sMat);
    cBody.position.y = 1.55;
    t4.add(cBody);
    const cDome = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), sMat);
    cDome.scale.set(1, 0.38, 1);
    cDome.position.y = 2.47;
    t4.add(cDome);
    const cMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.32, 20), yMat);
    cMotor.position.y = 2.86;
    t4.add(cMotor);
    const cDecal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.735, 0.735, 0.9, 20, 1, true, -0.5, 1.0),
      new THREE.MeshBasicMaterial({ map: createDropDecalTexture(false), transparent: true, depthWrite: false })
    );
    cDecal.position.y = 1.5;
    t4.add(cDecal);
    group.add(t4);

    // Tank 5: Ebullición en horno térmico
    const t5 = new THREE.Group();
    t5.position.set(1.4, deckY, 0);
    addTankLegs(t5, 0.72, 0.42, sMat, dMat);
    const hBody = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 2.55, 32), sMat);
    hBody.position.y = 1.72;
    t5.add(hBody);
    const hDome = new THREE.Mesh(new THREE.SphereGeometry(0.92, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), sMat);
    hDome.scale.set(1, 0.4, 1);
    hDome.position.y = 3.0;
    t5.add(hDome);

    const fireBack = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), new THREE.MeshBasicMaterial({ color: 0x3b1203 }));
    fireBack.position.set(0, 1.05, 0.935);
    t5.add(fireBack);
    const flames = [];
    [[-0.2, 0.82, 0.2, 0.52], [0, 0.85, 0.24, 0.68], [0.2, 0.82, 0.2, 0.5]].forEach(([fx, fy, r, h], idx) => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 10),
        new THREE.MeshBasicMaterial({ color: idx === 1 ? 0xffcb3b : 0xff6b0a })
      );
      cone.position.set(fx, fy, 0.97);
      t5.add(cone);
      flames.push(cone);
    });
    const fireLight = new THREE.PointLight(0xff6600, 1.5, 4.2);
    fireLight.position.set(0, 1.05, 1.25);
    t5.add(fireLight);

    const gauges = [];
    [2.35, 1.92].forEach((gy) => {
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.18, 20), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
      dial.position.set(0, gy, 0.935);
      t5.add(dial);
      const needle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.13, 0.02), new THREE.MeshBasicMaterial({ color: 0x203244 }));
      needle.geometry.translate(0, 0.045, 0);
      needle.position.set(0, gy, 0.95);
      t5.add(needle);
      gauges.push(needle);
    });
    group.add(t5);

    // Tank 6: Enfriamiento
    const t6 = new THREE.Group();
    t6.position.set(3.8, deckY, 0);
    addTankLegs(t6, 0.54, 0.34, sMat, dMat);
    const eBody = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.25, 1.1), sMat);
    eBody.position.set(0, 1.46, -0.08);
    t6.add(eBody);
    const coilBack = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.22), new THREE.MeshStandardMaterial({ color: 0x1c2834, roughness: 0.7 }));
    coilBack.position.set(0, 1.78, 0.48);
    t6.add(coilBack);

    const coilPts = [];
    for (let i = 0; i <= 44; i++) {
      const a = (i / 44) * Math.PI * 10;
      coilPts.push(new THREE.Vector3(Math.cos(a) * 0.3, 1.28 + (i / 44) * 1.0, 0.55 + Math.sin(a) * 0.14));
    }
    t6.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 60, 0.05, 8, false), pMat));

    const fan = new THREE.Group();
    fan.position.set(0, 0.72, 0.52);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.075, 0.02), new THREE.MeshBasicMaterial({ color: 0x16222d }));
      blade.rotation.z = (b * Math.PI) / 4;
      fan.add(blade);
    }
    t6.add(fan);
    group.add(t6);

    // Tank 7: Large Blue Industrial Storage Tank
    const t7 = new THREE.Group();
    t7.position.set(6.8, deckY, 0);
    addTankLegs(t7, 0.96, 0.4, pMat, dMat);
    const blueTankMat = new THREE.MeshStandardMaterial({ color: 0x0e77dd, metalness: 0.24, roughness: 0.28 });
    const stBody = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 2.45, 36), blueTankMat);
    stBody.position.y = 1.62;
    t7.add(stBody);
    const stDome = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), blueTankMat);
    stDome.scale.set(1, 0.38, 1);
    stDome.position.y = 2.84;
    t7.add(stDome);
    const stDecal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.265, 1.265, 1.25, 24, 1, true, -0.5, 1.0),
      new THREE.MeshBasicMaterial({ map: createDropDecalTexture(true), transparent: true, depthWrite: false })
    );
    stDecal.position.y = 1.65;
    t7.add(stDecal);
    group.add(t7);

    // Connecting horizontal blue pipes across deck
    [
      [-6.5, -5.8], [-4.4, -3.7], [-2.3, -1.6], [-0.2, 0.5], [2.3, 3.15], [4.45, 5.55],
    ].forEach(([x1, x2]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, x2 - x1, 14), pMat);
      p.rotation.z = Math.PI / 2;
      p.position.set((x1 + x2) * 0.5, deckY + 1.55, 0);
      group.add(p);
    });

    targetScene.add(group);
    return { group, flames, fireLight, gauges, fan };
  }

  function buildForegroundControlAndDistribution(targetScene, dMat, pMat) {
    const group = new THREE.Group();
    const ctrlWallMat = new THREE.MeshStandardMaterial({
      color: 0xeef2f6,
      roughness: 0.85,
      envMapIntensity: 0.08,
    });
    const backWallMat = new THREE.MeshStandardMaterial({
      color: 0xe2e7ec,
      emissive: 0x38424d,
      emissiveIntensity: 0.28,
      roughness: 0.9,
      envMapIntensity: 0.05,
    });
    const deskMat = new THREE.MeshStandardMaterial({
      color: 0xd9be93,
      roughness: 0.72,
      envMapIntensity: 0.1,
    });
    const chairMat = new THREE.MeshStandardMaterial({
      color: 0x154b82,
      roughness: 0.65,
      envMapIntensity: 0.1,
    });

    // Foreground Left: Control y Monitoreo Building (x = -8.6 .. -1.8, z = 1.55 .. 3.95)
    const ctrlBack = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.25, 0.22), backWallMat);
    ctrlBack.position.set(-5.2, 1.12, 1.66);
    group.add(ctrlBack);

    const ctrlFloor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 2.3), ctrlWallMat);
    ctrlFloor.position.set(-5.2, 0.04, 2.75);
    group.add(ctrlFloor);

    const ctrlRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 2.6), ctrlWallMat);
    ctrlRoof.position.set(-5.2, 2.32, 2.75);
    ctrlRoof.castShadow = true;
    group.add(ctrlRoof);

    const ctrlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 2.3), ctrlWallMat);
    ctrlLeft.position.set(-8.6, 1.12, 2.75);
    group.add(ctrlLeft);

    const ctrlRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 2.3), ctrlWallMat);
    ctrlRight.position.set(-1.8, 1.12, 2.75);
    group.add(ctrlRight);

    // Thin aluminum window mullions + crystal-clear glass
    [-6.9, -3.5].forEach((mx) => {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.2, 0.08), dMat);
      mullion.position.set(mx, 1.12, 3.88);
      group.add(mullion);
    });
    const ctrlGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(6.55, 2.1),
      new THREE.MeshPhysicalMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.1, roughness: 0.06 })
    );
    ctrlGlass.position.set(-5.2, 1.12, 3.86);
    group.add(ctrlGlass);

    // Long wooden operator desk + pedestals inside Control Room
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.08, 0.72), deskMat);
    deskTop.position.set(-5.2, 0.74, 2.42);
    group.add(deskTop);
    [-7.8, -6.1, -4.4, -2.7].forEach((px) => {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.7, 0.62), ctrlWallMat);
      ped.position.set(px, 0.35, 2.42);
      group.add(ped);
    });

    // 7 SCADA Desktop Monitors + 1 Upper-Right Master Wall Screen
    const screens = [];
    for (let i = 0; i < 7; i++) {
      const mx = -7.8 + i * 0.86;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), dMat);
      stand.position.set(mx, 0.86, 2.26);
      group.add(stand);

      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.48, 0.05), new THREE.MeshBasicMaterial({ color: 0x1a242e }));
      bezel.position.set(mx, 1.12, 2.26);
      group.add(bezel);

      const scrMat = new THREE.MeshStandardMaterial({
        map: createScadaScreenTexture(i),
        emissive: 0x2a8be0,
        emissiveIntensity: 0.55,
        roughness: 0.25,
      });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.42), scrMat);
      scr.position.set(mx, 1.12, 2.295);
      group.add(scr);
      screens.push(scr);
    }

    // Large wall-mounted SCADA display on upper-right inside Control Room
    const wallBezel = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 0.06), new THREE.MeshBasicMaterial({ color: 0x1a242e }));
    wallBezel.position.set(-2.95, 1.72, 1.82);
    group.add(wallBezel);
    const wallScrMat = new THREE.MeshStandardMaterial({
      map: createScadaScreenTexture(9),
      emissive: 0x2a8be0,
      emissiveIntensity: 0.65,
    });
    const wallScr = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.64), wallScrMat);
    wallScr.position.set(-2.95, 1.72, 1.86);
    group.add(wallScr);
    screens.push(wallScr);

    // 5 Ergonomic Blue Swivel Chairs in front of desk
    [-7.4, -6.3, -5.2, -4.1, -3.0].forEach((cx) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.06, 12), dMat);
      base.position.set(cx, 0.08, 2.95);
      group.add(base);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), dMat);
      stem.position.set(cx, 0.26, 2.95);
      group.add(stem);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), chairMat);
      seat.position.set(cx, 0.45, 2.95);
      group.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.48, 0.08), chairMat);
      back.position.set(cx, 0.72, 3.12);
      group.add(back);
    });

    // Warm interior light inside Control Room
    const ctrlLight = new THREE.PointLight(0xfff4e0, 0.85, 8);
    ctrlLight.position.set(-5.2, 1.95, 3.1);
    group.add(ctrlLight);

    // Mounted 3D Facade Signboard "Control y Monitoreo" on roof overhang
    const ctrlSign = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.72, 0.12),
      new THREE.MeshBasicMaterial({ map: createControlSignTexture() })
    );
    ctrlSign.position.set(-5.2, 2.22, 4.12);
    group.add(ctrlSign);

    // Low green hedge border along front of Control Room
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x4ca638, roughness: 0.88, envMapIntensity: 0.06 });
    for (let hx = -8.3; hx <= -2.1; hx += 0.62) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), hedgeMat);
      bush.position.set(hx, 0.16, 4.18);
      bush.scale.set(1.2, 0.75, 0.85);
      group.add(bush);
    }

    // Foreground Right: Distribución de agua potable manifold + thick blue exit pipeline
    const distCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(6.8, 3.2, 0.4),
      new THREE.Vector3(8.5, 3.2, 0.4),
      new THREE.Vector3(8.5, 1.0, 2.4),
      new THREE.Vector3(1.5, 1.0, 2.4),
      new THREE.Vector3(13.8, 1.0, 2.4),
    ]);
    const mainPipe = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.6, 1.0, 2.45),
        new THREE.Vector3(13.8, 1.0, 2.45),
      ]), 24, 0.28, 16, false),
      pMat
    );
    mainPipe.castShadow = true;
    group.add(mainPipe);

    const dropPipe = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(8.1, 3.1, 0),
        new THREE.Vector3(8.5, 3.1, 1.5),
        new THREE.Vector3(8.5, 1.0, 2.45),
      ]), 20, 0.22, 14, false),
      pMat
    );
    group.add(dropPipe);

    const manifoldBox = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.55, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xdfe5eb, roughness: 0.85, envMapIntensity: 0.08 })
    );
    manifoldBox.position.set(6.2, 0.85, 2.45);
    manifoldBox.castShadow = true;
    group.add(manifoldBox);

    const distArrow = createBlueArrowMesh();
    distArrow.scale.setScalar(1.1);
    distArrow.position.set(9.8, 1.0, 2.85);
    group.add(distArrow);

    targetScene.add(group);
    return { group, screens, distArrow };
  }

  function buildIndustrialFlowParticles(targetScene) {
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-10.1, 2.25, 0),
      new THREE.Vector3(-7.2, 3.3, 0),
      new THREE.Vector3(-5.1, 3.3, 0),
      new THREE.Vector3(-3.0, 3.3, 0),
      new THREE.Vector3(-0.9, 3.3, 0),
      new THREE.Vector3(1.4, 3.3, 0),
      new THREE.Vector3(3.8, 3.3, 0),
      new THREE.Vector3(6.8, 3.3, 0),
      new THREE.Vector3(8.5, 1.0, 2.45),
      new THREE.Vector3(13.2, 1.0, 2.45),
    ]);

    const beadGeo = new THREE.SphereGeometry(0.12, 10, 10);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0x3ed5ff });
    const mainBeads = [];
    for (let i = 0; i < 20; i++) {
      const b = new THREE.Mesh(beadGeo, beadMat);
      b.userData.t = i / 20;
      targetScene.add(b);
      mainBeads.push(b);
    }
    return { mainCurve, mainBeads };
  }

  function buildDeckHighlights(targetScene) {
    const spots = [
      { x: -10.5, y: 1.8, z: 0.1, r: 1.4 },
      { x: -7.2, y: 1.78, z: 0, r: 1.05 },
      { x: -5.1, y: 1.78, z: 0, r: 1.05 },
      { x: -3.0, y: 1.78, z: 0, r: 1.05 },
      { x: -0.9, y: 1.78, z: 0, r: 1.05 },
      { x: 1.4, y: 1.78, z: 0, r: 1.25 },
      { x: 3.8, y: 1.78, z: 0, r: 1.1 },
      { x: 6.8, y: 1.78, z: 0, r: 1.5 },
      { x: -5.2, y: 0.04, z: 2.35, r: 2.2 },
      { x: 6.2, y: 0.04, z: 2.45, r: 2.1 },
    ];
    return spots.map(({ x, y, z, r }) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.12, r, 40),
        new THREE.MeshBasicMaterial({ color: 0x148ce8, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, y, z);
      ring.visible = false;
      targetScene.add(ring);
      return ring;
    });
  }

  function createCutawayMediaTank(x, baseY, sMat, dMat, gMat, layers) {
    const t = new THREE.Group();
    t.position.set(x, baseY, 0);
    addTankLegs(t, 0.54, 0.34, sMat, dMat);

    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.24, 28), sMat);
    basePlate.position.y = 0.46;
    t.add(basePlate);

    const backShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.74, 2.08, 30, 1, false, 0.95, Math.PI * 2 - 1.9),
      sMat
    );
    backShell.position.y = 1.62;
    t.add(backShell);

    layers.forEach((l) => {
      const mat = new THREE.MeshStandardMaterial({
        map: createLayerTexture(l.key),
        roughness: l.key === "cotton" ? 0.95 : 0.85,
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, l.h, 24), mat);
      cyl.position.y = l.y;
      t.add(cyl);
    });

    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.73, 2.02, 22, 1, true, -0.95, 1.9), gMat);
    glass.position.y = 1.62;
    t.add(glass);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.22, 28), sMat);
    topCap.position.y = 2.75;
    t.add(topCap);

    return t;
  }

  function addTankLegs(group, r, h, sMat, dMat) {
    [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((ang) => {
      const lx = Math.cos(ang) * r;
      const lz = Math.sin(ang) * r;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 10), sMat);
      leg.position.set(lx, h * 0.5, lz);
      group.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), dMat);
      foot.position.set(lx, 0.025, lz);
      group.add(foot);
    });
  }

  function createBlueArrowMesh() {
    const s = new THREE.Shape();
    s.moveTo(-0.35, -0.14);
    s.lineTo(0.05, -0.14);
    s.lineTo(0.05, -0.28);
    s.lineTo(0.42, 0);
    s.lineTo(0.05, 0.28);
    s.lineTo(0.05, 0.14);
    s.lineTo(-0.35, 0.14);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
    geo.center();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x1586ea, emissive: 0x0a4a8c, emissiveIntensity: 0.4 }));
  }

  // ---------------- Textures ----------------

  function createIndustrialSkyTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, "#6e9dc7");
    g.addColorStop(0.42, "#97ccf2");
    g.addColorStop(1, "#e5f3fc");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "rgba(255,255,255,0.68)";
    [[90, 95, 48], [150, 92, 54], [380, 95, 48], [435, 102, 40]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createIndustrialSignTexture() {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 180;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f4f8fc";
    ctx.fillRect(0, 0, 768, 180);
    ctx.strokeStyle = "#315b85";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 760, 172);

    // Droplet + leaf icon on left
    ctx.beginPath();
    ctx.moveTo(92, 30);
    ctx.bezierCurveTo(126, 78, 146, 104, 146, 126);
    ctx.arc(92, 126, 54, 0, Math.PI, false);
    ctx.bezierCurveTo(38, 104, 58, 78, 92, 30);
    ctx.closePath();
    ctx.fillStyle = "#1686dc";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(114, 154);
    ctx.quadraticCurveTo(124, 114, 166, 106);
    ctx.quadraticCurveTo(158, 148, 114, 154);
    ctx.closePath();
    ctx.fillStyle = "#60c028";
    ctx.fill();

    ctx.fillStyle = "#11375c";
    ctx.font = "800 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Planta Industrial", 195, 68);
    ctx.fillText("de Purificación de Agua", 195, 110);
    ctx.fillStyle = "#2b6ca3";
    ctx.font = "700 22px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Agua limpia, vida segura", 195, 148);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createControlSignTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f4f8fc";
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = "#8aa5be";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 106);

    // Monitor icon on left
    ctx.fillStyle = "#192b3d";
    ctx.fillRect(36, 16, 86, 62);
    ctx.fillStyle = "#1479d4";
    ctx.fillRect(42, 22, 74, 50);
    ctx.fillStyle = "#62d0ff";
    ctx.fillRect(48, 30, 32, 14);
    ctx.fillStyle = "#80e060";
    ctx.fillRect(86, 32, 22, 18);
    ctx.fillStyle = "#192b3d";
    ctx.fillRect(72, 78, 14, 12);
    ctx.fillRect(58, 90, 42, 6);

    ctx.fillStyle = "#114685";
    ctx.font = "800 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Control y", 150, 48);
    ctx.fillText("Monitoreo", 150, 88);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createScadaScreenTexture(variant) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#0b2e59";
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = "#1967bd";
    ctx.fillRect(0, 0, 256, 24);
    ctx.fillStyle = "#79d8ff";
    ctx.fillRect(14, 36, 70, 48);
    ctx.fillStyle = "#39b5ff";
    ctx.fillRect(96, 36, 144, 22);
    ctx.fillStyle = "#63e08a";
    ctx.fillRect(96, 66, 90 + (variant % 3) * 18, 16);
    ctx.fillStyle = "#f7c744";
    ctx.fillRect(14, 98, 226, 12);
    ctx.fillStyle = "#48c2ff";
    for (let b = 0; b < 6; b++) {
      const h = 14 + ((b * 11 + variant * 7) % 24);
      ctx.fillRect(18 + b * 36, 148 - h, 22, h);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createStudioEnvMap(pmremInstance) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "#e3f1fc");
    g.addColorStop(0.45, "#6b7d8c");
    g.addColorStop(0.56, "#455461");
    g.addColorStop(0.8, "#88939c");
    g.addColorStop(1, "#9b8c79");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillRect(30, 10, 26, 108);
    ctx.fillRect(114, 10, 18, 108);
    ctx.fillRect(190, 10, 22, 108);
    const eq = new THREE.CanvasTexture(c);
    eq.mapping = THREE.EquirectangularReflectionMapping;
    eq.encoding = THREE.sRGBEncoding;
    return pmremInstance.fromEquirectangular(eq).texture;
  }

  function createBrushedMetalTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#e6edf2";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const v = 218 + ((y * 17) % 30);
      ctx.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
      ctx.fillRect(0, y, 256, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createTileTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#c8cfd6";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(110,122,134,0.35)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 4);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWaterTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1da7e8";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.34)" : "rgba(8,104,178,0.28)";
      ctx.fillRect((i * 29) % 230, (i * 41) % 240, 28, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createLayerTexture(type) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    if (type === "gravel") {
      ctx.fillStyle = "#4d555d";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 160; i++) {
        const shade = 125 + (i % 70);
        ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
        ctx.beginPath();
        ctx.ellipse((i * 37) % 256, (i * 53) % 128, 5 + (i % 5), 4 + (i % 4), i * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === "sand") {
      ctx.fillStyle = "#e1c491";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = i % 3 === 0 ? "#c89f63" : "#f3ddb2";
        ctx.fillRect((i * 47) % 256, (i * 83) % 128, 2, 2);
      }
    } else if (type === "coco") {
      ctx.fillStyle = "#8a4b1d";
      ctx.fillRect(0, 0, 256, 128);
      ctx.lineWidth = 2;
      for (let i = 0; i < 240; i++) {
        ctx.strokeStyle = i % 2 === 0 ? "#c67b36" : "#552b0b";
        const x = (i * 31) % 256;
        const y = (i * 43) % 128;
        ctx.beginPath();
        ctx.moveTo(x - 14, y - 5 + (i % 7));
        ctx.quadraticCurveTo(x, y + (i % 9) - 4, x + 15, y + 4 - (i % 6));
        ctx.stroke();
      }
    } else if (type === "carbon") {
      ctx.fillStyle = "#171e23";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 200; i++) {
        const s = 30 + (i % 26);
        ctx.fillStyle = `rgb(${s},${s + 4},${s + 7})`;
        ctx.beginPath();
        ctx.arc((i * 41) % 256, (i * 61) % 128, 4 + (i % 5), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "#eef3f7";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#dce5ec";
        ctx.beginPath();
        ctx.arc((i * 29) % 256, (i * 47) % 128, 10 + (i % 6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createDropDecalTexture(withLeaf) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");

    ctx.beginPath();
    ctx.moveTo(124, 24);
    ctx.bezierCurveTo(170, 94, 198, 134, 198, 168);
    ctx.arc(124, 168, 74, 0, Math.PI, false);
    ctx.bezierCurveTo(50, 134, 78, 94, 124, 24);
    ctx.closePath();
    ctx.fillStyle = "#178de2";
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(92, 148);
    ctx.quadraticCurveTo(95, 118, 114, 98);
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#c9f1ff";
    ctx.stroke();

    if (withLeaf) {
      ctx.beginPath();
      ctx.moveTo(150, 214);
      ctx.quadraticCurveTo(162, 152, 226, 142);
      ctx.quadraticCurveTo(214, 206, 150, 214);
      ctx.closePath();
      ctx.fillStyle = "#62c229";
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }
})();
