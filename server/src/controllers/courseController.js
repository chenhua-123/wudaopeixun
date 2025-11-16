const db = require('../config/database');

class CourseController {
  // 创建课程
  async createCourse(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const {
        courseName, courseCode, danceType, level, description,
        coverImage, videoUrl, durationPerClass, totalClasses,
        price, maxStudents, minStudents, ageRangeMin, ageRangeMax, syllabus
      } = req.body;

      const [result] = await db.query(
        `INSERT INTO courses (
          tenant_id, course_name, course_code, dance_type, level, description,
          cover_image, video_url, duration_per_class, total_classes,
          price, max_students, min_students, age_range_min, age_range_max, syllabus, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tenantId, courseName, courseCode, danceType, level, description,
          coverImage, videoUrl, durationPerClass, totalClasses,
          price, maxStudents, minStudents, ageRangeMin, ageRangeMax,
          JSON.stringify(syllabus), 'draft'
        ]
      );

      res.status(201).json({
        success: true,
        message: '课程创建成功',
        data: { courseId: result.insertId }
      });
    } catch (error) {
      console.error('创建课程错误:', error);
      res.status(500).json({
        success: false,
        message: '创建课程失败',
        error: error.message
      });
    }
  }

  // 获取课程列表
  async getCourses(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const { page = 1, limit = 10, status, danceType, level, search } = req.query;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE tenant_id = ?';
      const params = [tenantId];

      if (status) {
        whereClause += ' AND status = ?';
        params.push(status);
      }

      if (danceType) {
        whereClause += ' AND dance_type = ?';
        params.push(danceType);
      }

      if (level) {
        whereClause += ' AND level = ?';
        params.push(level);
      }

      if (search) {
        whereClause += ' AND (course_name LIKE ? OR course_code LIKE ?)';
        const searchPattern = `%${search}%`;
        params.push(searchPattern, searchPattern);
      }

      const [courses] = await db.query(
        `SELECT * FROM courses ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), offset]
      );

      const [total] = await db.query(
        `SELECT COUNT(*) as count FROM courses ${whereClause}`,
        params
      );

      res.json({
        success: true,
        data: {
          courses,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: total[0].count
          }
        }
      });
    } catch (error) {
      console.error('获取课程列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取课程列表失败'
      });
    }
  }

  // 获取课程详情
  async getCourseDetail(req, res) {
    try {
      const { courseId } = req.params;
      const tenantId = req.user.tenantId;

      const [courses] = await db.query(
        'SELECT * FROM courses WHERE id = ? AND tenant_id = ?',
        [courseId, tenantId]
      );

      if (courses.length === 0) {
        return res.status(404).json({
          success: false,
          message: '课程不存在'
        });
      }

      // 获取课程的班级列表
      const [classes] = await db.query(
        `SELECT c.*, co.real_name as coach_name
         FROM classes c
         LEFT JOIN coaches coach ON c.coach_id = coach.id
         LEFT JOIN users co ON coach.user_id = co.id
         WHERE c.course_id = ? AND c.tenant_id = ?`,
        [courseId, tenantId]
      );

      res.json({
        success: true,
        data: {
          course: courses[0],
          classes
        }
      });
    } catch (error) {
      console.error('获取课程详情错误:', error);
      res.status(500).json({
        success: false,
        message: '获取课程详情失败'
      });
    }
  }

  // 更新课程
  async updateCourse(req, res) {
    try {
      const { courseId } = req.params;
      const tenantId = req.user.tenantId;
      const updateData = req.body;

      // 构建更新语句
      const fields = Object.keys(updateData);
      const setClause = fields.map(field => `${this.camelToSnake(field)} = ?`).join(', ');
      const values = fields.map(field =>
        field === 'syllabus' ? JSON.stringify(updateData[field]) : updateData[field]
      );

      await db.query(
        `UPDATE courses SET ${setClause} WHERE id = ? AND tenant_id = ?`,
        [...values, courseId, tenantId]
      );

      res.json({
        success: true,
        message: '课程更新成功'
      });
    } catch (error) {
      console.error('更新课程错误:', error);
      res.status(500).json({
        success: false,
        message: '更新课程失败'
      });
    }
  }

  // 发布课程
  async publishCourse(req, res) {
    try {
      const { courseId } = req.params;
      const tenantId = req.user.tenantId;

      await db.query(
        'UPDATE courses SET status = ? WHERE id = ? AND tenant_id = ?',
        ['published', courseId, tenantId]
      );

      res.json({
        success: true,
        message: '课程已发布'
      });
    } catch (error) {
      console.error('发布课程错误:', error);
      res.status(500).json({
        success: false,
        message: '发布课程失败'
      });
    }
  }

  // 删除课程（软删除）
  async deleteCourse(req, res) {
    try {
      const { courseId } = req.params;
      const tenantId = req.user.tenantId;

      // 检查是否有进行中的班级
      const [classes] = await db.query(
        'SELECT COUNT(*) as count FROM classes WHERE course_id = ? AND status IN (?, ?)',
        [courseId, 'enrolling', 'in_progress']
      );

      if (classes[0].count > 0) {
        return res.status(400).json({
          success: false,
          message: '该课程有进行中的班级，无法删除'
        });
      }

      await db.query(
        'UPDATE courses SET status = ? WHERE id = ? AND tenant_id = ?',
        ['archived', courseId, tenantId]
      );

      res.json({
        success: true,
        message: '课程已删除'
      });
    } catch (error) {
      console.error('删除课程错误:', error);
      res.status(500).json({
        success: false,
        message: '删除课程失败'
      });
    }
  }

  // 小程序端 - 获取课程列表（学员查看）
  async getCoursesForStudent(req, res) {
    try {
      const tenantId = req.user.tenantId;
      const { danceType, level } = req.query;

      let whereClause = 'WHERE tenant_id = ? AND status = ?';
      const params = [tenantId, 'published'];

      if (danceType) {
        whereClause += ' AND dance_type = ?';
        params.push(danceType);
      }

      if (level) {
        whereClause += ' AND level = ?';
        params.push(level);
      }

      const [courses] = await db.query(
        `SELECT id, course_name, dance_type, level, description, cover_image,
                duration_per_class, total_classes, price, max_students, enrollment_count
         FROM courses ${whereClause}
         ORDER BY created_at DESC`,
        params
      );

      res.json({
        success: true,
        data: courses
      });
    } catch (error) {
      console.error('获取课程列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取课程列表失败'
      });
    }
  }

  // 工具函数 - 驼峰转下划线
  camelToSnake(str) {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }
}

module.exports = new CourseController();
