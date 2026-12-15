# Aba História com a Lua — design

Data: 15/12/2026. Projeto: Smart Chess (site estático, React + TypeScript + Vite, GitHub Pages).

## Intenção

Uma aba nova, **História**, com **1000 partidas importantes** da história do xadrez, abertas para
qualquer pessoa que entre no site. Quem abre uma partida anda pelos lances e a **Lua** — a golden
retriever do dono do projeto, em desenho — explica cada lance. O objetivo é aprender como os
grandes jogavam (Fischer, Kasparov, Karpov, Capablanca, Magnus Carlsen, Mikhail Tal) e ver as
partidas mais absurdas já jogadas, de um jeito divertido.

## Metas

- Aba "História" no menu do topo, depois de "Aberturas".
- Exatamente 1000 partidas, públicas no site.
- Jogadores: Fischer, Kasparov, Karpov, Capablanca, Carlsen, Tal; mais Morphy e Anderssen por causa
  das partidas absurdas clássicas.
- Seção "Partidas absurdas" com as partidas mais famosas (lista curada abaixo).
- A Lua comenta todos os lances de todas as partidas, em português, com a voz de uma cachorra
  (alegre, brincalhona, mas explicando xadrez de verdade: melhor lance, sacrifício, erro, mate).
- A Lua é um **desenho** (decisão do dono), com expressões que mudam conforme o lance.
- A partida abre na hora, sem esperar o Stockfish.

## Não metas

- Não é um chat: não dá para perguntar coisas para a Lua.
- Sem IA online: o site não tem servidor e uma chave de API ficaria pública.
- Sem foto da Lua (o site é público).
- Não publicar as ~18 mil partidas baixadas; só as 1000 escolhidas.

## Anti-metas (seria fracasso mesmo funcionando)

- Lances errados ou partidas trocadas (ex.: dizer que é a Imortal e não ser).
- A Lua inventar fatos históricos falsos.
- Comentários repetitivos a ponto de cansar ("Bom lance!" em todo lance).
- Tela da partida lenta ou travando o celular.

## Fonte das partidas

PGN Mentor (pgnmentor.com), arquivos por jogador, baixados com permissão do dono em 15/12/2026:
Fischer (827), Kasparov (2128), Karpov (3529), Capablanca (597), Carlsen (7818), Tal (2431),
Morphy (211), Anderssen (681). Todas as 18.222 passam no `chess.js` (`loadPgn`) e nenhuma usa FEN.
Os arquivos brutos ficam fora do repositório (pasta temporária). No site vão só lances e dados do
cabeçalho (jogadores, evento, local, data, resultado, ECO) das 1000 escolhidas, com crédito
"Partidas: PGN Mentor (pgnmentor.com)". O site não dá licença explícita de redistribuição; lances
de partidas são fatos históricos, e só um recorte vai ao ar.

## Abordagens consideradas

1. **Análise pronta no build (escolhida).** Um script roda o Stockfish (Node) em todas as posições
   das 1000 partidas e grava o resultado em JSON junto com cada partida. O navegador só lê.
   Abre na hora, funciona em celular fraco, comentários iguais para todos. Custo: o script demora
   algumas horas uma vez e os dados ocupam alguns MB (baixados por partida, sob demanda).
2. Análise no navegador ao abrir a partida (como o Analisar). Zero dados extras, mas cada partida
   leva de 30 s a minutos para a Lua começar a falar, e gasta bateria. Contra a meta "abre na hora".
3. Híbrido: só as absurdas prontas, o resto no navegador. Duas experiências diferentes; complica.

## Como funciona

### Seleção das 1000 (script `scripts/build-history.mjs`)

- Lê os PGN de uma pasta passada por argumento.
- Remove duplicadas (mesmos jogadores, data e lances) — Karpov × Kasparov aparece em dois arquivos.
- Só partidas clássicas: descarta eventos com blitz/rapid/bullet/simul/blindfold/"5'"/exibição no
  nome do evento, e partidas com menos de 20 ou mais de 150 meios-lances.
- Cotas por jogador (a partida conta para o jogador do arquivo de onde veio após deduplicar):
  Fischer 160, Kasparov 160, Tal 160, Carlsen 160, Karpov 140, Capablanca 140, Morphy 40,
  Anderssen 40 = 1000. As absurdas entram primeiro e contam na cota do jogador.
- Prioridade dentro da cota: (1) absurdas curadas, (2) Campeonato Mundial e Candidatos,
  (3) vitórias do jogador, (4) grandes torneios, (5) o resto; desempate determinístico (por data e
  ordem no arquivo), para o resultado ser sempre o mesmo.
- Id estável por partida: `<jogador>-<ano>-<sobrenome brancas>-<sobrenome pretas>[-n]`.
- (Decisão do construtor) Partida presente em dois arquivos (ex.: Karpov × Kasparov) fica com o
  jogador que venceu; empate fica com quem jogou de brancas. Se nenhum dos dois for jogador da
  coleção, fica com o primeiro arquivo na ordem das cotas.
- (Decisão do construtor) As absurdas curadas ignoram os filtros (a Imortal e a Ópera foram
  partidas informais). Se um jogador não tiver partidas suficientes depois dos filtros, as vagas
  que sobram vão para os outros na ordem Tal, Fischer, Kasparov, Carlsen, Karpov, Capablanca; o
  total é sempre exatamente 1000. O script informa quantas vagas foram remanejadas.

### Partidas absurdas (curadas, com introdução escrita)

Cerca de 30, todas confirmadas no arquivo pelo cabeçalho. Exemplos já encontrados:
Anderssen × Kieseritzky, Londres 1851 ("Imortal"); Anderssen × Dufresne, Berlim 1852
("Sempre-Viva"); Morphy × Duque Karl e Conde Isouard, Paris 1858 ("Ópera");
D. Byrne × Fischer, Nova York 1956 ("Partida do Século"); Kasparov × Topalov, Wijk aan Zee 1999;
Tal × Hecht, Varna 1962; Capablanca × Marshall, Nova York 1918; Bernstein × Capablanca 1914;
Fischer × Spassky 1972 (6ª partida); Karpov × Kasparov 1985 (16ª); Carlsen × Ernst 2004;
Botvinnik × Tal 1960. Cada uma ganha uma introdução curta (2–4 frases) com fatos conhecidos e
verificáveis; nada de detalhe duvidoso.

(Decisão do construtor) Checagem: cada absurda tem no código o lance final e o resultado que a
tornaram famosa (ex.: Imortal termina em Be7#), e um teste confere isso nos dados, pegando partida
trocada ou variante errada. As introduções evitam detalhes incertos (datas exatas, frases
atribuídas) e são mostradas ao dono no chat antes de publicar.

### Análise pronta (script `scripts/analyze-history.mjs`)

- Stockfish 19 do pacote `stockfish` rodando em Node, profundidade 12, MultiPV 2, em todas as
  posições (inicial até a final).
- Guarda por posição o mesmo que `AnalysisResult` precisa: avaliação (perspectiva das brancas),
  melhor lance, melhor linha (até 6 lances) e avaliação da 2ª linha.
- Retomável: guarda o progresso em cache fora do repo e continua de onde parou.
- Saída: `public/history/index.json` (lista leve: id, jogadores, ano, evento, resultado, ECO,
  nº de lances, jogador da coleção, absurda sim/não) e `public/history/games/<id>.json`
  (cabeçalho, lances SAN, avaliações, introdução se houver).

### A Lua (`src/lib/lua.ts` e `src/components/Lua.tsx`)

- Reaproveita `buildReview` (de `src/lib/review.ts`) com as avaliações prontas: cada lance já sai
  com classificação (Brilhante … Capivarada), melhor lance e melhor linha.
- `luaSays(lance, contexto)` devolve `{ texto, humor }`. O texto vem de modelos em português por
  classificação e por fatos do lance (captura, xeque, roque, promoção, mate, virada de avaliação,
  livro de abertura), usando o nome do jogador ("O Tal sacrificou o cavalo!"). Vários modelos por
  caso, escolhidos de forma determinística pelo id da partida e nº do lance — o mesmo lance diz
  sempre a mesma coisa, mas lances seguidos variam.
- **Quando o Stockfish discorda da história (decisão do dono: contar os dois lados).** Nas
  partidas absurdas, se o lance é um sacrifício e a classificação sai Imprecisão, Erro, Lance
  perdido ou Capivarada, a Lua não chama o lance de erro: diz que o lance ficou famoso/corajoso e,
  na mesma fala, que o Stockfish de hoje preferia outro lance (citando o melhor lance). O ícone
  mostrado é um próprio, "Histórico" (não conta na tabela de precisão). Sem texto escrito à mão por
  lance; tudo automático.
- Comentário inicial: a introdução curada, ou uma automática com jogadores, evento e ano.
  Comentário final: o resultado e um resumo (precisão de cada lado).
- Desenho próprio em SVG de uma golden retriever, com humores: feliz, empolgada (brilhante/ótimo),
  pensativa (lances normais), preocupada (imprecisão/erro), assustada (capivarada),
  comemorando (mate). Sem copiar personagens existentes.

### Telas

- `/historia`: lista com filtro por jogador (botões), aba/filtro "Partidas absurdas", busca por
  texto (jogadores, evento, ano), paginação de 50. Cada item: jogadores, evento, ano, resultado.
- `/historia/:id`: tabuleiro só de leitura, barra de avaliação, Lua com balão de fala ao lado,
  lista de lances com ícones de classificação, setas ← → / Home / End e botões, sons, seta do
  melhor lance quando o lance jogado não foi o melhor, botão "Abrir no Analisar" (leva o PGN).
- No celular a Lua fica abaixo do tabuleiro.

## Restrições

- Continua 100% estático; nada de servidor.
- `index.json` pequeno (alvo < 300 KB); cada partida baixada só ao abrir (alvo < 25 KB).
- Mesma pilha e padrões do projeto (Board, EvalBar, MoveList, sounds, `useBrowse`/teclado, testes
  com Vitest, TDD).
- Créditos no rodapé da aba: PGN Mentor e Stockfish.

## Testes que provam

- Seleção: dedup, filtros, cotas somando 1000, absurdas sempre presentes, resultado determinístico.
- Dados publicados: 1000 partidas, ids únicos, todas legais no `chess.js`, nº de avaliações =
  nº de lances + 1, todas as absurdas presentes.
- Lua: texto e humor certos por classificação; sem texto repetido em lances seguidos; nomes dos
  jogadores; mate e resultado.
- Telas: lista filtra e busca; partida carrega, navega com setas, Lua muda de fala e humor; erro de
  rede mostra aviso com "Tentar de novo".

## Fica para quem constrói

Texto exato dos modelos da Lua, traço do desenho, layout fino, número exato de absurdas (~30).
