const { app } = require('../server/index');

module.exports = (req, res) => {
  if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__ml_path');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__ml_path');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${rewrittenPath}${qs ? `?${qs}` : ''}`;
    }
  }
  return app(req, res);
};
