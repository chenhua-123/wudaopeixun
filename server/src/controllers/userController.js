const db = require('../config/database');

class UserController {
  // 获取个人信息
  async getProfile(req, res) {
    try {
      const userId = req.user.userId;

      const [users] = await db.query(
        'SELECT id, tenant_id, username, real_name, phone, avatar, gender, birth_date, role, status, created_at FROM users WHERE id = ?',
        [userId]
      );

      if (users.length === 0) {
        return res.status(404).json({
          success: false,
          message: '用户不存在'
        });
      }

      const user = users[0];

      // 如果是教练，获取教练信息
      if (user.role === 'coach') {
        const [coaches] = await db.query(
          'SELECT * FROM coaches WHERE user_id = ?',
          [userId]
        );

        if (coaches.length > 0) {
          user.coachInfo = coaches[0];
        }
      }

      // 如果是学员，获取报名统计
      if (user.role === 'student') {
        const [stats] = await db.query(
          `SELECT
            COUNT(*) as total_enrollments,
            SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_count,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_count
           FROM enrollments
           WHERE student_id = ?`,
          [userId]
        );

        user.enrollmentStats = stats[0];
      }

      res.json({
        success: true,
        data: user
      });
    } catch (error) {
      console.error('获取个人信息错误:', error);
      res.status(500).json({
        success: false,
        message: '获取个人信息失败'
      });
    }
  }

  // 更新个人信息
  async updateProfile(req, res) {
    try {
      const userId = req.user.userId;
      const { realName, phone, avatar, gender, birthDate } = req.body;

      const updateFields = [];
      const values = [];

      if (realName) {
        updateFields.push('real_name = ?');
        values.push(realName);
      }

      if (phone) {
        updateFields.push('phone = ?');
        values.push(phone);
      }

      if (avatar) {
        updateFields.push('avatar = ?');
        values.push(avatar);
      }

      if (gender) {
        updateFields.push('gender = ?');
        values.push(gender);
      }

      if (birthDate) {
        updateFields.push('birth_date = ?');
        values.push(birthDate);
      }

      if (updateFields.length === 0) {
        return res.status(400).json({
          success: false,
          message: '没有要更新的字段'
        });
      }

      await db.query(
        `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
        [...values, userId]
      );

      res.json({
        success: true,
        message: '个人信息更新成功'
      });
    } catch (error) {
      console.error('更新个人信息错误:', error);
      res.status(500).json({
        success: false,
        message: '更新个人信息失败'
      });
    }
  }

  // 获取用户列表（商家管理员）
  async getUsers(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const { page = 1, limit = 10, role, status, search } = req.query;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE tenant_id = ? AND deleted_at IS NULL';
      const params = [tenantId];

      if (role) {
        whereClause += ' AND role = ?';
        params.push(role);
      }

      if (status) {
        whereClause += ' AND status = ?';
        params.push(status);
      }

      if (search) {
        whereClause += ' AND (real_name LIKE ? OR phone LIKE ? OR username LIKE ?)';
        const searchPattern = `%${search}%`;
        params.push(searchPattern, searchPattern, searchPattern);
      }

      const [users] = await db.query(
        `SELECT id, username, real_name, phone, avatar, gender, role, status, created_at
         FROM users
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), offset]
      );

      const [total] = await db.query(
        `SELECT COUNT(*) as count FROM users ${whereClause}`,
        params
      );

      res.json({
        success: true,
        data: {
          users,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: total[0].count
          }
        }
      });
    } catch (error) {
      console.error('获取用户列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取用户列表失败'
      });
    }
  }
}

module.exports = new UserController();
