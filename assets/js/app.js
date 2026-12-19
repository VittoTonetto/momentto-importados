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

  const state = { dep: "todos", cat: "todos", q: "", bag: new Map(), enc: [] };
  let data = { categorias: [], produtos: [] };
  let catNome = {};
  let promo = null;
  let depDe = {};
  const tabs = $("[data-tabs]");

  const grid = $("[data-grid]");
  const chips = $("[data-chips]");
  const busca = $("#busca");
  const result = $("#resultado");
  const empty = $("[data-empty]");
  const dialog = $("#consulta");

  // ---------- Persistência leve (por visitante) ----------
  const KEY = "momentto-importados:consulta";
  const KEY_ENC = "momentto-importados:garimpo";
  const loadBag = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); v.forEach(([id, q]) => state.bag.set(id, q)); } catch (_) {}
    try { const e = JSON.parse(localStorage.getItem(KEY_ENC) || "[]"); if (Array.isArray(e)) state.enc = e.filter((x) => x && x.id && x.produto); } catch (_) {}
  };
  const saveBag = () => {
    try { localStorage.setItem(KEY, JSON.stringify([...state.bag])); localStorage.setItem(KEY_ENC, JSON.stringify(state.enc)); } catch (_) {}
  };

  // ---------- Promoção (some sozinha depois da data "ate") ----------
  const promoValida = (pr) => pr && pr.ativa && new Date() <= new Date(pr.ate + "T23:59:59-03:00");
  const prod = (id) => data.produtos.find((x) => x.id === id);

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
      $$("[data-stat-departamentos]").forEach((el) => (el.textContent = data.departamentos.length));
      data.departamentos.forEach((d) => d.categorias.forEach((c) => (depDe[c] = d.id)));
      data.produtos.forEach((p) => (p._busca += " " + norm(depNome(depDe[p.categoria]))));
      promo = (data.promocoes || []).find(promoValida) || null;
      if (promo) promo.produtos.forEach((id) => { const p = prod(id); if (p) p._busca += " promocao oferta caixa espumante natal"; });
      loadBag();
      for (const id of [...state.bag.keys()]) {
        const caixa = id.startsWith("caixa:");
        const pid = caixa ? id.slice(6) : id;
        if (!prod(pid) || (caixa && !(promo && promo.produtos.includes(pid)))) state.bag.delete(id);
      }
      readHash();
      renderDepartamentos();
      renderMega();
      renderTabs();
      renderChips();
      render();
      renderBag();
    })
    .catch(() => {
      result.textContent = "Não foi possível carregar o catálogo agora. Atualize a página para tentar de novo.";
    });

  // ---------- Departamentos e filtros ----------
  const depNome = (id) => data.departamentos.find((d) => d.id === id)?.nome || "";
  const conta = (fn) => data.produtos.filter(fn).length;
  const doDep = (dep) => (p) => dep === "todos" || depDe[p.categoria] === dep;

  function renderDepartamentos() {
    const el = $("[data-dep-grid]");
    if (!el) return;
    el.innerHTML = data.departamentos.map((d, i) => `
      <li class="dep-card dep-${i}" style="--c:${CORES[d.categorias[0]]}">
        <a href="#catalogo" data-dep="${d.id}">
          <span class="dep-num">${String(i + 1).padStart(2, "0")}</span>
          <h3>${esc(d.nome)}</h3>
          <p>${esc(d.chamada)}</p>
          <span class="dep-link">Explorar seleção <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 8.5 8.5 3.5M4.5 3.5h4v4"/></svg></span>
          <span class="dep-count">${conta(doDep(d.id))} produtos</span>
          <span class="dep-imgs" aria-hidden="true">${d.imagens.map((im) => `<img src="assets/img/produtos/${im}.webp" alt="" width="600" height="800" loading="lazy">`).join("")}</span>
        </a>
      </li>`).join("");
  }

  function renderMega() {
    const d = data.departamentos.find((x) => x.id === "bebidas");
    const ul = $("[data-mega-list]");
    if (!d || !ul) return;
    ul.innerHTML = d.categorias.map((c) => `<li><a href="#catalogo" data-dep="bebidas" data-cat="${c}">${esc(catNome[c])} <small>${conta((p) => p.categoria === c)}</small></a></li>`).join("")
      + `<li class="mega-all"><a href="#catalogo" data-dep="bebidas">Ver todas as bebidas →</a></li>`;
  }

  function renderTabs() {
    const items = [{ id: "todos", nome: "Tudo" }, ...data.departamentos];
    tabs.innerHTML = items.map((d) => `
      <button class="tab" type="button" role="tab" data-dep="${d.id}" aria-selected="${state.dep === d.id}">
        ${esc(d.nome)} <small>${conta(doDep(d.id))}</small>
      </button>`).join("");
  }

  function renderChips() {
    const d = data.departamentos.find((x) => x.id === state.dep);
    if (!d) { chips.hidden = true; chips.innerHTML = ""; return; }
    chips.hidden = false;
    const limpar = `<button class="chip chip-limpar" type="button" data-limpar aria-label="Mostrar todos os produtos"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3 3 9"/></svg>${esc(d.nome)}</button>`;
    const subs = d.categorias.length < 2 ? "" : [{ id: "todos", nome: "Todas" }, ...d.categorias.map((c) => ({ id: c, nome: catNome[c] }))].map((c) => `
      <button class="chip" type="button" data-cat="${c.id}" aria-pressed="${state.cat === c.id}" style="--c:${CORES[c.id] || "#061827"}">
        ${c.id === "todos" ? "" : "<i aria-hidden=\"true\"></i>"}${esc(c.nome)} <small>${c.id === "todos" ? conta(doDep(d.id)) : conta((p) => p.categoria === c.id)}</small>
      </button>`).join("");
    chips.innerHTML = limpar + subs;
  }

  function escolher(dep, cat = "todos", rolar = false) {
    state.dep = dep; state.cat = cat;
    renderTabs(); renderChips(); writeHash(); render();
    $$(".topnav [data-dep]").forEach((a) => a.classList.toggle("ativo", a.dataset.dep === dep && !a.dataset.cat));
    if (rolar) $("#catalogo").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  tabs.addEventListener("click", (e) => {
    const b = e.target.closest("[data-dep]");
    if (b) escolher(b.dataset.dep);
  });
  tabs.addEventListener("keydown", (e) => {
    if (!/Arrow(Left|Right)/.test(e.key)) return;
    const bs = $$(".tab", tabs); const i = bs.findIndex((b) => b.dataset.dep === state.dep);
    const n = bs[(i + (e.key === "ArrowRight" ? 1 : -1) + bs.length) % bs.length];
    escolher(n.dataset.dep); $(`.tab[data-dep="${n.dataset.dep}"]`, tabs).focus();
  });
  chips.addEventListener("click", (e) => {
    if (e.target.closest("[data-limpar]")) { escolher("todos"); return; }
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    escolher(state.dep, state.cat === b.dataset.cat ? "todos" : b.dataset.cat);
  });
  document.addEventListener("click", (e) => {
    const a = e.target.closest(".topnav [data-dep], .dep-card [data-dep]");
    if (!a) return;
    e.preventDefault();
    const mesmo = !a.dataset.cat && a.closest(".topnav") && state.dep === a.dataset.dep && state.cat === "todos";
    escolher(mesmo ? "todos" : a.dataset.dep, a.dataset.cat || "todos", true);
    a.blur(); $(".has-menu")?.classList.remove("aberto");
  });
  const menu = $(".has-menu");
  if (menu) {
    const gatilho = $("a", menu);
    menu.addEventListener("mouseenter", () => { menu.classList.add("aberto"); gatilho.setAttribute("aria-expanded", "true"); });
    menu.addEventListener("mouseleave", () => { menu.classList.remove("aberto"); gatilho.setAttribute("aria-expanded", "false"); });
    menu.addEventListener("focusin", () => { menu.classList.add("aberto"); gatilho.setAttribute("aria-expanded", "true"); });
    menu.addEventListener("focusout", (e) => { if (!menu.contains(e.relatedTarget)) { menu.classList.remove("aberto"); gatilho.setAttribute("aria-expanded", "false"); } });
    menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { menu.classList.remove("aberto"); gatilho.focus(); } });
  }

  let t;
  busca.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => { state.q = busca.value; render(); }, 60);
  });
  $("[data-clear]").addEventListener("click", () => {
    busca.value = ""; state.q = "";
    escolher("todos"); busca.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== busca && !dialog.open && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault(); busca.focus();
    }
  });

  function readHash() {
    const dm = location.hash.match(/departamento=([a-z]+)/);
    const cm = location.hash.match(/categoria=([a-z]+)/);
    if (dm && data.departamentos.some((d) => d.id === dm[1])) state.dep = dm[1];
    if (cm && data.categorias.some((c) => c.id === cm[1])) { state.cat = cm[1]; state.dep = depDe[cm[1]]; }
  }
  function writeHash() {
    if (state.dep === "todos") { history.replaceState(null, "", "#catalogo"); return; }
    history.replaceState(null, "", `#departamento=${state.dep}` + (state.cat !== "todos" ? `&categoria=${state.cat}` : ""));
  }

  // ---------- Cards ----------
  function filtrados() {
    const termos = norm(state.q).split(/\s+/).filter(Boolean);
    return data.produtos.filter((p) =>
      doDep(state.dep)(p) &&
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
          ${promo && promo.produtos.includes(p.id) ? '<span class="tag-promo">Leve 6 · preço especial</span>' : ""}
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

  function mostraPromo(lista) {
    if (!promo) return false;
    if (state.q.trim()) return lista.some((p) => promo.produtos.includes(p.id));
    return (state.dep === "todos" || state.dep === "bebidas") && (state.cat === "todos" || state.cat === "vinhos");
  }

  function promoCard() {
    const ps = promo.produtos.map(prod).filter(Boolean);
    return `
      <li class="promo" aria-labelledby="promo-title">
        <div class="promo-copy">
          <span class="promo-selo">${esc(promo.selo)}</span>
          <h3 id="promo-title">${esc(promo.titulo)}</h3>
          <p class="promo-texto">${esc(promo.texto)}</p>
          <p class="promo-nota">${esc(promo.nota)}</p>
          <p class="promo-label" id="promo-escolha">Escolha o rótulo da sua caixa:</p>
          <div class="promo-rotulos" role="group" aria-labelledby="promo-escolha">
            ${ps.map((p) => { const on = state.bag.has("caixa:" + p.id); return `<button type="button" class="promo-op" data-caixa="${p.id}" aria-pressed="${on}">${esc(p.nome.replace(/^Freixenet\s+/, ""))}<span>${on ? "Na consulta" : "+ caixa"}</span></button>`; }).join("")}
          </div>
        </div>
        <div class="promo-art" aria-hidden="true">
          ${ps.map((p, i) => `<img src="${esc(p.imagem)}" alt="" width="600" height="800" loading="lazy" style="--k:${i}">`).join("")}
          <span class="promo-seis">6<small>un.</small></span>
        </div>
      </li>`;
  }

  function render() {
    const lista = filtrados();
    grid.innerHTML = (mostraPromo(lista) ? promoCard() : "") + lista.map(card).join("");
    empty.hidden = lista.length > 0;
    const q0 = state.q.trim();
    $("[data-empty-q]").textContent = q0 ? `Não encontramos “${q0}” no catálogo.` : "Nenhum produto encontrado.";
    const cat = state.cat !== "todos" ? ` em ${catNome[state.cat]}` : state.dep !== "todos" ? ` em ${depNome(state.dep)}` : "";
    const q = state.q.trim() ? ` para “${state.q.trim()}”` : "";
    result.textContent = `${lista.length} ${lista.length === 1 ? "produto" : "produtos"}${cat}${q}`;
  }

  grid.addEventListener("click", (e) => {
    const cx = e.target.closest("[data-caixa]");
    if (cx) {
      const k = "caixa:" + cx.dataset.caixa;
      if (state.bag.has(k)) state.bag.delete(k); else state.bag.set(k, 1);
      const on = state.bag.has(k);
      cx.setAttribute("aria-pressed", on); $("span", cx).textContent = on ? "Na consulta" : "+ caixa";
      saveBag(); renderBag(true); return;
    }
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
  function info(id) {
    const caixa = id.startsWith("caixa:");
    const p = prod(caixa ? id.slice(6) : id);
    return {
      p, caixa,
      nome: caixa ? `Caixa com 6 · ${p.nome}` : p.nome,
      sub: caixa ? `${promo ? promo.selo : "Oferta"} · ${p.volume || ""}` : `${catNome[p.categoria]}${p.volume ? " · " + p.volume : ""}`,
      linha: (q) => caixa ? `• ${q}x caixa com 6 – ${p.nome}${p.volume ? " " + p.volume : ""} (oferta: comprando 6, preço especial)` : `• ${q}x ${p.nome}${p.volume ? " (" + p.volume + ")" : ""}`
    };
  }
  const totalItens = () => [...state.bag.values()].reduce((a, b) => a + b, 0) + state.enc.reduce((a, e) => a + e.qtd, 0);

  function mensagem() {
    const linhas = [...state.bag].map(([id, q]) => info(id).linha(q));
    let txt = cfg.mensagemInicial + "\n\n" + (linhas.length ? linhas.join("\n") : "");
    if (state.enc.length) {
      txt += (linhas.length ? "\n\n" : "") + "Encomenda (Garimpo Momentto) – itens fora do catálogo:\n" + state.enc.map((e) =>
        `• ${e.qtd}x ${e.produto}${e.detalhe ? " – " + e.detalhe : ""}${e.ref ? " (ref.: " + e.ref + ")" : ""}`).join("\n");
    }
    return txt.trimEnd() + "\n\nObrigado!";
  }
  const numeroValido = () => /^\d{12,13}$/.test(cfg.whatsapp || "");

  function renderBag(bump) {
    const total = totalItens();
    $$("[data-bag-count]").forEach((el) => {
      el.textContent = total;
      if (bump) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
    });
    $(".bag-fab").hidden = total === 0;
    const list = $("[data-bag-list]");
    list.innerHTML = [...state.bag].map(([id, q]) => {
      const it = info(id), p = it.p;
      return `<li class="bag-item${it.caixa ? " is-caixa" : ""}">
        <img${p.imagem ? ' class="foto"' : ""} src="${esc(p.imagem || `assets/img/produtos/placeholder-${p.categoria}.svg`)}" alt="" width="42" height="42">
        <div><strong>${esc(it.nome)}</strong><small>${esc(it.sub)}</small></div>
        <div class="qty" role="group" aria-label="Quantidade de ${esc(it.nome)}">
          <button type="button" data-dec="${id}" aria-label="Diminuir">−</button>
          <output aria-live="polite">${q}</output>
          <button type="button" data-inc="${id}" aria-label="Aumentar">+</button>
        </div>
      </li>`;
    }).join("") + state.enc.map((e) => `<li class="bag-item is-enc">
        <span class="enc-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></svg></span>
        <div><strong>${esc(e.produto)}</strong><small>Encomenda · Garimpo${e.detalhe ? " · " + esc(e.detalhe) : ""}</small></div>
        <div class="qty" role="group" aria-label="Quantidade de ${esc(e.produto)}">
          <button type="button" data-dec="enc:${e.id}" aria-label="Diminuir">−</button>
          <output aria-live="polite">${e.qtd}</output>
          <button type="button" data-inc="enc:${e.id}" aria-label="Aumentar">+</button>
        </div>
      </li>`).join("");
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
    if (id.startsWith("enc:")) {
      const e = state.enc.find((x) => x.id === id.slice(4));
      if (e) { e.qtd += inc ? 1 : -1; if (e.qtd <= 0) state.enc = state.enc.filter((x) => x !== e); else e.qtd = Math.min(e.qtd, 99); }
      saveBag(); renderBag(); return;
    }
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

  // ---------- Garimpo Momentto (pedidos fora do catálogo) ----------
  const gForm = $("[data-garimpo]");
  const gStatus = $("[data-garimpo-status]");
  $("[data-pedir-garimpo]").addEventListener("click", () => {
    const campo = $("#g-produto");
    if (state.q.trim()) campo.value = state.q.trim();
    $("#garimpo").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setTimeout(() => campo.focus({ preventScroll: true }), 450);
  });
  gForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(gForm);
    const produto = (f.get("produto") || "").toString().trim().slice(0, 120);
    if (!produto) { gStatus.textContent = "Conte qual produto você procura."; $("#g-produto").focus(); return; }
    const qtd = Math.min(Math.max(parseInt(f.get("qtd"), 10) || 1, 1), 99);
    state.enc.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      produto, qtd,
      detalhe: (f.get("detalhe") || "").toString().trim().slice(0, 120),
      ref: (f.get("ref") || "").toString().trim().slice(0, 300)
    });
    saveBag(); renderBag(true);
    gForm.reset();
    gStatus.innerHTML = `“${esc(produto)}” entrou na sua consulta. <button type="button" class="link-btn" data-open-bag>Ver e enviar</button>`;
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".garimpo [data-open-bag]")) return;
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  });

  // ---------- Detalhes ----------
  const topbar = $(".topbar");
  const onScroll = () => topbar.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
})();
