// Baixa as fotos dos jogadores mais frequentes da História (Wikimedia Commons) para
// public/players/ e grava os créditos em src/data/players.json.
// Uso: node scripts/fetch-player-photos.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const UA = 'SmartChessBuild/1.0 (https://github.com/Gabriel5634/Smart-chess)';

/** key = sobrenome como aparece no PGN (sem acento, minúsculo); initial = inicial do primeiro nome. */
const PLAYERS = [
  { key: 'karpov', initial: 'a', name: 'Anatoly Karpov', title: 'Anatoly Karpov' },
  { key: 'kasparov', initial: 'g', name: 'Garry Kasparov', title: 'Garry Kasparov' },
  { key: 'fischer', initial: 'r', name: 'Bobby Fischer', title: 'Bobby Fischer' },
  { key: 'tal', initial: 'm', name: 'Mikhail Tal', title: 'Mikhail Tal' },
  { key: 'carlsen', initial: 'm', name: 'Magnus Carlsen', title: 'Magnus Carlsen' },
  { key: 'capablanca', initial: 'j', name: 'José Raúl Capablanca', title: 'José Raúl Capablanca' },
  { key: 'kortschnoj', initial: 'v', name: 'Viktor Korchnoi', title: 'Viktor Korchnoi' },
  { key: 'spassky', initial: 'b', name: 'Boris Spassky', title: 'Boris Spassky' },
  { key: 'anderssen', initial: 'a', name: 'Adolf Anderssen', title: 'Adolf Anderssen' },
  { key: 'morphy', initial: 'p', name: 'Paul Morphy', title: 'Paul Morphy' },
  { key: 'botvinnik', initial: 'm', name: 'Mikhail Botvinnik', title: 'Mikhail Botvinnik' },
  { key: 'alekhine', initial: 'a', name: 'Alexander Alekhine', title: 'Alexander Alekhine' },
  { key: 'petrosian', initial: 't', name: 'Tigran Petrosian', title: 'Tigran Petrosian' },
  { key: 'smyslov', initial: 'v', name: 'Vasily Smyslov', title: 'Vasily Smyslov' },
  { key: 'short', initial: 'n', name: 'Nigel Short', title: 'Nigel Short' },
  { key: 'anand', initial: 'v', name: 'Viswanathan Anand', title: 'Viswanathan Anand' },
  { key: 'benko', initial: 'p', name: 'Pal Benko', title: 'Pal Benko' },
  { key: 'gligoric', initial: 's', name: 'Svetozar Gligorić', title: 'Svetozar Gligorić' },
  { key: 'polugaevsky', initial: 'l', name: 'Lev Polugaevsky', title: 'Lev Polugaevsky' },
  { key: 'aronian', initial: 'l', name: 'Levon Aronian', title: 'Levon Aronian' },
  { key: 'larsen', initial: 'b', name: 'Bent Larsen', title: 'Bent Larsen' },
  { key: 'lasker', initial: 'e', name: 'Emanuel Lasker', title: 'Emanuel Lasker' },
  { key: 'dufresne', initial: 'j', name: 'Jean Dufresne', title: 'Jean Dufresne' },
  { key: 'keres', initial: 'p', name: 'Paul Keres', title: 'Paul Keres' },
  { key: 'marshall', initial: 'f', name: 'Frank Marshall', title: 'Frank Marshall (chess player)' },
];

async function json(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

/** Tira tags HTML do campo de autor do Commons. */
function plain(html) {
  const text = (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\[\[|\]\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  // O Commons repete "Unknown author" em vários idiomas; vira um só "Autor desconhecido".
  if (/^(anonymous|unknown author|photographer unknown)/i.test(text)) return 'Autor desconhecido';
  const first = text.split(' | ')[0];
  // Textos longos são notas de upload, não o nome do autor.
  return first.length > 60 ? 'Autor desconhecido' : first;
}

async function fetchOne(p) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', titles: p.title, redirects: '1',
    prop: 'pageimages', piprop: 'name', pilicense: 'free',
  });
  const page = Object.values((await json(`https://en.wikipedia.org/w/api.php?${q}`)).query.pages)[0];
  const image = page?.pageimage;
  if (!image) return null;
  const q2 = new URLSearchParams({
    action: 'query', format: 'json', titles: `File:${image}`,
    prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '128',
  });
  const info = Object.values((await json(`https://commons.wikimedia.org/w/api.php?${q2}`)).query.pages)[0]
    ?.imageinfo?.[0];
  if (!info?.thumburl) return null;
  const meta = info.extmetadata ?? {};
  const r = await fetch(info.thumburl, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} ${info.thumburl}`);
  const ext = info.thumburl.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
  const file = `${p.key}.${ext}`;
  await writeFile(join(root, 'public/players', file), Buffer.from(await r.arrayBuffer()));
  return {
    key: p.key,
    initial: p.initial,
    name: p.name,
    file,
    author: plain(meta.Artist?.value) || 'Autor desconhecido',
    license: plain(meta.LicenseShortName?.value) || 'ver página',
    url: info.descriptionurl,
  };
}

await mkdir(join(root, 'public/players'), { recursive: true });
const out = [];
for (const p of PLAYERS) {
  const e = await fetchOne(p);
  if (e) out.push(e);
  console.log(e ? `ok   ${p.name} (${e.license})` : `sem  ${p.name}`);
}
await writeFile(join(root, 'src/data/players.json'), JSON.stringify(out, null, 2) + '\n');
