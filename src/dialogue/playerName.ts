/** Replaces the `{name}` placeholder in dialogue text with the player's chosen name. */
export function fillPlayerName(text: string, playerName: string): string {
  return text.replace(/\{name\}/g, playerName.trim() || 'Penjelajah');
}
