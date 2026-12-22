// Os dados são salvos juntos nesta chave do localStorage.
const chave = "meu-dinheiro-v1";
const buscar = id => document.getElementById(id);
const dinheiro = valor => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const categorias = {
  entrada: ["Salário", "Freelance", "Rendimentos", "Outros"],
  saida: ["Moradia", "Alimentação", "Transporte", "Lazer", "Saúde", "Educação", "Outros"]
};
function dataLocal(data = new Date()) {
  return data.getFullYear() + "-" + String(data.getMonth() + 1).padStart(2, "0") + "-" + String(data.getDate()).padStart(2, "0");
}
function mudarMes(mes, quantidade) {
  const [ano, numero] = mes.split("-").map(Number);
  return dataLocal(new Date(ano, numero - 1 + quantidade, 1)).slice(0, 7);
}
function nomeMes(mes) {
  const [ano, numero] = mes.split("-").map(Number);
  return new Date(ano, numero - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}
function vazio() { return { movimentos: [], caixas: [], meta: null, orcamentos: {}, regras: [], revisoes: {} }; }
let dados = vazio();
try {
  const salvo = JSON.parse(localStorage.getItem(chave));
  if (salvo && Array.isArray(salvo.movimentos) && Array.isArray(salvo.caixas)) dados = salvo;
} catch (erro) { console.warn("Não foi possível ler os dados salvos.", erro); }
// Dados antigos continuam funcionando com os novos campos.
dados.orcamentos ||= {};
dados.regras ||= [];
dados.revisoes ||= {};
// Reconhece o conjunto completo criado pela antiga opção de exemplos.
// Registros alterados ou conjuntos ambíguos são preservados para revisão manual.
function limparExemploAntigo() {
  const modelos = [
    ["Pagamento", "entrada", "Salário", i => 5200 + i * 150],
    ["Projeto extra", "entrada", "Freelance", i => 450 + i * 50],
    ["Aluguel", "saida", "Moradia", () => 1650],
    ["Mercado", "saida", "Alimentação", i => 620 + i * 35],
    ["Passeios", "saida", "Lazer", i => 180 + i * 20],
    ["Ônibus e aplicativo", "saida", "Transporte", () => 260]
  ];
  const assinatura = m => JSON.stringify([m.data, m.descricao, m.tipo, m.categoria, m.valor]);
  const indice = new Map();
  dados.movimentos.forEach(m => {
    const chaveItem = assinatura(m);
    if (!indice.has(chaveItem)) indice.set(chaveItem, []);
    indice.get(chaveItem).push(m);
  });
  const conjuntos = [];
  dados.movimentos.filter(m => m.descricao === "Pagamento" && m.valor === 5650 &&
    /^\d{4}-\d{2}-02$/.test(m.data)).forEach(m => {
    const ultimoMes = m.data.slice(0, 7);
    const encontrados = [];
    for (let i = 0; i < 4; i++) {
      const mes = mudarMes(ultimoMes, i - 3);
      modelos.forEach(([descricao, tipo, categoria, valor], j) => {
        const data = mes + "-" + String(2 + j * 3).padStart(2, "0");
        const itens = indice.get(assinatura({ data, descricao, tipo, categoria, valor: valor(i) }));
        if (itens && itens.length === 1) encontrados.push(itens[0]);
      });
    }
    if (encontrados.length === 24) conjuntos.push({ ultimoMes, encontrados });
  });
  if (conjuntos.length !== 1) return;
  const { ultimoMes, encontrados } = conjuntos[0];
  const remover = new Set(encontrados);
  const caixas = dados.caixas.filter(c => !(
    (c.nome === "Reserva de emergência" && c.alvo === 15000 && c.saldo === 6200 && c.prazo === mudarMes(ultimoMes, 12)) ||
    (c.nome === "Viagem dos sonhos" && c.alvo === 6000 && c.saldo === 2100 && c.prazo === mudarMes(ultimoMes, 8))
  ));
  const metaExemplo = dados.meta && dados.meta.alvo === 50000 && dados.meta.saldo === 18000 && dados.meta.prazo === "2027-12";
  const limpos = { ...dados, movimentos: dados.movimentos.filter(m => !remover.has(m)), caixas,
    meta: metaExemplo ? null : dados.meta };
  try {
    localStorage.setItem(chave, JSON.stringify(limpos));
    dados = limpos;
    avisar("Exemplos antigos removidos. Seus demais registros foram mantidos.");
  } catch (erro) {
    avisar("Não foi possível limpar os exemplos. Seus dados salvos foram mantidos.");
  }
}
limparExemploAntigo();
let ultimoGeralSalvo = JSON.stringify(dados);
let mesAtual = dataLocal().slice(0, 7);
let movimentoEditado = null;
let caixaEditada = null;
let indiceMensal = null;
let limiteMovimentos = 100;
function avisar(texto) {
  buscar("aviso").textContent = texto;
  clearTimeout(avisar.tempo);
  avisar.tempo = setTimeout(() => buscar("aviso").textContent = "", 4000);
}
function salvar() {
  try {
    const texto = JSON.stringify(dados);
    localStorage.setItem(chave, texto);
    ultimoGeralSalvo = texto;
  }
  catch (erro) { avisar("Não foi possível salvar neste navegador. Verifique o armazenamento."); return false; }
  return true;
}
function atualizar(mensagem) {
  const salvo = salvar();
  if (!salvo) {
    dados = JSON.parse(ultimoGeralSalvo);
    limparMovimento();
    limparCaixa();
    buscar("form-meta").reset();
    preencherMeta();
    if (typeof limparRegra === "function") limparRegra();
  }
  renderizar();
  if (salvo && mensagem) avisar(mensagem);
}
function novoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }
function soma(lista) { return lista.reduce((total, item) => total + item.valor, 0); }
function movimentosMes(mes) {
  if (!indiceMensal) {
    indiceMensal = new Map();
    dados.movimentos.forEach(item => {
      const chaveMes = item.data.slice(0, 7);
      if (!indiceMensal.has(chaveMes)) indiceMensal.set(chaveMes, []);
      indiceMensal.get(chaveMes).push(item);
    });
  }
  return (indiceMensal.get(mes) || []).slice();
}
function totais(mes) {
  const lista = movimentosMes(mes);
  return {
    entrada: soma(lista.filter(item => item.tipo === "entrada")),
    saida: soma(lista.filter(item => item.tipo === "saida"))
  };
}
// Criação de elementos com textContent mantém os textos cadastrados seguros.
function elemento(tag, texto, classe) {
  const no = document.createElement(tag);
  if (texto !== undefined) no.textContent = texto;
  if (classe) no.className = classe;
  return no;
}
function botao(texto, acao, classe = "secundario") {
  const no = elemento("button", texto, classe);
  no.type = "button";
  no.addEventListener("click", acao);
  return no;
}
function mensagemVazia(pai) { pai.append(elemento("p", "Nada por aqui ainda.", "vazio")); }
function barra(pai, porcentagem, classe = "") {
  const trilho = elemento("div", undefined, "trilho");
  const preenchimento = elemento("div", undefined, "barra " + classe);
  preenchimento.style.width = Math.max(0, Math.min(100, porcentagem)) + "%";
  trilho.append(preenchimento);
  pai.append(trilho);
}
function preencherCategorias() {
  const seletor = buscar("categoria");
  seletor.replaceChildren();
  categorias[buscar("tipo").value].forEach(nome => {
    const opcao = elemento("option", nome);
    opcao.value = nome;
    seletor.append(opcao);
  });
}
function mostrarTela(nome) {
  document.querySelectorAll(".tela").forEach(tela => tela.hidden = tela.id !== nome);
  document.querySelectorAll("[data-tela]").forEach(botao => {
    botao.classList.toggle("ativo", botao.dataset.tela === nome);
    botao.setAttribute("aria-current", botao.dataset.tela === nome ? "page" : "false");
  });
}
document.querySelectorAll("[data-tela]").forEach(botao => botao.addEventListener("click", () => {
  mostrarTela(botao.dataset.tela);
  renderizar();
}));
document.querySelectorAll("[data-mes]").forEach(botao => botao.addEventListener("click", () => {
  mesAtual = mudarMes(mesAtual, Number(botao.dataset.mes));
  limiteMovimentos = 100;
  limparMovimento();
  renderizar();
}));
function renderizarResumo() {
  const total = totais(mesAtual);
  const sobra = total.entrada - total.saida;
  buscar("entrou").textContent = dinheiro(total.entrada);
  buscar("saiu").textContent = dinheiro(total.saida);
  buscar("sobrou").textContent = dinheiro(sobra);
  buscar("indice").textContent = total.entrada ? (sobra / total.entrada * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%" : "—";
  const area = buscar("categorias");
  area.replaceChildren();
  const gastos = {};
  movimentosMes(mesAtual).filter(item => item.tipo === "saida").forEach(item => {
    gastos[item.categoria] = (gastos[item.categoria] || 0) + item.valor;
  });
  const grupos = Object.entries(gastos).sort((a, b) => b[1] - a[1]);
  if (!grupos.length) mensagemVazia(area);
  grupos.forEach(([nome, valor]) => {
    const linha = elemento("div", undefined, "linha");
    linha.append(elemento("span", nome), elemento("strong", dinheiro(valor)));
    area.append(linha);
    barra(area, valor / total.saida * 100);
  });
  const comparacao = buscar("comparacao");
  comparacao.replaceChildren();
  const meses = Array.from({ length: 6 }, (_, i) => mudarMes(mesAtual, i - 5));
  const valores = meses.map(totais);
  const maior = Math.max(1, ...valores.flatMap(v => [v.entrada, v.saida]));
  if (!valores.some(v => v.entrada || v.saida)) { mensagemVazia(comparacao); return; }
  meses.forEach((mes, i) => {
    const grupo = elemento("div", undefined, "comparacao");
    grupo.append(elemento("small", nomeMes(mes)));
    grupo.append(elemento("div", "Entradas " + dinheiro(valores[i].entrada)));
    barra(grupo, valores[i].entrada / maior * 100, "verde");
    grupo.append(elemento("div", "Saídas " + dinheiro(valores[i].saida)));
    barra(grupo, valores[i].saida / maior * 100, "rosa-barra");
    comparacao.append(grupo);
  });
}
function limparMovimento() {
  movimentoEditado = null;
  buscar("form-mov").reset();
  preencherCategorias();
  buscar("data").value = mesAtual + "-" + (mesAtual === dataLocal().slice(0, 7) ? dataLocal().slice(8) : "01");
  buscar("titulo-form").textContent = "Nova movimentação";
  buscar("cancelar").hidden = true;
}
buscar("tipo").addEventListener("change", preencherCategorias);
buscar("cancelar").addEventListener("click", limparMovimento);
buscar("form-mov").addEventListener("submit", evento => {
  evento.preventDefault();
  const item = {
    id: movimentoEditado || novoId(), descricao: buscar("descricao").value.trim(),
    tipo: buscar("tipo").value, categoria: buscar("categoria").value,
    valor: Number(buscar("valor").value), data: buscar("data").value
  };
  if (!item.descricao || !Number.isFinite(item.valor) || item.valor <= 0) { avisar("Preencha uma descrição e um valor válido."); return; }
  if (movimentoEditado) dados.movimentos = dados.movimentos.map(m => m.id === movimentoEditado ? item : m);
  else dados.movimentos.push(item);
  mesAtual = item.data.slice(0, 7);
  limparMovimento();
  atualizar("Movimentação salva.");
});
function editarMovimento(item) {
  movimentoEditado = item.id;
  buscar("descricao").value = item.descricao;
  buscar("tipo").value = item.tipo;
  preencherCategorias();
  buscar("categoria").value = item.categoria;
  buscar("valor").value = item.valor;
  buscar("data").value = item.data;
  buscar("titulo-form").textContent = "Editar movimentação";
  buscar("cancelar").hidden = false;
  buscar("descricao").focus();
}
function renderizarMovimentos() {
  const area = buscar("lista-mov");
  area.replaceChildren();
  const lista = movimentosMes(mesAtual).sort((a, b) => b.data.localeCompare(a.data));
  if (!lista.length) mensagemVazia(area);
  lista.slice(0, limiteMovimentos).forEach(item => {
    const linha = elemento("div", undefined, "item");
    const topo = elemento("div", undefined, "linha");
    topo.append(elemento("strong", item.descricao), elemento("strong", (item.tipo === "saida" ? "− " : "+ ") + dinheiro(item.valor)));
    linha.append(topo, elemento("small", item.categoria + " · " + item.data.split("-").reverse().join("/")));
    const acoes = elemento("div", undefined, "acoes-caixa");
    acoes.append(botao("Editar", () => editarMovimento(item)), botao("Excluir", () => {
      if (!confirm("Excluir esta movimentação?")) return;
      dados.movimentos = dados.movimentos.filter(m => m.id !== item.id);
      if (movimentoEditado === item.id) limparMovimento();
      atualizar("Movimentação excluída.");
    }, "secundario perigo"));
    linha.append(acoes);
    area.append(linha);
  });
  if (lista.length > limiteMovimentos) {
    area.append(botao("Mostrar mais movimentações", () => {
      limiteMovimentos += 100;
      renderizarMovimentos();
    }));
  }
}
function excluirMovimentosRecentes() {
  const ultimo = dataLocal().slice(0, 7);
  const primeiro = mudarMes(ultimo, -11);
  const noPeriodo = m => (m.tipo === "entrada" || m.tipo === "saida") &&
    m.data.slice(0, 7) >= primeiro && m.data.slice(0, 7) <= ultimo;
  const quantidade = dados.movimentos.filter(noPeriodo).length;
  if (!quantidade) { avisar("Nenhuma entrada ou saída nesse período."); return; }
  if (!confirm("Excluir " + quantidade + " entradas e saídas de " + nomeMes(primeiro) +
    " até " + nomeMes(ultimo) + "? Esta ação não pode ser desfeita.")) return;
  dados.movimentos = dados.movimentos.filter(m => !noPeriodo(m));
  limparMovimento();
  atualizar("Movimentações do período excluídas.");
}
buscar("limpar-doze-meses").addEventListener("click", excluirMovimentosRecentes);
function mesesAte(prazo) {
  const hoje = new Date();
  const [ano, mes] = prazo.split("-").map(Number);
  return Math.max(1, (ano - hoje.getFullYear()) * 12 + mes - hoje.getMonth());
}
function limparCaixa() {
  caixaEditada = null;
  buscar("form-caixa").reset();
  buscar("titulo-caixa").textContent = "Nova caixinha";
  buscar("cancelar-caixa").hidden = true;
}
buscar("cancelar-caixa").addEventListener("click", limparCaixa);
buscar("form-caixa").addEventListener("submit", evento => {
  evento.preventDefault();
  const nome = buscar("nome-caixa").value.trim();
  const alvo = Number(buscar("alvo-caixa").value);
  if (!nome || !Number.isFinite(alvo) || alvo <= 0) return;
  const prazo = buscar("prazo-caixa").value;
  if (caixaEditada) {
    const caixa = dados.caixas.find(c => c.id === caixaEditada);
    Object.assign(caixa, { nome, alvo, prazo });
  } else dados.caixas.push({ id: novoId(), nome, alvo, prazo, saldo: 0 });
  limparCaixa();
  atualizar("Caixinha salva.");
});
function editarCaixa(caixa) {
  caixaEditada = caixa.id;
  buscar("nome-caixa").value = caixa.nome;
  buscar("alvo-caixa").value = caixa.alvo;
  buscar("prazo-caixa").value = caixa.prazo;
  buscar("titulo-caixa").textContent = "Editar caixinha";
  buscar("cancelar-caixa").hidden = false;
  buscar("nome-caixa").focus();
}
function ajustarCaixa(caixa, guardar) {
  const texto = prompt(guardar ? "Quanto deseja guardar? (R$)" : "Quanto deseja resgatar? (R$)");
  if (texto === null) return;
  const valor = Number(texto.trim().replace(",", "."));
  if (!Number.isFinite(valor) || valor <= 0) { avisar("Informe um valor válido."); return; }
  if (!guardar && valor > caixa.saldo) { avisar("O valor supera o saldo da caixinha."); return; }
  caixa.saldo = Math.round((caixa.saldo + (guardar ? valor : -valor)) * 100) / 100;
  atualizar(guardar ? "Valor guardado." : "Valor resgatado.");
}
function renderizarCaixas() {
  const area = buscar("lista-caixas");
  area.replaceChildren();
  if (!dados.caixas.length) mensagemVazia(area);
  dados.caixas.forEach(caixa => {
    const cartao = elemento("article");
    cartao.append(elemento("h2", caixa.nome), elemento("p", dinheiro(caixa.saldo) + " de " + dinheiro(caixa.alvo)));
    const porcentagem = caixa.saldo / caixa.alvo * 100;
    barra(cartao, porcentagem, "verde");
    cartao.append(elemento("small", porcentagem.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "% concluído"));
    const falta = Math.max(0, caixa.alvo - caixa.saldo);
    cartao.append(elemento("p", caixa.prazo ? "Prazo: " + nomeMes(caixa.prazo) + " · " + dinheiro(falta / mesesAte(caixa.prazo)) + "/mês" : "Sem prazo definido."));
    const acoes = elemento("div", undefined, "acoes-caixa");
    acoes.append(botao("Guardar", () => ajustarCaixa(caixa, true)), botao("Resgatar", () => ajustarCaixa(caixa, false)),
      botao("Editar", () => editarCaixa(caixa)), botao("Excluir", () => {
        if (!confirm("Excluir esta caixinha e seu saldo registrado?")) return;
        dados.caixas = dados.caixas.filter(c => c.id !== caixa.id);
        if (caixaEditada === caixa.id) limparCaixa();
        atualizar("Caixinha excluída.");
      }, "secundario perigo"));
    cartao.append(acoes);
    area.append(cartao);
  });
}
buscar("form-meta").addEventListener("submit", evento => {
  evento.preventDefault();
  dados.meta = { alvo: Number(buscar("alvo-meta").value), saldo: Number(buscar("saldo-meta").value), prazo: buscar("prazo-meta").value };
  atualizar("Meta salva.");
});
function preencherMeta() {
  if (!dados.meta) return;
  buscar("alvo-meta").value = dados.meta.alvo;
  buscar("saldo-meta").value = dados.meta.saldo;
  buscar("prazo-meta").value = dados.meta.prazo;
}
function renderizarMeta() {
  const area = buscar("resultado-meta");
  area.replaceChildren();
  if (!dados.meta) { mensagemVazia(area); return; }
  const meta = dados.meta;
  const falta = Math.max(0, meta.alvo - meta.saldo);
  const porcentagem = meta.saldo / meta.alvo * 100;
  // Ritmo estimado pela sobra dos três meses completos anteriores ao mês atual.
  const mesHoje = dataLocal().slice(0, 7);
  const meses = [-3, -2, -1].map(n => mudarMes(mesHoje, n));
  const comDados = meses.filter(m => movimentosMes(m).length);
  const ritmo = comDados.length ? comDados.reduce((total, m) => {
    const t = totais(m);
    return total + t.entrada - t.saida;
  }, 0) / comDados.length : null;
  const restantes = mesesAte(meta.prazo);
  const vencida = meta.prazo < mesHoje;
  area.append(elemento("h2", "Progresso da meta"), elemento("p", dinheiro(meta.saldo) + " de " + dinheiro(meta.alvo)));
  barra(area, porcentagem, "verde");
  area.append(elemento("p", porcentagem.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "% concluído · Faltam " + dinheiro(falta)));
  area.append(elemento("p", vencida && falta ? "Prazo encerrado." : "Guardar " + dinheiro(falta / restantes) + " por mês até " + nomeMes(meta.prazo) + "."));
  const previsao = falta === 0 ? "Meta atingida!" : vencida ? "O prazo já passou." : ritmo === null
    ? "Ainda não há histórico suficiente para estimar o ritmo."
    : (ritmo * restantes >= falta ? "No ritmo atual, você chega lá." : "No ritmo atual, você pode não chegar à meta.") +
      " Sobra média: " + dinheiro(ritmo) + "/mês.";
  area.append(elemento("p", previsao), elemento("small", "Estimativa pela sobra dos últimos 3 meses completos com movimentações. Atualize o saldo total manualmente."));
}
function renderizar() {
  // Os dados podem ter mudado. O índice será reconstruído no próximo acesso.
  indiceMensal = null;
  document.querySelectorAll(".nome-mes").forEach(no => no.textContent = nomeMes(mesAtual));
  if (!buscar("resumo").hidden) renderizarResumo();
  if (!buscar("movimentos").hidden) renderizarMovimentos();
  if (!buscar("caixinhas").hidden) renderizarCaixas();
  if (!buscar("meta").hidden) renderizarMeta();
  if (!buscar("automacao").hidden && typeof renderizarAutomacao === "function") renderizarAutomacao();
}
buscar("abrir-backup").addEventListener("click", () => {
  mostrarTela("automacao");
  renderizar();
  buscar("area-backup-geral").scrollIntoView({ block: "start" });
});
preencherCategorias();
limparMovimento();
preencherMeta();
mostrarTela("resumo");
renderizar();
