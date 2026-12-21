(() => {
  const STORAGE_KEY = "moon-duty-night";

  const ITEMS = [
    { id: "key", name: "一把生锈的钥匙", note: "齿还在，门却已经换过了。" },
    { id: "half", name: "半句没说完的话", note: "后半句大概还在某个人嘴里。" },
    { id: "watch", name: "一只走慢的表", note: "它坚持认为现在还早。" },
    { id: "candy", name: "一粒没寄出的糖", note: "包装纸上写着一个地址。" },
    { id: "leaf", name: "一片不属于这里的叶子", note: "叶脉像另一座城市的路。" },
    { id: "laugh", name: "一声被忘在楼梯上的笑", note: "靠近时会轻轻响一下。" },
  ];

  const SHELVES = [
    { id: "sill", name: "窗台", note: "让月光先看见" },
    { id: "drawer", name: "旧抽屉", note: "先藏一藏" },
    { id: "cup", name: "茶杯旁", note: "陪它过夜" },
    { id: "door", name: "门后", note: "等天亮再还" },
  ];

  const PLACE_LINES = {
    key: {
      sill: "钥匙被放在窗台。月光先认出了它，说这不是开门的，是开门之后忘记拔下来的。",
      drawer: "钥匙进了旧抽屉。抽屉合上时轻轻响了一声，像有人终于决定今晚不出门。",
      cup: "钥匙靠在茶杯旁。杯壁还温着，钥匙却凉得像刚从雨里回来。",
      door: "钥匙立在门后。它一整夜都朝着门外，却没有人来取。",
    },
    half: {
      sill: "那半句话摊在窗台上。风一过，它就往外飘，好像后半句在院子里等。",
      drawer: "那半句话被藏进旧抽屉。抽屉里本来就有很多没说完的，它们挤在一起，居然凑成了一小段安静。",
      cup: "那半句话搁在茶杯旁。热气升起时，字迹清楚了一点，仍然没有说完。",
      door: "那半句话贴在门后。门外如果有人停步，也许会听见前半句。",
    },
    watch: {
      sill: "走慢的表躺在窗台上。月亮走得准时，它却还在坚持自己的夜晚。",
      drawer: "表被放进旧抽屉。黑暗里它仍在走，只是谁也看不见它慢了多少。",
      cup: "表靠着茶杯。杯沿的温度让它快了一瞬，随即又慢回去。",
      door: "表挂在门后。天亮时它会第一个听见脚步，却仍报着昨夜的时辰。",
    },
    candy: {
      sill: "没寄出的糖放在窗台。糖纸上的地址被月光照着，像一扇还没敲的门。",
      drawer: "糖进了旧抽屉。甜味没有散，只是决定今晚先不出发。",
      cup: "糖挨着茶杯。它没有被拆开，却让这一夜有一点被款待的意思。",
      door: "糖放在门后。邮差如果早到，会先踩到它，再假装没看见。",
    },
    leaf: {
      sill: "叶子停在窗台上。它不属于这里，月光却没有追问它从哪条路来。",
      drawer: "叶子被夹进旧抽屉。抽屉里的黑暗很像它原来那棵树的背面。",
      cup: "叶子靠着茶杯。热气让它微微卷起，像还记得被风拿起的时候。",
      door: "叶子落在门后。门缝里的风经过时，它轻轻翻了一个身。",
    },
    laugh: {
      sill: "那声笑停在窗台上。月亮听见了，没有问是谁先开始的。",
      drawer: "笑被收进旧抽屉。合上之后，里面偶尔还会轻轻亮一下。",
      cup: "笑停在茶杯旁。杯子空着，这一夜却不像没有人来过。",
      door: "笑躲在门后。有人路过楼梯时，它差点又跑出去。",
    },
  };

  const trayEl = document.getElementById("tray");
  const shelfGrid = document.getElementById("shelf-grid");
  const statusLine = document.getElementById("status-line");
  const toastEl = document.getElementById("toast");
  const logEl = document.getElementById("log");
  const logBody = document.getElementById("log-body");
  const starsEl = document.getElementById("stars");

  const state = {
    places: {},
    selectedId: null,
    closed: false,
  };

  let toastTimer = 0;
  let drag = null;

  function emptyPlaces() {
    const places = { tray: ITEMS.map((item) => item.id) };
    for (const shelf of SHELVES) places[shelf.id] = [];
    return places;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object" || !saved.places) return;
      const next = emptyPlaces();
      const seen = new Set();
      for (const key of Object.keys(next)) {
        const list = Array.isArray(saved.places[key]) ? saved.places[key] : [];
        next[key] = list.filter((id) => ITEMS.some((item) => item.id === id) && !seen.has(id) && seen.add(id));
      }
      for (const item of ITEMS) {
        if (!seen.has(item.id)) next.tray.push(item.id);
      }
      state.places = next;
      state.closed = Boolean(saved.closed);
    } catch {
      state.places = emptyPlaces();
    }
  }

  function saveState() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ places: state.places, closed: state.closed })
    );
  }

  function itemById(id) {
    return ITEMS.find((item) => item.id === id);
  }

  function locationOf(id) {
    return Object.keys(state.places).find((key) => state.places[key].includes(id));
  }

  function unplacedCount() {
    return state.places.tray.length;
  }

  function showToast(message) {
    toastEl.hidden = false;
    toastEl.textContent = message;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  function setStatus() {
    const left = unplacedCount();
    if (state.selectedId) {
      const item = itemById(state.selectedId);
      statusLine.textContent = `已选中「${item.name}」。点一个去处安放它，或点托盘把它放回门口。`;
      return;
    }
    if (left === 0) {
      statusLine.textContent = "门口空了。可以打烊，也可以再挪一挪。";
      return;
    }
    statusLine.textContent = `还有 ${left} 件在门口。点一件东西，再点一个去处。也可以直接拖过去。`;
  }

  function moveItem(id, dest) {
    const from = locationOf(id);
    if (!from || from === dest) return;
    state.places[from] = state.places[from].filter((itemId) => itemId !== id);
    state.places[dest].push(id);
    state.selectedId = null;
    state.closed = false;
    saveState();
    render();
  }

  function renderItem(id) {
    const item = itemById(id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "item";
    button.dataset.id = id;
    button.setAttribute("role", "listitem");
    if (state.selectedId === id) button.classList.add("is-selected");
    const name = document.createElement("strong");
    name.textContent = item.name;
    const note = document.createElement("span");
    note.className = "item-note";
    note.textContent = item.note;
    button.append(name, note);
    button.addEventListener("click", (event) => {
      if (button.dataset.skipClick === "1") {
        button.dataset.skipClick = "0";
        event.preventDefault();
        return;
      }
      event.stopPropagation();
      if (state.selectedId && state.selectedId !== id) {
        moveItem(state.selectedId, locationOf(id));
        return;
      }
      state.selectedId = state.selectedId === id ? null : id;
      render();
    });
    button.addEventListener("pointerdown", onPointerDown);
    return button;
  }

  function render() {
    trayEl.replaceChildren();
    if (state.places.tray.length === 0) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "托盘空了。失物都有了过夜的地方。";
      trayEl.append(empty);
    } else {
      for (const id of state.places.tray) trayEl.append(renderItem(id));
    }

    for (const shelf of SHELVES) {
      const box = shelfGrid.querySelector(`[data-shelf="${shelf.id}"] .shelf-items`);
      box.replaceChildren();
      if (state.places[shelf.id].length === 0) {
        const empty = document.createElement("p");
        empty.className = "hint";
        empty.textContent = "还空着";
        box.append(empty);
      } else {
        for (const id of state.places[shelf.id]) box.append(renderItem(id));
      }
    }

    document.body.classList.toggle(
      "door-open",
      state.places.door.length === ITEMS.length
    );
    setStatus();
  }

  function buildShelves() {
    shelfGrid.replaceChildren();
    for (const shelf of SHELVES) {
      const section = document.createElement("section");
      section.className = "shelf";
      section.dataset.shelf = shelf.id;
      section.tabIndex = 0;
      section.setAttribute("aria-label", `${shelf.name}，${shelf.note}`);
      const title = document.createElement("h3");
      title.textContent = shelf.name;
      const note = document.createElement("p");
      note.className = "shelf-note";
      note.textContent = shelf.note;
      const items = document.createElement("div");
      items.className = "shelf-items";
      items.setAttribute("role", "list");
      section.append(title, note, items);
      section.addEventListener("click", () => placeSelected(shelf.id));
      section.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          placeSelected(shelf.id);
        }
      });
      shelfGrid.append(section);
    }

    trayEl.addEventListener("click", (event) => {
      if (event.target === trayEl && state.selectedId) {
        moveItem(state.selectedId, "tray");
      }
    });
  }

  function placeSelected(dest) {
    if (!state.selectedId) {
      return;
    }
    moveItem(state.selectedId, dest);
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    const itemEl = event.currentTarget;
    const id = itemEl.dataset.id;
    drag = {
      id,
      itemEl,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      ghost: null,
    };
    itemEl.setPointerCapture(event.pointerId);
    itemEl.addEventListener("pointermove", onPointerMove);
    itemEl.addEventListener("pointerup", onPointerUp);
    itemEl.addEventListener("pointercancel", onPointerUp);
  }

  function onPointerMove(event) {
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.itemEl.classList.add("is-dragging");
      drag.ghost = drag.itemEl.cloneNode(true);
      drag.ghost.classList.add("drag-ghost");
      drag.ghost.classList.remove("is-dragging", "is-selected");
      document.body.append(drag.ghost);
    }
    drag.ghost.style.left = `${event.clientX}px`;
    drag.ghost.style.top = `${event.clientY}px`;
    highlightDrop(event.clientX, event.clientY);
  }

  function dropTarget(x, y) {
    const node = document.elementFromPoint(x, y);
    if (!node) return null;
    const shelf = node.closest("[data-shelf]");
    if (shelf) return shelf.dataset.shelf;
    if (node.closest("#tray")) return "tray";
    return null;
  }

  function highlightDrop(x, y) {
    const dest = dropTarget(x, y);
    for (const shelf of shelfGrid.querySelectorAll(".shelf")) {
      shelf.classList.toggle("is-over", shelf.dataset.shelf === dest);
    }
    trayEl.classList.toggle("is-over", dest === "tray");
  }

  function clearDropHighlight() {
    for (const shelf of shelfGrid.querySelectorAll(".shelf")) {
      shelf.classList.remove("is-over");
    }
    trayEl.classList.remove("is-over");
  }

  function onPointerUp(event) {
    if (!drag) return;
    const { id, itemEl, moved } = drag;
    itemEl.classList.remove("is-dragging");
    itemEl.releasePointerCapture?.(event.pointerId);
    itemEl.removeEventListener("pointermove", onPointerMove);
    itemEl.removeEventListener("pointerup", onPointerUp);
    itemEl.removeEventListener("pointercancel", onPointerUp);
    if (drag.ghost) drag.ghost.remove();
    clearDropHighlight();
    if (moved) {
      itemEl.dataset.skipClick = "1";
      const dest = dropTarget(event.clientX, event.clientY);
      if (dest) moveItem(id, dest);
    }
    drag = null;
  }

  function shelfOf(id) {
    const loc = locationOf(id);
    return loc === "tray" ? null : loc;
  }

  function buildLog() {
    const lines = [];
    const allOnDoor = ITEMS.every((item) => shelfOf(item.id) === "door");
    const allOnSill = ITEMS.every((item) => shelfOf(item.id) === "sill");
    const emptyShelves = SHELVES.filter((shelf) => state.places[shelf.id].length === 0);

    if (allOnDoor) {
      lines.push("你把一切都交给了门后。月亮没有评价。门开了一条缝，院子里什么都没有——原来走失的，是今晚本身。");
    } else if (allOnSill) {
      lines.push("所有东西都上了窗台。月光把它们排成一排，像在清点今晚谁没有回家。");
    } else {
      lines.push("值班的人把灯拧小了一点。走失的东西终于不再站在门口。");
    }

    for (const item of ITEMS) {
      const shelf = shelfOf(item.id);
      if (shelf) lines.push(PLACE_LINES[item.id][shelf]);
    }

    if (emptyShelves.length === SHELVES.length) {
      lines.push("四处都空着。这不可能，除非今晚根本没有开始。");
    } else if (emptyShelves.length > 0) {
      const names = emptyShelves.map((shelf) => shelf.name).join("、");
      lines.push(`${names}今夜空着。空着也好，留给还在路上的东西。`);
    } else {
      lines.push("四个去处都有人过夜。值班室难得这样整齐，月亮多看了一眼。");
    }

    lines.push("记录写完。门从里面轻轻合上。");
    return lines;
  }

  function openLog() {
    logBody.replaceChildren();
    for (const line of buildLog()) {
      const p = document.createElement("p");
      p.textContent = line;
      logBody.append(p);
    }
    if (typeof logEl.showModal === "function") logEl.showModal();
    else logEl.setAttribute("open", "");
  }

  function closeNight() {
    if (unplacedCount() > 0) {
      trayEl.classList.remove("is-waiting");
      void trayEl.offsetWidth;
      trayEl.classList.add("is-waiting");
      showToast("还有东西在门口等你。");
      statusLine.textContent = "先把门口的东西安放完，再打烊。";
      return;
    }
    state.closed = true;
    saveState();
    toastEl.hidden = true;
    openLog();
  }

  function resetNight(reshuffle) {
    state.places = emptyPlaces();
    if (reshuffle) {
      state.places.tray = [...ITEMS.map((item) => item.id)].sort(() => Math.random() - 0.5);
    }
    state.selectedId = null;
    state.closed = false;
    saveState();
    render();
    showToast(reshuffle ? "新的一夜开始了。东西换了个顺序。" : "东西都回到了门口。");
  }

  function paintStars() {
    const count = window.innerWidth < 720 ? 28 : 48;
    starsEl.replaceChildren();
    for (let i = 0; i < count; i += 1) {
      const star = document.createElement("span");
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${Math.random() * 55}%`;
      star.style.animationDelay = `${Math.random() * 4}s`;
      starsEl.append(star);
    }
  }

  document.getElementById("btn-close").addEventListener("click", closeNight);
  document.getElementById("btn-reset").addEventListener("click", () => resetNight(false));
  document.getElementById("btn-again").addEventListener("click", () => {
    logEl.close?.();
    resetNight(true);
  });
  document.getElementById("btn-keep").addEventListener("click", () => {
    logEl.close?.();
  });

  state.places = emptyPlaces();
  loadState();
  buildShelves();
  paintStars();
  render();
  window.addEventListener("resize", paintStars);

  if (state.closed && unplacedCount() === 0) {
    openLog();
  }
})();
