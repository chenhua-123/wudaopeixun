const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// 请求日志
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// API路由
const routes = require('./routes');
app.use(`/api/${process.env.API_VERSION || 'v1'}`, routes);

// 404处理
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: '接口不存在'
  });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({
    success: false,
    message: '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 启动服务器
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`
  ========================================
  🚀 舞蹈培训SaaS服务已启动
  ========================================
  环境: ${process.env.NODE_ENV || 'development'}
  端口: ${PORT}
  API: http://localhost:${PORT}/api/${process.env.API_VERSION || 'v1'}
  时间: ${new Date().toLocaleString('zh-CN')}
  ========================================
  `);
});

// 启动定时任务
require('./jobs/subscription-jobs');

// 优雅退出
process.on('SIGINT', () => {
  console.log('\n正在关闭服务器...');
  process.exit(0);
});

module.exports = app;
