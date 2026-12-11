(function initWater3D() {
  const container = document.getElementById("water-3d-canvas");
  const labelsLayer = document.getElementById("diagram-labels");
  const wrap = document.getElementById("diagram-stage-wrap");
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
  renderer.toneMappingExposure = 0.98;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = createSkyTexture();

  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 140);
  const DEFAULT_CAM = { pos: new THREE.Vector3(1.1, 4.25, 21.5), target: new THREE.Vector3(0.45, 2.5, 0.0) };
  camera.position.copy(DEFAULT_CAM.pos);

  const controls = typeof THREE.OrbitControls === "function"
    ? new THREE.OrbitControls(camera, renderer.domElement)
    : null;

  if (controls) {
    controls.target.copy(DEFAULT_CAM.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.5;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minPolarAngle = 0.18;
    controls.update();
  }

  // High-contrast studio reflection environment for rich stainless steel cylinders
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = createStudioEnvMap(pmrem);
  scene.environment = envTex;

  // Lighting with strong 3D shading contrast
  const hemiLight = new THREE.HemisphereLight(0xeaf6ff, 0x7c6f5e, 0.48);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.45);
  sunLight.position.set(11, 19, 13);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 52;
  sunLight.shadow.camera.left = -18;
  sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 11;
  sunLight.shadow.camera.bottom = -6;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xb2dffb, 0.42);
  rimLight.position.set(-14, 7, -10);
  scene.add(rimLight);

  // Shared materials
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd4,
    metalness: 0.84,
    roughness: 0.24,
    envMapIntensity: 1.15,
    map: createBrushedMetalTexture(),
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x51616e,
    metalness: 0.78,
    roughness: 0.34,
    envMapIntensity: 1.0,
  });
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0xbac6cf,
    metalness: 0.86,
    roughness: 0.22,
    envMapIntensity: 1.2,
  });
  const blueAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0d6cd1,
    metalness: 0.2,
    roughness: 0.3,
  });
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0x0b74e0,
    emissive: 0x064182,
    emissiveIntensity: 0.35,
    metalness: 0.15,
    roughness: 0.28,
  });

  // Environment floor & background bushes
  buildEnvironment(scene);

  // 5 Stages & animated parts registry
  const stageGroups = [];
  const stageFocusTargets = [
    { pos: new THREE.Vector3(-8.4, 3.3, 8.2), target: new THREE.Vector3(-9.7, 1.5, 0.0) },
    { pos: new THREE.Vector3(-3.4, 3.6, 8.4), target: new THREE.Vector3(-4.6, 2.7, 0.2) },
    { pos: new THREE.Vector3(0.8, 3.2, 7.6), target: new THREE.Vector3(0.0, 2.2, 0.0) },
    { pos: new THREE.Vector3(5.3, 3.2, 7.8), target: new THREE.Vector3(4.6, 2.2, 0.2) },
    { pos: new THREE.Vector3(10.0, 3.6, 8.4), target: new THREE.Vector3(9.4, 2.6, 0.0) },
  ];

  const animState = {
    activeStage: -1,
    completedCount: 0,
    flowRate: 1.5,
    turbidity: 28,
    isRunning: false,
    autoFocus: false,
    showLabels: true,
  };

  // Build each stage
  const rawRig = buildRawWaterStage(scene, pipeMat, darkSteelMat);
  stageGroups.push(rawRig.group);

  const filterRig = buildFilterStage(scene, steelMat, darkSteelMat, pipeMat);
  stageGroups.push(filterRig.group);

  const chlorineRig = buildChlorineStage(scene, steelMat, darkSteelMat, pipeMat, blueAccentMat);
  stageGroups.push(chlorineRig.group);

  const ovenRig = buildOvenStage(scene, steelMat, darkSteelMat, pipeMat);
  stageGroups.push(ovenRig.group);

  const storageRig = buildStorageStage(scene, steelMat, darkSteelMat, pipeMat);
  stageGroups.push(storageRig.group);

  // Connecting pipes, directional arrows, and water flow particles
  const pipeArrows = buildConnectingPipesAndArrows(scene, pipeMat, darkSteelMat, arrowMat);
  const flowParticles = buildFlowParticles(scene);

  // Stage highlight rings on floor
  const stageRings = buildStageFloorRings(scene);

  // Projected HTML 3D Callout Labels
  const labelSpecs = [
    { text: "Agua cruda<br><small>(río, pozo o red)</small>", pos: new THREE.Vector3(-10.55, 3.65, 0.2), stage: 0 },
    { text: "Filtro Multicapa<br><small>(con fibra de coco)</small>", pos: new THREE.Vector3(-4.6, 6.05, 0.0), stage: 1 },
    { text: "Grava", pos: new THREE.Vector3(-2.35, 4.18, 0.55), kind: "tag", stage: 1 },
    { text: "Arena", pos: new THREE.Vector3(-2.35, 3.54, 0.55), kind: "tag", stage: 1 },
    { text: "Fibra de coco", pos: new THREE.Vector3(-2.35, 2.90, 0.55), kind: "tag", stage: 1 },
    { text: "Carbón activado", pos: new THREE.Vector3(-2.35, 2.26, 0.55), kind: "tag", stage: 1 },
    { text: "Algodón", pos: new THREE.Vector3(-2.35, 1.62, 0.55), kind: "tag", stage: 1 },
    { text: "Cloración<br><small>(dosificación de cloro)</small>", pos: new THREE.Vector3(0.0, 5.0, 0.0), stage: 2 },
    { text: "Tanque tipo horno<br><small>(desinfección térmica)</small>", pos: new THREE.Vector3(4.6, 5.15, 0.0), stage: 3 },
    { text: "Tanque de<br>almacenamiento", pos: new THREE.Vector3(9.4, 6.05, 0.0), stage: 4 },
    { text: "Agua limpia<br><small>para la comunidad</small>", pos: new THREE.Vector3(11.95, 0.65, 0.35), kind: "tag", stage: 4 },
  ];

  const labelEls = labelSpecs.map((spec) => {
    const el = document.createElement("div");
    el.className = spec.kind === "tag" ? "label-3d label-tag" : "label-3d label-bubble";
    el.dataset.stage = String(spec.stage);
    el.innerHTML = spec.text;
    labelsLayer.appendChild(el);
    return { el, spec };
  });

  // Camera glide interpolation
  let glideGoal = null;
  if (controls) {
    controls.addEventListener("start", () => {
      glideGoal = null;
    });
  }

  function glideTo(preset) {
    glideGoal = {
      pos: preset.pos.clone(),
      target: preset.target.clone(),
    };
  }

  // Wire HUD buttons inside 3D wrap
  const resetViewBtn = document.getElementById("btn-3d-reset");
  const autoFocusBtn = document.getElementById("btn-3d-autofocus");
  const labelsBtn = document.getElementById("btn-3d-labels");

  if (resetViewBtn) {
    resetViewBtn.addEventListener("click", () => glideTo(DEFAULT_CAM));
  }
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

  // Expose API to script.js
  window.water3D = {
    setSimulationState({ activeStage, completedCount, isRunning, turbidity, flowRate }) {
      const stageChanged = animState.activeStage !== activeStage;
      animState.activeStage = activeStage;
      animState.completedCount = completedCount;
      animState.isRunning = isRunning;
      animState.turbidity = turbidity;
      animState.flowRate = flowRate;

      // Update raw water tint subtly with turbidity
      const turbRatio = Math.min(1, Math.max(0, (turbidity - 5) / 95));
      const cleanColor = new THREE.Color(0x1da8ea);
      const muddyColor = new THREE.Color(0x528f9e);
      rawRig.waterMat.color.copy(cleanColor).lerp(muddyColor, turbRatio * 0.55);

      if (stageChanged && animState.autoFocus) {
        if (activeStage >= 0 && stageFocusTargets[activeStage]) {
          glideTo(stageFocusTargets[activeStage]);
        } else if (completedCount === 5) {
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

  // Resize observer
  function resize() {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener("resize", resize);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resize).observe(wrap);
  }
  resize();

  // Animation loop
  const clock = new THREE.Clock();
  const projVec = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    const speedFactor = 0.65 + animState.flowRate * 0.45;

    // Smooth camera glide
    if (glideGoal && controls) {
      camera.position.lerp(glideGoal.pos, 0.08);
      controls.target.lerp(glideGoal.target, 0.08);
      if (camera.position.distanceTo(glideGoal.pos) < 0.05) {
        glideGoal = null;
      }
    }
    if (controls) controls.update();

    // Animate raw water stream & basin ripples
    rawRig.streamTex.offset.y -= dt * 1.8 * speedFactor;
    rawRig.basinTex.offset.x += dt * 0.14;
    rawRig.splashRing.scale.setScalar(1 + Math.sin(t * 5) * 0.12);
    rawRig.splashRing.material.opacity = 0.42 + Math.sin(t * 5) * 0.15;

    // Animate outlet clean water stream
    const outputActive = animState.activeStage === 4 || animState.completedCount >= 5;
    storageRig.streamMesh.visible = true;
    storageRig.streamTex.offset.y -= dt * (outputActive ? 2.4 : 1.1) * speedFactor;

    // Animate oven thermal glow, LEDs, and pressure gauge needle
    const ovenHot = animState.activeStage === 3 || animState.completedCount >= 4;
    const pulseGlow = ovenHot ? 1.35 + Math.sin(t * 5.2) * 0.35 : 0.78 + Math.sin(t * 2) * 0.08;
    ovenRig.tubeMat.emissiveIntensity = pulseGlow * 1.4;
    ovenRig.chamberLight.intensity = ovenHot ? 3.0 + Math.sin(t * 5.2) * 0.7 : 1.5;
    ovenRig.needle.rotation.z = -0.5 + (ovenHot ? 0.65 + Math.sin(t * 8) * 0.06 : 0.15);
    ovenRig.greenLedMat.emissiveIntensity = ovenHot ? 1.8 : 0.5;
    ovenRig.redLedMat.emissiveIntensity = animState.activeStage === 3 ? (Math.sin(t * 9) > 0 ? 1.8 : 0.25) : 0.3;

    // Stage floor ring highlights
    stageRings.forEach((ring, idx) => {
      const isActive = animState.activeStage === idx;
      const isDone = idx < animState.completedCount;
      ring.visible = isActive || isDone;
      if (isActive) {
        ring.material.color.setHex(idx === 3 ? 0xf28c28 : 0x1a96eb);
        ring.material.opacity = 0.45 + Math.sin(t * 4.5) * 0.2;
        const s = 1 + Math.sin(t * 4.5) * 0.04;
        ring.scale.set(s, s, 1);
      } else if (isDone) {
        ring.material.color.setHex(0x2ca072);
        ring.material.opacity = 0.35;
        ring.scale.set(1, 1, 1);
      }
    });

    // Pulse directional pipe arrows
    pipeArrows.forEach((arrow, idx) => {
      const activeArrow = animState.activeStage === idx || (animState.isRunning && idx <= animState.completedCount);
      arrow.position.y = arrow.userData.baseY + Math.sin(t * 3.5 - idx) * (activeArrow ? 0.07 : 0.02);
      arrow.material.emissiveIntensity = activeArrow ? 0.8 + Math.sin(t * 5) * 0.3 : 0.25;
    });

    // Animate 3D water beads flowing along the pipeline
    const maxProgress = animState.completedCount >= 5
      ? 1
      : Math.max(0.06, (animState.completedCount + (animState.activeStage >= 0 ? 0.85 : 0)) / 5);

    flowParticles.particles.forEach((bead) => {
      if (animState.isRunning || animState.completedCount > 0) {
        bead.userData.t = (bead.userData.t + dt * 0.12 * speedFactor) % maxProgress;
      } else {
        bead.userData.t = (bead.userData.t + dt * 0.04) % 0.18;
      }
      const p = flowParticles.curve.getPointAt(bead.userData.t);
      bead.position.copy(p);
      bead.visible = bead.userData.t <= maxProgress;
    });

    // Update projected 2D labels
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

  // ---------------- Builders ----------------

  function buildEnvironment(targetScene) {
    // Concrete platform slab
    const floorGeo = new THREE.BoxGeometry(40, 2.2, 16);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xd9cbb6,
      roughness: 0.88,
      metalness: 0.04,
      map: createConcreteTexture(),
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -1.1, 1.5);
    floor.receiveShadow = true;
    targetScene.add(floor);

    // Subtle green lawn/foliage clusters in background & foreground corner
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x5ea843, roughness: 0.85, metalness: 0.02 });
    const darkBushMat = new THREE.MeshStandardMaterial({ color: 0x438a31, roughness: 0.88, metalness: 0.02 });
    const bushCoords = [
      [-12.5, 0.8, -3.5, 1.4], [-10.8, 1.1, -3.9, 1.7], [-7.5, 0.7, -3.7, 1.2],
      [-1.5, 0.9, -4.0, 1.5], [2.4, 0.8, -3.8, 1.3], [7.2, 1.0, -3.9, 1.6],
      [12.2, 1.3, -3.4, 1.9], [13.5, 0.9, -2.5, 1.4],
    ];
    bushCoords.forEach(([bx, by, bz, r], i) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), i % 2 === 0 ? bushMat : darkBushMat);
      bush.position.set(bx, by, bz);
      bush.scale.set(1.2, 0.9, 0.85);
      bush.receiveShadow = true;
      targetScene.add(bush);
    });
  }

  function buildRawWaterStage(targetScene, pMat, dMat) {
    const group = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xd7c9b3,
      roughness: 0.85,
      map: createConcreteTexture(),
    });

    // Concrete basin
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 0.28), wallMat);
    backWall.position.set(-10.0, 0.58, -1.55);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 0.28), wallMat);
    frontWall.position.set(-10.0, 0.58, 1.55);
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    group.add(frontWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 3.38), wallMat);
    rightWall.position.set(-7.95, 0.58, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    group.add(rightWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 3.38), wallMat);
    leftWall.position.set(-12.05, 0.58, 0);
    group.add(leftWall);

    const basinTex = createWaterTexture();
    basinTex.repeat.set(2, 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1da8ea,
      roughness: 0.14,
      metalness: 0.25,
      transparent: true,
      opacity: 0.88,
      map: basinTex,
    });
    const waterPool = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.82, 2.85), waterMat);
    waterPool.position.set(-10.0, 0.44, 0);
    waterPool.receiveShadow = true;
    group.add(waterPool);

    // Overhead spout pipe pouring water into basin
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-12.6, 2.65, 0.1),
      new THREE.Vector3(-11.2, 2.65, 0.1),
      new THREE.Vector3(-10.65, 2.48, 0.1),
      new THREE.Vector3(-10.45, 2.18, 0.1),
    ]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 24, 0.21, 16, false), pMat);
    spout.castShadow = true;
    group.add(spout);

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.12, 18), dMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.set(-11.4, 2.65, 0.1);
    group.add(flange);

    // Animated water cascade stream
    const streamTex = createWaterTexture();
    const streamMat = new THREE.MeshStandardMaterial({
      color: 0x3ac3ff,
      emissive: 0x0f75bc,
      emissiveIntensity: 0.3,
      roughness: 0.15,
      transparent: true,
      opacity: 0.86,
      map: streamTex,
    });
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 1.38, 16, 1, true), streamMat);
    stream.position.set(-10.45, 1.5, 0.1);
    group.add(stream);

    // Splash foam ring on water surface
    const splashRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.46, 24),
      new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    splashRing.rotation.x = -Math.PI / 2;
    splashRing.position.set(-10.45, 0.87, 0.1);
    group.add(splashRing);

    targetScene.add(group);
    return { group, waterMat, basinTex, streamTex, splashRing };
  }

  function buildFilterStage(targetScene, sMat, dMat, pMat) {
    const group = new THREE.Group();
    group.position.set(-4.6, 0, 0);

    // 4 legs with base feet
    addFourLegs(group, 1.05, 0.85, 0.11, sMat, dMat);

    // Conical bottom
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 0.42, 0.65, 32), sMat);
    cone.position.y = 1.05;
    cone.castShadow = true;
    group.add(cone);

    // Bottom drain cap
    const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 20), dMat);
    bottomCap.position.y = 0.68;
    group.add(bottomCap);

    // Outer stainless shell with open cutaway arc facing front (+Z)
    // Open from -52deg to +52deg around +Z (thetaStart = 0.92, thetaLength = 2*PI - 1.84)
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.42, 3.25, 36, 1, false, 0.92, Math.PI * 2 - 1.84),
      sMat
    );
    shell.position.y = 2.98;
    shell.castShadow = true;
    shell.receiveShadow = true;
    group.add(shell);

    // Dark cutaway backing cylinder inside
    const innerBack = new THREE.Mesh(
      new THREE.CylinderGeometry(1.34, 1.34, 3.18, 28, 1, false, 0.88, Math.PI * 2 - 1.76),
      new THREE.MeshStandardMaterial({ color: 0x222c34, roughness: 0.9 })
    );
    innerBack.position.y = 2.98;
    group.add(innerBack);

    // 5 Media Layers inside cutaway (from top to bottom)
    const layers = [
      { key: "gravel", y: 4.18, h: 0.64 },
      { key: "sand", y: 3.54, h: 0.64 },
      { key: "coco", y: 2.90, h: 0.64 },
      { key: "carbon", y: 2.26, h: 0.64 },
      { key: "cotton", y: 1.64, h: 0.60 },
    ];
    layers.forEach((layer) => {
      const tex = createLayerTexture(layer.key);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: layer.key === "cotton" ? 0.95 : 0.84,
        metalness: 0.04,
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.31, 1.31, layer.h, 28), mat);
      cyl.position.y = layer.y;
      group.add(cyl);
    });

    // 3D Pebbles relief on Gravel layer
    const pebbleGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x8f979e, roughness: 0.8 });
    const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, 26);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 26; i++) {
      const ang = -0.75 + (i / 25) * 1.5;
      const r = 1.24 + (i % 3) * 0.03;
      dummy.position.set(Math.sin(ang) * r, 3.92 + ((i * 37) % 10) * 0.052, Math.cos(ang) * r);
      dummy.rotation.set(i, i * 0.7, 0);
      dummy.scale.set(1.1, 0.85, 0.8);
      dummy.updateMatrix();
      pebbles.setMatrixAt(i, dummy.matrix);
    }
    group.add(pebbles);

    // 3D Cotton puffs relief on Cotton layer
    const puffMat = new THREE.MeshStandardMaterial({ color: 0xf7f9fb, roughness: 0.95 });
    for (let i = 0; i < 14; i++) {
      const ang = -0.72 + (i / 13) * 1.44;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), puffMat);
      puff.position.set(Math.sin(ang) * 1.24, 1.45 + (i % 2) * 0.2, Math.cos(ang) * 1.24);
      puff.scale.set(1.2, 0.85, 0.8);
      group.add(puff);
    }

    // Clear protective curved glass over cutaway
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.39, 1.39, 3.18, 24, 1, true, -0.92, 1.84),
      new THREE.MeshPhysicalMaterial({
        color: 0xeef8ff,
        transparent: true,
        opacity: 0.16,
        roughness: 0.08,
        metalness: 0.1,
      })
    );
    glass.position.y = 2.98;
    group.add(glass);

    // Side metallic trim bars around cutaway window
    [-0.92, 0.92].forEach((ang) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.24, 0.12), dMat);
      bar.position.set(Math.sin(ang) * 1.4, 2.98, Math.cos(ang) * 1.4);
      bar.rotation.y = ang;
      group.add(bar);
    });

    // Top dome & bolted cap
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.42, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), sMat);
    dome.scale.set(1, 0.42, 1);
    dome.position.y = 4.6;
    dome.castShadow = true;
    group.add(dome);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.45, 24), sMat);
    neck.position.y = 5.18;
    group.add(neck);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 24), dMat);
    topCap.position.y = 5.42;
    group.add(topCap);

    // Left vertical riser pipe feeding top of filter
    const riserCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.35, 1.0, 0),
      new THREE.Vector3(-2.1, 1.0, 0),
      new THREE.Vector3(-2.05, 1.4, 0),
      new THREE.Vector3(-2.05, 4.95, 0),
      new THREE.Vector3(-1.4, 5.18, 0),
      new THREE.Vector3(-0.35, 5.18, 0),
    ]);
    const riser = new THREE.Mesh(new THREE.TubeGeometry(riserCurve, 36, 0.15, 14, false), pMat);
    riser.castShadow = true;
    group.add(riser);

    targetScene.add(group);
    return { group };
  }

  function buildChlorineStage(targetScene, sMat, dMat, pMat, bMat) {
    const group = new THREE.Group();
    group.position.set(0.0, 0, 0);

    addFourLegs(group, 0.9, 0.72, 0.09, sMat, dMat);

    // Conical hopper bottom + bottom drain valve
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 0.34, 0.52, 32), sMat);
    cone.position.y = 0.95;
    cone.castShadow = true;
    group.add(cone);

    const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 16), dMat);
    drain.position.y = 0.56;
    group.add(drain);

    // Main tank cylinder
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 2.38, 36), sMat);
    body.position.y = 2.4;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Top dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.16, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), sMat);
    dome.scale.set(1, 0.4, 1);
    dome.position.y = 3.59;
    dome.castShadow = true;
    group.add(dome);

    // Blue dosing cap on top-left
    const blueCapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.35, 24), bMat);
    blueCapBase.position.set(-0.45, 4.12, 0.12);
    blueCapBase.castShadow = true;
    group.add(blueCapBase);

    const blueCapRim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 24), bMat);
    blueCapRim.position.set(-0.45, 4.3, 0.12);
    group.add(blueCapRim);

    // Top-right shutoff valve + pipe loop down to outlet
    const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 16), bMat);
    valveBody.position.set(0.55, 3.98, 0);
    group.add(valveBody);

    const valveHandle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.08), bMat);
    valveHandle.position.set(0.55, 4.2, 0);
    group.add(valveHandle);

    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.55, 3.72, 0),
      new THREE.Vector3(0.55, 4.05, 0),
      new THREE.Vector3(1.15, 4.05, 0),
      new THREE.Vector3(1.42, 3.75, 0),
      new THREE.Vector3(1.42, 1.65, 0),
      new THREE.Vector3(1.15, 1.65, 0),
    ]);
    const loopPipe = new THREE.Mesh(new THREE.TubeGeometry(loopCurve, 28, 0.11, 12, false), pMat);
    loopPipe.castShadow = true;
    group.add(loopPipe);

    // Front Cl2 droplet decal curved gently onto tank surface
    const cl2Mat = new THREE.MeshBasicMaterial({
      map: createCl2DecalTexture(),
      transparent: true,
      depthWrite: false,
    });
    const decal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.175, 1.175, 1.45, 24, 1, true, -0.58, 1.16),
      cl2Mat
    );
    decal.position.y = 2.38;
    group.add(decal);

    targetScene.add(group);
    return { group };
  }

  function buildOvenStage(targetScene, sMat, dMat, pMat) {
    const group = new THREE.Group();
    group.position.set(4.6, 0, 0);

    // 4 sturdy square legs
    [[-1.35, -0.85], [1.35, -0.85], [-1.35, 0.85], [1.35, 0.85]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 0.24), sMat);
      leg.position.set(lx, 0.45, lz);
      leg.castShadow = true;
      group.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.36), dMat);
      foot.position.set(lx, 0.04, lz);
      group.add(foot);
    });

    // Main cabinet outer walls (built around glowing interior chamber)
    const cabBack = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.8, 0.45), sMat);
    cabBack.position.set(0, 2.25, -0.85);
    cabBack.castShadow = true;
    group.add(cabBack);

    const cabLeft = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.8, 2.1), sMat);
    cabLeft.position.set(-1.38, 2.25, 0);
    cabLeft.castShadow = true;
    group.add(cabLeft);

    const cabRight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.8, 2.1), sMat);
    cabRight.position.set(1.38, 2.25, 0);
    cabRight.castShadow = true;
    group.add(cabRight);

    const cabTop = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.52, 2.1), sMat);
    cabTop.position.set(0, 3.39, 0);
    cabTop.castShadow = true;
    group.add(cabTop);

    const cabBottom = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.52, 2.1), sMat);
    cabBottom.position.set(0, 1.11, 0);
    cabBottom.castShadow = true;
    group.add(cabBottom);

    // Glowing orange thermal interior cavity
    const glowWallMat = new THREE.MeshStandardMaterial({
      color: 0x8f2600,
      emissive: 0xd94400,
      emissiveIntensity: 0.72,
      roughness: 0.45,
    });
    const innerBack = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.76), glowWallMat);
    innerBack.position.set(0, 2.25, -0.61);
    group.add(innerBack);

    const innerBottom = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.65), glowWallMat);
    innerBottom.rotation.x = -Math.PI / 2;
    innerBottom.position.set(0, 1.38, 0.22);
    group.add(innerBottom);

    const innerTop = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.65), glowWallMat);
    innerTop.rotation.x = Math.PI / 2;
    innerTop.position.set(0, 3.12, 0.22);
    group.add(innerTop);

    [-1.09, 1.09].forEach((sx) => {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.76), glowWallMat);
      side.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      side.position.set(sx, 2.25, 0.22);
      group.add(side);
    });

    // Horizontal quartz heating/UV tube inside chamber
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: 0xff8c1a,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.85, 24), tubeMat);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0, 2.25, 0.1);
    group.add(tube);

    // Quartz end collars
    [-0.9, 0.9].forEach((cx) => {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 20), dMat);
      collar.rotation.z = Math.PI / 2;
      collar.position.set(cx, 2.25, 0.1);
      group.add(collar);
    });

    const chamberLight = new THREE.PointLight(0xff5a00, 1.1, 4.5);
    chamberLight.position.set(0, 2.25, 0.45);
    group.add(chamberLight);

    // Front chamber glass & latch handle
    const doorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.18, 1.74),
      new THREE.MeshPhysicalMaterial({ color: 0xffedd6, transparent: true, opacity: 0.14, roughness: 0.08 })
    );
    doorGlass.position.set(0, 2.25, 1.06);
    group.add(doorGlass);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.16), dMat);
    handle.position.set(-1.32, 2.25, 1.12);
    group.add(handle);

    // Top control panel box
    const panelBox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.68, 1.25), sMat);
    panelBox.position.set(0, 3.98, 0.15);
    panelBox.castShadow = true;
    group.add(panelBox);

    // Blue LCD screen
    const lcd = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.34),
      new THREE.MeshBasicMaterial({ color: 0x1884dc })
    );
    lcd.position.set(-0.56, 3.98, 0.785);
    group.add(lcd);

    // Green & red LEDs
    const greenLedMat = new THREE.MeshStandardMaterial({ color: 0x4ad67a, emissive: 0x2bbf5e, emissiveIntensity: 0.6 });
    const greenLed = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), greenLedMat);
    greenLed.position.set(0.08, 4.09, 0.78);
    group.add(greenLed);

    const redLedMat = new THREE.MeshStandardMaterial({ color: 0xe65344, emissive: 0xc92c1e, emissiveIntensity: 0.35 });
    const redLed = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), redLedMat);
    redLed.position.set(0.08, 3.87, 0.78);
    group.add(redLed);

    // Analog pressure/temp dial + needle
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.21, 24),
      new THREE.MeshBasicMaterial({ color: 0xf7fafc })
    );
    dial.position.set(0.62, 3.98, 0.785);
    group.add(dial);

    const dialRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 24), dMat);
    dialRim.position.set(0.62, 3.98, 0.785);
    group.add(dialRim);

    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.15, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x223344 })
    );
    needle.geometry.translate(0, 0.055, 0);
    needle.position.set(0.62, 3.98, 0.795);
    group.add(needle);

    targetScene.add(group);
    return { group, tubeMat, chamberLight, needle, greenLedMat, redLedMat };
  }

  function buildStorageStage(targetScene, sMat, dMat, pMat) {
    const group = new THREE.Group();
    group.position.set(9.4, 0, 0);

    // 4 legs + X cross-bracing
    addFourLegs(group, 1.15, 1.12, 0.1, sMat, dMat);
    const braceMat = dMat;
    [
      [[-1.15, 0.25, 1.15], [1.15, 1.05, 1.15]],
      [[1.15, 0.25, 1.15], [-1.15, 1.05, 1.15]],
      [[-1.15, 0.25, -1.15], [1.15, 1.05, -1.15]],
      [[1.15, 0.25, -1.15], [-1.15, 1.05, -1.15]],
    ].forEach(([a, b]) => {
      const vA = new THREE.Vector3(...a);
      const vB = new THREE.Vector3(...b);
      const len = vA.distanceTo(vB);
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 10), braceMat);
      brace.position.copy(vA).add(vB).multiplyScalar(0.5);
      brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vB.clone().sub(vA).normalize());
      group.add(brace);
    });

    // Conical hopper bottom
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 0.36, 0.72, 36), sMat);
    cone.position.y = 1.32;
    cone.castShadow = true;
    group.add(cone);

    // Main cylinder
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 2.95, 36), sMat);
    body.position.y = 3.15;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Top dome & cap
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.48, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), sMat);
    dome.scale.set(1, 0.42, 1);
    dome.position.y = 4.62;
    dome.castShadow = true;
    group.add(dome);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.42, 24), sMat);
    neck.position.y = 5.22;
    group.add(neck);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 24), dMat);
    topCap.position.y = 5.45;
    group.add(topCap);

    // Left vertical inlet riser feeding top of storage tank
    const riserCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.3, 1.75, 0),
      new THREE.Vector3(-1.95, 1.75, 0),
      new THREE.Vector3(-1.95, 4.75, 0),
      new THREE.Vector3(-1.15, 4.88, 0),
    ]);
    const riser = new THREE.Mesh(new THREE.TubeGeometry(riserCurve, 28, 0.13, 12, false), pMat);
    riser.castShadow = true;
    group.add(riser);

    // Front droplet + green leaf decal
    const dropMat = new THREE.MeshBasicMaterial({
      map: createCleanDropDecalTexture(),
      transparent: true,
      depthWrite: false,
    });
    const decal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.495, 1.495, 1.6, 24, 1, true, -0.5, 1.0),
      dropMat
    );
    decal.position.y = 3.1;
    group.add(decal);

    // Right outlet spout pouring clean water
    const outCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.42, 1.85, 0),
      new THREE.Vector3(2.15, 1.85, 0),
      new THREE.Vector3(2.38, 1.72, 0),
      new THREE.Vector3(2.42, 1.45, 0),
    ]);
    const outPipe = new THREE.Mesh(new THREE.TubeGeometry(outCurve, 20, 0.13, 12, false), pMat);
    outPipe.castShadow = true;
    group.add(outPipe);

    const streamTex = createWaterTexture();
    const streamMat = new THREE.MeshStandardMaterial({
      color: 0x45ccff,
      emissive: 0x1687d9,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.88,
      map: streamTex,
    });
    const streamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 1.2, 14, 1, true), streamMat);
    streamMesh.position.set(2.42, 0.85, 0);
    group.add(streamMesh);

    targetScene.add(group);
    return { group, streamMesh, streamTex };
  }

  function buildConnectingPipesAndArrows(targetScene, pMat, dMat, aMat) {
    // Connecting horizontal pipes between stages
    const segments = [
      [new THREE.Vector3(-3.2, 1.65, 0), new THREE.Vector3(-1.15, 1.65, 0)],
      [new THREE.Vector3(1.15, 1.65, 0), new THREE.Vector3(3.0, 1.65, 0)],
      [new THREE.Vector3(6.2, 1.65, 0), new THREE.Vector3(7.1, 1.65, 0)],
      // Lower bypass stainless pipe running under oven
      [new THREE.Vector3(0.1, 0.62, 0.35), new THREE.Vector3(7.45, 0.62, 0.35)],
    ];
    segments.forEach(([a, b]) => {
      const len = a.distanceTo(b);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, len, 14), pMat);
      pipe.position.copy(a).add(b).multiplyScalar(0.5);
      pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      pipe.castShadow = true;
      targetScene.add(pipe);
    });

    // Flanges on pipe joints
    [-3.1, -1.25, 1.25, 2.9, 6.25, 7.85].forEach((fx) => {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 16), dMat);
      fl.rotation.z = Math.PI / 2;
      fl.position.set(fx, 1.65, 0);
      targetScene.add(fl);
    });

    // 3D Blue directional arrows between stages
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.32, -0.14);
    arrowShape.lineTo(0.06, -0.14);
    arrowShape.lineTo(0.06, -0.28);
    arrowShape.lineTo(0.42, 0.0);
    arrowShape.lineTo(0.06, 0.28);
    arrowShape.lineTo(0.06, 0.14);
    arrowShape.lineTo(-0.32, 0.14);
    arrowShape.closePath();

    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    arrowGeo.center();

    const arrowPositions = [
      new THREE.Vector3(-7.7, 2.45, 0.85),
      new THREE.Vector3(-2.3, 2.25, 0.85),
      new THREE.Vector3(2.2, 2.25, 0.85),
      new THREE.Vector3(6.95, 2.25, 0.85),
      new THREE.Vector3(11.35, 2.25, 0.85),
    ];

    return arrowPositions.map((pos) => {
      const mesh = new THREE.Mesh(arrowGeo, aMat.clone());
      mesh.position.copy(pos);
      mesh.userData.baseY = pos.y;
      mesh.castShadow = true;
      targetScene.add(mesh);
      return mesh;
    });
  }

  function buildFlowParticles(targetScene) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-7.95, 1.0, 0),
      new THREE.Vector3(-6.65, 1.4, 0),
      new THREE.Vector3(-6.65, 4.95, 0),
      new THREE.Vector3(-4.6, 5.15, 0),
      new THREE.Vector3(-4.6, 1.65, 0),
      new THREE.Vector3(-2.3, 1.65, 0),
      new THREE.Vector3(0.0, 1.65, 0),
      new THREE.Vector3(2.2, 1.65, 0),
      new THREE.Vector3(4.6, 1.65, 0),
      new THREE.Vector3(7.1, 1.75, 0),
      new THREE.Vector3(7.45, 4.75, 0),
      new THREE.Vector3(9.4, 3.2, 0),
      new THREE.Vector3(11.6, 1.85, 0),
    ]);

    const beadGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0x2bc4ff });
    const particles = [];
    for (let i = 0; i < 16; i++) {
      const bead = new THREE.Mesh(beadGeo, beadMat);
      bead.userData.t = i / 16;
      targetScene.add(bead);
      particles.push(bead);
    }
    return { curve, particles };
  }

  function buildStageFloorRings(targetScene) {
    const specs = [
      { x: -9.8, r: 2.35 },
      { x: -4.6, r: 1.85 },
      { x: 0.0, r: 1.55 },
      { x: 4.6, r: 2.0 },
      { x: 9.4, r: 1.9 },
    ];
    return specs.map(({ x, r }) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.14, r, 48),
        new THREE.MeshBasicMaterial({
          color: 0x1a96eb,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.02, 0);
      ring.visible = false;
      targetScene.add(ring);
      return ring;
    });
  }

  function addFourLegs(group, radius, height, legR, sMat, dMat) {
    const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    angles.forEach((ang) => {
      const lx = Math.cos(ang) * radius;
      const lz = Math.sin(ang) * radius;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(legR, legR, height, 14), sMat);
      leg.position.set(lx, height * 0.5, lz);
      leg.castShadow = true;
      group.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(legR * 1.7, legR * 1.8, 0.07, 16), dMat);
      foot.position.set(lx, 0.035, lz);
      group.add(foot);
    });
  }

  // ---------------- Procedural Textures ----------------

  function createSkyTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#7fc7f6");
    grad.addColorStop(0.55, "#c6e9fc");
    grad.addColorStop(1, "#eaf5fc");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Soft clouds
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    [[110, 125, 42], [150, 118, 52], [195, 128, 38], [360, 105, 48], [410, 110, 42]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createStudioEnvMap(pmrem) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "#dbeeff");
    grad.addColorStop(0.45, "#748696");
    grad.addColorStop(0.55, "#465563");
    grad.addColorStop(0.72, "#7e8e9b");
    grad.addColorStop(1, "#8f7d65");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    // Crisp specular light strips for realistic brushed stainless steel banding
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillRect(28, 8, 28, 112);
    ctx.fillRect(108, 10, 18, 108);
    ctx.fillRect(184, 8, 24, 112);
    ctx.fillStyle = "rgba(38,52,66,0.65)";
    ctx.fillRect(68, 12, 26, 104);
    ctx.fillRect(142, 12, 26, 104);
    const equirect = new THREE.CanvasTexture(canvas);
    equirect.mapping = THREE.EquirectangularReflectionMapping;
    equirect.encoding = THREE.sRGBEncoding;
    return pmrem.fromEquirectangular(equirect).texture;
  }

  function createBrushedMetalTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#e6edf2";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const v = 220 + ((y * 19) % 28);
      ctx.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
      ctx.fillRect(0, y, 256, 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createConcreteTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#dfd2be";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const x = (i * 73) % 256;
      const y = (i * 139) % 256;
      ctx.fillStyle = i % 2 === 0 ? "rgba(160,142,120,0.18)" : "rgba(255,250,240,0.22)";
      ctx.fillRect(x, y, 3, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 2);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWaterTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1faae9";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.28)" : "rgba(8,108,184,0.25)";
      ctx.fillRect((i * 29) % 230, (i * 41) % 240, 26, 4);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createLayerTexture(type) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    if (type === "gravel") {
      ctx.fillStyle = "#4d565e";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 160; i++) {
        const x = (i * 37) % 256;
        const y = (i * 53) % 128;
        const r = 5 + (i % 6);
        const shade = 120 + (i % 75);
        ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.72, (i % 5) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === "sand") {
      ctx.fillStyle = "#dfc18d";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = i % 3 === 0 ? "#c89f63" : "#f2dbb0";
        ctx.fillRect((i * 47) % 256, (i * 83) % 128, 2, 2);
      }
    } else if (type === "coco") {
      ctx.fillStyle = "#8a4b1d";
      ctx.fillRect(0, 0, 256, 128);
      ctx.lineWidth = 2;
      for (let i = 0; i < 240; i++) {
        ctx.strokeStyle = i % 2 === 0 ? "#c47936" : "#562c0c";
        const x = (i * 31) % 256;
        const y = (i * 43) % 128;
        ctx.beginPath();
        ctx.moveTo(x - 14, y - 5 + (i % 7));
        ctx.quadraticCurveTo(x, y + (i % 9) - 4, x + 15, y + 4 - (i % 6));
        ctx.stroke();
      }
    } else if (type === "carbon") {
      ctx.fillStyle = "#181f24";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 220; i++) {
        const x = (i * 41) % 256;
        const y = (i * 61) % 128;
        const r = 4 + (i % 5);
        const c = 32 + (i % 28);
        ctx.fillStyle = `rgb(${c},${c + 4},${c + 8})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "#edf2f6";
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#dce5ec";
        ctx.beginPath();
        ctx.arc((i * 29) % 256, (i * 47) % 128, 11 + (i % 7), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCl2DecalTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.beginPath();
    ctx.moveTo(128, 22);
    ctx.bezierCurveTo(175, 92, 206, 134, 206, 168);
    ctx.arc(128, 168, 78, 0, Math.PI, false);
    ctx.bezierCurveTo(50, 134, 81, 92, 128, 22);
    ctx.closePath();

    ctx.fillStyle = "#1586da";
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 62px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Cl", 112, 168);
    ctx.font = "800 38px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("2", 160, 184);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCleanDropDecalTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    // Droplet
    ctx.beginPath();
    ctx.moveTo(120, 22);
    ctx.bezierCurveTo(168, 92, 196, 134, 196, 168);
    ctx.arc(120, 168, 76, 0, Math.PI, false);
    ctx.bezierCurveTo(44, 134, 72, 92, 120, 22);
    ctx.closePath();
    ctx.fillStyle = "#168ce0";
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    // Inner shine
    ctx.beginPath();
    ctx.moveTo(88, 148);
    ctx.quadraticCurveTo(90, 118, 110, 98);
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#c9f0ff";
    ctx.stroke();

    // Green leaf at bottom-right
    ctx.beginPath();
    ctx.moveTo(148, 214);
    ctx.quadraticCurveTo(160, 152, 224, 142);
    ctx.quadraticCurveTo(212, 206, 148, 214);
    ctx.closePath();
    ctx.fillStyle = "#62c229";
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }
})();
