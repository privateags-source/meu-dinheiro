// Esta área usa uma chave própria. Nunca altera as movimentações do app.js.
const chaveCartoes = "meu-dinheiro-cartoes-v1";
const cartoesVazios = () => ({ cartoes: [], compras: [], pagas: [] });
let controleCartoes = cartoesVazios();
let cartaoEditado = null;
let cacheCartoes = null;
try {
  const texto = localStorage.getItem(chaveCartoes);
  if (texto) controleCartoes = validarBackup({ versao: 1, dados: JSON.parse(texto) });
} catch (erro) {
  console.warn("Não foi possível ler os cartões salvos.", erro);
  avisar("Não foi possível ler os cartões salvos. Confira o armazenamento.");
}
function salvarCartoes(novos = controleCartoes) {
  try {
    localStorage.setItem(chaveCartoes, JSON.stringify(novos));
  } catch (erro) {
    avisar("Não foi possível salvar os cartões neste navegador.");
    return false;
  }
  controleCartoes = novos;
  renderizarCartoes();
  return true;
}
function centavos(valor) { return Math.round(Number(valor) * 100); }
function reais(valor) { return dinheiro(valor / 100); }
function primeiraFatura(data, fechamento, vencimento) {
  const mes = data.slice(0, 7);
  const dia = Number(data.slice(8, 10));
  const mesFechamento = mudarMes(mes, dia > fechamento ? 1 : 0);
  return mudarMes(mesFechamento, vencimento <= fechamento ? 1 : 0);
}
// Cada parcela recebe centavos inteiros. O restante vai para as primeiras.
function valorParcela(compra, numero) {
  const base = Math.floor(compra.centavos / compra.parcelas);
  return base + (numero < compra.centavos % compra.parcelas ? 1 : 0);
}
function parcelasDaCompra(compra) {
  return Array.from({ length: compra.parcelas }, (_, numero) => ({
    mes: mudarMes(compra.primeira, numero),
    valor: valorParcela(compra, numero),
    numero: numero + 1
  }));
}
function chaveFatura(id, mes) { return id + "|" + mes; }
function calcularCartoes() {
  if (cacheCartoes && cacheCartoes.dados === controleCartoes) return cacheCartoes;
  const pagas = new Set(controleCartoes.pagas);
  const usado = new Map();
  const faturas = new Map();
  controleCartoes.compras.forEach(compra => {
    parcelasDaCompra(compra).forEach(parcela => {
      const chave = chaveFatura(compra.cartaoId, parcela.mes);
      if (!faturas.has(chave)) faturas.set(chave, []);
      faturas.get(chave).push({ compra, ...parcela });
      if (!pagas.has(chave)) usado.set(compra.cartaoId, (usado.get(compra.cartaoId) || 0) + parcela.valor);
    });
  });
  cacheCartoes = { dados: controleCartoes, pagas, usado, faturas };
  return cacheCartoes;
}
function estaPaga(id, mes) { return calcularCartoes().pagas.has(chaveFatura(id, mes)); }
function limparCartao() {
  cartaoEditado = null;
  buscar("form-cartao").reset();
  buscar("titulo-cartao").textContent = "Novo cartão";
  buscar("cancelar-cartao").hidden = true;
}
buscar("cancelar-cartao").addEventListener("click", limparCartao);
buscar("form-cartao").addEventListener("submit", evento => {
  evento.preventDefault();
  const nome = buscar("nome-cartao").value.trim();
  const limite = centavos(buscar("limite-cartao").value);
  const fechamento = Number(buscar("fechamento-cartao").value);
  const vencimento = Number(buscar("vencimento-cartao").value);
  if (!nome || !Number.isSafeInteger(limite) || limite <= 0) { avisar("Informe nome e limite válidos."); return; }
  const cartao = { id: cartaoEditado || novoId(), nome, limite, fechamento, vencimento };
  const cartoes = cartaoEditado ? controleCartoes.cartoes.map(c => c.id === cartaoEditado ? cartao : c)
    : [...controleCartoes.cartoes, cartao];
  if (salvarCartoes({ ...controleCartoes, cartoes })) { limparCartao(); avisar("Cartão salvo."); }
});
function editarCartao(cartao) {
  cartaoEditado = cartao.id;
  buscar("nome-cartao").value = cartao.nome;
  buscar("limite-cartao").value = cartao.limite / 100;
  buscar("fechamento-cartao").value = cartao.fechamento;
  buscar("vencimento-cartao").value = cartao.vencimento;
  buscar("titulo-cartao").textContent = "Editar cartão";
  buscar("cancelar-cartao").hidden = false;
  buscar("nome-cartao").focus();
}
buscar("form-compra").addEventListener("submit", evento => {
  evento.preventDefault();
  const cartao = controleCartoes.cartoes.find(c => c.id === buscar("cartao-compra").value);
  const descricao = buscar("descricao-compra").value.trim();
  const valor = centavos(buscar("valor-compra").value);
  const data = buscar("data-compra").value;
  const parcelas = Number(buscar("parcelas-compra").value);
  if (!cartao || !descricao || !data || !Number.isSafeInteger(valor) || valor < parcelas) {
    avisar("Confira o cartão, a descrição e o valor das parcelas."); return;
  }
  const compra = { id: novoId(), cartaoId: cartao.id, descricao, centavos: valor, data, parcelas,
    primeira: primeiraFatura(data, cartao.fechamento, cartao.vencimento) };
  if (parcelasDaCompra(compra).some(p => estaPaga(cartao.id, p.mes))) {
    avisar("Há uma fatura paga nesse período. Reabra-a antes de registrar a compra."); return;
  }
  if (salvarCartoes({ ...controleCartoes, compras: [...controleCartoes.compras, compra] })) {
    buscar("form-compra").reset();
    buscar("data-compra").value = dataLocal();
    buscar("cartao-compra").value = cartao.id;
    buscar("mes-fatura").value = compra.primeira;
    renderizarFaturas();
    avisar("Compra registrada.");
  }
});
function renderizarCartoes() {
  const area = buscar("lista-cartoes");
  const seletor = buscar("cartao-compra");
  const escolhido = seletor.value;
  const calculo = calcularCartoes();
  area.replaceChildren();
  seletor.replaceChildren();
  if (!controleCartoes.cartoes.length) mensagemVazia(area);
  controleCartoes.cartoes.forEach(cartao => {
    const opcao = elemento("option", cartao.nome);
    opcao.value = cartao.id;
    seletor.append(opcao);
    const usado = calculo.usado.get(cartao.id) || 0;
    const quadro = elemento("article", undefined, "lilas");
    quadro.append(elemento("h2", cartao.nome), elemento("p", "Limite: " + reais(cartao.limite)),
      elemento("p", "Em aberto e futuras: " + reais(usado)),
      elemento("strong", "Disponível estimado: " + reais(cartao.limite - usado)));
    barra(quadro, usado / cartao.limite * 100);
    quadro.append(elemento("small", "Fecha dia " + cartao.fechamento + " · Vence dia " + cartao.vencimento));
    const acoes = elemento("div", undefined, "acoes-caixa");
    acoes.append(botao("Editar", () => editarCartao(cartao)), botao("Excluir", () => {
      if (controleCartoes.compras.some(c => c.cartaoId === cartao.id)) {
        avisar("Exclua primeiro as compras deste cartão."); return;
      }
      if (confirm("Excluir este cartão?") && salvarCartoes({ ...controleCartoes,
        cartoes: controleCartoes.cartoes.filter(c => c.id !== cartao.id),
        pagas: controleCartoes.pagas.filter(p => !p.startsWith(cartao.id + "|")) })) {
        if (cartaoEditado === cartao.id) limparCartao();
        avisar("Cartão excluído.");
      }
    }, "secundario perigo"));
    quadro.append(acoes);
    area.append(quadro);
  });
  if (controleCartoes.cartoes.some(c => c.id === escolhido)) seletor.value = escolhido;
  buscar("salvar-compra").disabled = !controleCartoes.cartoes.length;
  renderizarFaturas();
}
function renderizarFaturas() {
  const area = buscar("lista-faturas");
  const mes = buscar("mes-fatura").value;
  area.replaceChildren();
  if (!mes) return;
  const calculo = calcularCartoes();
  let encontrou = false;
  controleCartoes.cartoes.forEach(cartao => {
    const itens = calculo.faturas.get(chaveFatura(cartao.id, mes)) || [];
    if (!itens.length) return;
    encontrou = true;
    const pago = estaPaga(cartao.id, mes);
    const quadro = elemento("div", undefined, "item");
    const total = itens.reduce((s, p) => s + p.valor, 0);
    quadro.append(elemento("h2", cartao.nome + " · " + reais(total)),
      elemento("p", "Vencimento previsto: dia " + cartao.vencimento + " · " + (pago ? "Paga" : "Em aberto")));
    itens.forEach(({ compra, valor, numero }) => {
      const linha = elemento("div", undefined, "linha item");
      linha.append(elemento("span", compra.descricao + " · " + numero + "/" + compra.parcelas),
        elemento("strong", reais(valor)));
      linha.append(botao("Excluir compra", () => {
        if (parcelasDaCompra(compra).some(p => estaPaga(cartao.id, p.mes))) {
          avisar("Reabra as faturas pagas desta compra antes de excluir."); return;
        }
        if (confirm("Excluir a compra inteira, incluindo todas as parcelas?") &&
            salvarCartoes({ ...controleCartoes, compras: controleCartoes.compras.filter(c => c.id !== compra.id) })) {
          avisar("Compra excluída.");
        }
      }, "secundario perigo"));
      quadro.append(linha);
    });
    quadro.append(botao(pago ? "Reabrir fatura" : "Marcar como paga", () => {
      const chave = chaveFatura(cartao.id, mes);
      const pagas = pago ? controleCartoes.pagas.filter(p => p !== chave) : [...controleCartoes.pagas, chave];
      if (salvarCartoes({ ...controleCartoes, pagas })) avisar(pago ? "Fatura reaberta." : "Fatura marcada como paga.");
    }));
    area.append(quadro);
  });
  if (!encontrou) mensagemVazia(area);
}
buscar("mes-fatura").addEventListener("change", renderizarFaturas);
// Aceitamos apenas a estrutura esperada e reconstruímos os objetos do backup.
function validarBackup(arquivo) {
  const invalido = () => { throw new Error("Formato de backup inválido."); };
  const dados = arquivo && arquivo.dados;
  if (arquivo.versao !== 1 || !dados || !Array.isArray(dados.cartoes) ||
      !Array.isArray(dados.compras) || !Array.isArray(dados.pagas)) invalido();
  const idValido = id => typeof id === "string" && /^[a-z0-9]{1,50}$/.test(id);
  const textoValido = (texto, limite) => typeof texto === "string" && texto.trim().length > 0 && texto.length <= limite;
  const inteiro = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  const mesValido = mes => typeof mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) && Number(mes.slice(0, 4)) >= 1900;
  const dataValida = data => {
    if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data) || !mesValido(data.slice(0, 7))) return false;
    const [ano, mes, dia] = data.split("-").map(Number);
    return dataLocal(new Date(ano, mes - 1, dia)) === data;
  };
  const ids = new Set();
  const cartoes = dados.cartoes.map(c => {
    if (!c || !idValido(c.id) || ids.has(c.id) || !textoValido(c.nome, 60) ||
        !inteiro(c.limite, 1, Number.MAX_SAFE_INTEGER) || !inteiro(c.fechamento, 1, 31) ||
        !inteiro(c.vencimento, 1, 31)) invalido();
    ids.add(c.id);
    return { id: c.id, nome: c.nome, limite: c.limite, fechamento: c.fechamento, vencimento: c.vencimento };
  });
  const idsCompras = new Set();
  const compras = dados.compras.map(c => {
    if (!c || !idValido(c.id) || idsCompras.has(c.id) || !ids.has(c.cartaoId) ||
        !textoValido(c.descricao, 80) || !inteiro(c.centavos, 1, Number.MAX_SAFE_INTEGER) ||
        !inteiro(c.parcelas, 1, 120) || c.centavos < c.parcelas || !dataValida(c.data) || !mesValido(c.primeira)) invalido();
    idsCompras.add(c.id);
    return { id: c.id, cartaoId: c.cartaoId, descricao: c.descricao, centavos: c.centavos,
      data: c.data, parcelas: c.parcelas, primeira: c.primeira };
  });
  const pagas = dados.pagas.map(p => {
    if (typeof p !== "string") invalido();
    const partes = p.split("|");
    if (partes.length !== 2 || !ids.has(partes[0]) || !mesValido(partes[1])) invalido();
    return p;
  });
  return { cartoes, compras, pagas: [...new Set(pagas)] };
}
buscar("exportar-cartoes").addEventListener("click", () => {
  const backup = { versao: 1, exportadoEm: new Date().toISOString(), dados: controleCartoes };
  const arquivo = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const endereco = URL.createObjectURL(arquivo);
  const link = elemento("a");
  link.href = endereco;
  link.download = "backup-cartoes-" + dataLocal() + ".json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 1000);
});
buscar("importar-cartoes").addEventListener("click", () => buscar("arquivo-cartoes").click());
buscar("arquivo-cartoes").addEventListener("change", async evento => {
  const arquivo = evento.target.files[0];
  evento.target.value = "";
  if (!arquivo) return;
  if (arquivo.size > 5 * 1024 * 1024) { avisar("O backup deve ter até 5 MB."); return; }
  try {
    const novos = validarBackup(JSON.parse(await arquivo.text()));
    if (!confirm("Substituir os dados atuais dos cartões por este backup?")) return;
    if (salvarCartoes(novos)) {
      limparCartao();
      buscar("form-compra").reset();
      buscar("data-compra").value = dataLocal();
      avisar("Backup dos cartões importado.");
    }
  } catch (erro) {
    avisar("Arquivo inválido. Seus dados atuais foram mantidos.");
  }
});
buscar("data-compra").value = dataLocal();
buscar("mes-fatura").value = dataLocal().slice(0, 7);
renderizarCartoes();
