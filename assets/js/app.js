(() => {
  "use strict";

  const CORES = {
    whisky: "#EF6B34", licores: "#7025A6", fernet: "#154D86", gin: "#3DCAD3",
    vodka: "#0B2943", vinhos: "#E61783", mercearia: "#C27A3E",
    perfumes: "#A78ACB", beleza: "#E86FA8", eletronicos: "#3E5568", chocolates: "#7A4A2A"
  };
  const cfg = window.MOMENTTO_CONFIG || { whatsapp: "", mensagemInicial: "" };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const norm = (s) => (s || "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ");
  const esc = (s) => (s || "").toString().replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const state = { cat: "todos", q: "", bag: new Map() };
  let data = { categorias: [], produtos: [] };
  let catNome = {};

  const grid = $("[data-grid]");
  const chips = $("[data-chips]");
  const busca = $("#busca");
  const result = $("#resultado");
  const empty = $("[data-empty]");
  const dialog = $("#consulta");

  // ---------- Persistência leve (por visitante) ----------
  const KEY = "momentto-importados:consulta";
  const loadBag = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); v.forEach(([id, q]) => state.bag.set(id, q)); } catch (_) {} };
  const saveBag = () => { try { localStorage.setItem(KEY, JSON.stringify([...state.bag])); } catch (_) {} };

  // ---------- Dados ----------
  fetch("data/produtos.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((json) => {
      data = json;
      catNome = Object.fromEntries(data.categorias.map((c) => [c.id, c.nome]));
      data.produtos.forEach((p) => {
        p._busca = norm([p.nome, p.marca, catNome[p.categoria], p.categoria, p.detalhe].join(" "));
      });
      $$("[data-stat-produtos]").forEach((el) => (el.textContent = data.produtos.length));
      $$("[data-stat-categorias]").forEach((el) => (el.textContent = data.categorias.length));
      loadBag();
      for (const id of [...state.bag.keys()]) if (!data.produtos.some((p) => p.id === id)) state.bag.delete(id);
      readHash();
      renderChips();
      render();
      renderBag();
    })
    .catch(() => {
      result.textContent = "Não foi possível carregar o catálogo agora. Atualize a página para tentar de novo.";
    });

  // ---------- Filtros ----------
  function renderChips() {
    const count = (id) => data.produtos.filter((p) => id === "todos" || p.categoria === id).length;
    const items = [{ id: "todos", nome: "Todos" }, ...data.categorias];
    chips.innerHTML = items.map((c) => `
      <button class="chip" type="button" data-cat="${c.id}" aria-pressed="${state.cat === c.id}" style="--c:${CORES[c.id] || "#061827"}">
        ${c.id === "todos" ? "" : "<i aria-hidden=\"true\"></i>"}${esc(c.nome)} <small>${count(c.id)}</small>
      </button>`).join("");
  }
  chips.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    state.cat = state.cat === b.dataset.cat && b.dataset.cat !== "todos" ? "todos" : b.dataset.cat;
    $$(".chip", chips).forEach((c) => c.setAttribute("aria-pressed", c.dataset.cat === state.cat));
    writeHash(); render();
  });

  let t;
  busca.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => { state.q = busca.value; render(); }, 60);
  });
  $("[data-clear]").addEventListener("click", () => {
    busca.value = ""; state.q = ""; state.cat = "todos";
    $$(".chip", chips).forEach((c) => c.setAttribute("aria-pressed", c.dataset.cat === "todos"));
    writeHash(); render(); busca.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== busca && !dialog.open && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault(); busca.focus();
    }
  });

  function readHash() {
    const m = location.hash.match(/^#categoria=([a-z]+)/);
    if (m && (m[1] === "todos" || data.categorias.some((c) => c.id === m[1]))) state.cat = m[1];
  }
  function writeHash() {
    const h = state.cat === "todos" ? "#catalogo" : `#categoria=${state.cat}`;
    history.replaceState(null, "", h);
  }

  // ---------- Cards ----------
  function filtrados() {
    const termos = norm(state.q).split(/\s+/).filter(Boolean);
    return data.produtos.filter((p) =>
      (state.cat === "todos" || p.categoria === state.cat) &&
      termos.every((t) => p._busca.includes(t))
    );
  }

  function card(p, i) {
    const on = state.bag.has(p.id);
    const img = p.imagem || `assets/img/produtos/placeholder-${p.categoria}.svg`;
    return `
      <li class="card" style="--c:${CORES[p.categoria]};--i:${i}">
        <div class="card-media">
          <img${p.imagem ? ' class="foto"' : ""} src="${esc(img)}" alt="${p.imagem ? esc(p.nome) : "Ilustração provisória de " + esc(catNome[p.categoria]).toLowerCase()}" width="${p.imagem ? 600 : 200}" height="${p.imagem ? 800 : 260}" loading="lazy" decoding="async">
          ${p.imagem ? "" : '<span class="tag-provisoria">Imagem provisória</span>'}
        </div>
        <div class="card-body">
          <span class="card-cat"><i aria-hidden="true"></i>${esc(catNome[p.categoria])}</span>
          <h3>${esc(p.nome)}</h3>
          <p class="card-detail">${esc(p.detalhe)}</p>
          <div class="card-meta">
            <span class="pill">${esc(p.marca)}</span>
            ${p.volume ? `<span class="pill">${esc(p.volume)}</span>` : ""}
          </div>
          <div class="card-foot">
            <span class="consulta">Valor sob consulta</span>
            <button class="add" type="button" data-add="${p.id}" aria-pressed="${on}" aria-label="${on ? "Remover" : "Adicionar"} ${esc(p.nome)} ${on ? "da" : "à"} consulta">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>${on ? "Na consulta" : "Adicionar"}</span>
            </button>
          </div>
        </div>
      </li>`;
  }

  function render() {
    const lista = filtrados();
    grid.innerHTML = lista.map(card).join("");
    empty.hidden = lista.length > 0;
    const cat = state.cat === "todos" ? "" : ` em ${catNome[state.cat]}`;
    const q = state.q.trim() ? ` para “${state.q.trim()}”` : "";
    result.textContent = `${lista.length} ${lista.length === 1 ? "produto" : "produtos"}${cat}${q}`;
  }

  grid.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]");
    if (!b) return;
    const id = b.dataset.add;
    if (state.bag.has(id)) state.bag.delete(id); else state.bag.set(id, 1);
    const on = state.bag.has(id);
    const p = data.produtos.find((x) => x.id === id);
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", `${on ? "Remover" : "Adicionar"} ${p.nome} ${on ? "da" : "à"} consulta`);
    $("span", b).textContent = on ? "Na consulta" : "Adicionar";
    saveBag(); renderBag(true);
  });

  // ---------- Consulta / WhatsApp ----------
  function mensagem() {
    const linhas = [...state.bag].map(([id, q]) => {
      const p = data.produtos.find((x) => x.id === id);
      return `• ${q}x ${p.nome}${p.volume ? " (" + p.volume + ")" : ""}`;
    });
    return `${cfg.mensagemInicial}\n\n${linhas.join("\n")}\n\nObrigado!`;
  }
  const numeroValido = () => /^\d{12,13}$/.test(cfg.whatsapp || "");

  function renderBag(bump) {
    const total = [...state.bag.values()].reduce((a, b) => a + b, 0);
    $$("[data-bag-count]").forEach((el) => {
      el.textContent = total;
      if (bump) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
    });
    $(".bag-fab").hidden = total === 0;
    const list = $("[data-bag-list]");
    list.innerHTML = [...state.bag].map(([id, q]) => {
      const p = data.produtos.find((x) => x.id === id);
      return `<li class="bag-item">
        <img${p.imagem ? ' class="foto"' : ""} src="${esc(p.imagem || `assets/img/produtos/placeholder-${p.categoria}.svg`)}" alt="" width="42" height="42">
        <div><strong>${esc(p.nome)}</strong><small>${esc(catNome[p.categoria])}${p.volume ? " · " + esc(p.volume) : ""}</small></div>
        <div class="qty" role="group" aria-label="Quantidade de ${esc(p.nome)}">
          <button type="button" data-dec="${id}" aria-label="Diminuir">−</button>
          <output aria-live="polite">${q}</output>
          <button type="button" data-inc="${id}" aria-label="Aumentar">+</button>
        </div>
      </li>`;
    }).join("");
    $("[data-bag-empty]").hidden = total > 0;

    const wa = $("[data-wa]");
    const status = $("[data-wa-status]");
    if (numeroValido() && total > 0) {
      wa.href = `https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(mensagem())}`;
      wa.setAttribute("aria-disabled", "false");
      status.textContent = "";
    } else {
      wa.removeAttribute("href");
      wa.setAttribute("aria-disabled", "true");
      status.textContent = !numeroValido()
        ? "O WhatsApp comercial está sendo configurado. Copie a mensagem para enviar quando o canal estiver disponível."
        : "Adicione itens para montar a mensagem.";
    }
    $("[data-copy]").disabled = total === 0;
  }

  $("[data-bag-list]").addEventListener("click", (e) => {
    const inc = e.target.closest("[data-inc]"), dec = e.target.closest("[data-dec]");
    const id = (inc || dec)?.dataset.inc || (inc || dec)?.dataset.dec;
    if (!id) return;
    const q = (state.bag.get(id) || 0) + (inc ? 1 : -1);
    if (q <= 0) state.bag.delete(id); else state.bag.set(id, Math.min(q, 99));
    saveBag(); renderBag(); render();
  });

  $("[data-copy]").addEventListener("click", async () => {
    const status = $("[data-wa-status]");
    try { await navigator.clipboard.writeText(mensagem()); status.textContent = "Mensagem copiada."; }
    catch (_) { status.textContent = "Não foi possível copiar automaticamente neste navegador."; }
  });

  $$("[data-open-bag]").forEach((b) => b.addEventListener("click", () => {
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  }));
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  // ---------- Detalhes ----------
  const topbar = $(".topbar");
  const onScroll = () => topbar.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
})();
