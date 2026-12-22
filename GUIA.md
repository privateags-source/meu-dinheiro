# Meu Dinheiro

Aplicativo de finanças pessoais em português, feito em HTML, CSS e JavaScript. Não precisa instalar programas, criar conta ou configurar servidor para usar os arquivos locais.

## No PC

1. Extraia o ZIP inteiro para uma pasta permanente.
2. Abra `app-financas/index.html` no navegador.
3. Em **Movimentações**, cadastre entradas e saídas. A visão geral acompanha o mês selecionado.
4. Use **Caixinhas** e **Meta total** para planejar seus objetivos. O saldo da meta total é informado manualmente.
5. Use **Cartões de crédito** para controlar cartões e faturas de forma independente.
6. Em **Planejamento e dados**, configure limites, recorrências, importação CSV e revisão mensal.
7. Use **Backup** para exportar ou importar um JSON completo.

O app tenta remover o conjunto completo de exemplos antigos ao abrir a versão atual no mesmo navegador e endereço do arquivo. Registros alterados ou ambíguos são preservados para revisão manual. Se usou exemplos parcialmente, confira as movimentações, caixinhas e meta e exclua os itens fictícios manualmente.

Para começar totalmente do zero, use **Backup → Limpar dados locais** e confirme. Essa opção apaga todos os registros do app naquele navegador, incluindo cartões e planejamento.

## No celular

Transfira o ZIP, extraia a pasta e tente abrir `index.html` em um navegador que execute JavaScript em arquivos locais. A abertura e o armazenamento de arquivos locais variam entre sistemas e navegadores. Se o arquivo abrir apenas em uma prévia ou não salvar dados, será necessário disponibilizar os arquivos em uma hospedagem estática HTTPS para uso no navegador móvel.

Uma opção é publicar somente os arquivos do app no GitHub Pages. Consulte https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site . A hospedagem não foi configurada neste projeto. O site publicado pode ser público. Não publique seus arquivos de backup no repositório.

## Dados e transferência

Os dados ficam no armazenamento local de cada navegador. PC e celular têm dados independentes. Para transferir, exporte o backup completo, leve o JSON ao outro dispositivo e importe pelo botão **Backup**. A importação substitui os dados existentes após confirmação.

O comportamento de armazenamento em endereços `file:` varia entre navegadores. Mantenha o arquivo no mesmo local, evite navegação privada e faça backups regularmente. Limpar os dados do navegador pode apagar os registros. O JSON contém informações financeiras sem criptografia.

## Recursos

- Visão geral mensal, gráficos e movimentações editáveis.
- Caixinhas e meta total.
- Cartões independentes, compras parceladas, faturas e backup exclusivo.
- Orçamentos mensais e regras recorrentes com revisão antes do lançamento.
- Importação CSV com mapeamento de colunas, prévia e aviso de possíveis duplicatas.
- Checklist mensal e sugestões de gastos recorrentes.

As faturas são estimativas calculadas com as datas cadastradas. Confira os valores e vencimentos no banco. As previsões de recorrência são calculadas enquanto o app está aberto.

## Arquivos

- `index.html` — estrutura e telas.
- `style.css` — aparência e adaptação ao celular.
- `app.js` — finanças gerais e navegação.
- `cartoes.js` — cartões e backups exclusivos.
- `automacao.js` — planejamento, CSV e backup completo.
