const GEROP_ORDEM = ["0", "Gerop I", "Gerop II", "Gerop III", "Gerop IV"];
const STATUS_CDF = [
  { chave: "Regularizada", cor: "#00c14c" },
  { chave: "Dentro do prazo", cor: "#25a2ed" },
  { chave: "Expirada", cor: "#e24b4b" },
  { chave: "Próxima do vencimento", cor: "#f5a524" },
];

const estado = {
  registros: [],
  gerops: new Set(),
  geradores: new Set(),
};

function unicos(lista) {
  return [...new Set(lista)];
}

function filtrados() {
  return estado.registros.filter((r) => {
    if (estado.gerops.size && !estado.gerops.has(r.gerop)) return false;
    if (estado.geradores.size && !estado.geradores.has(r.gerador)) return false;
    return true;
  });
}

function contarColetasPorGerador(registros) {
  // Coletas = contagem das linhas da coluna K, sem distinct.
  const mapa = new Map();
  for (const r of registros) {
    if (!r.colunaK) continue;
    mapa.set(r.gerador, (mapa.get(r.gerador) || 0) + 1);
  }
  return [...mapa.entries()]
    .map(([rotulo, valor]) => ({ rotulo, valor }))
    .sort((a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}

function contarCampo(registros, campo, { casefold = false } = {}) {
  const mapa = new Map();
  const rotulos = new Map();
  const freq = new Map();
  for (const r of registros) {
    const bruto = r[campo] || "N.I";
    const chave = casefold ? bruto.toLocaleUpperCase("pt-BR") : bruto;
    mapa.set(chave, (mapa.get(chave) || 0) + 1);
    const visto = freq.get(chave) || new Map();
    visto.set(bruto, (visto.get(bruto) || 0) + 1);
    freq.set(chave, visto);
  }
  for (const [chave, visto] of freq.entries()) {
    const melhor = [...visto.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"))[0][0];
    rotulos.set(chave, melhor);
  }
  return [...mapa.entries()]
    .map(([chave, valor]) => ({ rotulo: rotulos.get(chave) || chave, valor }))
    .sort((a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}

function renderSlicer(alvo, itens, selecionados, aoMudar) {
  alvo.innerHTML = "";
  for (const item of itens) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = item;
    input.checked = selecionados.has(item);
    input.addEventListener("change", () => {
      if (input.checked) selecionados.add(item);
      else selecionados.delete(item);
      aoMudar();
    });
    const span = document.createElement("span");
    span.textContent = item;
    label.append(input, span);
    alvo.append(label);
  }
}

function renderBarras(alvo, series) {
  if (!series.length) {
    alvo.innerHTML = '<p class="vazio">Sem dados para o filtro atual.</p>';
    return;
  }
  const max = Math.max(...series.map((s) => s.valor), 1);
  alvo.innerHTML = series
    .map((s) => {
      const pct = Math.max(2, (s.valor / max) * 100);
      return `<div class="barra-linha" title="${escapeHtml(s.rotulo)}: ${s.valor}">
        <div class="barra-rotulo">${escapeHtml(s.rotulo)}</div>
        <div class="barra-trilho"><div class="barra-valor" style="width:${pct}%"></div></div>
        <div class="barra-num">${s.valor}</div>
      </div>`;
    })
    .join("");
}

function formatMil(valor) {
  const mil = Math.round(valor / 10) / 100;
  return `${mil.toFixed(2).replace(".", ",")} Mil`;
}

function renderDonut(alvo, registros) {
  // Anexo de CDF = contagem das linhas da coluna BM, sem distinct.
  const contagem = new Map(STATUS_CDF.map((s) => [s.chave, 0]));
  for (const r of registros) {
    const status = r.colunaBM;
    if (!status) continue;
    contagem.set(status, (contagem.get(status) || 0) + 1);
  }
  const fatias = STATUS_CDF.map((s) => ({ ...s, valor: contagem.get(s.chave) || 0 }));
  const total = fatias.reduce((acc, f) => acc + f.valor, 0);
  if (!total) {
    alvo.innerHTML = '<p class="vazio">Sem dados para o filtro atual.</p>';
    return;
  }

  const raio = 70;
  const circ = 2 * Math.PI * raio;
  let offset = 0;
  const circulos = fatias
    .filter((f) => f.valor)
    .map((f) => {
      const tam = (f.valor / total) * circ;
      const el = `<circle cx="90" cy="90" r="${raio}" fill="none" stroke="${f.cor}" stroke-width="28"
        stroke-dasharray="${tam} ${circ - tam}" stroke-dashoffset="${-offset}" transform="rotate(-90 90 90)"></circle>`;
      offset += tam;
      return el;
    })
    .join("");

  const legenda = fatias
    .map((f) => {
      const pct = Math.round((f.valor / total) * 100);
      return `<li><span><i class="swatch" style="background:${f.cor}"></i>${f.chave}</span><strong>${formatMil(f.valor)} (${pct}%)</strong></li>`;
    })
    .join("");

  alvo.innerHTML = `<div class="donut-wrap">
    <svg class="donut-svg" viewBox="0 0 180 180" role="img" aria-label="Anexo de CDF">
      <circle cx="90" cy="90" r="${raio}" fill="none" stroke="#e8eeeb" stroke-width="28"></circle>
      ${circulos}
    </svg>
    <ul class="legenda">${legenda}</ul>
  </div>`;
}

function escapeHtml(texto) {
  return String(texto)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function geradoresVisiveis() {
  const base = estado.registros.filter((r) => !estado.gerops.size || estado.gerops.has(r.gerop));
  return unicos(base.map((r) => r.gerador)).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

function atualizar() {
  const visiveis = new Set(geradoresVisiveis());
  for (const g of [...estado.geradores]) {
    if (!visiveis.has(g)) estado.geradores.delete(g);
  }
  renderSlicer(
    document.getElementById("filtro-gerador"),
    geradoresVisiveis(),
    estado.geradores,
    atualizar
  );

  const dados = filtrados();
  renderBarras(document.getElementById("chart-coletas"), contarColetasPorGerador(dados));
  renderDonut(document.getElementById("chart-cdf"), dados);
  renderBarras(document.getElementById("chart-residuos"), contarCampo(dados, "residuo"));
  renderBarras(document.getElementById("chart-acond"), contarCampo(dados, "acondicionamento", { casefold: true }));
  renderBarras(document.getElementById("chart-tec"), contarCampo(dados, "tecnologia"));
}

async function iniciar() {
  const resp = await fetch("/api/dados");
  if (resp.status === 401) {
    window.location.href = "/login";
    return;
  }
  const payload = await resp.json();
  estado.registros = payload.registros || [];
  const gerops = GEROP_ORDEM.filter((g) => estado.registros.some((r) => r.gerop === g));
  renderSlicer(document.getElementById("filtro-gerop"), gerops, estado.gerops, atualizar);
  atualizar();
}

document.querySelectorAll("[data-limpar]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.limpar === "gerop") estado.gerops.clear();
    if (btn.dataset.limpar === "gerador") estado.geradores.clear();
    renderSlicer(
      document.getElementById("filtro-gerop"),
      GEROP_ORDEM.filter((g) => estado.registros.some((r) => r.gerop === g)),
      estado.gerops,
      atualizar
    );
    atualizar();
  });
});

document.getElementById("btn-sair").addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "/login";
});

iniciar();
