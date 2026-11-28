const { createApp } = require('./backend.cjs');
const port = Number(process.env.PORT || 4173);
createApp().on('error', e => { console.error(e.message); process.exitCode = 1; }).listen(port, '127.0.0.1', () => {
  console.log(`Beatriz Espindola · Gestão: http://127.0.0.1:${port}`);
  console.log('Dados locais em .data/workspace.json. Ctrl+C para encerrar.');
});
