const http = require('node:http');
const assert = require('node:assert/strict');
const { loadTs } = require('./load-ts.cjs');
const { probeFirstMirror } = loadTs('src/lib/pdf-mirror.ts');

(async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(req.url === '/good.pdf' ? '%PDF-1.7' : '<html>bad</html>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const good = 'http://127.0.0.1:' + port + '/good.pdf';
  const bad = 'http://127.0.0.1:' + port + '/bad.html';
  try {
    assert.equal(await probeFirstMirror([bad, good]), good);
    assert.equal(await probeFirstMirror([bad]), null);
    console.log('REAL_HTTP_PDF_TEST=PASS');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
