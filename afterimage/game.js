(() => {
  const canvas = document.getElementById("view");
  const ctx = canvas.getContext("2d");
  const hud = document.getElementById("hud");
  const caption = document.getElementById("caption");
  const titleScreen = document.getElementById("title-screen");
  const endScreen = document.getElementById("end-screen");
  const touch = document.getElementById("touch");
  const hudObjective = document.getElementById("hud-objective");
  const hudCount = document.getElementById("hud-count");
  const hudTemp = document.getElementById("hud-temp");
  const hudKicker = document.getElementById("hud-kicker");

  const MAP = [
    "################",
    "#P.....#......E#",
    "#.###..#.####..#",
    "#...#..#....#..#",
    "###.#.#####.#.##",
    "#...#.....#.#..#",
    "#.#######.#.##.#",
    "#.#.....#.#....#",
    "#.#.###.#.####.#",
    "#...#.#.#......#",
    "#####.#.######.#",
    "#S....#......S.#",
    "#.###########..#",
    "#......S.......#",
    "################",
  ];

  const MAP_W = MAP[0].length;
  const MAP_H = MAP.length;
  const FOV = Math.PI / 3;

  const keys = new Set();
  const shards = [];
  let exit = { x: 1.5, y: 1.5 };
  let player = { x: 1.5, y: 1.5, angle: 0 };
  let collected = 0;
  let mode = "title";
  let captionTimer = 0;
  let bob = 0;
  let reveal = 0;
  let audioCtx = null;

  const moveStick = { active: false, id: null, x: 0, y: 0, ox: 0, oy: 0 };
  const lookStick = { active: false, id: null, x: 0, y: 0, ox: 0, oy: 0 };

  function cell(x, y) {
    const gx = Math.floor(x);
    const gy = Math.floor(y);
    if (gx < 0 || gy < 0 || gx >= MAP_W || gy >= MAP_H) return "#";
    return MAP[gy][gx];
  }

  function blocked(x, y) {
    return cell(x, y) === "#";
  }

  function resetWorld() {
    shards.length = 0;
    collected = 0;
    reveal = 0;
    document.body.classList.remove("reveal");
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const ch = MAP[y][x];
        if (ch === "P") player = { x: x + 0.5, y: y + 0.5, angle: 0 };
        if (ch === "E") exit = { x: x + 0.5, y: y + 0.5 };
        if (ch === "S") shards.push({ x: x + 0.5, y: y + 0.5, taken: false });
      }
    }
    hudCount.textContent = "残片 0 / 3";
    hudObjective.textContent = "回收三枚残片";
    hudTemp.textContent = "体温 稳定";
    hudKicker.textContent = "撤离任务";
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function say(text, ms = 2800) {
    caption.hidden = false;
    caption.textContent = text;
    window.clearTimeout(captionTimer);
    captionTimer = window.setTimeout(() => {
      caption.hidden = true;
    }, ms);
  }

  function beep(freq, dur, gain = 0.03) {
    try {
      if (!audioCtx) audioCtx = new AudioContext();
      const osc = audioCtx.createOscillator();
      const amp = audioCtx.createGain();
      osc.frequency.value = freq;
      amp.gain.value = gain;
      osc.connect(amp);
      amp.connect(audioCtx.destination);
      osc.start();
      amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      osc.stop(audioCtx.currentTime + dur);
    } catch {
      /* audio is optional */
    }
  }

  function castRay(angle) {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    let dist = 0;
    let hit = "#";
    let side = 0;
    const step = 0.02;
    let x = player.x;
    let y = player.y;
    while (dist < 18) {
      x += cos * step;
      y += sin * step;
      dist += step;
      const ch = cell(x, y);
      if (ch === "#") {
        hit = ch;
        side = Math.abs(x - Math.round(x)) < Math.abs(y - Math.round(y)) ? 1 : 0;
        break;
      }
    }
    return { dist, hit, side, x, y };
  }

  function drawWorld() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const warm = reveal;
    const sky = ctx.createLinearGradient(0, 0, 0, h / 2);
    sky.addColorStop(0, warm ? "#d9c7a1" : "#121826");
    sky.addColorStop(1, warm ? "#c4ae86" : "#1b2433");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h / 2);
    const floor = ctx.createLinearGradient(0, h / 2, 0, h);
    floor.addColorStop(0, warm ? "#8d7354" : "#15110e");
    floor.addColorStop(1, warm ? "#5c4634" : "#070605");
    ctx.fillStyle = floor;
    ctx.fillRect(0, h / 2, w, h / 2);

    const cols = Math.min(360, Math.floor(w / 2));
    const colW = w / cols;
    const zbuf = new Array(cols);

    for (let i = 0; i < cols; i += 1) {
      const rayAngle = player.angle - FOV / 2 + (i / cols) * FOV;
      const hit = castRay(rayAngle);
      const dist = hit.dist * Math.cos(rayAngle - player.angle);
      zbuf[i] = dist;
      const wallH = Math.min(h * 1.6, (h * 0.9) / Math.max(dist, 0.001));
      const shade = Math.max(18, 210 - dist * 22) * (hit.side ? 0.78 : 1);
      const tone = warm
        ? `rgb(${Math.min(255, shade + 30)}, ${Math.min(230, shade + 8)}, ${shade * 0.7})`
        : `rgb(${shade * 0.55}, ${shade * 0.62}, ${shade * 0.78})`;
      ctx.fillStyle = tone;
      const y = h / 2 - wallH / 2 + Math.sin(bob) * 3;
      ctx.fillRect(i * colW, y, colW + 1, wallH);
    }

    const sprites = [];
    for (const shard of shards) {
      if (!shard.taken) sprites.push({ ...shard, kind: "shard" });
    }
    sprites.push({ ...exit, kind: "exit" });
    sprites.sort((a, b) => dist2(b) - dist2(a));

    for (const sprite of sprites) {
      const dx = sprite.x - player.x;
      const dy = sprite.y - player.y;
      const dist = Math.hypot(dx, dy);
      let angle = Math.atan2(dy, dx) - player.angle;
      while (angle > Math.PI) angle -= Math.PI * 2;
      while (angle < -Math.PI) angle += Math.PI * 2;
      if (Math.abs(angle) > FOV / 2 + 0.2 || dist < 0.15) continue;
      const screenX = (0.5 + angle / FOV) * w;
      const size = Math.min(h * 0.7, (h * 0.35) / dist);
      const col = Math.floor((screenX / w) * cols);
      if (col >= 0 && col < cols && dist > zbuf[col]) continue;
      if (sprite.kind === "shard") {
        ctx.fillStyle = warm ? "#f0d27a" : "#8fd0ff";
        ctx.beginPath();
        ctx.moveTo(screenX, h / 2 - size * 0.45);
        ctx.lineTo(screenX + size * 0.22, h / 2);
        ctx.lineTo(screenX, h / 2 + size * 0.45);
        ctx.lineTo(screenX - size * 0.22, h / 2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = collected >= 3 ? "#f0d27a" : "#6d7c90";
        ctx.lineWidth = 3;
        ctx.strokeRect(screenX - size * 0.28, h / 2 - size * 0.5, size * 0.56, size);
      }
    }
  }

  function dist2(sprite) {
    const dx = sprite.x - player.x;
    const dy = sprite.y - player.y;
    return dx * dx + dy * dy;
  }

  function tryMove(nx, ny) {
    const pad = 0.18;
    if (!blocked(nx + Math.sign(nx - player.x) * pad, player.y)) player.x = nx;
    if (!blocked(player.x, ny + Math.sign(ny - player.y) * pad)) player.y = ny;
  }

  function update(dt) {
    if (mode === "reveal" || mode === "end") {
      if (reveal > 0 && reveal < 1) reveal = Math.min(1, reveal + dt * 0.35);
      return;
    }
    if (mode !== "play") return;
    let forward = 0;
    let strafe = 0;
    let turn = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) forward += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) forward -= 1;
    if (keys.has("KeyA")) strafe -= 1;
    if (keys.has("KeyD")) strafe += 1;
    if (keys.has("ArrowLeft")) turn -= 1;
    if (keys.has("ArrowRight")) turn += 1;
    if (moveStick.active) {
      forward += -moveStick.y;
      strafe += moveStick.x;
    }
    if (lookStick.active) turn += lookStick.x * 1.6;

    const speed = 2.3 * dt;
    const rot = 2.1 * dt;
    player.angle += turn * rot;
    const cos = Math.cos(player.angle);
    const sin = Math.sin(player.angle);
    const nx = player.x + (cos * forward + Math.cos(player.angle + Math.PI / 2) * strafe) * speed;
    const ny = player.y + (sin * forward + Math.sin(player.angle + Math.PI / 2) * strafe) * speed;
    if (forward || strafe) bob += dt * 10;
    tryMove(nx, ny);

    for (const shard of shards) {
      if (!shard.taken && Math.hypot(shard.x - player.x, shard.y - player.y) < 0.45) {
        shard.taken = true;
        collected += 1;
        hudCount.textContent = `残片 ${collected} / 3`;
        beep(520 + collected * 80, 0.18);
        if (collected === 1) say("第一枚残片是凉的。它不该这么轻。");
        if (collected === 2) say("第二枚残片内侧写着：别交给回收舱。");
        if (collected === 3) {
          hudObjective.textContent = "前往撤离门";
          hudTemp.textContent = "体温 偏高";
          say("三枚都在了。门那边有光，不像应急灯。");
        }
      }
    }

    if (Math.hypot(exit.x - player.x, exit.y - player.y) < 0.5) {
      if (collected < 3) {
        say("门锁着。还差残片。");
      } else {
        finishMission();
      }
    }

  }

  function finishMission() {
    mode = "reveal";
    hud.hidden = true;
    touch.hidden = true;
    reveal = 0.01;
    beep(220, 0.4, 0.04);
    window.setTimeout(() => {
      document.body.classList.add("reveal");
      say("灯亮了。墙是纸的。", 2200);
    }, 700);
    window.setTimeout(() => {
      endScreen.hidden = false;
      document.getElementById("end-body").textContent =
        "你回收的不是核心，是三颗道具玻璃珠。走廊尽头不是撤离舱，是一间还没拆的样板间。任务简报把加班写成了战争。门开着，外面是普通的夜。";
      mode = "end";
    }, 2800);
  }

  function startGame() {
    resetWorld();
    mode = "play";
    titleScreen.hidden = true;
    endScreen.hidden = true;
    hud.hidden = false;
    caption.hidden = true;
    const coarse = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 800;
    touch.hidden = !coarse;
    say("回收舱在东侧。先找到残片。");
    beep(180, 0.25);
    canvas.focus?.();
  }

  function loop(now) {
    if (!loop.last) loop.last = now;
    const dt = Math.min(0.05, (now - loop.last) / 1000);
    loop.last = now;
    if (mode === "title") {
      player.angle += dt * 0.15;
      drawWorld();
    } else {
      update(dt);
      drawWorld();
    }
    requestAnimationFrame(loop);
  }

  function bindStick(el, state) {
    const knob = el.querySelector("span");
    function setKnob(dx, dy) {
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    window.addEventListener("pointerdown", (event) => {
      if (mode !== "play" || touch.hidden) return;
      if (event.target.closest("button")) return;
      const leftSide = event.clientX < window.innerWidth / 2;
      if ((state === moveStick) !== leftSide) return;
      const rect = el.getBoundingClientRect();
      state.active = true;
      state.id = event.pointerId;
      state.ox = rect.left + rect.width / 2;
      state.oy = rect.top + rect.height / 2;
      state.x = 0;
      state.y = 0;
    });
    window.addEventListener("pointermove", (event) => {
      if (!state.active || event.pointerId !== state.id) return;
      const dx = event.clientX - state.ox;
      const dy = event.clientY - state.oy;
      const max = 36;
      const len = Math.hypot(dx, dy) || 1;
      const scale = Math.min(1, max / len);
      state.x = (dx * scale) / max;
      state.y = (dy * scale) / max;
      setKnob(dx * scale, dy * scale);
    });
    function end(event) {
      if (!state.active || (event && event.pointerId !== state.id)) return;
      state.active = false;
      state.id = null;
      state.x = 0;
      state.y = 0;
      setKnob(0, 0);
    }
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  window.addEventListener("keydown", (event) => {
    keys.add(event.code);
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("mousemove", (event) => {
    if (mode !== "play" || document.pointerLockElement !== canvas) return;
    player.angle += event.movementX * 0.0025;
  });
  canvas.addEventListener("click", () => {
    if (mode === "play" && window.matchMedia("(pointer: fine)").matches) {
      canvas.requestPointerLock?.();
    }
  });
  window.addEventListener("resize", resize);

  document.getElementById("btn-start").addEventListener("click", startGame);
  document.getElementById("btn-again").addEventListener("click", startGame);

  bindStick(document.getElementById("stick-move"), moveStick);
  bindStick(document.getElementById("stick-look"), lookStick);

  resetWorld();
  resize();
  requestAnimationFrame(loop);
})();
