
const { sql, send, cors, method, fail } = require('../lib/http');

module.exports = async function handler(req, res) {
  if (cors(req, res)) return;

  if (!method(req, res, 'GET')) return;

  try {
    const rows = await sql()`
      SELECT NOW() AS database_time
    `;

    send(res, 200, {
      success: true,
      message: 'Node.js successfully connected to PostgreSQL.',
      database_time: rows[0].database_time
    });

  } catch (error) {
    fail(res, error);
  }
};

// Added succefully