(function initIntegral3D() {
  const container = document.getElementById("integral-3d-canvas");
  const labelsLayer = document.getElementById("integral-labels");
  const wrap = document.getElementById("integral-stage-wrap");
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
  scene.background = createSkyTexture();

  const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 160);
  const DEFAULT_CAM = { pos: new THREE.Vector3(0.9, 5.4, 25.4), target: new THREE.Vector3(0.2, 4.35, 0.0) };
  camera.position.copy(DEFAULT_CAM.pos);

  const controls = typeof THREE.OrbitControls === "function"
    ? new THREE.OrbitControls(camera, renderer.domElement)
    : null;

  if (controls) {
    controls.target.copy(DEFAULT_CAM.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.5;
    controls.maxDistance = 40;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minPolarAngle = 0.16;
    controls.update();
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = createStudioEnvMap(pmrem);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xf0f8ff, 0x7c7467, 0.56);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.38);
  sunLight.position.set(14, 22, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 65;
  sunLight.shadow.camera.left = -20;
  sunLight.shadow.camera.right = 20;
  sunLight.shadow.camera.top = 15;
  sunLight.shadow.camera.bottom = -5;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xbbe3ff, 0.4);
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
    metalness: 0.22,
    roughness: 0.3,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xf4c41c,
    metalness: 0.2,
    roughness: 0.32,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf7ff,
    transparent: true,
    opacity: 0.2,
    roughness: 0.08,
    metalness: 0.05,
  });

  // 9 Stage Camera Presets
  const stageFocusTargets = [
    { pos: new THREE.Vector3(-9.5, 3.0, 9.6), target: new THREE.Vector3(-10.8, 1.1, 0.2) },
    { pos: new THREE.Vector3(-6.4, 3.1, 8.2), target: new THREE.Vector3(-7.2, 1.9, 0.2) },
    { pos: new THREE.Vector3(-4.4, 3.1, 8.2), target: new THREE.Vector3(-5.1, 1.9, 0.2) },
    { pos: new THREE.Vector3(-2.3, 3.1, 8.2), target: new THREE.Vector3(-3.0, 1.9, 0.2) },
    { pos: new THREE.Vector3(-0.2, 3.0, 8.0), target: new THREE.Vector3(-0.9, 1.8, 0.2) },
    { pos: new THREE.Vector3(2.1, 3.2, 8.4), target: new THREE.Vector3(1.4, 2.0, 0.2) },
    { pos: new THREE.Vector3(4.5, 3.0, 8.2), target: new THREE.Vector3(3.8, 1.8, 0.2) },
    { pos: new THREE.Vector3(7.2, 3.2, 8.6), target: new THREE.Vector3(6.6, 2.0, 0.2) },
    { pos: new THREE.Vector3(6.8, 7.6, 15.2), target: new THREE.Vector3(6.2, 6.0, 0.0) },
  ];

  const animState = {
    activeStage: -1,
    completedCount: 0,
    flowRate: 2.5,
    turbidity: 45,
    isRunning: false,
    autoFocus: false,
    showLabels: true,
  };

  // Build World
  buildGroundAndTrees(scene);
  const riverRig = buildRiverAndIntake(scene, darkSteelMat, bluePipeMat);
  const houseRig = buildTwoStoryHouse(scene, bluePipeMat, darkSteelMat);
  const plantRig = buildPurificationPlant(scene, steelMat, darkSteelMat, bluePipeMat, yellowMat, glassMat);
  const gardenRig = buildGardenSprinklers(scene, bluePipeMat);
  const flowRig = buildIntegralFlowParticles(scene);
  const stageRings = buildStageFloorRings(scene);

  // Projected 3D Labels (styled like the blue rounded callouts in the reference)
  const labelSpecs = [
    { text: "Río<br><small>(Agua de entrada)</small>", pos: new THREE.Vector3(-12.7, 2.75, 0.7), stage: 0 },
    { text: "Rejilla<br><small>para sólidos grandes</small>", pos: new THREE.Vector3(-9.95, 2.05, 0.7), stage: 0 },
    { text: "Grava <small>(arriba)</small><br>Arena <small>(abajo)</small>", pos: new THREE.Vector3(-7.35, 3.85, 0.6), stage: 1 },
    { text: "Fibra de coco<br><small>(arriba)</small>", pos: new THREE.Vector3(-5.15, 4.65, 0.6), stage: 2 },
    { text: "Carbón <small>(arriba)</small><br>Algodón <small>(abajo)</small>", pos: new THREE.Vector3(-3.0, 3.85, 0.6), stage: 3 },
    { text: "Cloración", pos: new THREE.Vector3(-0.9, 4.55, 0.6), stage: 4 },
    { text: "Ebullición en<br>horno térmico", pos: new THREE.Vector3(1.4, 3.9, 0.6), stage: 5 },
    { text: "Enfriamiento", pos: new THREE.Vector3(3.85, 4.5, 0.6), stage: 6 },
    { text: "Tanque de<br>almacenamiento", pos: new THREE.Vector3(6.65, 3.95, 0.6), stage: 7 },
    { text: "Cocina", pos: new THREE.Vector3(3.4, 8.78, 0.6), stage: 8, kind: "room" },
    { text: "Baño", pos: new THREE.Vector3(6.9, 8.78, 0.6), stage: 8, kind: "room" },
    { text: "Ducha", pos: new THREE.Vector3(3.4, 6.55, 0.6), stage: 8, kind: "room" },
    { text: "Lavadero", pos: new THREE.Vector3(6.9, 6.55, 0.6), stage: 8, kind: "room" },
    { text: "Sistema<br>de riego", pos: new THREE.Vector3(11.6, 3.15, 0.6), stage: 8 },
  ];

  const labelEls = labelSpecs.map((spec) => {
    const el = document.createElement("div");
    el.className = spec.kind === "room" ? "integral-label label-room" : "integral-label label-pill";
    el.dataset.stage = String(spec.stage);
    el.innerHTML = spec.text;
    labelsLayer.appendChild(el);
    return { el, spec };
  });

  // Camera glide
  let glideGoal = null;
  if (controls) {
    controls.addEventListener("start", () => {
      glideGoal = null;
    });
  }

  function glideTo(preset) {
    glideGoal = { pos: preset.pos.clone(), target: preset.target.clone() };
  }

  // Wire HUD buttons
  const resetViewBtn = document.getElementById("integral-btn-reset");
  const autoFocusBtn = document.getElementById("integral-btn-autofocus");
  const labelsBtn = document.getElementById("integral-btn-labels");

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

  window.integral3D = {
    setSimulationState({ activeStage, completedCount, isRunning, turbidity, flowRate }) {
      const stageChanged = animState.activeStage !== activeStage;
      animState.activeStage = activeStage;
      animState.completedCount = completedCount;
      animState.isRunning = isRunning;
      animState.turbidity = turbidity;
      animState.flowRate = flowRate;

      const turbRatio = Math.min(1, Math.max(0, (turbidity - 10) / 110));
      riverRig.waterMat.color.copy(new THREE.Color(0x1a9fe4)).lerp(new THREE.Color(0x557b7e), turbRatio * 0.6);

      if (stageChanged && animState.autoFocus) {
        if (activeStage >= 0 && stageFocusTargets[activeStage]) {
          glideTo(stageFocusTargets[activeStage]);
        } else if (completedCount >= 9) {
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
    const speed = 0.6 + animState.flowRate * 0.35;

    if (glideGoal && controls) {
      camera.position.lerp(glideGoal.pos, 0.08);
      controls.target.lerp(glideGoal.target, 0.08);
      if (camera.position.distanceTo(glideGoal.pos) < 0.06) glideGoal = null;
    }
    if (controls) controls.update();

    // River water movement
    riverRig.waterTex.offset.x += dt * 0.45 * speed;
    riverRig.arrow.position.y = 1.65 + Math.sin(t * 3.5) * 0.06;

    // Furnace flames & gauges
    const ovenHot = animState.activeStage === 5 || animState.completedCount >= 6;
    plantRig.flames.forEach((f, i) => {
      const s = (ovenHot ? 1.15 : 0.85) + Math.sin(t * 11 + i * 2.1) * 0.18;
      f.scale.set(1, s, 1);
    });
    plantRig.fireLight.intensity = ovenHot ? 2.2 + Math.sin(t * 10) * 0.5 : 1.1;
    plantRig.gauges.forEach((needle, i) => {
      needle.rotation.z = -0.5 + (ovenHot ? 0.6 + Math.sin(t * 7 + i) * 0.07 : 0.15);
    });

    // Cooling fan rotation
    const coolingOn = animState.activeStage === 6 || animState.completedCount >= 7;
    plantRig.fan.rotation.z -= dt * (coolingOn ? 11 : 2.5);

    // House shower & garden sprinklers
    const distributionOn = animState.activeStage === 8 || animState.completedCount >= 9;
    houseRig.showerDropGroup.visible = distributionOn;
    houseRig.showerDropGroup.children.forEach((drop, i) => {
      drop.position.y = 5.45 - ((t * 1.6 + i * 0.22) % 0.72);
    });

    gardenRig.sprays.forEach((spray, idx) => {
      spray.visible = true;
      const pulse = distributionOn ? 1.0 + Math.sin(t * 8 + idx) * 0.12 : 0.65 + Math.sin(t * 4 + idx) * 0.06;
      spray.scale.set(pulse, distributionOn ? 1.05 : 0.65, pulse);
      spray.material.opacity = distributionOn ? 0.68 : 0.34;
    });
    gardenRig.arrow.position.y = 0.6 + Math.sin(t * 3.5) * 0.04;

    // Floor highlight rings
    stageRings.forEach((ring, idx) => {
      const isActive = animState.activeStage === idx;
      const isDone = idx < animState.completedCount;
      ring.visible = isActive || isDone;
      if (isActive) {
        ring.material.color.setHex(idx === 5 ? 0xf27b1d : 0x148ce8);
        ring.material.opacity = 0.5 + Math.sin(t * 4.5) * 0.2;
      } else if (isDone) {
        ring.material.color.setHex(0x28996c);
        ring.material.opacity = 0.32;
      }
    });

    // Animated water beads through the entire system
    const maxProg = animState.completedCount >= 9
      ? 1
      : Math.max(0.05, (animState.completedCount + (animState.activeStage >= 0 ? 0.85 : 0)) / 9);

    flowRig.mainBeads.forEach((bead) => {
      const rate = (animState.isRunning || animState.completedCount > 0) ? 0.08 * speed : 0.025;
      bead.userData.t = (bead.userData.t + dt * rate) % maxProg;
      bead.position.copy(flowRig.mainCurve.getPointAt(bead.userData.t));
      bead.visible = bead.userData.t <= maxProg;
    });

    flowRig.houseBeads.forEach((bead) => {
      bead.visible = distributionOn;
      if (distributionOn) {
        bead.userData.t = (bead.userData.t + dt * 0.22 * speed) % 1;
        bead.position.copy(flowRig.houseCurve.getPointAt(bead.userData.t));
      }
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

  function buildGroundAndTrees(targetScene) {
    // Concrete patio floor under plant
    const patio = new THREE.Mesh(
      new THREE.BoxGeometry(20.5, 1.4, 8.6),
      new THREE.MeshStandardMaterial({ color: 0xc2c8ce, roughness: 0.82, map: createTileTexture() })
    );
    patio.position.set(-0.5, -0.7, 0.2);
    patio.receiveShadow = true;
    targetScene.add(patio);

    // Grass lawn on right garden & river bank
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 1.4, 9.6),
      new THREE.MeshStandardMaterial({ color: 0x4b9e38, roughness: 0.9 })
    );
    lawn.position.set(13.2, -0.72, 0.2);
    lawn.receiveShadow = true;
    targetScene.add(lawn);

    const leftBank = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 1.2, 9.6),
      new THREE.MeshStandardMaterial({ color: 0x628b48, roughness: 0.9 })
    );
    leftBank.position.set(-13.8, -0.75, 0.2);
    targetScene.add(leftBank);

    // Decorative green foliage clusters around left & right
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x439130, roughness: 0.85 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x5fb341, roughness: 0.85 });
    [
      [-13.5, 2.5, -4.2, 2.2], [-11.5, 3.8, -4.6, 2.5], [10.6, 4.2, -4.0, 2.4],
      [12.8, 3.1, -3.5, 2.1], [13.5, 0.8, 1.8, 0.8], [10.2, 0.6, 2.1, 0.65],
    ].forEach(([x, y, z, r], i) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), i % 2 === 0 ? leafMat1 : leafMat2);
      bush.position.set(x, y, z);
      bush.castShadow = true;
      targetScene.add(bush);
    });
  }

  function buildRiverAndIntake(targetScene, dMat, pMat) {
    const group = new THREE.Group();
    const waterTex = createWaterTexture();
    waterTex.repeat.set(3, 2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1a9fe4,
      roughness: 0.16,
      metalness: 0.22,
      transparent: true,
      opacity: 0.9,
      map: waterTex,
    });

    // River channel
    const river = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.85, 9.2), waterMat);
    river.position.set(-12.5, 0.05, 0.4);
    river.receiveShadow = true;
    group.add(river);

    // Riverbank rocks
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7b8085, roughness: 0.88 });
    [[-11.2, 0.55, 2.3, 0.42], [-12.8, 0.6, 2.5, 0.48], [-10.8, 0.55, -1.6, 0.38]].forEach(([rx, ry, rz, rr]) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 0), rockMat);
      rock.position.set(rx, ry, rz);
      group.add(rock);
    });

    // Intake grille box ("Rejilla para sólidos grandes")
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.72, metalness: 0.2 });
    const boxBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.35, 1.65), boxMat);
    boxBase.position.set(-9.95, 0.68, 0.1);
    boxBase.castShadow = true;
    group.add(boxBase);

    const boxWater = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.9, 1.42), waterMat);
    boxWater.position.set(-9.95, 0.96, 0.1);
    group.add(boxWater);

    // Front vertical steel grille bars
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.25, 0.12), dMat);
    frame.position.set(-10.75, 0.72, 0.55);
    group.add(frame);

    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.15, 8), dMat);
      bar.position.set(-10.75 + i * 0.17, 0.72, 0.68);
      group.add(bar);
    }

    // Blue intake pipe from grille to Tank 1
    const inPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.1, 14), pMat);
    inPipe.rotation.z = Math.PI / 2;
    inPipe.position.set(-8.5, 1.05, 0);
    inPipe.castShadow = true;
    group.add(inPipe);

    // 3D Blue directional arrow from river to grille
    const arrow = createBlueArrowMesh();
    arrow.position.set(-11.4, 1.65, 0.85);
    arrow.rotation.z = -0.18;
    group.add(arrow);

    targetScene.add(group);
    return { group, waterMat, waterTex, arrow };
  }

  function buildPurificationPlant(targetScene, sMat, dMat, pMat, yMat, gMat) {
    const group = new THREE.Group();

    // Tank 1: Grava (arriba) / Arena (abajo) at x = -7.2
    const t1 = createCutawayMediaTank(-7.2, sMat, dMat, gMat, [
      { key: "gravel", y: 2.38, h: 1.05 },
      { key: "sand", y: 1.32, h: 1.05 },
    ]);
    // 3D gravel pebbles inside upper half
    const pebbleGeo = new THREE.DodecahedronGeometry(0.085, 0);
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x8b9299, roughness: 0.8 });
    for (let i = 0; i < 18; i++) {
      const ang = -0.8 + (i / 17) * 1.6;
      const p = new THREE.Mesh(pebbleGeo, pebbleMat);
      p.position.set(Math.sin(ang) * 0.66, 2.0 + ((i * 29) % 10) * 0.075, Math.cos(ang) * 0.66);
      t1.add(p);
    }
    group.add(t1);

    // Tank 2: Fibra de coco at x = -5.1
    const t2 = createCutawayMediaTank(-5.1, sMat, dMat, gMat, [
      { key: "coco", y: 1.85, h: 2.1 },
    ]);
    group.add(t2);

    // Tank 3: Carbón activado (arriba) / Algodón (abajo) at x = -3.0
    const t3 = createCutawayMediaTank(-3.0, sMat, dMat, gMat, [
      { key: "carbon", y: 2.38, h: 1.05 },
      { key: "cotton", y: 1.32, h: 1.05 },
    ]);
    const puffMat = new THREE.MeshStandardMaterial({ color: 0xf6f9fc, roughness: 0.94 });
    for (let i = 0; i < 12; i++) {
      const ang = -0.75 + (i / 11) * 1.5;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), puffMat);
      puff.position.set(Math.sin(ang) * 0.64, 0.95 + (i % 3) * 0.25, Math.cos(ang) * 0.64);
      t3.add(puff);
    }
    group.add(t3);

    // Tank 4: Cloración at x = -0.9
    const t4 = new THREE.Group();
    t4.position.set(-0.9, 0, 0);
    addTankLegs(t4, 0.56, 0.45, sMat, dMat);
    const cCone = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.22, 0.35, 28), sMat);
    cCone.position.y = 0.6;
    t4.add(cCone);
    const cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.9, 32), sMat);
    cBody.position.y = 1.72;
    cBody.castShadow = true;
    t4.add(cBody);
    const cDome = new THREE.Mesh(new THREE.SphereGeometry(0.72, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), sMat);
    cDome.scale.set(1, 0.38, 1);
    cDome.position.y = 2.67;
    t4.add(cDome);
    // Yellow dosing motor cap on top
    const cMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.34, 20), yMat);
    cMotor.position.y = 3.08;
    t4.add(cMotor);
    const cDecal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.735, 0.735, 0.95, 20, 1, true, -0.5, 1.0),
      new THREE.MeshBasicMaterial({ map: createDropDecalTexture(false), transparent: true, depthWrite: false })
    );
    cDecal.position.y = 1.65;
    t4.add(cDecal);
    group.add(t4);

    // Tank 5: Ebullición en horno térmico at x = 1.4
    const t5 = new THREE.Group();
    t5.position.set(1.4, 0, 0);
    addTankLegs(t5, 0.74, 0.48, sMat, dMat);
    const hBody = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.75, 36), sMat);
    hBody.position.y = 1.85;
    hBody.castShadow = true;
    t5.add(hBody);
    const hDome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), sMat);
    hDome.scale.set(1, 0.42, 1);
    hDome.position.y = 3.22;
    t5.add(hDome);
    const hCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.35, 20), dMat);
    hCap.position.y = 3.68;
    t5.add(hCap);

    // Fire chamber recessed window at bottom front of boiler
    const fireFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.08, 0.16), dMat);
    fireFrame.position.set(0, 1.15, 0.88);
    t5.add(fireFrame);
    const fireBack = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.92),
      new THREE.MeshBasicMaterial({ color: 0x3b1203 })
    );
    fireBack.position.set(0, 1.15, 0.965);
    t5.add(fireBack);

    const flameMat1 = new THREE.MeshBasicMaterial({ color: 0xff6b0a });
    const flameMat2 = new THREE.MeshBasicMaterial({ color: 0xffcb3b });
    const flames = [];
    [[-0.2, 0.92, 0.22, 0.55], [0, 0.95, 0.26, 0.72], [0.2, 0.92, 0.22, 0.52]].forEach(([fx, fy, r, h], idx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), idx === 1 ? flameMat2 : flameMat1);
      cone.position.set(fx, fy, 1.0);
      t5.add(cone);
      flames.push(cone);
    });
    const fireLight = new THREE.PointLight(0xff6600, 1.6, 4.5);
    fireLight.position.set(0, 1.15, 1.25);
    t5.add(fireLight);

    // 2 Round temperature/pressure gauges above fire door
    const gauges = [];
    [2.52, 2.08].forEach((gy) => {
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
      dial.position.set(0, gy, 0.965);
      t5.add(dial);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 20), dMat);
      rim.position.set(0, gy, 0.965);
      t5.add(rim);
      const needle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.02), new THREE.MeshBasicMaterial({ color: 0x203244 }));
      needle.geometry.translate(0, 0.05, 0);
      needle.position.set(0, gy, 0.98);
      t5.add(needle);
      gauges.push(needle);
    });
    group.add(t5);

    // Tank 6: Enfriamiento (cooling coil + bottom fan) at x = 3.8
    const t6 = new THREE.Group();
    t6.position.set(3.8, 0, 0);
    addTankLegs(t6, 0.55, 0.35, sMat, dMat);
    const eBack = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.35, 1.15), sMat);
    eBack.position.set(0, 1.52, -0.1);
    eBack.castShadow = true;
    t6.add(eBack);
    // Dark inner cavity for cooling coil
    const coilBack = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x1c2834, roughness: 0.7 })
    );
    coilBack.position.set(0, 1.85, 0.485);
    t6.add(coilBack);

    // 3D Helical blue cooling coil
    const coilPts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 10;
      coilPts.push(new THREE.Vector3(Math.cos(a) * 0.32, 1.32 + (i / 48) * 1.05, 0.55 + Math.sin(a) * 0.14));
    }
    const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 64, 0.055, 10, false), pMat);
    t6.add(coil);

    // Yellow motor cap on top
    const eTop = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.3, 20), yMat);
    eTop.position.set(0, 2.84, -0.05);
    t6.add(eTop);

    // Circular cooling fan grille at bottom front
    const fanHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 24), dMat);
    fanHousing.rotation.x = Math.PI / 2;
    fanHousing.position.set(0, 0.76, 0.48);
    t6.add(fanHousing);
    const fan = new THREE.Group();
    fan.position.set(0, 0.76, 0.55);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: 0x16222d }));
      blade.rotation.z = (b * Math.PI) / 4;
      fan.add(blade);
    }
    t6.add(fan);
    group.add(t6);

    // Tank 7: Large Blue Tanque de almacenamiento at x = 6.6
    const t7 = new THREE.Group();
    t7.position.set(6.6, 0, 0);
    addTankLegs(t7, 0.92, 0.42, pMat, dMat);
    const blueTankMat = new THREE.MeshStandardMaterial({
      color: 0x0e77dd,
      metalness: 0.24,
      roughness: 0.28,
    });
    const stBody = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 2.35, 36), blueTankMat);
    stBody.position.y = 1.62;
    stBody.castShadow = true;
    t7.add(stBody);
    const stDome = new THREE.Mesh(new THREE.SphereGeometry(1.18, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), blueTankMat);
    stDome.scale.set(1, 0.38, 1);
    stDome.position.y = 2.79;
    t7.add(stDome);
    const stCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 20), dMat);
    stCap.position.y = 3.28;
    t7.add(stCap);
    // Droplet + Green Leaf emblem
    const stDecal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.195, 1.195, 1.25, 24, 1, true, -0.5, 1.0),
      new THREE.MeshBasicMaterial({ map: createDropDecalTexture(true), transparent: true, depthWrite: false })
    );
    stDecal.position.y = 1.65;
    t7.add(stDecal);
    group.add(t7);

    // Connecting blue pipes between all 7 tanks
    const pipeLinks = [
      [[-6.5, 1.65, 0], [-5.8, 1.65, 0]],
      [[-4.4, 1.65, 0], [-3.7, 1.65, 0]],
      [[-2.3, 1.65, 0], [-1.6, 1.65, 0]],
      [[-0.2, 1.65, 0], [0.5, 1.65, 0]],
      [[2.3, 1.65, 0], [3.15, 1.65, 0]],
      [[4.45, 1.65, 0], [5.45, 1.65, 0]],
    ];
    pipeLinks.forEach(([a, b]) => {
      const len = b[0] - a[0];
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, len, 14), pMat);
      p.rotation.z = Math.PI / 2;
      p.position.set((a[0] + b[0]) * 0.5, a[1], 0);
      p.castShadow = true;
      group.add(p);
    });

    // Overhead supply pipe branching up to house & right to garden sprinklers
    const distCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(7.75, 2.55, 0),
      new THREE.Vector3(8.4, 2.55, 0),
      new THREE.Vector3(8.4, 4.45, 0),
      new THREE.Vector3(2.2, 4.45, 0),
      new THREE.Vector3(-4.2, 4.45, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(distCurve, 40, 0.12, 12, false), pMat));

    targetScene.add(group);
    return { group, flames, fireLight, gauges, fan };
  }

  function buildTwoStoryHouse(targetScene, pMat, dMat) {
    const group = new THREE.Group();
    const groundWallMat = new THREE.MeshStandardMaterial({
      color: 0xb7bec6,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.06,
    });
    const upperWallMat = new THREE.MeshStandardMaterial({
      color: 0xe6d2b5,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.06,
    });
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0xc2b6a4,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.08,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x9e5e2b,
      roughness: 0.78,
      envMapIntensity: 0.12,
    });
    const tileMat = new THREE.MeshStandardMaterial({
      color: 0x7cbde0,
      roughness: 0.55,
      envMapIntensity: 0.12,
    });

    // Ground floor back wall behind purification plant
    const groundBack = new THREE.Mesh(new THREE.BoxGeometry(17.8, 4.6, 0.35), groundWallMat);
    groundBack.position.set(0.2, 2.3, -2.15);
    groundBack.receiveShadow = true;
    group.add(groundBack);

    // Left pillar & right wall supporting 2nd floor
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.6, 3.6), groundWallMat);
    leftPillar.position.set(-8.6, 2.3, -0.5);
    group.add(leftPillar);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9.2, 3.8), upperWallMat);
    rightWall.position.set(9.0, 4.6, -0.5);
    group.add(rightWall);

    const leftUpperWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.4, 3.6), upperWallMat);
    leftUpperWall.position.set(-8.6, 6.95, -0.5);
    group.add(leftUpperWall);

    // 2nd floor slab
    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.42, 4.2), slabMat);
    floor2.position.set(0.2, 4.65, -0.4);
    group.add(floor2);

    // 2nd floor back wall
    const back2 = new THREE.Mesh(new THREE.BoxGeometry(18.0, 4.4, 0.32), upperWallMat);
    back2.position.set(0.2, 6.95, -2.15);
    group.add(back2);

    // Room dividers on 2nd floor
    [-2.4, 1.5, 5.1].forEach((dx) => {
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.3, 3.5), upperWallMat);
      div.position.set(dx, 6.9, -0.5);
      group.add(div);
    });

    // Horizontal divider on right half (separating Cocina/Baño top from Ducha/Lavadero bottom)
    const midShelf = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.24, 3.5), slabMat);
    midShelf.position.set(5.2, 6.85, -0.5);
    group.add(midShelf);

    // Bedroom window + painting + bed (left-center)
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.5, 0.14), dMat);
    winFrame.position.set(-7.1, 6.9, -1.9);
    group.add(winFrame);
    const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 2.25), new THREE.MeshBasicMaterial({ color: 0xaee0fb }));
    winGlass.position.set(-7.1, 6.9, -1.82);
    group.add(winGlass);

    const bedHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.4, 1.85), woodMat);
    bedHead.position.set(-5.45, 5.55, -0.85);
    group.add(bedHead);
    const bedBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.52, 1.8), woodMat);
    bedBase.position.set(-4.3, 5.15, -0.85);
    group.add(bedBase);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.35, 1.7), new THREE.MeshStandardMaterial({ color: 0x3b78b8, envMapIntensity: 0.1 }));
    mattress.position.set(-4.3, 5.55, -0.85);
    group.add(mattress);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 1.3), new THREE.MeshStandardMaterial({ color: 0xffffff, envMapIntensity: 0.1 }));
    pillow.position.set(-5.1, 5.8, -0.85);
    group.add(pillow);
    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.08), woodMat);
    artFrame.position.set(-4.2, 7.3, -1.95);
    group.add(artFrame);
    const artCanvas = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.68), new THREE.MeshBasicMaterial({ color: 0x9cd39a }));
    artCanvas.position.set(-4.2, 7.3, -1.9);
    group.add(artCanvas);

    // Balcony railing on far left 2nd floor
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 0.08), new THREE.MeshPhysicalMaterial({ color: 0xc2e9fc, transparent: true, opacity: 0.5 }));
    rail.position.set(-7.3, 5.3, 1.3);
    group.add(rail);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.08, 0.12), dMat);
    railTop.position.set(-7.3, 5.74, 1.3);
    group.add(railTop);

    // Center Bathroom wall tile & mirror
    const centerTile = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.1), tileMat);
    centerTile.position.set(-0.45, 6.9, -1.96);
    group.add(centerTile);
    const mirror = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ color: 0xeaf6ff }));
    mirror.position.set(0.45, 7.2, -1.94);
    group.add(mirror);
    const centerVanity = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.7), new THREE.MeshStandardMaterial({ color: 0xe6ecf0, envMapIntensity: 0.1 }));
    centerVanity.position.set(0.45, 5.25, -1.35);
    group.add(centerVanity);

    // Room 1: Cocina (top middle-right)
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.72, 0.9), woodMat);
    counter.position.set(3.3, 7.32, -1.35);
    group.add(counter);
    const sinkTap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8), dMat);
    sinkTap.position.set(3.3, 7.82, -1.55);
    group.add(sinkTap);
    const upperCab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.68, 0.55), woodMat);
    upperCab.position.set(3.3, 8.55, -1.65);
    group.add(upperCab);

    // Room 2: Baño (top far-right)
    const bathTile = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.9), tileMat);
    bathTile.position.set(7.0, 7.9, -1.96);
    group.add(bathTile);
    const toilet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.65), new THREE.MeshStandardMaterial({ color: 0xf4f7fa, envMapIntensity: 0.1 }));
    toilet.position.set(6.3, 7.3, -1.2);
    group.add(toilet);
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.7, 0.65), new THREE.MeshStandardMaterial({ color: 0xe9eef2, envMapIntensity: 0.1 }));
    vanity.position.set(7.5, 7.32, -1.2);
    group.add(vanity);
    const bathMirror = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.7), new THREE.MeshBasicMaterial({ color: 0xeaf6ff }));
    bathMirror.position.set(7.5, 8.15, -1.93);
    group.add(bathMirror);

    // Room 3: Ducha (bottom middle-right) + animated shower drops
    const showerTile = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.9), tileMat);
    showerTile.position.set(3.3, 5.8, -1.96);
    group.add(showerTile);
    const showerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.55, 0.08),
      new THREE.MeshPhysicalMaterial({ color: 0xd5effc, transparent: true, opacity: 0.48 })
    );
    showerGlass.position.set(3.3, 5.65, -0.5);
    group.add(showerGlass);
    const showerDropGroup = new THREE.Group();
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x35c2ff });
    for (let i = 0; i < 6; i++) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), dropMat);
      drop.position.set(3.1 + (i % 3) * 0.2, 5.4, -1.0 + Math.floor(i / 3) * 0.2);
      showerDropGroup.add(drop);
    }
    showerDropGroup.visible = false;
    group.add(showerDropGroup);

    // Room 4: Lavadero (bottom far-right)
    const washer = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.92, 0.78), new THREE.MeshStandardMaterial({ color: 0xebeef2, envMapIntensity: 0.1 }));
    washer.position.set(6.2, 5.32, -1.2);
    group.add(washer);
    const washerDoor = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), dMat);
    washerDoor.position.set(6.2, 5.32, -0.8);
    group.add(washerDoor);
    const laundrySink = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.78, 0.65), new THREE.MeshStandardMaterial({ color: 0xdce3ea, envMapIntensity: 0.1 }));
    laundrySink.position.set(7.5, 5.26, -1.2);
    group.add(laundrySink);

    // Vertical blue supply risers feeding the 4 rooms
    [1.85, 5.15].forEach((rx) => {
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 10), pMat);
      riser.position.set(rx, 6.45, 0.9);
      group.add(riser);
    });

    // Gentle warm interior fill lights (balanced so matte walls don't clip to white)
    const roomLight1 = new THREE.PointLight(0xffe4bd, 0.42, 11);
    roomLight1.position.set(-4.2, 7.6, 0.8);
    group.add(roomLight1);
    const roomLight2 = new THREE.PointLight(0xffe8c6, 0.42, 11);
    roomLight2.position.set(5.2, 7.6, 0.8);
    group.add(roomLight2);

    // Pitched Roof with Wood Trim + Visible Blue Solar Panels
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3a4856, roughness: 0.68 });
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 4.8), roofMat);
    leftSlope.position.set(-4.65, 10.05, -0.35);
    leftSlope.rotation.z = 0.21;
    group.add(leftSlope);

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 4.8), roofMat);
    rightSlope.position.set(5.15, 10.05, -0.35);
    rightSlope.rotation.z = -0.21;
    group.add(rightSlope);

    const woodBeam = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.24, 0.35), woodMat);
    woodBeam.position.set(0.25, 9.1, 1.72);
    group.add(woodBeam);

    // Solar panels tilted forward on roof so grid cells are clearly visible
    const solarMat = new THREE.MeshStandardMaterial({
      color: 0x16529c,
      emissive: 0x0a2b59,
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.22,
      map: createSolarTexture(),
    });
    const solarLeft = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 2.5), solarMat);
    solarLeft.position.set(-2.2, 10.95, 0.25);
    solarLeft.rotation.set(0.45, 0, 0.21);
    group.add(solarLeft);

    const solarRight = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 2.5), solarMat);
    solarRight.position.set(2.7, 10.95, 0.25);
    solarRight.rotation.set(0.45, 0, -0.21);
    group.add(solarRight);

    targetScene.add(group);
    return { group, showerDropGroup };
  }

  function buildGardenSprinklers(targetScene, pMat) {
    const group = new THREE.Group();

    // Blue supply pipe running out from storage tank into garden
    const gardenPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5.0, 12), pMat);
    gardenPipe.rotation.z = Math.PI / 2;
    gardenPipe.position.set(10.2, 0.6, 0.4);
    group.add(gardenPipe);

    const arrow = createBlueArrowMesh();
    arrow.scale.setScalar(0.85);
    arrow.position.set(12.9, 0.6, 0.6);
    group.add(arrow);

    const sprays = [];
    const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x222930, roughness: 0.6 });
    const sprayMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      map: createSprayTexture(),
      depthWrite: false,
    });

    [[10.6, 0.8], [12.1, -0.4]].forEach(([sx, sz]) => {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.42, 12), nozzleMat);
      head.position.set(sx, 0.2, sz);
      group.add(head);

      const spray = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.6, 20, 1, true), sprayMat.clone());
      spray.rotation.x = Math.PI;
      spray.position.set(sx, 1.2, sz);
      group.add(spray);
      sprays.push(spray);
    });

    targetScene.add(group);
    return { group, sprays, arrow };
  }

  function buildIntegralFlowParticles(targetScene) {
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-9.95, 1.05, 0),
      new THREE.Vector3(-7.2, 1.65, 0),
      new THREE.Vector3(-5.1, 1.65, 0),
      new THREE.Vector3(-3.0, 1.65, 0),
      new THREE.Vector3(-0.9, 1.65, 0),
      new THREE.Vector3(1.4, 1.65, 0),
      new THREE.Vector3(3.8, 1.65, 0),
      new THREE.Vector3(6.6, 1.65, 0),
      new THREE.Vector3(8.4, 2.55, 0),
      new THREE.Vector3(10.6, 0.6, 0.4),
    ]);

    const houseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(8.4, 2.55, 0),
      new THREE.Vector3(8.4, 4.45, 0),
      new THREE.Vector3(5.15, 4.45, 0.9),
      new THREE.Vector3(5.15, 8.2, 0.9),
      new THREE.Vector3(1.85, 8.2, 0.9),
      new THREE.Vector3(1.85, 5.2, 0.9),
    ]);

    const beadGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0x3ed5ff });

    const mainBeads = [];
    for (let i = 0; i < 18; i++) {
      const b = new THREE.Mesh(beadGeo, beadMat);
      b.userData.t = i / 18;
      targetScene.add(b);
      mainBeads.push(b);
    }

    const houseBeads = [];
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(beadGeo, beadMat);
      b.userData.t = i / 8;
      b.visible = false;
      targetScene.add(b);
      houseBeads.push(b);
    }

    return { mainCurve, mainBeads, houseCurve, houseBeads };
  }

  function buildStageFloorRings(targetScene) {
    const spots = [
      { x: -10.5, r: 1.5 },
      { x: -7.2, r: 1.05 },
      { x: -5.1, r: 1.05 },
      { x: -3.0, r: 1.05 },
      { x: -0.9, r: 1.05 },
      { x: 1.4, r: 1.25 },
      { x: 3.8, r: 1.1 },
      { x: 6.6, r: 1.45 },
      { x: 11.4, r: 1.7 },
    ];
    return spots.map(({ x, r }) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.12, r, 40),
        new THREE.MeshBasicMaterial({ color: 0x148ce8, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.03, 0);
      ring.visible = false;
      targetScene.add(ring);
      return ring;
    });
  }

  function createCutawayMediaTank(x, sMat, dMat, gMat, layers) {
    const t = new THREE.Group();
    t.position.set(x, 0, 0);
    addTankLegs(t, 0.54, 0.35, sMat, dMat);

    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 28), sMat);
    basePlate.position.y = 0.5;
    t.add(basePlate);

    // Outer stainless back arc + curved glass front
    const backShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.74, 2.3, 30, 1, false, 0.95, Math.PI * 2 - 1.9),
      sMat
    );
    backShell.position.y = 1.78;
    backShell.castShadow = true;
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

    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.73, 0.73, 2.24, 22, 1, true, -0.95, 1.9),
      gMat
    );
    glass.position.y = 1.78;
    t.add(glass);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.24, 28), sMat);
    topCap.position.y = 3.02;
    t.add(topCap);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 20), dMat);
    neck.position.y = 3.24;
    t.add(neck);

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

  function createSkyTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#75c3f7");
    g.addColorStop(0.55, "#c5e9fc");
    g.addColorStop(1, "#eaf5fc");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    [[90, 90, 42], [140, 84, 52], [400, 96, 46], [440, 102, 38]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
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
    tex.repeat.set(8, 3);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSolarTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#164178";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "rgba(180,220,255,0.45)";
    ctx.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    for (let y = 0; y <= 128; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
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

  function createSprayTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(210,245,255,0.05)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 65; i++) {
      ctx.fillRect((i * 19) % 124, (i * 29) % 124, 2, 5);
    }
    const tex = new THREE.CanvasTexture(c);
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
