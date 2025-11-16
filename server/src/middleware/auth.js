const jwt = require('jsonwebtoken');
const db = require('../config/database');

// JWT验证中间件
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: '未提供认证令牌'
      });
    }

    jwt.verify(token, process.env.JWT_SECRET, async (err, decoded) => {
      if (err) {
        return res.status(403).json({
          success: false,
          message: '令牌无效或已过期'
        });
      }

      // 查询用户信息
      const [users] = await db.query(
        'SELECT * FROM users WHERE id = ? AND status = ?',
        [decoded.userId, 'active']
      );

      if (users.length === 0) {
        return res.status(403).json({
          success: false,
          message: '用户不存在或已被禁用'
        });
      }

      req.user = {
        userId: users[0].id,
        tenantId: users[0].tenant_id,
        role: users[0].role,
        username: users[0].username
      };

      next();
    });
  } catch (error) {
    console.error('认证错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
};

// 角色权限验证中间件
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: '未认证'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: '权限不足'
      });
    }

    next();
  };
};

// 租户订阅状态验证中间件
const checkTenantSubscription = async (req, res, next) => {
  try {
    // 平台管理员跳过检查
    if (req.user.role === 'platform_admin') {
      return next();
    }

    if (!req.user.tenantId) {
      return res.status(403).json({
        success: false,
        message: '无效的租户信息'
      });
    }

    // 检查租户订阅状态
    const [tenants] = await db.query(
      'SELECT subscription_status, subscription_end_date, arrears FROM tenants WHERE id = ?',
      [req.user.tenantId]
    );

    if (tenants.length === 0) {
      return res.status(403).json({
        success: false,
        message: '租户不存在'
      });
    }

    const tenant = tenants[0];

    // 检查是否欠费或已过期
    if (tenant.subscription_status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: '账户已被暂停，请联系平台管理员',
        code: 'SUBSCRIPTION_SUSPENDED'
      });
    }

    if (tenant.subscription_status === 'expired') {
      return res.status(403).json({
        success: false,
        message: '订阅已过期，请续费',
        code: 'SUBSCRIPTION_EXPIRED'
      });
    }

    // 检查是否有欠费
    if (tenant.arrears > 0) {
      return res.status(403).json({
        success: false,
        message: `账户欠费 ${tenant.arrears} 元，请及时缴费`,
        code: 'ARREARS_EXIST',
        arrears: tenant.arrears
      });
    }

    req.tenant = tenant;
    next();
  } catch (error) {
    console.error('租户订阅检查错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
};

module.exports = {
  authenticateToken,
  authorizeRoles,
  checkTenantSubscription
};
