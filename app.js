(() => {
  const canvas = document.getElementById("sceneCanvas");
  const ctx = canvas.getContext("2d");

  const menuOverlay = document.getElementById("menuOverlay");
  const gameHud = document.getElementById("gameHud");
  const startBtn = document.getElementById("startBtn");
  const howToPlayBtn = document.getElementById("howToPlayBtn");
  const howToPlayModal = document.getElementById("howToPlayModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const modalStartBtn = document.getElementById("modalStartBtn");
  const backToMenuBtn = document.getElementById("backToMenuBtn");
  const soundToggle = document.getElementById("soundToggle");
  const soundIconOn = document.getElementById("soundIconOn");
  const soundIconOff = document.getElementById("soundIconOff");
  const soundLabel = document.getElementById("soundLabel");
  const mangroveCountEl = document.getElementById("mangroveCount");
  const protectionPctEl = document.getElementById("protectionPct");
  const timerDisplayEl = document.getElementById("timerDisplay");
  const scoreDisplayEl = document.getElementById("scoreDisplay");
  const multiplierDisplayEl = document.getElementById("multiplierDisplay");
  const resultsModal = document.getElementById("resultsModal");
  const resultsTitle = document.getElementById("resultsTitle");
  const resultsSummary = document.getElementById("resultsSummary");
  const starsContainer = document.getElementById("starsContainer");
  const replayBtn = document.getElementById("replayBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const saplingBtn = document.getElementById("saplingBtn");
  const saplingCountEl = document.getElementById("saplingCount");
  const hudHintEl = document.getElementById("hudHint");
  const plantActionBtn = document.getElementById("plantActionBtn");
  const continueBtn = document.getElementById("continueBtn");
  const dragGhost = document.getElementById("dragGhost");

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let isPlaying = false;
  let time = 0;

  // Sapling inventory & drag state
  let saplingInventory = 6;
  let saplingSelected = true;
  let isDraggingSapling = false;
  let hoveredZone = null;
  let pointerPos = { x: 0, y: 0, active: false };

  // Visual feedback effects
  const particles = [];
  const confirmations = [];
  const incomingWaves = [];
  let waveSpawnTimer = 0;
  let countdownSeconds = 45;
  let gameEnded = false;
  let score = 0;
  let multiplier = 1;

  // Three coastal houses with individual health
  const houses = [
    { nx: 0.20, ny: 0.83, scale: 1.0, roofColor: "#e07a5f", health: 100, maxHealth: 100, damageFlash: 0, shakeTime: 0 },
    { nx: 0.52, ny: 0.86, scale: 1.12, roofColor: "#d97757", health: 100, maxHealth: 100, damageFlash: 0, shakeTime: 0 },
    { nx: 0.82, ny: 0.82, scale: 0.95, roofColor: "#e76f51", health: 100, maxHealth: 100, damageFlash: 0, shakeTime: 0 }
  ];

  // Scene entities
  const clouds = [
    { x: 0.12, y: 0.14, scale: 1.0, speed: 0.008 },
    { x: 0.45, y: 0.09, scale: 1.25, speed: 0.005 },
    { x: 0.78, y: 0.18, scale: 0.85, speed: 0.011 },
    { x: 0.95, y: 0.12, scale: 1.05, speed: 0.007 }
  ];

  const birds = [
    { x: 0.2, y: 0.22, speed: 0.022, phase: 0, scale: 1 },
    { x: 0.25, y: 0.25, speed: 0.024, phase: 1.4, scale: 0.85 },
    { x: 0.62, y: 0.16, speed: 0.018, phase: 2.8, scale: 1.1 },
    { x: 0.67, y: 0.19, speed: 0.019, phase: 4.1, scale: 0.78 }
  ];

  // Strategic mangrove planting zones along the shoreline (normalized x, y)
  const plantingZones = [
    { nx: 0.10, ny: 0.65, planted: true, growth: 1 },
    { nx: 0.20, ny: 0.68, planted: false, growth: 0 },
    { nx: 0.30, ny: 0.70, planted: true, growth: 1 },
    { nx: 0.40, ny: 0.71, planted: false, growth: 0 },
    { nx: 0.50, ny: 0.72, planted: false, growth: 0 },
    { nx: 0.60, ny: 0.71, planted: false, growth: 0 },
    { nx: 0.70, ny: 0.69, planted: true, growth: 1 },
    { nx: 0.80, ny: 0.67, planted: false, growth: 0 },
    { nx: 0.90, ny: 0.65, planted: false, growth: 0 }
  ];

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateHud() {
    const planted = plantingZones.filter((z) => z.planted).length;
    const pct = Math.round((planted / plantingZones.length) * 100);
    mangroveCountEl.textContent = planted;
    protectionPctEl.textContent = `${pct}%`;
    saplingCountEl.textContent = saplingInventory;
    scoreDisplayEl.textContent = score;
    multiplierDisplayEl.textContent = `${multiplier}x`;
    saplingBtn.classList.toggle("empty", saplingInventory <= 0);
    saplingBtn.classList.toggle("selected", saplingSelected && saplingInventory > 0);
    plantActionBtn.disabled = saplingInventory <= 0;

    if (saplingInventory <= 0) {
      hudHintEl.textContent = "Coastline fortified! Click Continue.";
      continueBtn.classList.remove("hidden");
    } else {
      hudHintEl.textContent = "Drag a sapling to a glowing zone";
      continueBtn.classList.add("hidden");
    }
  }

  // Audio bootstrap on first interaction
  function ensureAudioStarted() {
    if (window.tropicalAudio) {
      window.tropicalAudio.start();
    }
  }

  window.addEventListener("pointerdown", ensureAudioStarted, { once: true });

  soundToggle.addEventListener("click", () => {
    ensureAudioStarted();
    const muted = window.tropicalAudio.toggleMute();
    if (!muted) window.tropicalAudio.playButtonClick();
    soundToggle.setAttribute("aria-pressed", String(!muted));
    soundIconOn.classList.toggle("hidden", muted);
    soundIconOff.classList.toggle("hidden", !muted);
    soundLabel.textContent = muted ? "Sound Off" : "Sound On";
  });

  startBtn.addEventListener("click", () => {
    ensureAudioStarted();
    window.tropicalAudio.playButtonClick();
    isPlaying = true;
    menuOverlay.classList.add("hidden");
    gameHud.classList.remove("hidden");
    canvas.style.cursor = "pointer";
  });

  backToMenuBtn.addEventListener("click", () => {
    window.tropicalAudio.playButtonClick();
    isPlaying = false;
    gameHud.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    canvas.style.cursor = "default";
  });

  howToPlayBtn.addEventListener("click", () => {
    ensureAudioStarted();
    window.tropicalAudio.playButtonClick();
    howToPlayModal.classList.remove("hidden");
  });

  closeModalBtn.addEventListener("click", () => {
    window.tropicalAudio.playButtonClick();
    howToPlayModal.classList.add("hidden");
  });

  modalStartBtn.addEventListener("click", () => {
    window.tropicalAudio.playButtonClick();
    howToPlayModal.classList.add("hidden");
  });

  howToPlayModal.addEventListener("click", (e) => {
    if (e.target === howToPlayModal) {
      howToPlayModal.classList.add("hidden");
    }
  });

  function showResultsScreen() {
    const aliveHouses = houses.filter((h) => h.health > 0).length;
    const avgHealth = houses.reduce((sum, h) => sum + h.health, 0) / (houses.length * 100);

    let earnedStars = 0;
    if (aliveHouses > 0) {
      if (avgHealth >= 0.8 && aliveHouses === houses.length) earnedStars = 3;
      else if (avgHealth >= 0.45) earnedStars = 2;
      else earnedStars = 1;
    }

    resultsTitle.textContent = earnedStars > 0 ? "Coastline Protected!" : "Village Flooded!";
    resultsSummary.textContent = `Final Score: ${score} • Houses Saved: ${aliveHouses}/${houses.length}`;

    const starEls = starsContainer.querySelectorAll(".star-svg");
    starEls.forEach((el) => el.classList.remove("earned"));

    resultsModal.classList.remove("hidden");
    if (earnedStars > 0) {
      window.tropicalAudio.playVictoryMusic();
    }

    starEls.forEach((el, idx) => {
      if (idx < earnedStars) {
        setTimeout(() => {
          el.classList.add("earned");
        }, 200 + idx * 240);
      }
    });
  }

  function resetLevel1() {
    countdownSeconds = 45;
    gameEnded = false;
    score = 0;
    multiplier = 1;
    saplingInventory = 6;
    incomingWaves.length = 0;
    particles.length = 0;
    confirmations.length = 0;
    timerDisplayEl.textContent = "45s";

    houses.forEach((h) => {
      h.health = h.maxHealth;
      h.damageFlash = 0;
      h.shakeTime = 0;
    });

    const starterIndices = new Set([0, 2, 6]);
    plantingZones.forEach((z, idx) => {
      z.planted = starterIndices.has(idx);
      z.growth = z.planted ? 1 : 0;
    });

    resultsModal.classList.add("hidden");
    updateHud();
  }

  replayBtn.addEventListener("click", () => {
    window.tropicalAudio.playButtonClick();
    resetLevel1();
  });

  nextLevelBtn.addEventListener("click", () => {
    window.tropicalAudio.playButtonClick();
    resetLevel1();
    confirmations.push({
      x: width * 0.5,
      y: height * 0.42,
      text: "Level 1 Replayed — More Levels Coming Soon!",
      alpha: 1,
      vy: -0.45
    });
  });

  continueBtn.addEventListener("click", () => {
    window.tropicalAudio.playButtonClick();
    showResultsScreen();
  });

  function findZoneAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    for (const zone of plantingZones) {
      if (zone.planted) continue;
      const zx = zone.nx * width;
      const zy = zone.ny * height;
      if (Math.hypot(mx - zx, my - zy) <= 42) {
        return zone;
      }
    }
    return null;
  }

  function plantInZone(zone) {
    if (!zone || zone.planted || saplingInventory <= 0) return false;
    zone.planted = true;
    zone.growth = 0.05;
    saplingInventory--;

    window.tropicalAudio.playSoilDig();
    window.tropicalAudio.playPlantSound();

    const zx = zone.nx * width;
    const zy = zone.ny * height;

    // Soil & water splash particles
    for (let i = 0; i < 14; i++) {
      const angle = -Math.PI + Math.random() * Math.PI;
      const speed = 1.2 + Math.random() * 2.6;
      particles.push({
        x: zx,
        y: zy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        radius: 2.5 + Math.random() * 2.5,
        color: i % 2 === 0 ? "#8d5b4c" : "#2ec4b6",
        life: 1
      });
    }

    // Visual confirmation text
    confirmations.push({
      x: zx,
      y: zy - 34,
      text: "+1 Mangrove Planted!",
      alpha: 1,
      vy: -0.7
    });

    updateHud();
    return true;
  }

  // Interactive Plant Sapling button
  plantActionBtn.addEventListener("click", () => {
    if (!isPlaying || saplingInventory <= 0) return;
    ensureAudioStarted();
    window.tropicalAudio.playSelectSound();
    const target = hoveredZone || plantingZones.find((z) => !z.planted);
    if (target) {
      plantInZone(target);
    }
  });

  // Sapling drag-and-drop
  saplingBtn.addEventListener("pointerdown", (e) => {
    if (!isPlaying || saplingInventory <= 0) return;
    ensureAudioStarted();
    window.tropicalAudio.playSelectSound();
    saplingSelected = true;
    isDraggingSapling = true;
    dragGhost.style.left = `${e.clientX}px`;
    dragGhost.style.top = `${e.clientY}px`;
    dragGhost.classList.remove("hidden");
    updateHud();
  });

  window.addEventListener("pointermove", (e) => {
    if (!isPlaying) return;
    const rect = canvas.getBoundingClientRect();
    pointerPos = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true
    };
    hoveredZone = findZoneAt(e.clientX, e.clientY);

    if (!isDraggingSapling) return;
    dragGhost.style.left = `${e.clientX}px`;
    dragGhost.style.top = `${e.clientY}px`;
  });

  window.addEventListener("pointerup", (e) => {
    if (!isDraggingSapling) return;
    isDraggingSapling = false;
    dragGhost.classList.add("hidden");
    const targetZone = findZoneAt(e.clientX, e.clientY);
    hoveredZone = null;
    if (targetZone) {
      plantInZone(targetZone);
    }
  });

  canvas.addEventListener("click", (e) => {
    if (!isPlaying || !saplingSelected || saplingInventory <= 0) return;
    const zone = findZoneAt(e.clientX, e.clientY);
    if (zone) {
      plantInZone(zone);
    }
  });

  // Drawing helpers
  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.56);
    grad.addColorStop(0, "#4facfe");
    grad.addColorStop(0.55, "#8fd3f4");
    grad.addColorStop(1, "#fef3c7");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height * 0.56);

    // Warm tropical sun
    const sunX = width * 0.82;
    const sunY = height * 0.17;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 110);
    sunGlow.addColorStop(0, "rgba(255, 245, 190, 0.95)");
    sunGlow.addColorStop(0.4, "rgba(255, 224, 130, 0.45)");
    sunGlow.addColorStop(1, "rgba(255, 224, 130, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff7cc";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCloud(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.arc(24, -8, 30, 0, Math.PI * 2);
    ctx.arc(54, -2, 24, 0, Math.PI * 2);
    ctx.arc(26, 10, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBird(x, y, scale, phase) {
    const flap = Math.sin(time * 6 + phase) * 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = "#1d3557";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, flap);
    ctx.quadraticCurveTo(-5, -6, 0, 0);
    ctx.quadraticCurveTo(5, -6, 12, flap);
    ctx.stroke();
    ctx.restore();
  }

  function drawOcean() {
    const horizonY = height * 0.48;
    const oceanGrad = ctx.createLinearGradient(0, horizonY, 0, height * 0.78);
    oceanGrad.addColorStop(0, "#0b4f6c");
    oceanGrad.addColorStop(0.5, "#147d96");
    oceanGrad.addColorStop(1, "#2ec4b6");
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, horizonY, width, height * 0.34);

    // Animated wave bands
    for (let layer = 0; layer < 4; layer++) {
      const baseY = horizonY + 22 + layer * 34;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= width; x += 24) {
        const wave = Math.sin(x * 0.014 + time * (1.2 + layer * 0.25) + layer) * (4 + layer * 1.5);
        ctx.lineTo(x, baseY + wave);
      }
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.18 + layer * 0.06})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawBeach() {
    // Sandy shoreline curve
    ctx.beginPath();
    ctx.moveTo(0, height * 0.68);
    ctx.bezierCurveTo(
      width * 0.3,
      height * 0.63,
      width * 0.68,
      height * 0.75,
      width,
      height * 0.66
    );
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();

    const sandGrad = ctx.createLinearGradient(0, height * 0.64, 0, height);
    sandGrad.addColorStop(0, "#f6d89c");
    sandGrad.addColorStop(0.45, "#eec67d");
    sandGrad.addColorStop(1, "#d9a85b");
    ctx.fillStyle = sandGrad;
    ctx.fill();

    // Gentle foam line at the shore
    ctx.beginPath();
    const foamOffset = Math.sin(time * 1.6) * 4;
    ctx.moveTo(0, height * 0.68 + foamOffset);
    ctx.bezierCurveTo(
      width * 0.3,
      height * 0.63 + foamOffset,
      width * 0.68,
      height * 0.75 + foamOffset,
      width,
      height * 0.66 + foamOffset
    );
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  function drawHouse(house) {
    const x = house.nx * width;
    const y = house.ny * height;
    const shakeX = house.shakeTime > 0 ? Math.sin(time * 55) * 4 : 0;
    const shakeY = house.shakeTime > 0 ? Math.cos(time * 45) * 2 : 0;

    if (house.damageFlash > 0) house.damageFlash = Math.max(0, house.damageFlash - 0.04);
    if (house.shakeTime > 0) house.shakeTime = Math.max(0, house.shakeTime - 0.016);

    ctx.save();
    ctx.translate(x + shakeX, y + shakeY);
    ctx.scale(house.scale, house.scale);

    // Stilts
    ctx.strokeStyle = "#6d4c3d";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.lineTo(-22, 32);
    ctx.moveTo(22, 16);
    ctx.lineTo(22, 32);
    ctx.stroke();

    // Walls
    ctx.fillStyle = house.damageFlash > 0 ? "#ffccd5" : "#fff8eb";
    ctx.fillRect(-26, -14, 52, 32);

    // Door & window
    ctx.fillStyle = "#8d5b4c";
    ctx.fillRect(-6, 0, 12, 18);
    ctx.fillStyle = "#7bdff2";
    ctx.fillRect(-20, -6, 10, 10);
    ctx.fillRect(10, -6, 10, 10);

    // Thatched / terracotta roof
    ctx.fillStyle = house.roofColor;
    ctx.beginPath();
    ctx.moveTo(-34, -12);
    ctx.lineTo(0, -38);
    ctx.lineTo(34, -12);
    ctx.closePath();
    ctx.fill();

    // Individual Health Bar above house
    const barW = 54;
    const barH = 7;
    const pct = Math.max(0, house.health / house.maxHealth);
    ctx.fillStyle = "rgba(14, 42, 56, 0.72)";
    ctx.fillRect(-barW / 2 - 1, -54, barW + 2, barH + 2);
    ctx.fillStyle = pct > 0.6 ? "#2ecc71" : pct > 0.3 ? "#f4a261" : "#e63946";
    ctx.fillRect(-barW / 2, -53, barW * pct, barH);

    // Warning icon when damaged (< 70% health or actively hit)
    if (pct < 0.7 || house.damageFlash > 0) {
      const pulse = 1 + Math.sin(time * 8) * 0.15;
      ctx.save();
      ctx.translate(0, -70);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "#e63946";
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(10, 8);
      ctx.lineTo(-10, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", 0, 5);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawPalmTree(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const sway = Math.sin(time * 1.4 + x * 0.01) * 4;

    // Trunk
    ctx.strokeStyle = "#7f5539";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(8 + sway * 0.4, -32, 12 + sway, -64);
    ctx.stroke();

    // Fronds
    const topX = 12 + sway;
    const topY = -64;
    ctx.fillStyle = "#2d6a4f";
    for (let i = 0; i < 5; i++) {
      const angle = -Math.PI + (i * Math.PI) / 4 + sway * 0.015;
      ctx.save();
      ctx.translate(topX, topY);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(18, 0, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawMangrove(x, y, growth) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(growth, growth);

    // Prop roots in water/sand
    ctx.strokeStyle = "#5c3d2e";
    ctx.lineWidth = 2.6;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(i * 6, 0, i * 10, 12);
      ctx.stroke();
    }

    // Lush canopy
    ctx.fillStyle = "#1b4332";
    ctx.beginPath();
    ctx.arc(0, -24, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#2d6a4f";
    ctx.beginPath();
    ctx.arc(-10, -18, 13, 0, Math.PI * 2);
    ctx.arc(11, -18, 13, 0, Math.PI * 2);
    ctx.arc(0, -30, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPlantingZones() {
    for (const zone of plantingZones) {
      const x = zone.nx * width;
      const y = zone.ny * height;

      if (zone.planted) {
        if (zone.growth < 1) {
          zone.growth = Math.min(1, zone.growth + 0.035);
        }
        drawMangrove(x, y, zone.growth);
      } else {
        const pulse = 1 + Math.sin(time * 3 + x) * 0.12;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(pulse, pulse);

        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2);
        const isHovered = hoveredZone === zone;
        ctx.fillStyle = isHovered
          ? "rgba(46, 204, 113, 0.45)"
          : "rgba(46, 196, 182, 0.25)";
        ctx.fill();
        ctx.strokeStyle = isHovered ? "#2ecc71" : "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = isHovered ? 3 : 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();

        ctx.restore();
      }
    }

    // Green / Red placement indicator under pointer when moving/dragging a sapling
    if (isPlaying && saplingInventory > 0 && (isDraggingSapling || (saplingSelected && pointerPos.active))) {
      const isValid = hoveredZone !== null;
      ctx.save();
      ctx.translate(pointerPos.x, pointerPos.y);
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fillStyle = isValid ? "rgba(46, 204, 113, 0.25)" : "rgba(230, 57, 70, 0.22)";
      ctx.fill();
      ctx.strokeStyle = isValid ? "#2ecc71" : "#e63946";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEffects() {
    // Soil & water particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.life -= 0.03;

      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating confirmation text
    for (let i = confirmations.length - 1; i >= 0; i--) {
      const c = confirmations[i];
      c.y += c.vy;
      c.alpha -= 0.015;

      if (c.alpha <= 0) {
        confirmations.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#0e2a38";
      ctx.fillText(c.text, c.x + 1, c.y + 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }
  }

  function spawnWave() {
    const nx = 0.12 + Math.random() * 0.76;
    const baseSpeed = 0.045 + Math.random() * 0.025;
    incomingWaves.push({
      nx,
      ny: 0.5,
      speed: baseSpeed,
      baseSpeed,
      width: 58 + Math.random() * 34,
      slowed: false,
      alpha: 0.85
    });
  }

  function updateAndDrawWaves() {
    waveSpawnTimer += 0.016;
    if (waveSpawnTimer >= 2.2) {
      waveSpawnTimer = 0;
      if (incomingWaves.length < 5) {
        spawnWave();
      }
    }

    for (let i = incomingWaves.length - 1; i >= 0; i--) {
      const w = incomingWaves[i];
      w.ny += w.speed * 0.016;

      const wx = w.nx * width;
      const wy = w.ny * height;

      // Check collision with planted mangrove barriers
      if (!w.slowed) {
        for (const zone of plantingZones) {
          if (!zone.planted || zone.growth < 0.6) continue;
          const zx = zone.nx * width;
          const zy = zone.ny * height;
          if (Math.abs(wx - zx) < w.width * 0.65 && Math.abs(wy - zy) < 16) {
            w.slowed = true;
            w.speed = w.baseSpeed * 0.25;
            window.tropicalAudio.playWaterSplash();

            // Water splash particles
            for (let p = 0; p < 8; p++) {
              const angle = -Math.PI + Math.random() * Math.PI;
              const spd = 0.9 + Math.random() * 1.8;
              particles.push({
                x: wx,
                y: wy,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd - 0.5,
                radius: 2 + Math.random() * 2,
                color: "#e0fbfc",
                life: 0.9
              });
            }

            // Floating protection score indicator + multiplier
            const points = Math.round(10 * multiplier);
            score += points;
            multiplier = Math.min(4, +(multiplier + 0.5).toFixed(1));
            updateHud();

            confirmations.push({
              x: zx,
              y: zy - 44,
              text: `+${points} (${multiplier}x)`,
              alpha: 1,
              vy: -0.6
            });
            break;
          }
        }
      }

      if (w.slowed) {
        w.alpha -= 0.012;
      }

      if (w.alpha <= 0 || w.ny > 0.74) {
        if (!w.slowed && w.ny > 0.74 && isPlaying && !gameEnded) {
          // Find nearest house and apply wave collision damage
          let nearest = houses[0];
          let minDist = Infinity;
          for (const h of houses) {
            const d = Math.abs(h.nx - w.nx);
            if (d < minDist) {
              minDist = d;
              nearest = h;
            }
          }
          if (nearest && nearest.health > 0) {
            nearest.health = Math.max(0, nearest.health - 15);
            nearest.damageFlash = 1;
            nearest.shakeTime = 0.35;
            multiplier = 1;
            updateHud();
            window.tropicalAudio.playWaveCollision();
            confirmations.push({
              x: nearest.nx * width,
              y: nearest.ny * height - 60,
              text: "-15 HP",
              alpha: 1,
              vy: -0.6
            });
          }
        }
        incomingWaves.splice(i, 1);
        continue;
      }

      // Draw animated incoming wave crest
      ctx.save();
      ctx.globalAlpha = w.alpha;
      ctx.strokeStyle = w.slowed ? "#a8dadc" : "#ffffff";
      ctx.lineWidth = w.slowed ? 2.5 : 4;
      ctx.lineCap = "round";

      ctx.beginPath();
      const halfW = w.width / 2;
      for (let dx = -halfW; dx <= halfW; dx += 8) {
        const curve = Math.sin((dx / halfW) * Math.PI) * (w.slowed ? 3 : 6);
        const px = wx + dx;
        const py = wy - curve;
        if (dx === -halfW) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function animate() {
    time += 0.016;
    ctx.clearRect(0, 0, width, height);

    drawSky();

    // Update & draw clouds
    for (const c of clouds) {
      c.x += c.speed * 0.016;
      if (c.x > 1.15) c.x = -0.15;
      drawCloud(c.x * width, c.y * height, c.scale);
    }

    // Update & draw birds
    for (const b of birds) {
      b.x += b.speed * 0.016;
      if (b.x > 1.1) b.x = -0.1;
      drawBird(b.x * width, b.y * height, b.scale, b.phase);
    }

    drawOcean();
    drawBeach();

    // Coastal village houses & palms
    drawPalmTree(width * 0.1, height * 0.84, 1.05);
    drawHouse(houses[0]);
    drawHouse(houses[1]);
    drawPalmTree(width * 0.65, height * 0.88, 0.95);
    drawHouse(houses[2]);
    drawPalmTree(width * 0.91, height * 0.85, 1.1);

    // Countdown timer update
    if (isPlaying && !gameEnded) {
      countdownSeconds = Math.max(0, countdownSeconds - 0.016);
      timerDisplayEl.textContent = `${Math.ceil(countdownSeconds)}s`;
      const allDestroyed = houses.every((h) => h.health <= 0);
      if (countdownSeconds <= 0 || allDestroyed) {
        gameEnded = true;
        showResultsScreen();
      }
    }

    // Mangrove planting zones
    drawPlantingZones();
    updateAndDrawWaves();
    drawEffects();

    requestAnimationFrame(animate);
  }

  window.addEventListener("resize", resize);
  resize();
  updateHud();
  animate();
})();
