/** Limpa um texto que vai para a IA: sem etiqueta, sem segredo do autor e no tamanho pedido. */
export function sanitizeNarrativeText(raw: unknown, maxLen = 420): string {
  return String(raw ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/authorTruth/gi, '')
    .replace(/trueVersion/gi, '')
    .replace(/\bEXCL-\d+\b/gi, '')
    .replace(/\b1522\b/g, '')
    .replace(/\bCM\b/g, '')
    .replace(/timeskip/gi, '')
    .replace(/multiverso/gi, 'único oceano')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}
