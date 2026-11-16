export function frontendPreviewDocument(answers = {}, { sandboxed = true } = {}) {
  const html = String(answers.html || '');
  const css = String(answers.css || '').replace(/<\/style/gi, '<\\/style');
  const javascript = String(answers.javascript || '').replace(/<\/script/gi, '<\\/script');
  const policy = sandboxed ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; connect-src 'none'">` : '';
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">${policy}<meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${html}<script>${javascript}<\/script></body></html>`;
}
