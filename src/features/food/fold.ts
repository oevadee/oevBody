/**
 * Folds text for search so "maslo" finds "Masło" and "zolty" finds "żółty".
 * Used both when building foods.db and when querying it on the phone.
 * SQLite's unicode61 tokenizer strips most accents but not "ł", so we fold here.
 */
export function foldForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
