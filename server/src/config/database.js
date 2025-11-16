const mysql = require('mysql2/promise');
require('dotenv').config();

// 数据库连接池配置
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'dance_training_saas',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+08:00',
  charset: 'utf8mb4'
});

// 测试数据库连接
pool.getConnection()
  .then(connection => {
    console.log('✓ 数据库连接成功');
    connection.release();
  })
  .catch(err => {
    console.error('✗ 数据库连接失败:', err.message);
  });

module.exports = pool;
