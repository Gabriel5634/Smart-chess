/**
 * Nome da abertura escolhida pelas brancas e da defesa escolhida pelas pretas, a partir dos lances.
 *
 * Cada lado tem sua tabela de sequências (lances em SAN, a partir da posição inicial). Vale a
 * sequência mais longa que é começo da partida; as mais curtas servem de nome genérico
 * ("Abertura do Peão do Rei", "Defesa Índia"). Transposições não são reconhecidas: a partida
 * precisa seguir a ordem de lances da tabela.
 */

type Entry = [moves: string, name: string];

const WHITE: Entry[] = [
  // Primeiro lance
  ['e4', 'Abertura do Peão do Rei'],
  ['d4', 'Abertura do Peão da Dama'],
  ['c4', 'Abertura Inglesa'],
  ['Nf3', 'Abertura Réti'],
  ['f4', 'Abertura Bird'],
  ['b3', 'Abertura Larsen'],
  ['g3', 'Abertura Húngara'],
  ['b4', 'Abertura Polonesa'],
  ['Nc3', 'Abertura Van Geet'],
  ['e3', 'Abertura Van’t Kruijs'],
  ['d3', 'Abertura Mieses'],
  // 1.e4 e5
  ['e4 e5 Nf3', 'Abertura do Cavalo do Rei'],
  ['e4 e5 Nf3 Nc6 Bc4', 'Abertura Italiana'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'Gambito Evans'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3', 'Abertura Italiana (Giuoco Piano)'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 'Italiana: Ataque Ng5'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6 d4', 'Ataque Max Lange'],
  ['e4 e5 Nf3 Nc6 Bb5', 'Abertura Espanhola (Ruy López)'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', 'Espanhola: Variante das Trocas'],
  ['e4 e5 Nf3 Nc6 d4', 'Abertura Escocesa'],
  ['e4 e5 Nf3 Nc6 d4 exd4 Bc4', 'Gambito Escocês'],
  ['e4 e5 Nf3 Nc6 d4 exd4 c3', 'Gambito Göring'],
  ['e4 e5 Nf3 Nc6 c3', 'Abertura Ponziani'],
  ['e4 e5 Nf3 Nc6 Nc3', 'Abertura dos Três Cavalos'],
  ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Abertura dos Quatro Cavalos'],
  ['e4 e5 f4', 'Gambito do Rei'],
  ['e4 e5 Nc3', 'Abertura Vienense'],
  ['e4 e5 Bc4', 'Abertura do Bispo'],
  ['e4 e5 d4', 'Abertura do Centro'],
  ['e4 e5 d4 exd4 c3', 'Gambito Dinamarquês'],
  // Contra a Siciliana
  ['e4 c5 Nf3', 'Siciliana com Nf3'],
  ['e4 c5 Nf3 d6 d4', 'Siciliana Aberta'],
  ['e4 c5 Nf3 Nc6 d4', 'Siciliana Aberta'],
  ['e4 c5 Nf3 e6 d4', 'Siciliana Aberta'],
  ['e4 c5 Nf3 g6 d4', 'Siciliana Aberta'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3', 'Ataque Inglês'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3', 'Ataque Iugoslavo'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5', 'Ataque Richter-Rauzer'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bc4', 'Ataque Sozin'],
  ['e4 c5 Nf3 Nc6 Bb5', 'Ataque Rossolimo'],
  ['e4 c5 Nf3 d6 Bb5+', 'Ataque Moscou'],
  ['e4 c5 c3', 'Variante Alapin'],
  ['e4 c5 d4 cxd4 c3', 'Gambito Smith-Morra'],
  ['e4 c5 Nc3', 'Siciliana Fechada'],
  ['e4 c5 Nc3 Nc6 f4', 'Ataque Grand Prix'],
  ['e4 c5 f4', 'Ataque Grand Prix'],
  // Contra a Francesa e a Caro-Kann
  ['e4 e6 d4 d5 e5', 'Variante do Avanço'],
  ['e4 e6 d4 d5 exd5', 'Variante das Trocas'],
  ['e4 e6 d4 d5 Nd2', 'Variante Tarrasch'],
  ['e4 e6 d3', 'Ataque Índio do Rei'],
  ['e4 c6 d4 d5 e5', 'Variante do Avanço'],
  ['e4 c6 d4 d5 exd5', 'Variante das Trocas'],
  ['e4 c6 d4 d5 exd5 cxd5 c4', 'Ataque Panov-Botvinnik'],
  ['e4 c6 Nc3 d5 Nf3', 'Variante dos Dois Cavalos'],
  // 1.d4
  ['d4 d5 c4', 'Gambito da Dama'],
  ['d4 d5 c4 e6 Nc3 Nf6 cxd5', 'Gambito da Dama: Variante das Trocas'],
  ['d4 d5 Bf4', 'Sistema Londres'],
  ['d4 Nf6 Bf4', 'Sistema Londres'],
  ['d4 d5 Nf3 Nf6 Bf4', 'Sistema Londres'],
  ['d4 Nf6 Nf3 d5 Bf4', 'Sistema Londres'],
  ['d4 Nf6 Nf3 e6 Bf4', 'Sistema Londres'],
  ['d4 Nf6 Nf3 g6 Bf4', 'Sistema Londres'],
  ['d4 d5 Nf3 e6 Bf4', 'Sistema Londres'],
  ['d4 d5 Nc3 Nf6 Bf4', 'Londres Jobava'],
  ['d4 d5 Nf3 Nf6 e3', 'Sistema Colle'],
  ['d4 d5 e4', 'Gambito Blackmar-Diemer'],
  ['d4 d5 e3', 'Ataque Stonewall'],
  ['d4 Nf6 Bg5', 'Ataque Trompowsky'],
  ['d4 Nf6 Nf3 e6 Bg5', 'Ataque Torre'],
  ['d4 Nf6 Nf3 g6 Bg5', 'Ataque Torre'],
  ['d4 Nf6 Nc3 d5 Bg5', 'Ataque Richter-Veresov'],
  ['d4 Nf6 c4 e6 g3', 'Abertura Catalã'],
  ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4', 'Ataque dos Quatro Peões'],
  ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3', 'Variante Sämisch'],
  // 1.Nf3 / 1.c4
  ['Nf3 d5 g3', 'Ataque Índio do Rei'],
  ['Nf3 d5 b3', 'Sistema Zukertort'],
];

const BLACK: Entry[] = [
  // Contra 1.e4
  ['e4 e5', 'Jogo Aberto'],
  ['e4 c5', 'Defesa Siciliana'],
  ['e4 e6', 'Defesa Francesa'],
  ['e4 c6', 'Defesa Caro-Kann'],
  ['e4 d5', 'Defesa Escandinava'],
  ['e4 d6', 'Defesa Pirc'],
  ['e4 g6', 'Defesa Moderna'],
  ['e4 Nf6', 'Defesa Alekhine'],
  ['e4 Nc6', 'Defesa Nimzowitsch'],
  ['e4 b6', 'Defesa Owen'],
  ['e4 a6', 'Defesa São Jorge'],
  // 1.e4 e5
  ['e4 e5 Nf3 Nc6', 'Jogo Aberto'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Giuoco Piano'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Defesa dos Dois Cavalos'],
  ['e4 e5 Nf3 Nc6 Bc4 Be7', 'Defesa Húngara'],
  ['e4 e5 Nf3 Nc6 Bb5 a6', 'Defesa Morphy'],
  ['e4 e5 Nf3 Nc6 Bb5 Nf6', 'Defesa Berlinense'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4', 'Espanhola Aberta'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5', 'Contra-ataque Marshall'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5', 'Defesa Chigorin'],
  ['e4 e5 Nf3 Nf6', 'Defesa Petrov'],
  ['e4 e5 Nf3 d6', 'Defesa Philidor'],
  ['e4 e5 Nf3 f5', 'Gambito Letão'],
  ['e4 e5 f4 exf4', 'Gambito do Rei Aceito'],
  ['e4 e5 f4 d5', 'Contragambito Falkbeer'],
  ['e4 e5 f4 Bc5', 'Gambito do Rei Recusado'],
  // Siciliana
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Siciliana Najdorf'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Siciliana Dragão'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', 'Siciliana Clássica'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6', 'Siciliana Scheveningen'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', 'Siciliana Sveshnikov'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', 'Siciliana Dragão Acelerado'],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', 'Siciliana Taimanov'],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', 'Siciliana Kan'],
  // Francesa
  ['e4 e6 d4 d5 Nc3 Bb4', 'Francesa Winawer'],
  ['e4 e6 d4 d5 Nc3 Nf6', 'Francesa Clássica'],
  ['e4 e6 d4 d5 Nc3 dxe4', 'Francesa Rubinstein'],
  ['e4 e6 d4 d5 Nd2 dxe4', 'Francesa Rubinstein'],
  // Caro-Kann
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', 'Caro-Kann Clássica'],
  ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5', 'Caro-Kann Clássica'],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7', 'Caro-Kann Karpov'],
  ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nd7', 'Caro-Kann Karpov'],
  // Escandinava
  ['e4 d5 exd5 Qxd5 Nc3 Qa5', 'Escandinava: Variante Qa5'],
  ['e4 d5 exd5 Qxd5 Nc3 Qd6', 'Escandinava: Variante Qd6'],
  ['e4 d5 exd5 Nf6', 'Escandinava: Variante Moderna'],
  // Contra 1.d4
  ['d4 d5', 'Jogo Fechado'],
  ['d4 Nf6', 'Defesa Índia'],
  ['d4 f5', 'Defesa Holandesa'],
  ['d4 g6', 'Defesa Moderna'],
  ['d4 d6', 'Defesa Índia Antiga'],
  ['d4 e6 c4 f5', 'Defesa Holandesa'],
  ['d4 d5 c4 e6', 'Gambito da Dama Recusado'],
  ['d4 d5 c4 c6', 'Defesa Eslava'],
  ['d4 d5 c4 c6 Nf3 Nf6 Nc3 e6', 'Defesa Semi-Eslava'],
  ['d4 d5 c4 c6 Nc3 Nf6 Nf3 e6', 'Defesa Semi-Eslava'],
  ['d4 d5 c4 dxc4', 'Gambito da Dama Aceito'],
  ['d4 d5 c4 e5', 'Contragambito Albin'],
  ['d4 d5 c4 Nc6', 'Defesa Chigorin'],
  ['d4 d5 c4 e6 Nc3 c5', 'Defesa Tarrasch'],
  ['d4 Nf6 c4 g6', 'Defesa Índia do Rei'],
  ['d4 Nf6 c4 g6 Nc3 d5', 'Defesa Grünfeld'],
  ['d4 Nf6 c4 e6 Nc3 Bb4', 'Defesa Nimzo-Índia'],
  ['d4 Nf6 c4 e6 Nf3 b6', 'Defesa Índia da Dama'],
  ['d4 Nf6 c4 e6 Nf3 Bb4+', 'Defesa Bogo-Índia'],
  ['d4 Nf6 c4 c5', 'Defesa Benoni'],
  ['d4 Nf6 c4 c5 d5 b5', 'Gambito Benko'],
  ['d4 Nf6 c4 e5', 'Gambito Budapeste'],
  ['d4 Nf6 c4 d6', 'Defesa Índia Antiga'],
  // Contra 1.c4 e 1.Nf3
  ['c4 e5', 'Siciliana Invertida'],
  ['c4 c5', 'Inglesa Simétrica'],
  ['c4 Nf6', 'Defesa Anglo-Índia'],
  ['Nf3 d5', 'Jogo Fechado'],
  ['Nf3 Nf6', 'Defesa Índia'],
];

const clean = (san: string) => san.replace(/[+#!?]/g, '');

function deepest(table: Entry[], moves: string[]): string | null {
  const played = moves.map(clean);
  let best: { len: number; name: string } | null = null;
  for (const [seq, name] of table) {
    const want = seq.split(' ').map(clean);
    if (want.length > played.length) continue;
    if (!want.every((m, i) => m === played[i])) continue;
    if (!best || want.length > best.len) best = { len: want.length, name };
  }
  return best?.name ?? null;
}

export type OpeningNames = { white: string | null; black: string | null };

/** Nomes para os lances dados (SAN, a partir da posição inicial). Sem lances: os dois null. */
export function openingNames(moves: string[]): OpeningNames {
  return { white: deepest(WHITE, moves), black: deepest(BLACK, moves) };
}
