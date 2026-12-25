// Vercel function: serves the compiled Express API (see scripts/vercel-build.sh).
module.exports = require('../backend/dist/src/serverless.js').default;
