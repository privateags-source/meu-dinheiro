// Planejamento, importação e revisão das finanças gerais.
const categoriasSaida = categorias.saida;
let regraEditada = null;
let linhasCsv = [];
let previaCsv = [];
let paginaCsv = 0;
let leituraCsv = 0;
const tamanhoPaginaCsv = 100;
const itensRevisao = [
  ["extrato", "Conferi entradas e saídas com o extrato"],
  ["categorias", "Revisei as categorias"],
  ["orcamento", "Conferi os limites do mês"],
  ["metas", "Revisei minhas metas e caixinhas"]
];
function preencherLista(id, lista) {
  const seletor = buscar(id);
  seletor.replaceChildren();
  lista.forEach(nome => {
    const opcao = elemento("option", nome);
    opcao.value = nome;
    seletor.append(opcao);
  });
}
function preencherCategoriaRegra() {
  preencherLista("categoria-regra", categorias[buscar("tipo-regra").value]);
}
buscar("tipo-regra").addEventListener("change", preencherCategoriaRegra);
preencherCategoriaRegra();
preencherLista("categoria-orcamento", categoriasSaida);
preencherLista("categoria-saida-csv", categoriasSaida);
preencherLista("categoria-entrada-csv", categorias.entrada);
function renderizarOrcamentos() {
  const area = buscar("lista-orcamentos");
  area.replaceChildren(elemento("h3", nomeMes(mesAtual)));
  const limites = Object.entries(dados.orcamentos);
  if (!limites.length) mensagemVazia(area);
  limites.forEach(([categoria, limite]) => {
    const gasto = movimentosMes(mesAtual).filter(m => m.tipo === "saida" && m.categoria === categoria)
      .reduce((total, m) => total + m.valor, 0);
    const bloco = elemento("div", undefined, "item");
    bloco.append(elemento("strong", categoria), elemento("p", dinheiro(gasto) + " de " + dinheiro(limite)));
    barra(bloco, gasto / limite * 100, gasto > limite ? "rosa-barra" : "verde");
    bloco.append(elemento("small", gasto > limite ? "Acima do limite em " + dinheiro(gasto - limite) : "Restam " + dinheiro(limite - gasto)));
    bloco.append(botao("Remover limite", () => {
      if (!confirm("Remover este limite?")) return;
      delete dados.orcamentos[categoria];
      atualizar("Limite removido.");
    }, "secundario perigo"));
    area.append(bloco);
  });
}
buscar("form-orcamento").addEventListener("submit", evento => {
  evento.preventDefault();
  const categoria = buscar("categoria-orcamento").value;
  const valor = Number(buscar("valor-orcamento").value);
  if (!categoriasSaida.includes(categoria) || !Number.isFinite(valor) || valor <= 0) return;
  dados.orcamentos[categoria] = valor;
  buscar("valor-orcamento").value = "";
  atualizar("Limite salvo.");
});
function limparRegra() {
  regraEditada = null;
  buscar("form-regra").reset();
  preencherCategoriaRegra();
  buscar("inicio-regra").value = dataLocal();
  buscar("titulo-regra").textContent = "Nova regra";
  buscar("cancelar-regra").hidden = true;
}
buscar("cancelar-regra").addEventListener("click", limparRegra);
buscar("form-regra").addEventListener("submit", evento => {
  evento.preventDefault();
  const descricao = buscar("descricao-regra").value.trim();
  const tipo = buscar("tipo-regra").value;
  const categoria = buscar("categoria-regra").value;
  const valor = Number(buscar("valor-regra").value);
  const inicio = buscar("inicio-regra").value;
  const fim = buscar("fim-regra").value;
  if (!descricao || !Number.isFinite(valor) || valor <= 0 || !inicio || (fim && fim < inicio.slice(0, 7))) {
    avisar("Confira a descrição, o valor e o período da regra."); return;
  }
  const anterior = dados.regras.find(r => r.id === regraEditada);
  const regra = { id: anterior ? anterior.id : novoId(), descricao, tipo, categoria, valor, inicio, fim,
    processados: anterior ? anterior.processados : [] };
  if (anterior) dados.regras = dados.regras.map(r => r.id === anterior.id ? regra : r);
  else dados.regras.push(regra);
  limparRegra();
  atualizar("Regra salva.");
});
function editarRegra(regra) {
  regraEditada = regra.id;
  buscar("descricao-regra").value = regra.descricao;
  buscar("tipo-regra").value = regra.tipo;
  preencherCategoriaRegra();
  buscar("categoria-regra").value = regra.categoria;
  buscar("valor-regra").value = regra.valor;
  buscar("inicio-regra").value = regra.inicio;
  buscar("fim-regra").value = regra.fim;
  buscar("titulo-regra").textContent = "Editar regra";
  buscar("cancelar-regra").hidden = false;
  buscar("descricao-regra").focus();
}
// O dia 31 é ajustado ao último dia dos meses mais curtos.
function dataDaRegra(inicio, mes) {
  const [ano, numero] = mes.split("-").map(Number);
  const ultimo = new Date(ano, numero, 0).getDate();
  return mes + "-" + String(Math.min(Number(inicio.slice(8)), ultimo)).padStart(2, "0");
}
function previsoesDaRegra(regra, hoje = dataLocal()) {
  const primeiro = regra.inicio.slice(0, 7);
  const ultimo = regra.fim && regra.fim < hoje.slice(0, 7) ? regra.fim : hoje.slice(0, 7);
  const previsoes = [];
  // Mostra até 240 meses recentes por regra para evitar listas muito grandes.
  const limiteAnterior = mudarMes(ultimo, -239);
  const inicioLista = primeiro > limiteAnterior ? primeiro : limiteAnterior;
  const processados = new Set(regra.processados);
  for (let mes = inicioLista; mes <= ultimo; mes = mudarMes(mes, 1)) {
    const data = dataDaRegra(regra.inicio, mes);
    if (data <= hoje && !processados.has(mes)) previsoes.push({ regra, mes, data });
  }
  return previsoes;
}
function processarPrevisao(previsao, lancar) {
  const regra = dados.regras.find(r => r.id === previsao.regra.id);
  if (!regra || regra.processados.includes(previsao.mes)) return;
  regra.processados.push(previsao.mes);
  if (lancar) {
    dados.movimentos.push({ id: novoId(), descricao: regra.descricao, tipo: regra.tipo,
      categoria: regra.categoria, valor: regra.valor, data: previsao.data });
  }
}
function renderizarRegras() {
  const lista = buscar("lista-regras");
  lista.replaceChildren();
  if (!dados.regras.length) mensagemVazia(lista);
  dados.regras.forEach(regra => {
    const bloco = elemento("div", undefined, "item");
    bloco.append(elemento("strong", regra.descricao), elemento("p", dinheiro(regra.valor) + " · " + regra.categoria + " · mensal"));
    const acoes = elemento("div", undefined, "acoes-caixa");
    acoes.append(botao("Editar", () => editarRegra(regra)), botao("Excluir regra", () => {
      if (!confirm("Excluir a regra? Lançamentos já feitos serão mantidos.")) return;
      dados.regras = dados.regras.filter(r => r.id !== regra.id);
      if (regraEditada === regra.id) limparRegra();
      atualizar("Regra excluída.");
    }, "secundario perigo"));
    bloco.append(acoes);
    lista.append(bloco);
  });
  const area = buscar("lista-previsoes");
  area.replaceChildren();
  const previsoes = dados.regras.flatMap(r => previsoesDaRegra(r));
  buscar("lancar-previsoes").hidden = !previsoes.length;
  if (!previsoes.length) mensagemVazia(area);
  previsoes.forEach(previsao => {
    const bloco = elemento("div", undefined, "item");
    bloco.append(elemento("strong", previsao.regra.descricao),
      elemento("p", previsao.data.split("-").reverse().join("/") + " · " + dinheiro(previsao.regra.valor)));
    const acoes = elemento("div", undefined, "acoes-caixa");
    acoes.append(botao("Lançar", () => { processarPrevisao(previsao, true); atualizar("Lançamento criado."); }),
      botao("Ignorar mês", () => { processarPrevisao(previsao, false); atualizar("Previsão ignorada."); }));
    bloco.append(acoes);
    area.append(bloco);
  });
}
buscar("lancar-previsoes").addEventListener("click", () => {
  const previsoes = dados.regras.flatMap(r => previsoesDaRegra(r));
  if (!previsoes.length || !confirm("Criar " + previsoes.length + " movimentações com as previsões exibidas?")) return;
  previsoes.forEach(p => processarPrevisao(p, true));
  atualizar("Previsões lançadas.");
});
// Lê CSV com campos entre aspas, separadores e quebras de linha dentro de campos.
function lerCsv(texto, separador) {
  const linhas = [];
  let linha = [], campo = "", aspas = false;
  texto = texto.replace(/^\uFEFF/, "");
  for (let i = 0; i < texto.length; i++) {
    const letra = texto[i];
    if (letra === '"') {
      if (aspas && texto[i + 1] === '"') { campo += '"'; i++; }
      else aspas = !aspas;
    } else if (!aspas && letra === separador) { linha.push(campo); campo = ""; }
    else if (!aspas && (letra === "\n" || letra === "\r")) {
      linha.push(campo);
      if (linha.some(c => c.trim())) linhas.push(linha);
      linha = []; campo = "";
      if (letra === "\r" && texto[i + 1] === "\n") i++;
    } else campo += letra;
  }
  if (aspas) throw new Error("CSV com aspas não fechadas.");
  linha.push(campo);
  if (linha.some(c => c.trim())) linhas.push(linha);
  return linhas;
}
function dataCsv(texto) {
  const valor = texto.trim();
  let iso = valor;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor);
  if (br) iso = br[3] + "-" + br[2] + "-" + br[1];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [ano, mes, dia] = iso.split("-").map(Number);
  return ano >= 1900 && dataLocal(new Date(ano, mes - 1, dia)) === iso ? iso : null;
}
function valorCsv(texto) {
  let valor = texto.trim().replace(/R\$|\s/g, "");
  if (!/^[+-]?\d[\d.,]*$/.test(valor)) return null;
  if (valor.includes(",")) valor = valor.replace(/\./g, "").replace(",", ".");
  else if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(valor)) valor = valor.replace(/\./g, "");
  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(valor)) return null;
  const numero = Number(valor);
  return Number.isFinite(numero) && Math.abs(numero) > 0 ? numero : null;
}
function limparPrevia() {
  previaCsv = [];
  paginaCsv = 0;
  buscar("previa-csv").replaceChildren();
  buscar("resumo-previa").textContent = "";
  buscar("paginacao-csv").hidden = true;
  buscar("confirmar-csv").hidden = true;
}
function limparImportacaoCsv() {
  leituraCsv++;
  linhasCsv = [];
  buscar("arquivo-csv").value = "";
  buscar("config-csv").hidden = true;
  limparPrevia();
}
buscar("arquivo-csv").addEventListener("change", async evento => {
  const leitura = ++leituraCsv;
  const arquivo = evento.target.files[0];
  linhasCsv = [];
  limparPrevia();
  buscar("config-csv").hidden = true;
  if (!arquivo) return;
  if (arquivo.size > 2 * 1024 * 1024) { avisar("O CSV deve ter até 2 MB."); return; }
  try {
    const texto = await arquivo.text();
    if (leitura !== leituraCsv) return;
    const candidatos = [",", ";", "\t"].map(separador => lerCsv(texto, separador));
    linhasCsv = candidatos.sort((a, b) => (b[0]?.length || 0) - (a[0]?.length || 0))[0];
    if (linhasCsv.length < 2 || linhasCsv[0].length < 3 || linhasCsv.length > 5001) throw new Error();
    const cabecalho = linhasCsv[0];
    ["col-data", "col-descricao", "col-valor"].forEach((id, indice) => {
      const seletor = buscar(id);
      seletor.replaceChildren();
      cabecalho.forEach((nome, i) => {
        const opcao = elemento("option", (i + 1) + " · " + (nome.trim() || "Sem nome"));
        opcao.value = i;
        seletor.append(opcao);
      });
      const termos = [["data", "date"], ["descr", "hist", "memo", "name"], ["valor", "amount"]][indice];
      const achado = cabecalho.findIndex(nome => termos.some(t => nome.toLowerCase().includes(t)));
      seletor.value = achado >= 0 ? achado : indice;
    });
    buscar("config-csv").hidden = false;
  } catch (erro) {
    if (leitura === leituraCsv) avisar("CSV inválido. Use cabeçalho, pelo menos 3 colunas e até 5.000 linhas.");
  }
});
buscar("form-csv").addEventListener("input", limparPrevia);
function assinaturaMovimento(m) {
  return [m.data, m.tipo, m.descricao.trim().toLocaleLowerCase("pt-BR"), Math.round(m.valor * 100)].join("|");
}
buscar("form-csv").addEventListener("submit", evento => {
  evento.preventDefault();
  limparPrevia();
  const indices = ["col-data", "col-descricao", "col-valor"].map(id => Number(buscar(id).value));
  if (new Set(indices).size !== 3) { avisar("Escolha três colunas diferentes."); return; }
  const tipo = buscar("tipo-csv").value;
  const existentes = new Set(dados.movimentos.map(assinaturaMovimento));
  let invalidas = 0, duplicadas = 0;
  linhasCsv.slice(1).forEach((linha, i) => {
    const data = dataCsv(linha[indices[0]] || "");
    const descricao = (linha[indices[1]] || "").trim();
    const numero = valorCsv(linha[indices[2]] || "");
    if (!data || !descricao || descricao.length > 80 || numero === null) { invalidas++; return; }
    const tipoFinal = tipo === "sinal" ? (numero < 0 ? "saida" : "entrada") : tipo;
    const item = { id: novoId(), data, descricao, tipo: tipoFinal, valor: Math.abs(numero),
      categoria: buscar(tipoFinal === "saida" ? "categoria-saida-csv" : "categoria-entrada-csv").value };
    const assinatura = assinaturaMovimento(item);
    const duplicada = existentes.has(assinatura);
    if (duplicada) duplicadas++;
    existentes.add(assinatura);
    previaCsv.push({ item, duplicada, selecionada: !duplicada, linha: i + 2 });
  });
  buscar("resumo-previa").textContent = previaCsv.length + " válidas · " + invalidas + " inválidas · " + duplicadas + " possíveis duplicatas.";
  renderizarPaginaCsv();
  buscar("confirmar-csv").hidden = !previaCsv.length;
});
function renderizarPaginaCsv() {
  const area = buscar("previa-csv");
  area.replaceChildren();
  const inicio = paginaCsv * tamanhoPaginaCsv;
  previaCsv.slice(inicio, inicio + tamanhoPaginaCsv).forEach(registro => {
    const label = elemento("label", undefined, "linha item");
    const marca = elemento("input");
    marca.type = "checkbox";
    marca.checked = registro.selecionada;
    marca.addEventListener("change", () => registro.selecionada = marca.checked);
    label.append(marca, elemento("span", registro.linha + " · " + registro.item.data + " · " + registro.item.descricao +
      " · " + registro.item.tipo + " · " + dinheiro(registro.item.valor) + (registro.duplicada ? " · Possível duplicata" : "")));
    area.append(label);
  });
  const paginas = Math.ceil(previaCsv.length / tamanhoPaginaCsv);
  buscar("paginacao-csv").hidden = paginas <= 1;
  buscar("numero-pagina-csv").textContent = "Página " + (paginaCsv + 1) + " de " + Math.max(1, paginas);
  buscar("anterior-csv").disabled = paginaCsv === 0;
  buscar("proxima-csv").disabled = paginaCsv >= paginas - 1;
}
buscar("anterior-csv").addEventListener("click", () => { if (paginaCsv > 0) { paginaCsv--; renderizarPaginaCsv(); } });
buscar("proxima-csv").addEventListener("click", () => {
  if ((paginaCsv + 1) * tamanhoPaginaCsv < previaCsv.length) { paginaCsv++; renderizarPaginaCsv(); }
});
buscar("confirmar-csv").addEventListener("click", () => {
  const selecionadas = previaCsv.filter(r => r.selecionada).map(r => r.item);
  if (!selecionadas.length) { avisar("Selecione ao menos uma linha."); return; }
  if (!confirm("Importar " + selecionadas.length + " movimentações?")) return;
  dados.movimentos.push(...selecionadas);
  mesAtual = selecionadas[0].data.slice(0, 7);
  limparImportacaoCsv();
  limparMovimento();
  atualizar("Movimentações importadas.");
});
function renderizarRevisao() {
  const mes = buscar("mes-revisao").value;
  const area = buscar("lista-revisao");
  area.replaceChildren();
  if (!mes) return;
  const marcados = dados.revisoes[mes] || [];
  const total = totais(mes);
  area.append(elemento("p", dinheiro(total.entrada) + " de entradas · " + dinheiro(total.saida) + " de saídas"));
  area.append(elemento("small", marcados.length + " de " + itensRevisao.length + " etapas concluídas"));
  itensRevisao.forEach(([id, texto]) => {
    const linha = elemento("label", undefined, "checklinha");
    const marca = elemento("input");
    marca.type = "checkbox";
    marca.checked = marcados.includes(id);
    marca.addEventListener("change", () => {
      dados.revisoes[mes] = marca.checked ? [...new Set([...marcados, id])] : marcados.filter(x => x !== id);
      atualizar("Revisão atualizada.");
    });
    linha.append(marca, elemento("span", texto));
    area.append(linha);
  });
}
buscar("mes-revisao").addEventListener("change", renderizarRevisao);
function encontrarRecorrencias() {
  const mesHoje = dataLocal().slice(0, 7);
  const primeiro = mudarMes(mesHoje, -5);
  const grupos = new Map();
  dados.movimentos.filter(m => m.tipo === "saida" && m.data.slice(0, 7) >= primeiro &&
    m.data.slice(0, 7) <= mesHoje).forEach(m => {
    const chave = [m.descricao.trim().toLocaleLowerCase("pt-BR"), m.categoria, Math.round(m.valor * 100)].join("|");
    if (!grupos.has(chave)) grupos.set(chave, { item: m, meses: new Set() });
    grupos.get(chave).meses.add(m.data.slice(0, 7));
  });
  return [...grupos.values()].filter(g => g.meses.size >= 3 &&
    !dados.regras.some(r => r.tipo === "saida" && r.categoria === g.item.categoria &&
      r.descricao.toLocaleLowerCase("pt-BR") === g.item.descricao.toLocaleLowerCase("pt-BR") &&
      (!r.fim || r.fim >= mesHoje)));
}
function renderizarSugestoes() {
  const area = buscar("sugestoes-regras");
  area.replaceChildren();
  const grupos = encontrarRecorrencias();
  if (!grupos.length) mensagemVazia(area);
  grupos.forEach(({ item, meses }) => {
    const bloco = elemento("div", undefined, "item");
    bloco.append(elemento("p", item.descricao + " · " + dinheiro(item.valor) + " · " + meses.size + " meses"));
    bloco.append(botao("Preparar regra", () => {
      limparRegra();
      buscar("descricao-regra").value = item.descricao;
      buscar("tipo-regra").value = "saida";
      preencherCategoriaRegra();
      buscar("categoria-regra").value = item.categoria;
      buscar("valor-regra").value = item.valor;
      buscar("inicio-regra").value = dataDaRegra(item.data, mudarMes(dataLocal().slice(0, 7), 1));
      buscar("descricao-regra").focus();
      buscar("form-regra").scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    area.append(bloco);
  });
}
function renderizarAutomacao() {
  renderizarOrcamentos();
  renderizarRegras();
  renderizarRevisao();
  renderizarSugestoes();
}
// O backup geral inclui as duas áreas, mantendo seus dados separados ao salvar.
function validarGeral(entrada) {
  const falha = () => { throw new Error("Dados gerais inválidos."); };
  const texto = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
  const id = v => typeof v === "string" && /^[a-z0-9]{1,50}$/.test(v);
  const numero = (v, zero = false) => Number.isFinite(v) && v >= (zero ? 0 : 0.01) && v <= 1e12;
  const mes = v => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) && Number(v.slice(0, 4)) >= 1900;
  const lista = (v, max) => Array.isArray(v) && v.length <= max;
  const idsUnicos = itens => itens.every(i => i && id(i.id)) && new Set(itens.map(i => i.id)).size === itens.length;
  if (!entrada || !lista(entrada.movimentos, 50000) || !lista(entrada.caixas, 5000) ||
      !idsUnicos(entrada.movimentos) || !idsUnicos(entrada.caixas)) falha();
  const movimentos = entrada.movimentos.map(m => {
    if (!categorias[m.tipo]?.includes(m.categoria) || !texto(m.descricao, 80) || !numero(m.valor) ||
        typeof m.data !== "string" || dataCsv(m.data) !== m.data) falha();
    return { id: m.id, descricao: m.descricao, tipo: m.tipo, categoria: m.categoria, valor: m.valor, data: m.data };
  });
  const caixas = entrada.caixas.map(c => {
    if (!texto(c.nome, 70) || !numero(c.alvo) || !numero(c.saldo, true) || (c.prazo && !mes(c.prazo))) falha();
    return { id: c.id, nome: c.nome, alvo: c.alvo, saldo: c.saldo, prazo: c.prazo || "" };
  });
  let meta = null;
  if (entrada.meta) {
    const m = entrada.meta;
    if (!numero(m.alvo) || !numero(m.saldo, true) || !mes(m.prazo)) falha();
    meta = { alvo: m.alvo, saldo: m.saldo, prazo: m.prazo };
  }
  const orcamentos = {};
  for (const [categoria, valor] of Object.entries(entrada.orcamentos || {})) {
    if (!categoriasSaida.includes(categoria) || !numero(valor)) falha();
    orcamentos[categoria] = valor;
  }
  const regrasEntrada = entrada.regras || [];
  if (!lista(regrasEntrada, 5000) || !idsUnicos(regrasEntrada)) falha();
  const regras = regrasEntrada.map(r => {
    if (!texto(r.descricao, 80) || !categorias[r.tipo]?.includes(r.categoria) || !numero(r.valor) ||
        !r.inicio || dataCsv(r.inicio) !== r.inicio || (r.fim && (!mes(r.fim) || r.fim < r.inicio.slice(0, 7))) ||
        !lista(r.processados, 12000) || !r.processados.every(mes)) falha();
    return { id: r.id, descricao: r.descricao, tipo: r.tipo, categoria: r.categoria, valor: r.valor,
      inicio: r.inicio, fim: r.fim || "", processados: [...new Set(r.processados)] };
  });
  const revisoes = {};
  for (const [mesRef, marcados] of Object.entries(entrada.revisoes || {})) {
    if (!mes(mesRef) || !lista(marcados, itensRevisao.length) ||
        !marcados.every(id => itensRevisao.some(([chave]) => chave === id))) falha();
    revisoes[mesRef] = [...new Set(marcados)];
  }
  return { movimentos, caixas, meta, orcamentos, regras, revisoes };
}
buscar("exportar-geral").addEventListener("click", () => {
  const conteudo = { formato: "meu-dinheiro-completo", versao: 1, exportadoEm: new Date().toISOString(),
    geral: dados, cartoes: controleCartoes };
  const arquivo = new Blob([JSON.stringify(conteudo, null, 2)], { type: "application/json" });
  const endereco = URL.createObjectURL(arquivo);
  const link = elemento("a");
  link.href = endereco;
  link.download = "meu-dinheiro-completo-" + dataLocal() + ".json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 1000);
});
function restaurarTudo(geral, cartoes) {
  // localStorage não oferece transações. Se uma gravação falhar, tentamos desfazer a outra.
  let anteriorGeral, anteriorCartoes;
  try {
    anteriorGeral = localStorage.getItem(chave);
    anteriorCartoes = localStorage.getItem(chaveCartoes);
    localStorage.setItem(chave, JSON.stringify(geral));
    localStorage.setItem(chaveCartoes, JSON.stringify(cartoes));
  } catch (erro) {
    try {
      if (anteriorGeral !== undefined) {
        if (anteriorGeral === null) localStorage.removeItem(chave);
        else localStorage.setItem(chave, anteriorGeral);
      }
      if (anteriorCartoes !== undefined) {
        if (anteriorCartoes === null) localStorage.removeItem(chaveCartoes);
        else localStorage.setItem(chaveCartoes, anteriorCartoes);
      }
    } catch (falha) { console.error("Falha ao restaurar armazenamento anterior.", falha); }
    avisar("Falha ao salvar o backup. Confira o armazenamento do navegador.");
    return false;
  }
  dados = geral;
  ultimoGeralSalvo = JSON.stringify(geral);
  controleCartoes = cartoes;
  limparMovimento();
  limparCaixa();
  buscar("form-meta").reset();
  preencherMeta();
  limparCartao();
  buscar("form-compra").reset();
  buscar("data-compra").value = dataLocal();
  limparRegra();
  limparImportacaoCsv();
  renderizarCartoes();
  renderizar();
  return true;
}
buscar("importar-geral").addEventListener("click", () => buscar("arquivo-geral").click());
buscar("zerar-dados").addEventListener("click", () => {
  if (!confirm("Limpar todos os dados do Meu Dinheiro neste navegador? Esta ação exclui movimentações, metas, cartões e planejamento.")) return;
  if (restaurarTudo(vazio(), cartoesVazios())) {
    mostrarTela("resumo");
    renderizar();
    avisar("Dados locais limpos. Pronto para começar.");
  }
});
buscar("arquivo-geral").addEventListener("change", async evento => {
  const arquivo = evento.target.files[0];
  evento.target.value = "";
  if (!arquivo) return;
  if (arquivo.size > 15 * 1024 * 1024) { avisar("O backup geral deve ter até 15 MB."); return; }
  try {
    const conteudo = JSON.parse(await arquivo.text());
    if (conteudo.formato !== "meu-dinheiro-completo" || conteudo.versao !== 1) throw new Error();
    const geral = validarGeral(conteudo.geral);
    const cartoes = validarBackup({ versao: 1, dados: conteudo.cartoes });
    if (!confirm("Substituir todas as finanças e cartões por este backup?")) return;
    if (restaurarTudo(geral, cartoes)) avisar("Backup geral importado.");
  } catch (erro) { avisar("Backup geral inválido. Os dados atuais foram mantidos."); }
});
buscar("mes-revisao").value = dataLocal().slice(0, 7);
limparRegra();
