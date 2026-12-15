import type { Collection } from '../lib/history';

/**
 * Partidas absurdas: entram sempre, mesmo sem passar nos filtros.
 * A partida é achada pelos jogadores (trecho do nome), ano, último lance e resultado,
 * o que pega partida trocada ou variante errada.
 * As introduções só trazem fatos conhecidos; nada de datas exatas ou frases atribuídas.
 */
export type Curated = {
  collection: Collection;
  white: string;
  black: string;
  year: number;
  lastSan: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  title: string;
  intro: string;
};

export const CURATED: Curated[] = [
  {
    collection: 'anderssen', white: 'Anderssen', black: 'Kieseritzky', year: 1851, lastSan: 'Be7#', result: '1-0',
    title: 'A Imortal',
    intro: 'Esta é a partida mais famosa do século 19, jogada em Londres por diversão. Anderssen entrega as duas torres, um bispo e até a dama. No fim, dá mate só com as peças menores!',
  },
  {
    collection: 'anderssen', white: 'Anderssen', black: 'Dufresne', year: 1852, lastSan: 'Bxe7#', result: '1-0',
    title: 'A Sempre-Viva',
    intro: 'Jogada em Berlim, ela ficou conhecida como a "Sempre-Viva" de tão bonita. Anderssen sacrifica material para abrir caminho até o rei preto. O mate final é um clássico estudado até hoje.',
  },
  {
    collection: 'morphy', white: 'Morphy', black: 'Isouard', year: 1858, lastSan: 'Rd8#', result: '1-0',
    title: 'A partida da Ópera',
    intro: 'Paul Morphy jogou esta partida num camarote da ópera de Paris, contra um duque e um conde que jogavam juntos. Ele desenvolve as peças rapidinho e ataca sem parar. É a partida mais usada para ensinar a importância de desenvolver as peças!',
  },
  {
    collection: 'morphy', white: 'Paulsen', black: 'Morphy', year: 1857, lastSan: 'Be3', result: '0-1',
    title: 'O sacrifício de dama do Morphy',
    intro: 'Partida do primeiro Congresso Americano de Xadrez, em Nova York. Morphy, com as pretas, entrega a dama em troca de um ataque fortíssimo. Ele venceu o torneio e logo passou a ser considerado o melhor jogador do mundo.',
  },
  {
    collection: 'fischer', white: 'Byrne, Donald', black: 'Fischer', year: 1956, lastSan: 'Rc2#', result: '0-1',
    title: 'A Partida do Século',
    intro: 'Bobby Fischer tinha só 13 anos quando jogou esta partida em Nova York. Ele sacrifica a dama e as peças dele caçam o rei branco pelo tabuleiro inteiro. Ela ficou conhecida como a "Partida do Século".',
  },
  {
    collection: 'fischer', white: 'Byrne, Robert', black: 'Fischer', year: 1963, lastSan: 'Qd7', result: '0-1',
    title: 'A combinação que ninguém viu',
    intro: 'Campeonato dos Estados Unidos. Fischer prepara um ataque tão profundo que quase ninguém entendia o que estava acontecendo. Byrne abandonou quando percebeu que não tinha defesa.',
  },
  {
    collection: 'fischer', white: 'Fischer', black: 'Benko', year: 1963, lastSan: 'Ne2', result: '1-0',
    title: 'A torre em f6',
    intro: 'Outra joia do Campeonato dos Estados Unidos. Fischer coloca a torre numa casa onde ela pode ser capturada e abre o rei preto. Naquele torneio ele venceu todas as partidas!',
  },
  {
    collection: 'fischer', white: 'Fischer', black: 'Spassky', year: 1972, lastSan: 'Qf4', result: '1-0',
    title: 'Fischer × Spassky, 6ª partida',
    intro: 'Campeonato Mundial de 1972, em Reykjavík, a disputa mais famosa da história. Fischer abre com c4, uma abertura que quase nunca jogava, e vence de forma perfeita. Ele ganhou o match e virou campeão mundial.',
  },
  {
    collection: 'capablanca', white: 'Capablanca', black: 'Marshall', year: 1918, lastSan: 'Bxf7+', result: '1-0',
    title: 'Capablanca contra o Ataque Marshall',
    intro: 'Marshall guardou um ataque surpresa (hoje chamado Ataque Marshall) para usar contra Capablanca. Capablanca defende com calma, devolve o material na hora certa e vence. Mostra como defender bem também é uma arte.',
  },
  {
    collection: 'capablanca', white: 'Capablanca', black: 'Tartakower', year: 1924, lastSan: 'd6', result: '1-0',
    title: 'O final de torres perfeito',
    intro: 'Torneio de Nova York de 1924. Capablanca chega a um final de torres e mostra por que era chamado de "máquina de xadrez". O rei dele avança como uma peça de ataque.',
  },
  {
    collection: 'tal', white: 'Botvinnik', black: 'Tal', year: 1960, lastSan: 'Kd4', result: '0-1',
    title: 'O mágico desafia o campeão',
    intro: 'Campeonato Mundial de 1960. Mikhail Tal, o "mágico de Riga", sacrifica um cavalo e deixa o tabuleiro cheio de complicações. Tal venceu o match e virou campeão mundial.',
  },
  {
    collection: 'tal', white: 'Tal', black: 'Larsen', year: 1965, lastSan: 'Qf7', result: '1-0',
    title: 'O cavalo em d5',
    intro: 'Match do Torneio de Candidatos de 1965. Na partida decisiva, Tal sacrifica um cavalo em d5 só pelo ataque. Até hoje se discute se o sacrifício era correto, mas funcionou!',
  },
  {
    collection: 'tal', white: 'Tal', black: 'Smyslov', year: 1959, lastSan: 'Bd4', result: '1-0',
    title: 'Tal contra um ex-campeão',
    intro: 'Torneio de Candidatos de 1959. Tal enfrenta Smyslov, que já tinha sido campeão mundial, e parte para o ataque desde cedo. É um ótimo exemplo do estilo agressivo do mágico de Riga.',
  },
  {
    collection: 'kasparov', white: 'Kasparov', black: 'Topalov', year: 1999, lastSan: 'Qa7', result: '1-0',
    title: 'A Imortal do Kasparov',
    intro: 'Torneio de Wijk aan Zee, na Holanda. Kasparov sacrifica uma torre e o rei preto é caçado até o outro lado do tabuleiro. Muitos dizem que é a partida mais bonita já jogada.',
  },
  {
    collection: 'kasparov', white: 'Karpov', black: 'Kasparov', year: 1985, lastSan: 'Re1+', result: '0-1',
    title: 'O polvo em d3',
    intro: 'Campeonato Mundial de 1985, 16ª partida. Kasparov coloca um cavalo em d3, bem no meio do campo branco, e ele paralisa as peças de Karpov. O cavalo ficou conhecido como "o polvo".',
  },
  {
    collection: 'kasparov', white: 'Karpov', black: 'Kasparov', year: 1985, lastSan: 'Nd4+', result: '0-1',
    title: 'Kasparov vira campeão',
    intro: 'Última partida do Campeonato Mundial de 1985. Karpov precisava vencer e atacou, mas Kasparov contra-atacou com as pretas. Com esta vitória, Kasparov virou o campeão mundial mais jovem até então.',
  },
  {
    collection: 'kasparov', white: 'Kasparov', black: 'Deep Blue', year: 1997, lastSan: 'g7', result: '1-0',
    title: 'Kasparov contra o computador',
    intro: 'Primeira partida da revanche contra o Deep Blue, o supercomputador da IBM. Kasparov venceu esta, mas perdeu o match. Foi a primeira vez que um computador venceu um campeão mundial num match.',
  },
  {
    collection: 'karpov', white: 'Karpov', black: 'Unzicker', year: 1974, lastSan: 'Nh5', result: '1-0',
    title: 'A jiboia de Karpov',
    intro: 'Olimpíada de Nice, 1974. Karpov não faz nenhum ataque espetacular: ele vai apertando a posição devagar, como uma jiboia. Um clássico para aprender jogo posicional.',
  },
  {
    collection: 'carlsen', white: 'Carlsen', black: 'Ernst', year: 2004, lastSan: 'Qd7#', result: '1-0',
    title: 'Magnus aos 13 anos',
    intro: 'Torneio de Wijk aan Zee, em 2004. Magnus Carlsen tinha só 13 anos e venceu esta partida com um ataque cheio de sacrifícios. Anos depois, ele virou campeão mundial.',
  },
  {
    collection: 'carlsen', white: 'Carlsen', black: 'Anand', year: 2013, lastSan: 'h4', result: '1-0',
    title: 'Primeira vitória contra Anand',
    intro: 'Campeonato Mundial de 2013, na Índia. Depois de vários empates, Carlsen vence num final longo e paciente, o estilo dele. Ele venceu o match e virou campeão mundial.',
  },
  {
    collection: 'carlsen', white: 'Carlsen', black: 'Karjakin', year: 2016, lastSan: 'Qh6+', result: '1-0',
    title: 'A dama em h6',
    intro: 'Desempate rápido do Campeonato Mundial de 2016, em Nova York. Para fechar o título, Carlsen termina com um sacrifício de dama lindo. Foi o lance que garantiu o título dele.',
  },
];
