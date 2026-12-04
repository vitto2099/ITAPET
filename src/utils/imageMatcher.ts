import { ImageSignature, MissingPetNotice, PetRegistration } from '../types';

export const PELAGEM_OPCOES = [
  'Caramelo / Amarelo',
  'Preto',
  'Branco',
  'Preto e Branco (Bicolor)',
  'Marrom / Chocolate',
  'Cinza / Azulado',
  'Tigrado / Rajado',
  'Tricolor / Manchado',
  'Dourado / Creme'
] as const;

const signatureCache = new Map<string, ImageSignature | null>();

function getColorBucket(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const sat = max === 0 ? 0 : (max - min) / max;

  // Neutros (Preto, Cinza, Branco)
  if (sat < 0.22) {
    if (luma < 0.25) return 0; // Preto
    if (luma < 0.55) return 1; // Cinza escuro
    if (luma < 0.82) return 2; // Cinza claro / Prata
    return 3; // Branco
  }

  // Matiz (Hue aproximado em graus)
  let hue = 0;
  const delta = max - min;
  if (max === r) {
    hue = 60 * (((g - b) / delta) % 6);
  } else if (max === g) {
    hue = 60 * ((b - r) / delta + 2);
  } else {
    hue = 60 * ((r - g) / delta + 4);
  }
  if (hue < 0) hue += 360;

  if (hue < 25 || hue >= 340) return luma < 0.45 ? 4 : 5; // Marrom escuro / Ruivo
  if (hue < 55) return luma < 0.5 ? 6 : 7; // Caramelo / Dourado / Amarelo
  if (hue < 160) return 8; // Esverdeado (grama / fundo)
  if (hue < 250) return 9; // Azulado (coleira / fundo)
  return 10; // Outros tons
}

function classifyDominantTone(centerBins: number[]): string {
  const labels = [
    'Preto / Escuro',
    'Cinza Escuro',
    'Cinza Claro / Prata',
    'Branco / Claro',
    'Marrom Escuro',
    'Ruivo / Avermelhado',
    'Marrom / Caramelo',
    'Dourado / Caramelo Claro',
    'Fundo Verde',
    'Fundo Azul',
    'Pelagem Mista'
  ];

  // Ignora fundos óbvios se houver cor de pelagem dominante razoável
  let bestIdx = 0;
  let bestVal = -1;
  for (let i = 0; i <= 7; i++) {
    if (centerBins[i] > bestVal) {
      bestVal = centerBins[i];
      bestIdx = i;
    }
  }
  if (bestVal < 0.08) return 'Pelagem Mista';
  return labels[bestIdx] || 'Pelagem Mista';
}

function pixelsToHex64(bits: number[]): string {
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    const nibble =
      ((bits[i] || 0) << 3) |
      ((bits[i + 1] || 0) << 2) |
      ((bits[i + 2] || 0) << 1) |
      (bits[i + 3] || 0);
    hex += nibble.toString(16);
  }
  return hex;
}

function hammingSimilarity(hexA: string, hexB: string): number {
  if (!hexA || !hexB || hexA.length !== hexB.length) return 0;
  let sameBits = 0;
  const totalBits = hexA.length * 4;
  for (let i = 0; i < hexA.length; i++) {
    const xor = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    const diff =
      (xor & 1) + ((xor >> 1) & 1) + ((xor >> 2) & 1) + ((xor >> 3) & 1);
    sameBits += 4 - diff;
  }
  return sameBits / totalBits;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function extractSignatureFromImageElement(
  img: HTMLImageElement
): ImageSignature | null {
  try {
    // 1. dHash (9x8) + aHash (8x8)
    const dCanvas = document.createElement('canvas');
    dCanvas.width = 9;
    dCanvas.height = 8;
    const dCtx = dCanvas.getContext('2d', { willReadFrequently: true });
    if (!dCtx) return null;
    dCtx.drawImage(img, 0, 0, 9, 8);
    const dData = dCtx.getImageData(0, 0, 9, 8).data;

    const luma9x8: number[] = [];
    for (let i = 0; i < dData.length; i += 4) {
      luma9x8.push(0.299 * dData[i] + 0.587 * dData[i + 1] + 0.114 * dData[i + 2]);
    }

    const dBits: number[] = [];
    const aLumas: number[] = [];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const left = luma9x8[y * 9 + x];
        const right = luma9x8[y * 9 + x + 1];
        dBits.push(left > right ? 1 : 0);
        aLumas.push(left);
      }
    }
    const mean = aLumas.reduce((acc, v) => acc + v, 0) / aLumas.length;
    const aBits = aLumas.map((v) => (v >= mean ? 1 : 0));

    // 2. Histograma de cores 24 bins (12 centro + 12 global) em canvas 32x32
    const cCanvas = document.createElement('canvas');
    cCanvas.width = 32;
    cCanvas.height = 32;
    const cCtx = cCanvas.getContext('2d', { willReadFrequently: true });
    if (!cCtx) return null;
    cCtx.drawImage(img, 0, 0, 32, 32);
    const cData = cCtx.getImageData(0, 0, 32, 32).data;

    const centerBins = new Array<number>(12).fill(0);
    const globalBins = new Array<number>(12).fill(0);
    let centerCount = 0;
    let globalCount = 0;

    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const idx = (y * 32 + x) * 4;
        const bucket = getColorBucket(cData[idx], cData[idx + 1], cData[idx + 2]);
        globalBins[bucket]++;
        globalCount++;
        if (x >= 7 && x <= 24 && y >= 7 && y <= 24) {
          centerBins[bucket]++;
          centerCount++;
        }
      }
    }

    const normCenter = centerBins.map((v) => (centerCount ? Number((v / centerCount).toFixed(4)) : 0));
    const normGlobal = globalBins.map((v) => (globalCount ? Number((v / globalCount).toFixed(4)) : 0));

    return {
      dHash: pixelsToHex64(dBits),
      aHash: pixelsToHex64(aBits),
      colorHist: [...normCenter, ...normGlobal],
      dominantTone: classifyDominantTone(normCenter),
      aspectRatio: img.naturalHeight > 0 ? Number((img.naturalWidth / img.naturalHeight).toFixed(2)) : 1
    };
  } catch {
    return null;
  }
}

export async function extractImageSignatureFromFile(file: File): Promise<ImageSignature | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const sig = extractSignatureFromImageElement(img);
      URL.revokeObjectURL(objectUrl);
      resolve(sig);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export async function extractImageSignatureFromUrl(url: string): Promise<ImageSignature | null> {
  if (!url) return null;
  if (signatureCache.has(url)) {
    return signatureCache.get(url) ?? null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      const sig = extractSignatureFromImageElement(img);
      signatureCache.set(url, sig);
      resolve(sig);
    };
    img.onerror = () => {
      signatureCache.set(url, null);
      resolve(null);
    };
    img.src = url;
  });
}

export function compareImageSignatures(
  a: ImageSignature,
  b: ImageSignature
): { visualScore: number; hashSimilarity: number; colorSimilarity: number } {
  const dSim = hammingSimilarity(a.dHash, b.dHash);
  const aSim = hammingSimilarity(a.aHash, b.aHash);
  const hashSimilarity = Math.round((dSim * 0.65 + aSim * 0.35) * 100);
  const colorSimilarity = Math.round(cosineSimilarity(a.colorHist, b.colorHist) * 100);
  const visualScore = Math.min(100, Math.round(hashSimilarity * 0.58 + colorSimilarity * 0.42));

  return { visualScore, hashSimilarity, colorSimilarity };
}

export interface SearchQueryInput {
  signature: ImageSignature | null;
  especie?: string;
  corPelagem?: string;
  porte?: string;
  bairro?: string;
}

export interface CandidateMatchItem {
  source: 'mural' | 'cadastro';
  id: string;
  nomeAnimal: string;
  especie: string;
  raca?: string;
  sexo?: string;
  porte?: string;
  corPelagem?: string;
  bairro?: string;
  localDetalhe?: string;
  microchip?: string;
  fotoUrl?: string | null;
  dominantTone?: string;
  contato?: string;
  tutorMascarado?: string;
  tipoAviso?: 'perdido' | 'encontrado';
  scoreTotal: number;
  visualScore: number | null;
  motivos: string[];
  rawNotice?: MissingPetNotice;
  rawPet?: PetRegistration;
}

function normalizeStr(v?: string): string {
  return (v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export async function rankDatabaseMatches(
  query: SearchQueryInput,
  notices: MissingPetNotice[],
  pets: PetRegistration[]
): Promise<{ visualMatches: CandidateMatchItem[]; characteristicMatches: CandidateMatchItem[] }> {
  const candidates: Array<{
    source: 'mural' | 'cadastro';
    id: string;
    nomeAnimal: string;
    especie: string;
    raca?: string;
    sexo?: string;
    porte?: string;
    corPelagem?: string;
    bairro?: string;
    localDetalhe?: string;
    microchip?: string;
    fotoUrl?: string | null;
    sig?: ImageSignature | null;
    contato?: string;
    tutorMascarado?: string;
    tipoAviso?: 'perdido' | 'encontrado';
    rawNotice?: MissingPetNotice;
    rawPet?: PetRegistration;
  }> = [];

  for (const n of notices) {
    candidates.push({
      source: 'mural',
      id: n.id,
      nomeAnimal: n.nomeAnimal,
      especie: n.especie,
      raca: n.raca,
      sexo: n.sexo,
      porte: n.porte,
      corPelagem: n.corPelagem,
      bairro: n.bairro,
      localDetalhe: n.localDetalhe,
      microchip: n.microchip,
      fotoUrl: n.fotoUrl || n.fotosExtras?.[0] || null,
      sig: n.fotoAssinatura,
      contato: n.telefoneContato,
      tutorMascarado: n.autorNome,
      tipoAviso: n.tipo,
      rawNotice: n
    });
  }

  for (const p of pets) {
    candidates.push({
      source: 'cadastro',
      id: p.id,
      nomeAnimal: p.nomeAnimal,
      especie: p.especie,
      raca: p.raca,
      sexo: p.sexo,
      porte: p.porte || (p.especie === 'Felino' ? 'Pequeno' : 'Médio'),
      bairro: p.bairro,
      localDetalhe: p.desaparecidoLocal,
      microchip: p.microchip,
      fotoUrl: p.fotoUrl || p.fotosPet?.[0] || null,
      sig: p.fotoAssinatura,
      tutorMascarado: p.nomeTutor,
      rawPet: p
    });
  }

  const qEsp = normalizeStr(query.especie);
  const qCor = normalizeStr(query.corPelagem);
  const qPorte = normalizeStr(query.porte);
  const qBairro = normalizeStr(query.bairro);

  const visualMatches: CandidateMatchItem[] = [];
  const characteristicMatches: CandidateMatchItem[] = [];

  for (const item of candidates) {
    const motivos: string[] = [];
    let attrScore = 0;

    // Filtro de espécie: se informado e for outra espécie claramente diferente, reduz peso
    const iEsp = normalizeStr(item.especie);
    if (qEsp && qEsp !== 'todos') {
      if (iEsp.includes(qEsp) || qEsp.includes(iEsp)) {
        attrScore += 35;
        motivos.push(`Mesma espécie (${item.especie})`);
      } else {
        attrScore -= 25;
      }
    }

    if (qCor && qCor !== 'todas') {
      const iCor = normalizeStr(item.corPelagem);
      const tone = normalizeStr(item.sig?.dominantTone);
      if ((iCor && (iCor.includes(qCor) || qCor.includes(iCor))) || (tone && tone.includes(qCor.split('/')[0].trim()))) {
        attrScore += 25;
        motivos.push(`Pelagem próxima (${item.corPelagem || item.sig?.dominantTone})`);
      }
    }

    if (qPorte && qPorte !== 'todos') {
      const iPorte = normalizeStr(item.porte);
      if (iPorte && iPorte === qPorte) {
        attrScore += 20;
        motivos.push(`Porte ${item.porte}`);
      }
    }

    if (qBairro && qBairro !== 'todos') {
      const iBairro = normalizeStr(`${item.bairro || ''} ${item.localDetalhe || ''}`);
      if (iBairro.includes(qBairro)) {
        attrScore += 20;
        motivos.push(`Região próxima (${item.bairro})`);
      }
    }

    let resolvedSig = item.sig ?? null;
    if (!resolvedSig && item.fotoUrl && query.signature) {
      resolvedSig = await extractImageSignatureFromUrl(item.fotoUrl);
    }

    if (item.fotoUrl && query.signature && resolvedSig) {
      const cmp = compareImageSignatures(query.signature, resolvedSig);
      if (cmp.colorSimilarity >= 72) motivos.push(`Tonalidade similar (${cmp.colorSimilarity}%)`);
      if (cmp.hashSimilarity >= 62) motivos.push(`Traços visuais próximos (${cmp.hashSimilarity}%)`);

      const combined = Math.max(
        0,
        Math.min(100, Math.round(cmp.visualScore * 0.72 + Math.max(0, attrScore) * 0.28 + (attrScore < 0 ? attrScore : 0)))
      );

      visualMatches.push({
        source: item.source,
        id: item.id,
        nomeAnimal: item.nomeAnimal,
        especie: item.especie,
        raca: item.raca,
        sexo: item.sexo,
        porte: item.porte,
        corPelagem: item.corPelagem,
        bairro: item.bairro,
        localDetalhe: item.localDetalhe,
        microchip: item.microchip,
        fotoUrl: item.fotoUrl,
        dominantTone: resolvedSig.dominantTone,
        contato: item.contato,
        tutorMascarado: item.tutorMascarado,
        tipoAviso: item.tipoAviso,
        scoreTotal: combined,
        visualScore: cmp.visualScore,
        motivos: motivos.length > 0 ? motivos : ['Comparação visual registrada'],
        rawNotice: item.rawNotice,
        rawPet: item.rawPet
      });
    } else if (attrScore >= 35) {
      characteristicMatches.push({
        source: item.source,
        id: item.id,
        nomeAnimal: item.nomeAnimal,
        especie: item.especie,
        raca: item.raca,
        sexo: item.sexo,
        porte: item.porte,
        corPelagem: item.corPelagem,
        bairro: item.bairro,
        localDetalhe: item.localDetalhe,
        microchip: item.microchip,
        fotoUrl: item.fotoUrl,
        dominantTone: resolvedSig?.dominantTone,
        contato: item.contato,
        tutorMascarado: item.tutorMascarado,
        tipoAviso: item.tipoAviso,
        scoreTotal: Math.min(100, Math.max(20, attrScore)),
        visualScore: null,
        motivos,
        rawNotice: item.rawNotice,
        rawPet: item.rawPet
      });
    }
  }

  visualMatches.sort((a, b) => b.scoreTotal - a.scoreTotal);
  characteristicMatches.sort((a, b) => b.scoreTotal - a.scoreTotal);

  return {
    visualMatches: visualMatches.slice(0, 24),
    characteristicMatches: characteristicMatches.slice(0, 12)
  };
}
