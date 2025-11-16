const db = require('../config/database');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const axios = require('axios');

class AuthController {
  // 商家管理员登录
  async login(req, res) {
    try {
      const { username, password } = req.body;

      // 查询用户
      const [users] = await db.query(
        'SELECT * FROM users WHERE username = ? AND role IN (?, ?) AND status = ?',
        [username, 'platform_admin', 'tenant_admin', 'active']
      );

      if (users.length === 0) {
        return res.status(401).json({
          success: false,
          message: '用户名或密码错误'
        });
      }

      const user = users[0];

      // 验证密码
      const isPasswordValid = await bcrypt.compare(password, user.password);

      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: '用户名或密码错误'
        });
      }

      // 如果是租户管理员，检查租户订阅状态
      if (user.role === 'tenant_admin' && user.tenant_id) {
        const [tenants] = await db.query(
          'SELECT subscription_status FROM tenants WHERE id = ?',
          [user.tenant_id]
        );

        if (tenants.length === 0 || tenants[0].subscription_status === 'suspended') {
          return res.status(403).json({
            success: false,
            message: '账户已被暂停，请联系平台管理员',
            code: 'ACCOUNT_SUSPENDED'
          });
        }
      }

      // 生成JWT Token
      const token = jwt.sign(
        {
          userId: user.id,
          tenantId: user.tenant_id,
          role: user.role,
          username: user.username
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
      );

      res.json({
        success: true,
        message: '登录成功',
        data: {
          token,
          user: {
            id: user.id,
            username: user.username,
            realName: user.real_name,
            role: user.role,
            tenantId: user.tenant_id
          }
        }
      });
    } catch (error) {
      console.error('登录错误:', error);
      res.status(500).json({
        success: false,
        message: '登录失败'
      });
    }
  }

  // 微信小程序登录
  async wechatLogin(req, res) {
    try {
      const { code, tenantCode } = req.body;

      // 通过code获取openid
      const response = await axios.get('https://api.weixin.qq.com/sns/jscode2session', {
        params: {
          appid: process.env.WECHAT_APPID,
          secret: process.env.WECHAT_SECRET,
          js_code: code,
          grant_type: 'authorization_code'
        }
      });

      const { openid, unionid, session_key } = response.data;

      if (!openid) {
        return res.status(400).json({
          success: false,
          message: '微信登录失败',
          error: response.data
        });
      }

      // 查找租户
      const [tenants] = await db.query(
        'SELECT id FROM tenants WHERE tenant_code = ? AND subscription_status = ?',
        [tenantCode, 'active']
      );

      if (tenants.length === 0) {
        return res.status(404).json({
          success: false,
          message: '商家不存在或已暂停服务'
        });
      }

      const tenantId = tenants[0].id;

      // 查询用户是否存在
      let [users] = await db.query(
        'SELECT * FROM users WHERE openid = ? AND tenant_id = ?',
        [openid, tenantId]
      );

      let user;
      if (users.length === 0) {
        // 创建新用户
        const [result] = await db.query(
          'INSERT INTO users (tenant_id, openid, unionid, role, status) VALUES (?, ?, ?, ?, ?)',
          [tenantId, openid, unionid, 'student', 'active']
        );

        user = {
          id: result.insertId,
          tenant_id: tenantId,
          openid,
          unionid,
          role: 'student'
        };
      } else {
        user = users[0];
      }

      // 生成JWT Token
      const token = jwt.sign(
        {
          userId: user.id,
          tenantId: user.tenant_id,
          role: user.role,
          openid: user.openid
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
      );

      res.json({
        success: true,
        message: '登录成功',
        data: {
          token,
          user: {
            id: user.id,
            realName: user.real_name,
            phone: user.phone,
            avatar: user.avatar,
            role: user.role
          },
          isNewUser: users.length === 0
        }
      });
    } catch (error) {
      console.error('微信登录错误:', error);
      res.status(500).json({
        success: false,
        message: '微信登录失败',
        error: error.message
      });
    }
  }

  // 注册商家管理员
  async register(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const { username, password, realName, phone, tenantId } = req.body;

      // 检查用户名是否已存在
      const [existing] = await connection.query(
        'SELECT id FROM users WHERE username = ?',
        [username]
      );

      if (existing.length > 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: '用户名已存在'
        });
      }

      // 加密密码
      const hashedPassword = await bcrypt.hash(password, 10);

      // 创建用户
      const [result] = await connection.query(
        `INSERT INTO users (tenant_id, username, password, real_name, phone, role, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [tenantId, username, hashedPassword, realName, phone, 'tenant_admin', 'active']
      );

      await connection.commit();

      res.status(201).json({
        success: true,
        message: '注册成功',
        data: { userId: result.insertId }
      });
    } catch (error) {
      await connection.rollback();
      console.error('注册错误:', error);
      res.status(500).json({
        success: false,
        message: '注册失败',
        error: error.message
      });
    } finally {
      connection.release();
    }
  }

  // 刷新Token
  async refreshToken(req, res) {
    try {
      const { token } = req.body;

      // 验证旧token（允许过期）
      const decoded = jwt.verify(token, process.env.JWT_SECRET, { ignoreExpiration: true });

      // 生成新token
      const newToken = jwt.sign(
        {
          userId: decoded.userId,
          tenantId: decoded.tenantId,
          role: decoded.role,
          username: decoded.username
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
      );

      res.json({
        success: true,
        data: { token: newToken }
      });
    } catch (error) {
      console.error('刷新Token错误:', error);
      res.status(401).json({
        success: false,
        message: 'Token刷新失败'
      });
    }
  }
}

module.exports = new AuthController();
