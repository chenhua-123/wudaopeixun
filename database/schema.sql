-- 舞蹈培训班SaaS多租户数据库设计
-- 支持多商家，按月订阅模式

-- 1. 租户（商家）表
CREATE TABLE `tenants` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_code` VARCHAR(50) UNIQUE NOT NULL COMMENT '租户唯一标识',
  `company_name` VARCHAR(200) NOT NULL COMMENT '机构名称',
  `contact_person` VARCHAR(100) NOT NULL COMMENT '联系人',
  `contact_phone` VARCHAR(20) NOT NULL COMMENT '联系电话',
  `email` VARCHAR(100) COMMENT '邮箱',
  `logo_url` VARCHAR(500) COMMENT 'Logo URL',
  `address` VARCHAR(500) COMMENT '机构地址',
  `subscription_plan` ENUM('basic', 'standard', 'premium') DEFAULT 'basic' COMMENT '订阅套餐',
  `subscription_status` ENUM('active', 'suspended', 'expired', 'cancelled') DEFAULT 'active' COMMENT '订阅状态',
  `subscription_start_date` DATETIME COMMENT '订阅开始日期',
  `subscription_end_date` DATETIME COMMENT '订阅结束日期',
  `monthly_fee` DECIMAL(10, 2) DEFAULT 299.00 COMMENT '月费',
  `max_students` INT DEFAULT 100 COMMENT '最大学员数',
  `max_coaches` INT DEFAULT 5 COMMENT '最大教练数',
  `balance` DECIMAL(10, 2) DEFAULT 0.00 COMMENT '账户余额',
  `arrears` DECIMAL(10, 2) DEFAULT 0.00 COMMENT '欠费金额',
  `settings` JSON COMMENT '商家配置',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` TIMESTAMP NULL COMMENT '软删除',
  INDEX idx_tenant_code (`tenant_code`),
  INDEX idx_subscription_status (`subscription_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='租户表';

-- 2. 租户订阅账单表
CREATE TABLE `tenant_bills` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `bill_no` VARCHAR(50) UNIQUE NOT NULL COMMENT '账单编号',
  `bill_type` ENUM('monthly_fee', 'renewal', 'upgrade', 'penalty') COMMENT '账单类型',
  `amount` DECIMAL(10, 2) NOT NULL COMMENT '金额',
  `billing_period_start` DATE COMMENT '账期开始',
  `billing_period_end` DATE COMMENT '账期结束',
  `due_date` DATETIME COMMENT '到期日期',
  `payment_status` ENUM('unpaid', 'paid', 'overdue', 'cancelled') DEFAULT 'unpaid',
  `payment_time` DATETIME COMMENT '支付时间',
  `payment_method` VARCHAR(50) COMMENT '支付方式',
  `transaction_id` VARCHAR(100) COMMENT '交易号',
  `notes` TEXT COMMENT '备注',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_bill_no (`bill_no`),
  INDEX idx_payment_status (`payment_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='租户账单表';

-- 3. 用户表（多角色：平台管理员、商家管理员、教练、学员）
CREATE TABLE `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT COMMENT '所属租户ID（平台管理员为NULL）',
  `openid` VARCHAR(100) UNIQUE COMMENT '微信openid',
  `unionid` VARCHAR(100) COMMENT '微信unionid',
  `username` VARCHAR(100) COMMENT '用户名',
  `password` VARCHAR(255) COMMENT '密码（商家管理员登录）',
  `real_name` VARCHAR(100) COMMENT '真实姓名',
  `phone` VARCHAR(20) COMMENT '手机号',
  `avatar` VARCHAR(500) COMMENT '头像',
  `gender` ENUM('male', 'female', 'unknown') DEFAULT 'unknown',
  `birth_date` DATE COMMENT '生日',
  `role` ENUM('platform_admin', 'tenant_admin', 'coach', 'student') NOT NULL COMMENT '角色',
  `status` ENUM('active', 'inactive', 'banned') DEFAULT 'active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` TIMESTAMP NULL,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_openid (`openid`),
  INDEX idx_phone (`phone`),
  INDEX idx_role (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- 4. 教练信息表
CREATE TABLE `coaches` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `user_id` INT NOT NULL COMMENT '关联用户ID',
  `coach_no` VARCHAR(50) COMMENT '教练编号',
  `specialties` JSON COMMENT '擅长舞种',
  `experience_years` INT COMMENT '从业年限',
  `certifications` JSON COMMENT '资质证书',
  `introduction` TEXT COMMENT '个人简介',
  `hourly_rate` DECIMAL(10, 2) COMMENT '课时费',
  `status` ENUM('active', 'inactive', 'leave') DEFAULT 'active',
  `rating` DECIMAL(3, 2) DEFAULT 5.00 COMMENT '评分',
  `total_courses` INT DEFAULT 0 COMMENT '总课程数',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_user_id (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='教练表';

-- 5. 舞蹈课程表
CREATE TABLE `courses` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `course_name` VARCHAR(200) NOT NULL COMMENT '课程名称',
  `course_code` VARCHAR(50) COMMENT '课程编号',
  `dance_type` VARCHAR(50) COMMENT '舞蹈类型',
  `level` ENUM('beginner', 'intermediate', 'advanced', 'professional') COMMENT '难度等级',
  `description` TEXT COMMENT '课程描述',
  `cover_image` VARCHAR(500) COMMENT '封面图',
  `video_url` VARCHAR(500) COMMENT '视频介绍',
  `duration_per_class` INT COMMENT '单次课时长（分钟）',
  `total_classes` INT COMMENT '总课时数',
  `price` DECIMAL(10, 2) NOT NULL COMMENT '课程价格',
  `max_students` INT DEFAULT 20 COMMENT '最大学员数',
  `min_students` INT DEFAULT 5 COMMENT '最小开班人数',
  `age_range_min` INT COMMENT '适合年龄最小',
  `age_range_max` INT COMMENT '适合年龄最大',
  `syllabus` JSON COMMENT '教学大纲',
  `status` ENUM('draft', 'published', 'suspended', 'archived') DEFAULT 'draft',
  `enrollment_count` INT DEFAULT 0 COMMENT '报名人数',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_dance_type (`dance_type`),
  INDEX idx_status (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='课程表';

-- 6. 班级表
CREATE TABLE `classes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `course_id` INT NOT NULL,
  `class_name` VARCHAR(200) NOT NULL COMMENT '班级名称',
  `class_code` VARCHAR(50) COMMENT '班级编号',
  `coach_id` INT COMMENT '主教练ID',
  `assistant_coach_id` INT COMMENT '助教ID',
  `start_date` DATE COMMENT '开班日期',
  `end_date` DATE COMMENT '结班日期',
  `schedule_type` ENUM('fixed', 'flexible') DEFAULT 'fixed' COMMENT '排课类型',
  `schedule_rules` JSON COMMENT '排课规则',
  `max_students` INT DEFAULT 20,
  `current_students` INT DEFAULT 0,
  `classroom` VARCHAR(100) COMMENT '教室',
  `status` ENUM('enrolling', 'in_progress', 'completed', 'cancelled') DEFAULT 'enrolling',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`),
  FOREIGN KEY (`coach_id`) REFERENCES `coaches`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_course_id (`course_id`),
  INDEX idx_status (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='班级表';

-- 7. 课程表（课时安排）
CREATE TABLE `schedules` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `class_id` INT NOT NULL,
  `coach_id` INT NOT NULL,
  `lesson_no` INT COMMENT '课时序号',
  `lesson_title` VARCHAR(200) COMMENT '课程标题',
  `lesson_content` TEXT COMMENT '课程内容',
  `scheduled_date` DATE NOT NULL COMMENT '上课日期',
  `start_time` TIME NOT NULL COMMENT '开始时间',
  `end_time` TIME NOT NULL COMMENT '结束时间',
  `classroom` VARCHAR(100) COMMENT '教室',
  `status` ENUM('scheduled', 'in_progress', 'completed', 'cancelled') DEFAULT 'scheduled',
  `actual_start_time` DATETIME COMMENT '实际开始时间',
  `actual_end_time` DATETIME COMMENT '实际结束时间',
  `attendance_count` INT DEFAULT 0 COMMENT '出勤人数',
  `notes` TEXT COMMENT '备注',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`),
  FOREIGN KEY (`coach_id`) REFERENCES `coaches`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_class_id (`class_id`),
  INDEX idx_scheduled_date (`scheduled_date`),
  INDEX idx_status (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='课程表';

-- 8. 学员报名表
CREATE TABLE `enrollments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `student_id` INT NOT NULL COMMENT '学员ID',
  `course_id` INT NOT NULL,
  `class_id` INT COMMENT '班级ID',
  `enrollment_no` VARCHAR(50) UNIQUE COMMENT '报名编号',
  `enrollment_date` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '报名时间',
  `payment_status` ENUM('unpaid', 'partial', 'paid', 'refunded') DEFAULT 'unpaid',
  `total_amount` DECIMAL(10, 2) NOT NULL COMMENT '总金额',
  `paid_amount` DECIMAL(10, 2) DEFAULT 0.00 COMMENT '已付金额',
  `discount_amount` DECIMAL(10, 2) DEFAULT 0.00 COMMENT '优惠金额',
  `payment_method` VARCHAR(50) COMMENT '支付方式',
  `status` ENUM('pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'refunded') DEFAULT 'pending',
  `remarks` TEXT COMMENT '备注',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  FOREIGN KEY (`student_id`) REFERENCES `users`(`id`),
  FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`),
  FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_student_id (`student_id`),
  INDEX idx_enrollment_no (`enrollment_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='报名表';

-- 9. 支付订单表（学员付费）
CREATE TABLE `payment_orders` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `order_no` VARCHAR(50) UNIQUE NOT NULL COMMENT '订单号',
  `user_id` INT NOT NULL COMMENT '付款用户',
  `order_type` ENUM('enrollment', 'renewal', 'other') COMMENT '订单类型',
  `related_id` INT COMMENT '关联ID（报名ID等）',
  `amount` DECIMAL(10, 2) NOT NULL COMMENT '金额',
  `payment_method` ENUM('wechat', 'alipay', 'bank_card', 'cash') COMMENT '支付方式',
  `payment_status` ENUM('pending', 'paying', 'success', 'failed', 'refunded') DEFAULT 'pending',
  `transaction_id` VARCHAR(100) COMMENT '第三方交易号',
  `prepay_id` VARCHAR(100) COMMENT '预支付ID',
  `pay_time` DATETIME COMMENT '支付时间',
  `notify_time` DATETIME COMMENT '回调时间',
  `refund_amount` DECIMAL(10, 2) DEFAULT 0.00 COMMENT '退款金额',
  `refund_time` DATETIME COMMENT '退款时间',
  `callback_data` JSON COMMENT '回调数据',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_order_no (`order_no`),
  INDEX idx_user_id (`user_id`),
  INDEX idx_payment_status (`payment_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='支付订单表';

-- 10. 考勤表
CREATE TABLE `attendances` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `schedule_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `enrollment_id` INT NOT NULL,
  `check_in_time` DATETIME COMMENT '签到时间',
  `check_out_time` DATETIME COMMENT '签退时间',
  `status` ENUM('present', 'absent', 'late', 'leave') COMMENT '考勤状态',
  `notes` TEXT COMMENT '备注',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  FOREIGN KEY (`schedule_id`) REFERENCES `schedules`(`id`),
  FOREIGN KEY (`student_id`) REFERENCES `users`(`id`),
  FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_schedule_id (`schedule_id`),
  INDEX idx_student_id (`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='考勤表';

-- 11. 评价表
CREATE TABLE `reviews` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `course_id` INT COMMENT '课程ID',
  `coach_id` INT COMMENT '教练ID',
  `enrollment_id` INT COMMENT '报名ID',
  `rating` INT NOT NULL COMMENT '评分1-5',
  `content` TEXT COMMENT '评价内容',
  `images` JSON COMMENT '图片',
  `is_anonymous` TINYINT(1) DEFAULT 0 COMMENT '是否匿名',
  `reply` TEXT COMMENT '回复',
  `reply_time` DATETIME COMMENT '回复时间',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`),
  FOREIGN KEY (`student_id`) REFERENCES `users`(`id`),
  FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`),
  FOREIGN KEY (`coach_id`) REFERENCES `coaches`(`id`),
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_course_id (`course_id`),
  INDEX idx_coach_id (`coach_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='评价表';

-- 12. 平台配置表
CREATE TABLE `platform_settings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `setting_key` VARCHAR(100) UNIQUE NOT NULL,
  `setting_value` TEXT,
  `setting_type` VARCHAR(50) COMMENT '配置类型',
  `description` VARCHAR(500) COMMENT '说明',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='平台配置表';

-- 13. 操作日志表
CREATE TABLE `operation_logs` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` INT COMMENT '租户ID',
  `user_id` INT COMMENT '操作用户',
  `action` VARCHAR(100) COMMENT '操作类型',
  `module` VARCHAR(50) COMMENT '模块',
  `description` TEXT COMMENT '描述',
  `ip_address` VARCHAR(50) COMMENT 'IP地址',
  `user_agent` VARCHAR(500) COMMENT '用户代理',
  `request_data` JSON COMMENT '请求数据',
  `response_data` JSON COMMENT '响应数据',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tenant_id (`tenant_id`),
  INDEX idx_user_id (`user_id`),
  INDEX idx_created_at (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='操作日志表';

-- 插入默认平台管理员
INSERT INTO `users` (`username`, `password`, `real_name`, `role`, `status`)
VALUES ('admin', '$2b$10$YourHashedPasswordHere', '平台管理员', 'platform_admin', 'active');

-- 插入默认订阅套餐配置
INSERT INTO `platform_settings` (`setting_key`, `setting_value`, `setting_type`, `description`) VALUES
('subscription_basic_fee', '299', 'decimal', '基础版月费'),
('subscription_standard_fee', '599', 'decimal', '标准版月费'),
('subscription_premium_fee', '999', 'decimal', '高级版月费'),
('subscription_basic_max_students', '100', 'integer', '基础版最大学员数'),
('subscription_standard_max_students', '300', 'integer', '标准版最大学员数'),
('subscription_premium_max_students', '1000', 'integer', '高级版最大学员数');
