const FORGED = /[[［【⟦〔]\s*((?:f\d+)?e\d+)\s*[\]］】⟧〕]/gi;
export const unmarked = text => String(text ?? '').replace(FORGED, '($1)');
export const tidy = text => String(text ?? '').replace(/\s+/g, ' ').trim();
export const literal = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const cutAt = (text, size, hint) => (text.length > size ? `${text.slice(0, size)}\n(cut here: ${size} of ${text.length} characters${hint ? '; ' + hint : ''})` : text);
