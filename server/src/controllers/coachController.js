const db = require('../config/database');
const bcrypt = require('bcrypt');

class CoachController {
  // 创建教练
  async createCoach(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const tenantId = req.user.tenantId;
      const {
        username, password, realName, phone, gender, birthDate,
        coachNo, specialties, experienceYears, certifications,
        introduction, hourlyRate
      } = req.body;

      // 创建用户账号
      const hashedPassword = await bcrypt.hash(password, 10);

      const [userResult] = await connection.query(
        `INSERT INTO users (tenant_id, username, password, real_name, phone, gender, birth_date, role, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [tenantId, username, hashedPassword, realName, phone, gender, birthDate, 'coach', 'active']
      );

      const userId = userResult.insertId;

      // 创建教练信息
      const [coachResult] = await connection.query(
        `INSERT INTO coaches (
          tenant_id, user_id, coach_no, specialties, experience_years, certifications,
          introduction, hourly_rate, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tenantId, userId, coachNo, JSON.stringify(specialties), experienceYears,
          JSON.stringify(certifications), introduction, hourlyRate, 'active'
        ]
      );

      await connection.commit();

      res.status(201).json({
        success: true,
        message: '教练创建成功',
        data: {
          coachId: coachResult.insertId,
          userId
        }
      });
    } catch (error) {
      await connection.rollback();
      console.error('创建教练错误:', error);
      res.status(500).json({
        success: false,
        message: '创建教练失败',
        error: error.message
      });
    } finally {
      connection.release();
    }
  }

  // 获取教练列表
  async getCoaches(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const { page = 1, limit = 10, status } = req.query;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE c.tenant_id = ?';
      const params = [tenantId];

      if (status) {
        whereClause += ' AND c.status = ?';
        params.push(status);
      }

      const [coaches] = await db.query(
        `SELECT c.*, u.real_name, u.phone, u.avatar, u.gender
         FROM coaches c
         LEFT JOIN users u ON c.user_id = u.id
         ${whereClause}
         ORDER BY c.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), offset]
      );

      const [total] = await db.query(
        `SELECT COUNT(*) as count FROM coaches c ${whereClause}`,
        params
      );

      res.json({
        success: true,
        data: {
          coaches,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: total[0].count
          }
        }
      });
    } catch (error) {
      console.error('获取教练列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取教练列表失败'
      });
    }
  }

  // 获取教练详情
  async getCoachDetail(req, res) {
    try {
      const { coachId } = req.params;
      const tenantId = req.user.tenantId;

      const [coaches] = await db.query(
        `SELECT c.*, u.real_name, u.phone, u.avatar, u.gender, u.birth_date
         FROM coaches c
         LEFT JOIN users u ON c.user_id = u.id
         WHERE c.id = ? AND c.tenant_id = ?`,
        [coachId, tenantId]
      );

      if (coaches.length === 0) {
        return res.status(404).json({
          success: false,
          message: '教练不存在'
        });
      }

      // 获取教练的课程列表
      const [classes] = await db.query(
        `SELECT cl.*, co.course_name, co.dance_type
         FROM classes cl
         LEFT JOIN courses co ON cl.course_id = co.id
         WHERE cl.coach_id = ? AND cl.tenant_id = ?
         ORDER BY cl.start_date DESC`,
        [coachId, tenantId]
      );

      // 获取教练评价
      const [reviews] = await db.query(
        `SELECT r.*, u.real_name as student_name, u.avatar as student_avatar
         FROM reviews r
         LEFT JOIN users u ON r.student_id = u.id
         WHERE r.coach_id = ? AND r.tenant_id = ?
         ORDER BY r.created_at DESC
         LIMIT 10`,
        [coachId, tenantId]
      );

      res.json({
        success: true,
        data: {
          coach: coaches[0],
          classes,
          reviews
        }
      });
    } catch (error) {
      console.error('获取教练详情错误:', error);
      res.status(500).json({
        success: false,
        message: '获取教练详情失败'
      });
    }
  }

  // 更新教练信息
  async updateCoach(req, res) {
    try {
      const { coachId } = req.params;
      const tenantId = req.user.tenantId;
      const updateData = req.body;

      // 分离用户信息和教练信息
      const userFields = ['realName', 'phone', 'gender', 'birthDate', 'avatar'];
      const coachFields = ['coachNo', 'specialties', 'experienceYears', 'certifications', 'introduction', 'hourlyRate', 'status'];

      // 查询教练的用户ID
      const [coaches] = await db.query(
        'SELECT user_id FROM coaches WHERE id = ? AND tenant_id = ?',
        [coachId, tenantId]
      );

      if (coaches.length === 0) {
        return res.status(404).json({
          success: false,
          message: '教练不存在'
        });
      }

      const userId = coaches[0].user_id;

      // 更新用户信息
      const userUpdateFields = Object.keys(updateData).filter(key => userFields.includes(key));
      if (userUpdateFields.length > 0) {
        const setClause = userUpdateFields.map(field => `${this.camelToSnake(field)} = ?`).join(', ');
        const values = userUpdateFields.map(field => updateData[field]);

        await db.query(
          `UPDATE users SET ${setClause} WHERE id = ?`,
          [...values, userId]
        );
      }

      // 更新教练信息
      const coachUpdateFields = Object.keys(updateData).filter(key => coachFields.includes(key));
      if (coachUpdateFields.length > 0) {
        const setClause = coachUpdateFields.map(field => `${this.camelToSnake(field)} = ?`).join(', ');
        const values = coachUpdateFields.map(field => {
          if (field === 'specialties' || field === 'certifications') {
            return JSON.stringify(updateData[field]);
          }
          return updateData[field];
        });

        await db.query(
          `UPDATE coaches SET ${setClause} WHERE id = ?`,
          [...values, coachId]
        );
      }

      res.json({
        success: true,
        message: '教练信息更新成功'
      });
    } catch (error) {
      console.error('更新教练错误:', error);
      res.status(500).json({
        success: false,
        message: '更新教练失败'
      });
    }
  }

  // 工具函数 - 驼峰转下划线
  camelToSnake(str) {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }
}

module.exports = new CoachController();
