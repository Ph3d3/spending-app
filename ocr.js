// Client-side Receipt & Screenshot OCR + Smart Italian Category Suggestion

const CATEGORY_KEYWORDS = {
  'spesa alimentare': [
    'lidl', 'esselunga', 'coop', 'conad', 'carrefour', 'eurospin', 'md', 'aldi',
    'ipertosano', 'iper', 'pam', 'unes', 'bennet', 'famila', 'despar', 'penny',
    'tigros', 'crai', 'sigma', 'supermercato', 'alimentari', 'panificio', 'panetteria',
    'frutta', 'verdura', 'macelleria', 'ortofrutta', 'gastronomia', 'latticini',
    'salumi', 'surgelati', 'latte', 'pane', 'spesa', 'detersivo', 'acqua minerale',
    'iva 4%', '€/kg', 'reparto alimentare'
  ],
  'benzina': [
    'benzina', 'senza piombo', 'verde', 'e5', 'e10', 'eni', 'agip', 'q8', 'ip',
    'tamoil', 'esso', 'shell', 'totalerg', 'stazione di servizio', 'carburante',
    'erogato', 'pompa', '€/lt', 'self service'
  ],
  'diesel': [
    'diesel', 'gasolio', 'b7', 'adblue', 'diesel+'
  ],
  'ristorante': [
    'ristorante', 'pizzeria', 'trattoria', 'osteria', 'sushi', 'pokeria',
    'hamburger', 'mcdonald', 'burger king', 'kfc', 'old wild west', 'cena',
    'pranzo', 'coperto', 'tavolo', 'menu', 'antipasto', 'primo piatto',
    'secondo piatto', 'deliveroo', 'glovo', 'just eat'
  ],
  'bar': [
    'bar', 'caffè', 'caffe', 'caffetteria', 'pasticceria', 'gelateria', 'gelato',
    'brioche', 'cornetto', 'cappuccino', 'espresso', 'aperitivo', 'spritz', 'pub', 'birra'
  ],
  'auto': [
    'telepass', 'autostrada', 'pedaggio', 'unipolsai', 'allianz', 'assicurazione',
    'officina', 'meccanico', 'gommista', 'tagliando', 'revisione', 'parcheggio',
    'sosta', 'ford', 'fiat', 'ricambi', 'autolavaggio', 'bollo', 'auto'
  ],
  'tecnologia': [
    'amazon', 'mediaworld', 'unieuro', 'euronics', 'apple', 'samsung', 'logitech',
    'pc', 'computer', 'schermo', 'monitor', 'cavo', 'usb', 'mouse', 'tastiera',
    'smartphone', 'elettronica'
  ],
  'vestiti': [
    'zara', 'h&m', 'ovs', 'uniqlo', 'bershka', 'pull&bear', 'intimissimi',
    'calzedonia', 'abbigliamento', 'maglia', 'pantaloni', 'giacca', 'felpa', 'vestito'
  ],
  'scarpe': [
    'cisalfa', 'foot locker', 'scarpe', 'nike', 'adidas', 'puma', 'new balance',
    'sneakers', 'stivali', 'sandali', 'pittarosso', 'scarpe&scarpe'
  ],
  'sport': [
    'tennis', 'padel', 'palestra', 'virgin', 'mcfit', 'decathlon', 'piscina',
    'calcetto', 'campo', 'fitness', 'skipass', 'sci', 'bici', 'sport'
  ],
  'cane': [
    'arcaplanet', 'isola dei tesori', 'veterinario', 'crocchette', 'cane',
    'pet', 'guinzaglio', 'antiparassitario', 'toelettatura', 'barboncino', 'bianca'
  ],
  'salute': [
    'farmacia', 'parafarmacia', 'parafarmaco', 'medicinale', 'ticket', 'ospedale',
    'visita', 'dentista', 'medico', 'analisi', 'tachipirina', 'integratori',
    'oculista', 'ottico', 'sanitario'
  ],
  'bollette/tasse': [
    'enel', 'eni plenitude', 'a2a', 'hera', 'iren', 'acea', 'luce', 'gas',
    'acqua', 'tari', 'f24', 'agenzia delle entrate', 'bolletta', 'tassa',
    'fibra', 'tim', 'vodafone', 'iliad', 'fastweb'
  ],
  'abbonamenti': [
    'netflix', 'spotify', 'disney', 'prime video', 'icloud', 'google one',
    'youtube', 'dazn', 'now', 'abbonamento', 'rinnovo mensile'
  ],
  'parrucchiere': [
    'parrucchiere', 'barbiere', 'barber', 'taglio', 'piega', 'shampoo', 'salone'
  ],
  'vacanze': [
    'booking', 'airbnb', 'hotel', 'albergo', 'volo', 'ryanair', 'easyjet',
    'ita airways', 'trenitalia', 'italo', 'b&b', 'soggiorno', 'vacanza'
  ],
  'regali': [
    'regalo', 'fiori', 'fioraio', 'giocattoli', 'feltrinelli', 'mondadori',
    'profumeria', 'sephora', 'douglas', 'compleanno'
  ],
  'weekend': [
    'weekend', 'rifugio', 'terme', 'spa', 'gita', 'museo', 'biglietto'
  ],
  'spese mamma': [
    'mamma', 'bonifico mamma'
  ]
};

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function levenshtein(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function matchKeyword(normText, tokens, kw) {
  // Short keywords (<= 4 chars) require whole-word match to avoid false positives (e.g. "pet" in "spettacolo")
  if (kw.length <= 4 && !kw.includes(' ')) {
    const re = new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i');
    return re.test(normText);
  }
  if (normText.includes(kw)) return true;

  // Fuzzy match for longer single-word brands/keywords (tolerates 1 OCR typo)
  if (!kw.includes(' ') && kw.length >= 6) {
    for (const t of tokens) {
      if (Math.abs(t.length - kw.length) <= 1 && levenshtein(t, kw) <= 1) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Suggests the best matching category based on description/OCR text and past user transactions.
 */
export function suggestCategory(text, categories, pastTransactions = []) {
  if (!text || !categories || categories.length === 0) return null;

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const headerText = lines.slice(0, 5).join(' ').toLowerCase();
  const norm = text.toLowerCase();
  const tokens = norm.split(/[^a-zàèéìòù0-9]+/).filter((w) => w.length >= 3);
  const headerTokens = headerText.split(/[^a-zàèéìòù0-9]+/).filter((w) => w.length >= 3);
  const catNames = categories.map((c) => c.name);

  // 1. Check user's own past transactions for recurring merchants/words
  const historyScores = {};
  const longWords = tokens.filter((w) => w.length >= 4);
  for (const tx of pastTransactions) {
    if (tx.type !== 'expense' || !catNames.includes(tx.category)) continue;
    const txDesc = (tx.description || '').toLowerCase();
    for (const w of longWords) {
      if (new RegExp(`\\b${escapeRegex(w)}\\b`, 'i').test(txDesc)) {
        historyScores[tx.category] = (historyScores[tx.category] || 0) + 2;
      }
    }
  }

  // 2. Check built-in keyword rules (with higher weight if matched in receipt header)
  const ruleScores = {};
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (!catNames.includes(cat)) continue;
    for (const kw of keywords) {
      if (matchKeyword(headerText, headerTokens, kw)) {
        ruleScores[cat] = (ruleScores[cat] || 0) + 5;
      } else if (matchKeyword(norm, tokens, kw)) {
        ruleScores[cat] = (ruleScores[cat] || 0) + (kw.length > 5 ? 3 : 2);
      }
    }
  }

  // 3. Direct match against custom category names
  for (const cat of catNames) {
    if (matchKeyword(norm, tokens, cat.toLowerCase())) {
      ruleScores[cat] = (ruleScores[cat] || 0) + 4;
    }
  }

  // Combine scores
  const combined = {};
  for (const cat of catNames) {
    const score = (historyScores[cat] || 0) + (ruleScores[cat] || 0);
    if (score > 0) combined[cat] = score;
  }

  const sorted = Object.entries(combined).sort((a, b) => b[1] - a[1]);
  return sorted.length > 0 ? sorted[0][0] : null;
}

/**
 * Parses Italian receipt/screenshot OCR text into amount, date, and description.
 */
export function parseReceiptText(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Extract Amount
  let amount = null;
  const totalRegex = /(?:totale|tot\.?|importo|pagato|eur|€)\s*[:=]?\s*(\d{1,5}[.,]\d{2})/gi;
  const totalMatches = [];
  for (const line of lines) {
    let m;
    while ((m = totalRegex.exec(line)) !== null) {
      const val = parseFloat(m[1].replace(',', '.'));
      if (!Number.isNaN(val) && val > 0 && val < 50000) {
        totalMatches.push(val);
      }
    }
  }
  if (totalMatches.length > 0) {
    amount = Math.max(...totalMatches);
  } else {
    const allNums = [];
    const numRegex = /\b(\d{1,4}[.,]\d{2})\b/g;
    let m;
    while ((m = numRegex.exec(rawText)) !== null) {
      const val = parseFloat(m[1].replace(',', '.'));
      if (!Number.isNaN(val) && val > 0 && val < 20000) {
        allNums.push(val);
      }
    }
    if (allNums.length > 0) {
      amount = Math.max(...allNums);
    }
  }

  // 2. Extract Date (DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY)
  let date = null;
  const dateMatch = rawText.match(/\b(\d{2})[\/\-](\d{2})[\/\-](\d{2,4})\b/);
  if (dateMatch) {
    const day = dateMatch[1];
    const month = dateMatch[2];
    let year = dateMatch[3];
    if (year.length === 2) year = '20' + year;
    const mNum = parseInt(month, 10);
    const dNum = parseInt(day, 10);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      date = `${year}-${month}-${day}`;
    }
  }

  // 3. Extract Description (skip fiscal/address boilerplate to find store/merchant name)
  let description = '';
  const skipPattern = /^(data|ora|scontrino|documento|ricevuta|p\.?\s*iva|c\.?\s*f\.?|via\s|viale\s|corso\s|piazza\s|tel\.?|rt\s|cassa\s|operatore)/i;
  for (const line of lines.slice(0, 10)) {
    const cleaned = line.replace(/[^a-zA-ZÀ-ÿ0-9\s&'.-]/g, '').trim();
    if (cleaned.length >= 3 && !/^\d+$/.test(cleaned) && !skipPattern.test(cleaned)) {
      description = cleaned.slice(0, 48);
      break;
    }
  }

  return { amount, date, description, rawText };
}

/**
 * Runs Tesseract.js OCR on an uploaded image File.
 */
export async function runReceiptOCR(file, onProgress) {
  if (typeof window.Tesseract === 'undefined') {
    throw new Error('Libreria OCR non disponibile (controlla la connessione internet).');
  }

  const worker = await window.Tesseract.createWorker('ita+eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof onProgress === 'function') {
        onProgress(Math.round((m.progress || 0) * 100));
      }
    }
  });

  try {
    const { data } = await worker.recognize(file);
    return parseReceiptText(data.text || '');
  } finally {
    await worker.terminate();
  }
}
