const db = require('../config/database');
const moment = require('moment');

class EnrollmentController {
  // 学员报名
  async createEnrollment(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const studentId = req.user.userId;
      const tenantId = req.user.tenantId;
      const { courseId, classId } = req.body;

      // 检查课程是否存在
      const [courses] = await connection.query(
        'SELECT * FROM courses WHERE id = ? AND tenant_id = ? AND status = ?',
        [courseId, tenantId, 'published']
      );

      if (courses.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: '课程不存在或已下架'
        });
      }

      const course = courses[0];

      // 如果指定了班级，检查班级是否已满
      if (classId) {
        const [classes] = await connection.query(
          'SELECT * FROM classes WHERE id = ? AND tenant_id = ?',
          [classId, tenantId]
        );

        if (classes.length === 0) {
          await connection.rollback();
          return res.status(404).json({
            success: false,
            message: '班级不存在'
          });
        }

        const classInfo = classes[0];

        if (classInfo.current_students >= classInfo.max_students) {
          await connection.rollback();
          return res.status(400).json({
            success: false,
            message: '班级已满，无法报名'
          });
        }

        if (classInfo.status !== 'enrolling') {
          await connection.rollback();
          return res.status(400).json({
            success: false,
            message: '班级不在招生中'
          });
        }
      }

      // 检查是否已报名
      const [existing] = await connection.query(
        `SELECT id FROM enrollments
         WHERE student_id = ? AND course_id = ? AND status NOT IN ('cancelled', 'refunded')`,
        [studentId, courseId]
      );

      if (existing.length > 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: '您已报名该课程'
        });
      }

      // 生成报名编号
      const enrollmentNo = `ENR${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

      // 创建报名记录
      const [result] = await connection.query(
        `INSERT INTO enrollments (
          tenant_id, student_id, course_id, class_id, enrollment_no,
          total_amount, payment_status, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [tenantId, studentId, courseId, classId, enrollmentNo, course.price, 'unpaid', 'pending']
      );

      const enrollmentId = result.insertId;

      // 更新课程报名人数
      await connection.query(
        'UPDATE courses SET enrollment_count = enrollment_count + 1 WHERE id = ?',
        [courseId]
      );

      await connection.commit();

      res.status(201).json({
        success: true,
        message: '报名成功，请完成支付',
        data: {
          enrollmentId,
          enrollmentNo,
          amount: course.price
        }
      });
    } catch (error) {
      await connection.rollback();
      console.error('报名错误:', error);
      res.status(500).json({
        success: false,
        message: '报名失败',
        error: error.message
      });
    } finally {
      connection.release();
    }
  }

  // 获取我的报名列表（学员端）
  async getMyEnrollments(req, res) {
    try {
      const studentId = req.user.userId;
      const tenantId = req.user.tenantId;
      const { status } = req.query;

      let whereClause = 'WHERE e.student_id = ? AND e.tenant_id = ?';
      const params = [studentId, tenantId];

      if (status) {
        whereClause += ' AND e.status = ?';
        params.push(status);
      }

      const [enrollments] = await db.query(
        `SELECT e.*, co.course_name, co.cover_image, co.dance_type,
                cl.class_name, cl.start_date, cl.end_date,
                coach_user.real_name as coach_name
         FROM enrollments e
         LEFT JOIN courses co ON e.course_id = co.id
         LEFT JOIN classes cl ON e.class_id = cl.id
         LEFT JOIN coaches coach ON cl.coach_id = coach.id
         LEFT JOIN users coach_user ON coach.user_id = coach_user.id
         ${whereClause}
         ORDER BY e.enrollment_date DESC`,
        params
      );

      res.json({
        success: true,
        data: enrollments
      });
    } catch (error) {
      console.error('获取报名列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取报名列表失败'
      });
    }
  }

  // 获取报名详情
  async getEnrollmentDetail(req, res) {
    try {
      const { enrollmentId } = req.params;
      const userId = req.user.userId;
      const tenantId = req.user.tenantId;
      const role = req.user.role;

      let whereClause = 'WHERE e.id = ? AND e.tenant_id = ?';
      const params = [enrollmentId, tenantId];

      // 学员只能查看自己的报名
      if (role === 'student') {
        whereClause += ' AND e.student_id = ?';
        params.push(userId);
      }

      const [enrollments] = await db.query(
        `SELECT e.*, co.course_name, co.cover_image, co.dance_type, co.total_classes,
                cl.class_name, cl.start_date, cl.end_date, cl.classroom,
                coach_user.real_name as coach_name, coach_user.phone as coach_phone,
                u.real_name as student_name, u.phone as student_phone
         FROM enrollments e
         LEFT JOIN courses co ON e.course_id = co.id
         LEFT JOIN classes cl ON e.class_id = cl.id
         LEFT JOIN coaches coach ON cl.coach_id = coach.id
         LEFT JOIN users coach_user ON coach.user_id = coach_user.id
         LEFT JOIN users u ON e.student_id = u.id
         ${whereClause}`,
        params
      );

      if (enrollments.length === 0) {
        return res.status(404).json({
          success: false,
          message: '报名记录不存在'
        });
      }

      // 获取支付记录
      const [payments] = await db.query(
        `SELECT * FROM payment_orders
         WHERE order_type = 'enrollment' AND related_id = ?
         ORDER BY created_at DESC`,
        [enrollmentId]
      );

      // 获取考勤记录
      const [attendances] = await db.query(
        `SELECT a.*, s.scheduled_date, s.start_time, s.end_time, s.lesson_title
         FROM attendances a
         LEFT JOIN schedules s ON a.schedule_id = s.id
         WHERE a.enrollment_id = ?
         ORDER BY s.scheduled_date DESC`,
        [enrollmentId]
      );

      res.json({
        success: true,
        data: {
          enrollment: enrollments[0],
          payments,
          attendances
        }
      });
    } catch (error) {
      console.error('获取报名详情错误:', error);
      res.status(500).json({
        success: false,
        message: '获取报名详情失败'
      });
    }
  }

  // 商家端 - 获取报名列表
  async getEnrollments(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const { page = 1, limit = 10, status, courseId, classId, search } = req.query;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE e.tenant_id = ?';
      const params = [tenantId];

      if (status) {
        whereClause += ' AND e.status = ?';
        params.push(status);
      }

      if (courseId) {
        whereClause += ' AND e.course_id = ?';
        params.push(courseId);
      }

      if (classId) {
        whereClause += ' AND e.class_id = ?';
        params.push(classId);
      }

      if (search) {
        whereClause += ' AND (u.real_name LIKE ? OR u.phone LIKE ? OR e.enrollment_no LIKE ?)';
        const searchPattern = `%${search}%`;
        params.push(searchPattern, searchPattern, searchPattern);
      }

      const [enrollments] = await db.query(
        `SELECT e.*, co.course_name, cl.class_name,
                u.real_name as student_name, u.phone as student_phone
         FROM enrollments e
         LEFT JOIN courses co ON e.course_id = co.id
         LEFT JOIN classes cl ON e.class_id = cl.id
         LEFT JOIN users u ON e.student_id = u.id
         ${whereClause}
         ORDER BY e.enrollment_date DESC
         LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), offset]
      );

      const [total] = await db.query(
        `SELECT COUNT(*) as count FROM enrollments e
         LEFT JOIN users u ON e.student_id = u.id
         ${whereClause}`,
        params
      );

      res.json({
        success: true,
        data: {
          enrollments,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: total[0].count
          }
        }
      });
    } catch (error) {
      console.error('获取报名列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取报名列表失败'
      });
    }
  }

  // 分配班级
  async assignClass(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const { enrollmentId } = req.params;
      const { classId } = req.body;
      const tenantId = req.user.tenantId;

      // 检查报名记录
      const [enrollments] = await connection.query(
        'SELECT * FROM enrollments WHERE id = ? AND tenant_id = ?',
        [enrollmentId, tenantId]
      );

      if (enrollments.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: '报名记录不存在'
        });
      }

      const enrollment = enrollments[0];

      if (enrollment.payment_status !== 'paid') {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: '学员未完成支付'
        });
      }

      // 检查班级
      const [classes] = await connection.query(
        'SELECT * FROM classes WHERE id = ? AND tenant_id = ?',
        [classId, tenantId]
      );

      if (classes.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: '班级不存在'
        });
      }

      const classInfo = classes[0];

      if (classInfo.current_students >= classInfo.max_students) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: '班级已满'
        });
      }

      // 如果之前有班级，先减少原班级人数
      if (enrollment.class_id) {
        await connection.query(
          'UPDATE classes SET current_students = current_students - 1 WHERE id = ?',
          [enrollment.class_id]
        );
      }

      // 更新报名记录
      await connection.query(
        'UPDATE enrollments SET class_id = ?, status = ? WHERE id = ?',
        [classId, 'in_progress', enrollmentId]
      );

      // 增加新班级人数
      await connection.query(
        'UPDATE classes SET current_students = current_students + 1 WHERE id = ?',
        [classId]
      );

      await connection.commit();

      res.json({
        success: true,
        message: '班级分配成功'
      });
    } catch (error) {
      await connection.rollback();
      console.error('分配班级错误:', error);
      res.status(500).json({
        success: false,
        message: '分配班级失败'
      });
    } finally {
      connection.release();
    }
  }

  // 取消报名/退款
  async cancelEnrollment(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const { enrollmentId } = req.params;
      const { reason } = req.body;
      const userId = req.user.userId;
      const tenantId = req.user.tenantId;

      const [enrollments] = await connection.query(
        'SELECT * FROM enrollments WHERE id = ? AND student_id = ? AND tenant_id = ?',
        [enrollmentId, userId, tenantId]
      );

      if (enrollments.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: '报名记录不存在'
        });
      }

      const enrollment = enrollments[0];

      if (enrollment.status === 'cancelled' || enrollment.status === 'refunded') {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: '报名已取消'
        });
      }

      // 更新报名状态
      const newStatus = enrollment.payment_status === 'paid' ? 'refunded' : 'cancelled';
      await connection.query(
        'UPDATE enrollments SET status = ?, remarks = ? WHERE id = ?',
        [newStatus, reason, enrollmentId]
      );

      // 如果已分配班级，减少班级人数
      if (enrollment.class_id) {
        await connection.query(
          'UPDATE classes SET current_students = current_students - 1 WHERE id = ?',
          [enrollment.class_id]
        );
      }

      // 减少课程报名人数
      await connection.query(
        'UPDATE courses SET enrollment_count = enrollment_count - 1 WHERE id = ?',
        [enrollment.course_id]
      );

      // TODO: 如果需要退款，调用支付接口进行退款

      await connection.commit();

      res.json({
        success: true,
        message: newStatus === 'refunded' ? '退款申请已提交' : '取消报名成功'
      });
    } catch (error) {
      await connection.rollback();
      console.error('取消报名错误:', error);
      res.status(500).json({
        success: false,
        message: '操作失败'
      });
    } finally {
      connection.release();
    }
  }
}

module.exports = new EnrollmentController();
