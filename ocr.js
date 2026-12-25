// Client-side Receipt & Screenshot OCR + Smart Italian Category Suggestion

const CATEGORY_KEYWORDS = {
  'spesa alimentare': [
    'lidl', 'esselunga', 'coop', 'conad', 'carrefour', 'eurospin', 'md ', 'aldi',
    'ipertosano', 'iper', 'pam', 'unes', 'bennet', 'famila', 'despar', 'penny',
    'supermercato', 'alimentari', 'panificio', 'frutta', 'verdura', 'macelleria',
    'ortofrutta', 'gastronomia', 'latte', 'pane', 'spesa'
  ],
  'benzina': [
    'benzina', 'verde', 'e5', 'e10', 'eni', 'agip', 'q8', 'ip ', 'tamoil',
    'esso', 'shell', 'total', 'stazione di servizio', 'carburante', 'self'
  ],
  'diesel': [
    'diesel', 'gasolio', 'b7', 'adblue', 'diesel+'
  ],
  'ristorante': [
    'ristorante', 'pizzeria', 'trattoria', 'osteria', 'sushi', 'pokeria',
    'hamburger', 'mcdonald', 'burger king', 'kfc', 'old wild west', 'cena',
    'pranzo', 'coperto', 'tavolo', 'menu', 'deliveroo', 'glovo', 'just eat'
  ],
  'bar': [
    'bar ', 'caffè', 'caffe', 'caffetteria', 'pasticceria', 'gelateria', 'gelato',
    'brioche', 'cappuccino', 'espresso', 'aperitivo', 'spritz', 'pub', 'birra'
  ],
  'auto': [
    'telepass', 'autostrada', 'pedaggio', 'unipolsai', 'allianz', 'assicurazione',
    'officina', 'meccanico', 'gommista', 'tagliando', 'revisione', 'parcheggio',
    'sosta', 'ford', 'fiat', 'ricambi', 'autolavaggio', 'bollo'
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
    'sneakers', 'stivali', 'sandali', 'pittaRosso', 'scarpe&scarpe'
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
    'farmacia', 'parafarmacia', 'ticket', 'ospedale', 'visita', 'dentista',
    'medico', 'analisi', 'tachipirina', 'integratori', 'oculista', 'ottico'
  ],
  'bollette/tasse': [
    'enel', 'eni plenitude', 'a2a', 'hera', 'iren', 'acea', 'luce', 'gas',
    'acqua', 'tari', 'f24', 'agenzia delle entrate', 'bolletta', 'tassa', 'fibra', 'tim', 'vodafone', 'iliad', 'fastweb'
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

/**
 * Suggests the best matching category based on description/OCR text and past user transactions.
 */
export function suggestCategory(text, categories, pastTransactions = []) {
  if (!text || !categories || categories.length === 0) return null;
  const norm = text.toLowerCase();
  const catNames = categories.map((c) => c.name);

  // 1. Check exact merchant/word history in user's own past transactions
  const words = norm.split(/[^a-zàèéìòù0-9]+/).filter((w) => w.length >= 4);
  const historyScores = {};
  for (const tx of pastTransactions) {
    if (tx.type !== 'expense' || !catNames.includes(tx.category)) continue;
    const txDesc = (tx.description || '').toLowerCase();
    for (const w of words) {
      if (txDesc.includes(w)) {
        historyScores[tx.category] = (historyScores[tx.category] || 0) + 2;
      }
    }
  }

  // 2. Check built-in keyword rules
  const ruleScores = {};
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (!catNames.includes(cat)) continue;
    for (const kw of keywords) {
      if (norm.includes(kw)) {
        ruleScores[cat] = (ruleScores[cat] || 0) + (kw.length > 5 ? 3 : 2);
      }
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
    // Fallback: find all decimal currency-like numbers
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

  // 3. Extract Description (first meaningful non-numeric header line)
  let description = '';
  for (const line of lines.slice(0, 6)) {
    const cleaned = line.replace(/[^a-zA-ZÀ-ÿ0-9\s&'.-]/g, '').trim();
    if (cleaned.length >= 3 && !/^\d+$/.test(cleaned) && !/^(data|ora|scontrino|documento|ricevuta)/i.test(cleaned)) {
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
