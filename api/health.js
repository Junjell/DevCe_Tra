
import { sql } from '../lib/db.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      message: 'Method not allowed'
    });
  }

  try {
    const result = await sql`SELECT NOW() AS database_time`;

    return res.status(200).json({
      success: true,
      message: 'Node.js successfully connected to PostgreSQL.',
      database_time: result.rows[0].database_time
    });
  } catch (error) {
    console.error('Database health check failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Database connection failed.'
    });
  }
}
