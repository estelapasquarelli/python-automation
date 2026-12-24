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
  graficos: {
    gerador: null,
    cdf: null,
    residuo: null,
    acondicionamento: null,
    tecnologia: null,
  },
};

function unicos(lista) {
  return [...new Set(lista)];
}

function normalizarAcond(valor) {
  return (valor || "N.I").toLocaleUpperCase("pt-BR");
}

function filtrados(ignorar) {
  const g = estado.graficos;
  return estado.registros.filter((r) => {
    if (estado.gerops.size && !estado.gerops.has(r.gerop)) return false;
    if (estado.geradores.size && !estado.geradores.has(r.gerador)) return false;
    if (ignorar !== "gerador" && g.gerador && r.gerador !== g.gerador) return false;
    if (ignorar !== "cdf" && g.cdf && r.colunaBM !== g.cdf) return false;
    if (ignorar !== "residuo" && g.residuo && r.residuo !== g.residuo) return false;
    if (ignorar !== "acondicionamento" && g.acondicionamento && normalizarAcond(r.acondicionamento) !== g.acondicionamento) {
      return false;
    }
    if (ignorar !== "tecnologia" && g.tecnologia && (r.tecnologia || "N.I") !== g.tecnologia) return false;
    return true;
  });
}

function alternarGrafico(campo, chave) {
  estado.graficos[campo] = estado.graficos[campo] === chave ? null : chave;
  atualizar();
}

function contarColetasPorGerador(registros) {
  const mapa = new Map();
  for (const r of registros) {
    if (!r.colunaK) continue;
    mapa.set(r.gerador, (mapa.get(r.gerador) || 0) + 1);
  }
  return [...mapa.entries()]
    .map(([rotulo, valor]) => ({ chave: rotulo, rotulo, valor }))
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
    .map(([chave, valor]) => ({ chave, rotulo: rotulos.get(chave) || chave, valor }))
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

function renderBarras(alvo, series, campo) {
  if (!series.length) {
    alvo.innerHTML = '<p class="vazio">Sem dados para o filtro atual.</p>';
    return;
  }
  const selecionado = estado.graficos[campo];
  const max = Math.max(...series.map((s) => s.valor), 1);
  alvo.innerHTML = series
    .map((s) => {
      const pct = Math.max(2, (s.valor / max) * 100);
      const classes = ["barra-linha"];
      if (selecionado) classes.push(s.chave === selecionado ? "ativa" : "dim");
      return `<div class="${classes.join(" ")}" role="button" tabindex="0" data-chave="${escapeHtml(s.chave)}" title="${escapeHtml(s.rotulo)}: ${s.valor} — clique para filtrar">
        <div class="barra-rotulo">${escapeHtml(s.rotulo)}</div>
        <div class="barra-trilho"><div class="barra-valor" style="width:${pct}%"></div></div>
        <div class="barra-num">${s.valor}</div>
      </div>`;
    })
    .join("");
  alvo.querySelectorAll(".barra-linha").forEach((el) => {
    const ativar = () => alternarGrafico(campo, el.dataset.chave);
    el.addEventListener("click", ativar);
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        ativar();
      }
    });
  });
}

function formatMil(valor) {
  const mil = Math.round(valor / 10) / 100;
  return `${mil.toFixed(2).replace(".", ",")} Mil`;
}

function renderDonut(alvo, registros) {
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

  const selecionado = estado.graficos.cdf;
  const raio = 70;
  const circ = 2 * Math.PI * raio;
  let offset = 0;
  const circulos = fatias
    .filter((f) => f.valor)
    .map((f) => {
      const tam = (f.valor / total) * circ;
      const dim = selecionado && f.chave !== selecionado ? " dim" : "";
      const ativa = selecionado && f.chave === selecionado ? " ativa" : "";
      const el = `<circle class="fatia${dim}${ativa}" data-chave="${escapeHtml(f.chave)}" cx="90" cy="90" r="${raio}" fill="none" stroke="${f.cor}" stroke-width="28"
        stroke-dasharray="${tam} ${circ - tam}" stroke-dashoffset="${-offset}" transform="rotate(-90 90 90)" role="button" tabindex="0"></circle>`;
      offset += tam;
      return el;
    })
    .join("");

  const legenda = fatias
    .map((f) => {
      const pct = Math.round((f.valor / total) * 100);
      const classes = ["legenda-item"];
      if (selecionado) classes.push(f.chave === selecionado ? "ativa" : "dim");
      return `<li class="${classes.join(" ")}" data-chave="${escapeHtml(f.chave)}" role="button" tabindex="0"><span><i class="swatch" style="background:${f.cor}"></i>${f.chave}</span><strong>${formatMil(f.valor)} (${pct}%)</strong></li>`;
    })
    .join("");

  alvo.innerHTML = `<div class="donut-wrap">
    <svg class="donut-svg" viewBox="0 0 180 180" role="img" aria-label="Anexo de CDF">
      <circle cx="90" cy="90" r="${raio}" fill="none" stroke="#e8eeeb" stroke-width="28"></circle>
      ${circulos}
    </svg>
    <ul class="legenda">${legenda}</ul>
  </div>`;

  const ativar = (chave) => alternarGrafico("cdf", chave);
  alvo.querySelectorAll("[data-chave]").forEach((el) => {
    el.addEventListener("click", () => ativar(el.dataset.chave));
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        ativar(el.dataset.chave);
      }
    });
  });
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

function atualizarSelecao() {
  const alvo = document.getElementById("selecao-graficos");
  if (!alvo) return;
  const nomes = {
    gerador: "Coletas",
    cdf: "Anexo de CDF",
    residuo: "Resíduos",
    acondicionamento: "Acondicionamento",
    tecnologia: "Tecnologia de Tratamento",
  };
  const ativos = Object.entries(estado.graficos).filter(([, v]) => v);
  if (!ativos.length) {
    alvo.hidden = true;
    alvo.innerHTML = "";
    return;
  }
  const chips = ativos
    .map(([campo, valor]) => `<span class="chip">${nomes[campo]}: ${escapeHtml(valor)}</span>`)
    .join("");
  alvo.hidden = false;
  alvo.innerHTML = `${chips}<button type="button" class="link-limpar" id="limpar-graficos">Limpar gráficos</button>`;
  document.getElementById("limpar-graficos").addEventListener("click", () => {
    estado.graficos.gerador = null;
    estado.graficos.cdf = null;
    estado.graficos.residuo = null;
    estado.graficos.acondicionamento = null;
    estado.graficos.tecnologia = null;
    atualizar();
  });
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

  renderBarras(
    document.getElementById("chart-coletas"),
    contarColetasPorGerador(filtrados("gerador")),
    "gerador"
  );
  renderDonut(document.getElementById("chart-cdf"), filtrados("cdf"));
  renderBarras(
    document.getElementById("chart-residuos"),
    contarCampo(filtrados("residuo"), "residuo"),
    "residuo"
  );
  renderBarras(
    document.getElementById("chart-acond"),
    contarCampo(filtrados("acondicionamento"), "acondicionamento", { casefold: true }),
    "acondicionamento"
  );
  renderBarras(
    document.getElementById("chart-tec"),
    contarCampo(filtrados("tecnologia"), "tecnologia"),
    "tecnologia"
  );
  atualizarSelecao();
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
