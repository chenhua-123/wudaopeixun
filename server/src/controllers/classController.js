const db = require('../config/database');
const moment = require('moment');

class ClassController {
  // 创建班级
  async createClass(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const tenantId = req.user.tenantId;
      const {
        courseId, className, classCode, coachId, assistantCoachId,
        startDate, endDate, scheduleType, scheduleRules, maxStudents, classroom
      } = req.body;

      // 创建班级
      const [result] = await connection.query(
        `INSERT INTO classes (
          tenant_id, course_id, class_name, class_code, coach_id, assistant_coach_id,
          start_date, end_date, schedule_type, schedule_rules, max_students, classroom, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tenantId, courseId, className, classCode, coachId, assistantCoachId,
          startDate, endDate, scheduleType, JSON.stringify(scheduleRules),
          maxStudents, classroom, 'enrolling'
        ]
      );

      const classId = result.insertId;

      // 如果是固定排课，自动生成课程表
      if (scheduleType === 'fixed' && scheduleRules) {
        await this.generateSchedules(connection, tenantId, classId, coachId, startDate, endDate, scheduleRules);
      }

      await connection.commit();

      res.status(201).json({
        success: true,
        message: '班级创建成功',
        data: { classId }
      });
    } catch (error) {
      await connection.rollback();
      console.error('创建班级错误:', error);
      res.status(500).json({
        success: false,
        message: '创建班级失败',
        error: error.message
      });
    } finally {
      connection.release();
    }
  }

  // 自动生成课程表
  async generateSchedules(connection, tenantId, classId, coachId, startDate, endDate, scheduleRules) {
    try {
      // scheduleRules 格式: [{weekday: 1, startTime: '10:00', endTime: '12:00', classroom: '101'}]
      const rules = typeof scheduleRules === 'string' ? JSON.parse(scheduleRules) : scheduleRules;
      const start = moment(startDate);
      const end = moment(endDate);

      let lessonNo = 1;
      let currentDate = start.clone();

      while (currentDate.isSameOrBefore(end)) {
        const weekday = currentDate.day();

        // 检查是否有当天的排课规则
        const dayRules = rules.filter(rule => rule.weekday === weekday);

        for (const rule of dayRules) {
          await connection.query(
            `INSERT INTO schedules (
              tenant_id, class_id, coach_id, lesson_no, scheduled_date,
              start_time, end_time, classroom, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              tenantId, classId, coachId, lessonNo,
              currentDate.format('YYYY-MM-DD'),
              rule.startTime, rule.endTime, rule.classroom || '', 'scheduled'
            ]
          );
          lessonNo++;
        }

        currentDate.add(1, 'day');
      }
    } catch (error) {
      console.error('生成课程表错误:', error);
      throw error;
    }
  }

  // 获取班级列表
  async getClasses(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const { page = 1, limit = 10, status, courseId } = req.query;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE c.tenant_id = ?';
      const params = [tenantId];

      if (status) {
        whereClause += ' AND c.status = ?';
        params.push(status);
      }

      if (courseId) {
        whereClause += ' AND c.course_id = ?';
        params.push(courseId);
      }

      const [classes] = await db.query(
        `SELECT c.*, co.course_name,
                coach_user.real_name as coach_name,
                assistant_user.real_name as assistant_coach_name
         FROM classes c
         LEFT JOIN courses co ON c.course_id = co.id
         LEFT JOIN coaches coach ON c.coach_id = coach.id
         LEFT JOIN users coach_user ON coach.user_id = coach_user.id
         LEFT JOIN coaches assistant ON c.assistant_coach_id = assistant.id
         LEFT JOIN users assistant_user ON assistant.user_id = assistant_user.id
         ${whereClause}
         ORDER BY c.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), offset]
      );

      const [total] = await db.query(
        `SELECT COUNT(*) as count FROM classes c ${whereClause}`,
        params
      );

      res.json({
        success: true,
        data: {
          classes,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: total[0].count
          }
        }
      });
    } catch (error) {
      console.error('获取班级列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取班级列表失败'
      });
    }
  }

  // 获取班级详情
  async getClassDetail(req, res) {
    try {
      const { classId } = req.params;
      const tenantId = req.user.tenantId;

      const [classes] = await db.query(
        `SELECT c.*, co.course_name, co.dance_type, co.level,
                coach_user.real_name as coach_name, coach_user.phone as coach_phone,
                assistant_user.real_name as assistant_coach_name
         FROM classes c
         LEFT JOIN courses co ON c.course_id = co.id
         LEFT JOIN coaches coach ON c.coach_id = coach.id
         LEFT JOIN users coach_user ON coach.user_id = coach_user.id
         LEFT JOIN coaches assistant ON c.assistant_coach_id = assistant.id
         LEFT JOIN users assistant_user ON assistant.user_id = assistant_user.id
         WHERE c.id = ? AND c.tenant_id = ?`,
        [classId, tenantId]
      );

      if (classes.length === 0) {
        return res.status(404).json({
          success: false,
          message: '班级不存在'
        });
      }

      // 获取学员列表
      const [students] = await db.query(
        `SELECT e.id as enrollment_id, e.enrollment_no, e.enrollment_date, e.payment_status,
                u.real_name, u.phone, u.avatar
         FROM enrollments e
         LEFT JOIN users u ON e.student_id = u.id
         WHERE e.class_id = ? AND e.status IN ('confirmed', 'in_progress')
         ORDER BY e.enrollment_date DESC`,
        [classId]
      );

      // 获取课程表
      const [schedules] = await db.query(
        `SELECT * FROM schedules
         WHERE class_id = ?
         ORDER BY scheduled_date ASC, start_time ASC`,
        [classId]
      );

      res.json({
        success: true,
        data: {
          class: classes[0],
          students,
          schedules
        }
      });
    } catch (error) {
      console.error('获取班级详情错误:', error);
      res.status(500).json({
        success: false,
        message: '获取班级详情失败'
      });
    }
  }

  // 添加单次课程（灵活排课）
  async addSchedule(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const {
        classId, coachId, lessonNo, lessonTitle, lessonContent,
        scheduledDate, startTime, endTime, classroom
      } = req.body;

      const [result] = await db.query(
        `INSERT INTO schedules (
          tenant_id, class_id, coach_id, lesson_no, lesson_title, lesson_content,
          scheduled_date, start_time, end_time, classroom, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tenantId, classId, coachId, lessonNo, lessonTitle, lessonContent,
          scheduledDate, startTime, endTime, classroom, 'scheduled'
        ]
      );

      res.status(201).json({
        success: true,
        message: '课程添加成功',
        data: { scheduleId: result.insertId }
      });
    } catch (error) {
      console.error('添加课程错误:', error);
      res.status(500).json({
        success: false,
        message: '添加课程失败'
      });
    }
  }

  // 获取课程表
  async getSchedules(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const { classId, startDate, endDate, coachId } = req.query;

      let whereClause = 'WHERE s.tenant_id = ?';
      const params = [tenantId];

      if (classId) {
        whereClause += ' AND s.class_id = ?';
        params.push(classId);
      }

      if (coachId) {
        whereClause += ' AND s.coach_id = ?';
        params.push(coachId);
      }

      if (startDate && endDate) {
        whereClause += ' AND s.scheduled_date BETWEEN ? AND ?';
        params.push(startDate, endDate);
      }

      const [schedules] = await db.query(
        `SELECT s.*, cl.class_name, co.course_name,
                u.real_name as coach_name
         FROM schedules s
         LEFT JOIN classes cl ON s.class_id = cl.id
         LEFT JOIN courses co ON cl.course_id = co.id
         LEFT JOIN coaches coach ON s.coach_id = coach.id
         LEFT JOIN users u ON coach.user_id = u.id
         ${whereClause}
         ORDER BY s.scheduled_date ASC, s.start_time ASC`,
        params
      );

      res.json({
        success: true,
        data: schedules
      });
    } catch (error) {
      console.error('获取课程表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取课程表失败'
      });
    }
  }

  // 开始上课
  async startLesson(req, res) {
    try {
      const { scheduleId } = req.params;
      const tenantId = req.user.tenantId;

      await db.query(
        `UPDATE schedules SET
         status = 'in_progress',
         actual_start_time = NOW()
         WHERE id = ? AND tenant_id = ?`,
        [scheduleId, tenantId]
      );

      res.json({
        success: true,
        message: '上课已开始'
      });
    } catch (error) {
      console.error('开始上课错误:', error);
      res.status(500).json({
        success: false,
        message: '操作失败'
      });
    }
  }

  // 结束上课
  async endLesson(req, res) {
    try {
      const { scheduleId } = req.params;
      const tenantId = req.user.tenantId;

      await db.query(
        `UPDATE schedules SET
         status = 'completed',
         actual_end_time = NOW()
         WHERE id = ? AND tenant_id = ?`,
        [scheduleId, tenantId]
      );

      res.json({
        success: true,
        message: '上课已结束'
      });
    } catch (error) {
      console.error('结束上课错误:', error);
      res.status(500).json({
        success: false,
        message: '操作失败'
      });
    }
  }

  // 学员签到
  async checkIn(req, res) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const { scheduleId, studentId, enrollmentId } = req.body;
      const tenantId = req.user.tenantId;

      // 检查是否已签到
      const [existing] = await connection.query(
        'SELECT id FROM attendances WHERE schedule_id = ? AND student_id = ?',
        [scheduleId, studentId]
      );

      if (existing.length > 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: '已签到，请勿重复签到'
        });
      }

      // 添加签到记录
      await connection.query(
        `INSERT INTO attendances (tenant_id, schedule_id, student_id, enrollment_id, check_in_time, status)
         VALUES (?, ?, ?, ?, NOW(), 'present')`,
        [tenantId, scheduleId, studentId, enrollmentId]
      );

      // 更新课程出勤人数
      await connection.query(
        'UPDATE schedules SET attendance_count = attendance_count + 1 WHERE id = ?',
        [scheduleId]
      );

      await connection.commit();

      res.json({
        success: true,
        message: '签到成功'
      });
    } catch (error) {
      await connection.rollback();
      console.error('签到错误:', error);
      res.status(500).json({
        success: false,
        message: '签到失败'
      });
    } finally {
      connection.release();
    }
  }

  // 获取考勤记录
  async getAttendances(req, res) {
    try {
      const { scheduleId, studentId } = req.query;
      const tenantId = req.user.tenantId;

      let whereClause = 'WHERE a.tenant_id = ?';
      const params = [tenantId];

      if (scheduleId) {
        whereClause += ' AND a.schedule_id = ?';
        params.push(scheduleId);
      }

      if (studentId) {
        whereClause += ' AND a.student_id = ?';
        params.push(studentId);
      }

      const [attendances] = await db.query(
        `SELECT a.*, u.real_name as student_name,
                s.scheduled_date, s.start_time, s.end_time,
                cl.class_name, co.course_name
         FROM attendances a
         LEFT JOIN users u ON a.student_id = u.id
         LEFT JOIN schedules s ON a.schedule_id = s.id
         LEFT JOIN classes cl ON s.class_id = cl.id
         LEFT JOIN courses co ON cl.course_id = co.id
         ${whereClause}
         ORDER BY s.scheduled_date DESC`,
        params
      );

      res.json({
        success: true,
        data: attendances
      });
    } catch (error) {
      console.error('获取考勤记录错误:', error);
      res.status(500).json({
        success: false,
        message: '获取考勤记录失败'
      });
    }
  }
}

module.exports = new ClassController();
