const express = require('express');
const router = express.Router();

// 导入中间件
const { authenticateToken, authorizeRoles, checkTenantSubscription } = require('../middleware/auth');

// 导入控制器
const subscriptionController = require('../controllers/subscriptionController');
const paymentController = require('../controllers/paymentController');
const courseController = require('../controllers/courseController');
const classController = require('../controllers/classController');
const enrollmentController = require('../controllers/enrollmentController');
const authController = require('../controllers/authController');
const coachController = require('../controllers/coachController');
const userController = require('../controllers/userController');

// ==================== 认证相关路由 ====================
router.post('/auth/login', authController.login);
router.post('/auth/wechat-login', authController.wechatLogin);
router.post('/auth/register', authController.register);
router.post('/auth/refresh-token', authController.refreshToken);

// ==================== 租户订阅管理路由（平台管理员） ====================
router.post('/platform/tenants', authenticateToken, authorizeRoles('platform_admin'), subscriptionController.createTenant);
router.get('/platform/tenants', authenticateToken, authorizeRoles('platform_admin'), subscriptionController.getAllTenants);
router.get('/platform/tenants/:tenantId', authenticateToken, authorizeRoles('platform_admin'), subscriptionController.getTenantSubscription);
router.post('/platform/tenants/suspend', authenticateToken, authorizeRoles('platform_admin'), subscriptionController.suspendTenant);
router.post('/platform/tenants/activate', authenticateToken, authorizeRoles('platform_admin'), subscriptionController.activateTenant);

// ==================== 商家订阅信息路由 ====================
router.get('/subscription/info', authenticateToken, authorizeRoles('tenant_admin'), subscriptionController.getTenantSubscription);
router.post('/subscription/pay', authenticateToken, authorizeRoles('tenant_admin'), subscriptionController.payBill);

// ==================== 支付路由 ====================
router.post('/payment/create', authenticateToken, checkTenantSubscription, paymentController.createPaymentOrder);
router.get('/payment/orders/:orderNo', authenticateToken, paymentController.queryOrderStatus);
router.post('/payment/wechat/notify', paymentController.wechatPayNotify);
router.post('/payment/alipay/notify', paymentController.alipayNotify);

// ==================== 课程管理路由（商家） ====================
router.post('/courses', authenticateToken, authorizeRoles('tenant_admin', 'coach'), checkTenantSubscription, courseController.createCourse);
router.get('/courses', authenticateToken, checkTenantSubscription, courseController.getCourses);
router.get('/courses/:courseId', authenticateToken, checkTenantSubscription, courseController.getCourseDetail);
router.put('/courses/:courseId', authenticateToken, authorizeRoles('tenant_admin', 'coach'), checkTenantSubscription, courseController.updateCourse);
router.post('/courses/:courseId/publish', authenticateToken, authorizeRoles('tenant_admin'), checkTenantSubscription, courseController.publishCourse);
router.delete('/courses/:courseId', authenticateToken, authorizeRoles('tenant_admin'), checkTenantSubscription, courseController.deleteCourse);

// ==================== 课程列表路由（学员） ====================
router.get('/student/courses', authenticateToken, authorizeRoles('student'), checkTenantSubscription, courseController.getCoursesForStudent);

// ==================== 班级管理路由 ====================
router.post('/classes', authenticateToken, authorizeRoles('tenant_admin', 'coach'), checkTenantSubscription, classController.createClass);
router.get('/classes', authenticateToken, checkTenantSubscription, classController.getClasses);
router.get('/classes/:classId', authenticateToken, checkTenantSubscription, classController.getClassDetail);

// ==================== 课程表管理路由 ====================
router.post('/schedules', authenticateToken, authorizeRoles('tenant_admin', 'coach'), checkTenantSubscription, classController.addSchedule);
router.get('/schedules', authenticateToken, checkTenantSubscription, classController.getSchedules);
router.post('/schedules/:scheduleId/start', authenticateToken, authorizeRoles('coach'), checkTenantSubscription, classController.startLesson);
router.post('/schedules/:scheduleId/end', authenticateToken, authorizeRoles('coach'), checkTenantSubscription, classController.endLesson);

// ==================== 考勤管理路由 ====================
router.post('/attendances/checkin', authenticateToken, authorizeRoles('student', 'coach'), checkTenantSubscription, classController.checkIn);
router.get('/attendances', authenticateToken, checkTenantSubscription, classController.getAttendances);

// ==================== 报名管理路由 ====================
// 学员端
router.post('/enrollments', authenticateToken, authorizeRoles('student'), checkTenantSubscription, enrollmentController.createEnrollment);
router.get('/enrollments/my', authenticateToken, authorizeRoles('student'), checkTenantSubscription, enrollmentController.getMyEnrollments);
router.get('/enrollments/:enrollmentId', authenticateToken, checkTenantSubscription, enrollmentController.getEnrollmentDetail);
router.post('/enrollments/:enrollmentId/cancel', authenticateToken, authorizeRoles('student'), checkTenantSubscription, enrollmentController.cancelEnrollment);

// 商家端
router.get('/manage/enrollments', authenticateToken, authorizeRoles('tenant_admin', 'coach'), checkTenantSubscription, enrollmentController.getEnrollments);
router.post('/manage/enrollments/:enrollmentId/assign-class', authenticateToken, authorizeRoles('tenant_admin'), checkTenantSubscription, enrollmentController.assignClass);

// ==================== 教练管理路由 ====================
router.post('/coaches', authenticateToken, authorizeRoles('tenant_admin'), checkTenantSubscription, coachController.createCoach);
router.get('/coaches', authenticateToken, checkTenantSubscription, coachController.getCoaches);
router.get('/coaches/:coachId', authenticateToken, checkTenantSubscription, coachController.getCoachDetail);
router.put('/coaches/:coachId', authenticateToken, authorizeRoles('tenant_admin', 'coach'), checkTenantSubscription, coachController.updateCoach);

// ==================== 用户管理路由 ====================
router.get('/users/profile', authenticateToken, userController.getProfile);
router.put('/users/profile', authenticateToken, userController.updateProfile);
router.get('/users', authenticateToken, authorizeRoles('tenant_admin'), checkTenantSubscription, userController.getUsers);

// ==================== 健康检查 ====================
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: '服务运行正常',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
