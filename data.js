// Data model, persistence, default categories & realistic 2026 demo dataset

export const MONTHS_IT = [
  'GENNAIO', 'FEBBRAIO', 'MARZO', 'APRILE', 'MAGGIO', 'GIUGNO',
  'LUGLIO', 'AGOSTO', 'SETTEMBRE', 'OTTOBRE', 'NOVEMBRE', 'DICEMBRE'
];

export const STORAGE_KEY = 'bilancio_personale_v1';

export const DEFAULT_EXPENSE_CATEGORIES = [
  { id: 'tecnologia', name: 'tecnologia', tracking: 'budget', budget: 1400, note: 'rev giugno per bici' },
  { id: 'vestiti', name: 'vestiti', tracking: 'budget', budget: 200, note: 'rev gennaio' },
  { id: 'scarpe', name: 'scarpe', tracking: 'budget', budget: 100, note: 'rev 2 gennaio post cisalfa' },
  { id: 'vacanze', name: 'vacanze', tracking: 'budget', budget: 800, note: 'rev gennaio' },
  { id: 'ristorante', name: 'ristorante', tracking: 'budget', budget: 250, note: 'rev gennaio' },
  { id: 'sport', name: 'sport', tracking: 'budget', budget: 1000, note: 'rev gennaio' },
  { id: 'weekend', name: 'weekend', tracking: 'budget', budget: 400, note: 'rev gennaio' },
  { id: 'spesa alimentare', name: 'spesa alimentare', tracking: 'monitoring', budget: null, note: '' },
  { id: 'benzina', name: 'benzina', tracking: 'monitoring', budget: null, note: '' },
  { id: 'diesel', name: 'diesel', tracking: 'monitoring', budget: null, note: '' },
  { id: 'regali', name: 'regali', tracking: 'monitoring', budget: null, note: '' },
  { id: 'auto', name: 'auto', tracking: 'monitoring', budget: null, note: '' },
  { id: 'cane', name: 'cane', tracking: 'monitoring', budget: null, note: '' },
  { id: 'spese mamma', name: 'spese mamma', tracking: 'monitoring', budget: null, note: '' },
  { id: 'bar', name: 'bar', tracking: 'none', budget: null, note: '' },
  { id: 'bollette/tasse', name: 'bollette/tasse', tracking: 'none', budget: null, note: '' },
  { id: 'salute', name: 'salute', tracking: 'none', budget: null, note: '' },
  { id: 'abbonamenti', name: 'abbonamenti', tracking: 'none', budget: null, note: '' },
  { id: 'parrucchiere', name: 'parrucchiere', tracking: 'none', budget: null, note: '' }
];

export const INCOME_CATEGORIES = ['stipendio', 'rimborso', 'bonus/tredicesima', 'vendite', 'altro'];
export const INVESTMENT_CATEGORIES = ['ETF / Azioni', 'Fondo Pensione', 'Obbligazioni / BTP', 'Conto Deposito', 'Altro'];

export function createDemoTransactions() {
  return [
    // Gennaio (matches Image 1 + dashboard)
    { id: 1, type: 'expense', description: 'Schermo PC', amount: 50, date: '2026-01-07', category: 'tecnologia', split: 'NO', reimbursed: '/' },
    { id: 2, type: 'expense', description: 'Assicurazione Ford', amount: 28.25, date: '2026-01-01', category: 'auto', split: 'NO', reimbursed: '/' },
    { id: 3, type: 'expense', description: 'spesa dal cinese (soia, funghi, sriracha)', amount: 17, date: '2026-01-02', category: 'spesa alimentare', split: 'NO', reimbursed: '/' },
    { id: 4, type: 'expense', description: 'Telepass abbonamento mensile', amount: 1.5, date: '2026-01-01', category: 'auto', split: 'NO', reimbursed: '/' },
    { id: 5, type: 'expense', description: 'Telepass mamma 26 e 28 dicembre', amount: 10.2, date: '2026-01-01', category: 'auto', split: 'SI', reimbursed: 'SI' },
    { id: 6, type: 'expense', description: 'Beyblade regalo Alessandro', amount: 13, date: '2026-01-05', category: 'regali', split: 'NO', reimbursed: '/' },
    { id: 7, type: 'expense', description: 'polvere anti tartaro e ossa Bianca', amount: 27, date: '2026-01-05', category: 'cane', split: 'SI', reimbursed: 'SI' },
    { id: 8, type: 'expense', description: 'tergicristalli 500 e Ford e pomello Ford', amount: 79, date: '2026-01-05', category: 'auto', split: 'NO', reimbursed: '/' },
    { id: 9, type: 'expense', description: 'benzina Ford', amount: 60, date: '2026-01-05', category: 'benzina', split: 'NO', reimbursed: '/' },
    { id: 10, type: 'expense', description: 'Tennis', amount: 10, date: '2026-01-06', category: 'sport', split: 'NO', reimbursed: '/' },
    { id: 11, type: 'expense', description: 'lidl', amount: 52, date: '2026-01-10', category: 'spesa alimentare', split: 'SI', reimbursed: 'SI' },
    { id: 12, type: 'expense', description: 'Bonifico mensile mamma', amount: 364, date: '2026-01-10', category: 'spese mamma', split: 'NO', reimbursed: '/' },
    { id: 13, type: 'expense', description: 'Scarpe cisalfa prendi 4 paghi 3', amount: 91, date: '2026-01-17', category: 'scarpe', split: 'NO', reimbursed: '/' },
    { id: 14, type: 'expense', description: 'Spesa alimentare gennaio', amount: 205, date: '2026-01-24', category: 'spesa alimentare', split: 'NO', reimbursed: '/' },

    // Altri mesi 2026 per popolare bilancio annuale e grafici
    { id: 15, type: 'expense', description: 'Tagliando auto + gomme', amount: 680, date: '2026-02-12', category: 'auto', split: 'NO', reimbursed: '/' },
    { id: 16, type: 'expense', description: 'Abbonamento palestra annuale', amount: 261, date: '2026-02-18', category: 'sport', split: 'NO', reimbursed: '/' },
    { id: 17, type: 'expense', description: 'Bici da corsa / accessori', amount: 1374, date: '2026-03-14', category: 'tecnologia', split: 'NO', reimbursed: '/' },
    { id: 18, type: 'expense', description: 'Bonifico mamma marzo', amount: 382, date: '2026-03-10', category: 'spese mamma', split: 'NO', reimbursed: '/' },
    { id: 19, type: 'expense', description: 'Giacca e felpe primavera', amount: 352, date: '2026-04-08', category: 'vestiti', split: 'NO', reimbursed: '/' },
    { id: 20, type: 'expense', description: 'Diesel 500', amount: 103, date: '2026-04-20', category: 'diesel', split: 'NO', reimbursed: '/' },
    { id: 21, type: 'expense', description: 'Weekend montagna con Pao', amount: 429.6, date: '2026-05-16', category: 'weekend', split: 'SI', reimbursed: '/' },
    { id: 22, type: 'expense', description: 'Spesa Esselunga + Lidl', amount: 420, date: '2026-05-22', category: 'spesa alimentare', split: 'NO', reimbursed: '/' },
    { id: 23, type: 'expense', description: 'Bonifico mamma maggio', amount: 401.4, date: '2026-05-10', category: 'spese mamma', split: 'NO', reimbursed: '/' },
    { id: 24, type: 'expense', description: 'Prenotazione vacanze estate', amount: 700, date: '2026-06-11', category: 'vacanze', split: 'NO', reimbursed: '/' },
    { id: 25, type: 'expense', description: 'Padel e tennis giugno', amount: 579, date: '2026-06-21', category: 'sport', split: 'NO', reimbursed: '/' },
    { id: 26, type: 'expense', description: 'Auto e pedaggi giugno', amount: 646, date: '2026-06-25', category: 'auto', split: 'NO', reimbursed: '/' },
    { id: 27, type: 'expense', description: 'Bonifico mamma + spese casa', amount: 980, date: '2026-07-10', category: 'spese mamma', split: 'NO', reimbursed: '/' },
    { id: 28, type: 'expense', description: 'Benzina estate', amount: 398, date: '2026-07-19', category: 'benzina', split: 'NO', reimbursed: '/' },
    { id: 29, type: 'expense', description: 'Weekend al mare', amount: 200, date: '2026-08-14', category: 'weekend', split: 'NO', reimbursed: '/' },
    { id: 30, type: 'expense', description: 'Crocchette e veterinario Bianca', amount: 87, date: '2026-08-22', category: 'cane', split: 'NO', reimbursed: '/' },
    { id: 31, type: 'expense', description: 'Assicurazione semestrale + bollo', amount: 890, date: '2026-09-09', category: 'auto', split: 'NO', reimbursed: '/' },
    { id: 32, type: 'expense', description: 'Diesel autunno', amount: 431, date: '2026-09-18', category: 'diesel', split: 'NO', reimbursed: '/' },
    { id: 33, type: 'expense', description: 'Veterinario Bianca', amount: 70, date: '2026-09-25', category: 'cane', split: 'NO', reimbursed: '/' },
    { id: 34, type: 'expense', description: 'Spesa alimentare ottobre', amount: 486, date: '2026-10-12', category: 'spesa alimentare', split: 'NO', reimbursed: '/' },
    { id: 35, type: 'expense', description: 'Bonifico mamma ottobre', amount: 600, date: '2026-10-10', category: 'spese mamma', split: 'NO', reimbursed: '/' },
    { id: 36, type: 'expense', description: 'Bonifico mamma novembre', amount: 436.3, date: '2026-11-10', category: 'spese mamma', split: 'NO', reimbursed: '/' },
    { id: 37, type: 'expense', description: 'Benzina e regali anticipati', amount: 305, date: '2026-11-22', category: 'benzina', split: 'NO', reimbursed: '/' },
    { id: 38, type: 'expense', description: 'Spesa Esselunga novembre', amount: 398.7, date: '2026-11-28', category: 'spesa alimentare', split: 'NO', reimbursed: '/' },

    // Dicembre (matches Image 2 left panel!)
    { id: 39, type: 'expense', description: 'tennis', amount: 15, date: '2026-12-01', category: 'sport', split: 'NO', reimbursed: '/' },
    { id: 40, type: 'expense', description: 'tennis', amount: 15, date: '2026-12-08', category: 'sport', split: 'NO', reimbursed: '/' },
    { id: 41, type: 'expense', description: 'Assicurazione Ford', amount: 24, date: '2026-12-01', category: 'auto', split: 'NO', reimbursed: '/' },
    { id: 42, type: 'expense', description: 'Benzina Ford', amount: 50, date: '2026-12-01', category: 'benzina', split: 'NO', reimbursed: '/' },
    { id: 43, type: 'expense', description: 'Autostrada novembre', amount: 14, date: '2026-12-04', category: 'auto', split: 'NO', reimbursed: '/' },
    { id: 44, type: 'expense', description: 'Diesel 500', amount: 71, date: '2026-12-04', category: 'diesel', split: 'NO', reimbursed: '/' },
    { id: 45, type: 'expense', description: 'Ipertosano con Pao', amount: 45, date: '2026-12-05', category: 'spesa alimentare', split: 'SI', reimbursed: 'SI' },
    { id: 46, type: 'expense', description: 'spesa Esselunga (mamma era via)', amount: 67, date: '2026-12-05', category: 'spesa alimentare', split: 'NO', reimbursed: '/' },
    { id: 47, type: 'expense', description: 'Vasetto gelato al quadrato', amount: 10, date: '2026-12-06', category: 'bar', split: 'NO', reimbursed: '/' },
    { id: 48, type: 'expense', description: 'Benzina Ford', amount: 27, date: '2026-12-09', category: 'benzina', split: 'NO', reimbursed: '/' },
    { id: 49, type: 'expense', description: 'Scarpe again', amount: 135, date: '2026-12-12', category: 'scarpe', split: 'NO', reimbursed: '/' },
    { id: 50, type: 'expense', description: 'Telepass mamma', amount: 57, date: '2026-12-11', category: 'auto', split: 'SI', reimbursed: 'SI' },
    { id: 51, type: 'expense', description: 'gippino con pao', amount: 12, date: '2026-12-12', category: 'bar', split: 'NO', reimbursed: '/' },
    { id: 52, type: 'expense', description: 'regalo mamma', amount: 25, date: '2026-12-13', category: 'regali', split: 'NO', reimbursed: '/' },
    { id: 53, type: 'expense', description: 'Regalo paola', amount: 25, date: '2026-12-18', category: 'regali', split: 'NO', reimbursed: '/' },
    { id: 54, type: 'expense', description: 'Regalo papa', amount: 25, date: '2026-12-18', category: 'regali', split: 'NO', reimbursed: '/' },
    { id: 55, type: 'expense', description: 'benzina ford', amount: 50, date: '2026-12-18', category: 'benzina', split: 'NO', reimbursed: '/' },
    { id: 56, type: 'expense', description: 'telepass mamma', amount: 50, date: '2026-12-18', category: 'auto', split: 'SI', reimbursed: 'SI' },
    { id: 57, type: 'expense', description: 'boutique del barboncino', amount: 70, date: '2026-12-18', category: 'cane', split: 'NO', reimbursed: '/' },
    { id: 58, type: 'expense', description: 'biglietto mamma pao', amount: 9.5, date: '2026-12-18', category: 'regali', split: 'NO', reimbursed: '/' },
    { id: 59, type: 'expense', description: 'panettone gastronomico', amount: 23, date: '2026-12-18', category: 'spesa alimentare', split: 'NO', reimbursed: '/' },

    // ENTRATE 2026
    { id: 101, type: 'income', description: 'Stipendio + Rimborsi Gennaio', amount: 4117, date: '2026-01-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 102, type: 'income', description: 'Stipendio Febbraio', amount: 1921, date: '2026-02-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 103, type: 'income', description: 'Stipendio Marzo', amount: 1924, date: '2026-03-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 104, type: 'income', description: 'Stipendio Aprile', amount: 2070, date: '2026-04-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 105, type: 'income', description: 'Stipendio Maggio', amount: 2300, date: '2026-05-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 106, type: 'income', description: 'Stipendio Giugno', amount: 2450, date: '2026-06-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 107, type: 'income', description: 'Stipendio + Quattordicesima', amount: 2582, date: '2026-07-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 108, type: 'income', description: 'Stipendio Agosto', amount: 2305, date: '2026-08-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 109, type: 'income', description: 'Stipendio Settembre', amount: 2087, date: '2026-09-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 110, type: 'income', description: 'Stipendio Ottobre', amount: 2600, date: '2026-10-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 111, type: 'income', description: 'Stipendio Novembre', amount: 2079, date: '2026-11-27', category: 'stipendio', split: 'NO', reimbursed: '/' },
    { id: 112, type: 'income', description: 'Stipendio Dicembre', amount: 2100, date: '2026-12-23', category: 'stipendio', split: 'NO', reimbursed: '/' },

    // INVESTIMENTI 2026
    { id: 201, type: 'investment', description: 'PAC ETF VWCE', amount: 500, date: '2026-01-15', category: 'ETF / Azioni', split: 'NO', reimbursed: '/' },
    { id: 202, type: 'investment', description: 'PAC ETF VWCE', amount: 750, date: '2026-02-15', category: 'ETF / Azioni', split: 'NO', reimbursed: '/' },
    { id: 203, type: 'investment', description: 'Versamento BTP / ETF', amount: 4500, date: '2026-03-15', category: 'Obbligazioni / BTP', split: 'NO', reimbursed: '/' },
    { id: 204, type: 'investment', description: 'PAC ETF VWCE', amount: 1500, date: '2026-04-15', category: 'ETF / Azioni', split: 'NO', reimbursed: '/' },
    { id: 205, type: 'investment', description: 'Fondo Pensione', amount: 782, date: '2026-06-15', category: 'Fondo Pensione', split: 'NO', reimbursed: '/' },
    { id: 206, type: 'investment', description: 'PAC ETF VWCE', amount: 1500, date: '2026-07-15', category: 'ETF / Azioni', split: 'NO', reimbursed: '/' },
    { id: 207, type: 'investment', description: 'Conto Deposito', amount: 3250, date: '2026-09-15', category: 'Conto Deposito', split: 'NO', reimbursed: '/' }
  ];
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.transactions) && Array.isArray(parsed.categories)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Errore lettura localStorage:', e);
  }
  const initial = {
    categories: structuredClone(DEFAULT_EXPENSE_CATEGORIES),
    transactions: createDemoTransactions()
  };
  saveState(initial);
  return initial;
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function formatEUR(val) {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
}

export function formatEURCompact(val) {
  const num = Number(val) || 0;
  const hasDecimals = Math.abs(num % 1) > 0.005;
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2
  }).format(num);
}

export function formatDateIT(isoDate) {
  if (!isoDate || !isoDate.includes('-')) return isoDate || '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}
