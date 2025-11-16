# 舞蹈培训班SaaS系统

一个完整的企业级舞蹈培训管理SaaS平台，支持多商家、按月订阅、微信小程序、支付集成等功能。

## 📋 目录

- [系统架构](#系统架构)
- [核心功能](#核心功能)
- [技术栈](#技术栈)
- [项目结构](#项目结构)
- [快速开始](#快速开始)
- [部署指南](#部署指南)
- [商业模式](#商业模式)
- [API文档](#api文档)
- [常见问题](#常见问题)

## 🏗 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                     平台管理后台                               │
│              (管理所有商家、订阅、账单)                          │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                      后端API服务                               │
│          (Node.js + Express + MySQL)                        │
│   - 多租户架构                                                 │
│   - 订阅管理（按月收费）                                        │
│   - 支付集成（微信、支付宝）                                     │
│   - 欠费自动停用                                               │
└─────────────────────────────────────────────────────────────┘
          │                    │                    │
          ▼                    ▼                    ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│ 商家1后台     │    │ 商家2后台     │    │ 商家N后台     │
│ (Vue.js)    │    │ (Vue.js)    │    │ (Vue.js)    │
└──────────────┘    └──────────────┘    └──────────────┘
          │                    │                    │
          ▼                    ▼                    ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│ 微信小程序1   │    │ 微信小程序2   │    │ 微信小程序N   │
│ (学员端)     │    │ (学员端)     │    │ (学员端)     │
└──────────────┘    └──────────────┘    └──────────────┘
```

## ✨ 核心功能

### 平台级功能（作为开发者）

- **多商家管理**：支持无限商家接入，每个商家数据完全隔离
- **按月订阅收费**：自动生成月度账单，支持多种套餐（基础版、标准版、高级版）
- **欠费自动停用**：逾期未缴费自动暂停商家服务
- **灵活套餐配置**：不同套餐支持不同的学员数、功能限制
- **平台管理后台**：管理所有商家、查看收入、处理账单
- **源代码保护**：商家仅使用服务，无法获取源代码

### 商家端功能

#### 课程管理
- 创建/编辑/发布课程
- 设置课程价格、课时、难度等级
- 上传课程封面、视频介绍
- 教学大纲管理

#### 班级管理
- 创建班级并分配教练
- 灵活排课（固定排课/灵活排课）
- 自动生成课程表
- 班级人数控制

#### 教练管理
- 添加教练资料
- 设置教练擅长舞种、资质证书
- 查看教练课程安排
- 教练评分统计

#### 学员管理
- 学员信息管理
- 报名记录查询
- 考勤统计
- 学习进度跟踪

#### 报名与支付
- 在线报名流程
- 微信支付/支付宝支付集成
- 自动分配班级
- 退款处理

#### 考勤管理
- 学员签到/签退
- 出勤统计
- 请假管理

#### 数据统计
- 收入统计
- 报名趋势
- 学员增长
- 课程热度

### 学员端功能（微信小程序）

- 浏览课程列表
- 查看课程详情
- 在线报名并支付
- 查看我的课程
- 课程表查询
- 上课签到
- 评价教练/课程
- 个人资料管理

## 🛠 技术栈

### 后端
- **框架**: Node.js + Express
- **数据库**: MySQL 8.0+
- **缓存**: Redis
- **身份验证**: JWT
- **支付**: 微信支付、支付宝
- **云服务**: 腾讯云COS（对象存储）
- **定时任务**: node-cron

### 前端

#### 商家管理后台
- **框架**: Vue 3
- **UI组件**: Element Plus
- **状态管理**: Vuex
- **路由**: Vue Router
- **图表**: ECharts
- **HTTP**: Axios

#### 微信小程序
- **框架**: 原生微信小程序
- **UI**: 自定义组件
- **状态管理**: 全局状态

## 📁 项目结构

```
wudaopeixun/
├── database/                # 数据库文件
│   └── schema.sql          # 数据库结构
├── server/                 # 后端服务
│   ├── src/
│   │   ├── controllers/    # 控制器
│   │   ├── middleware/     # 中间件
│   │   ├── config/         # 配置文件
│   │   ├── jobs/           # 定时任务
│   │   ├── routes/         # 路由
│   │   └── app.js          # 入口文件
│   ├── package.json
│   └── .env.example        # 环境变量示例
├── admin/                  # 商家管理后台
│   ├── src/
│   │   ├── views/          # 页面
│   │   ├── components/     # 组件
│   │   ├── router/         # 路由
│   │   ├── store/          # 状态管理
│   │   └── utils/          # 工具函数
│   └── package.json
├── platform/               # 平台管理后台（与admin类似）
│   └── ...
├── miniprogram/            # 微信小程序
│   ├── pages/              # 页面
│   ├── components/         # 组件
│   ├── utils/              # 工具函数
│   ├── app.js
│   └── app.json
├── deploy/                 # 部署脚本
│   └── tencent-cloud-deploy.sh
└── README.md
```

## 🚀 快速开始

### 1. 环境要求

- Node.js 14.0+
- MySQL 8.0+
- Redis 6.0+
- Nginx（生产环境）

### 2. 安装数据库

```bash
# 创建数据库
mysql -u root -p
CREATE DATABASE dance_training_saas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 导入数据库结构
mysql -u root -p dance_training_saas < database/schema.sql
```

### 3. 配置后端

```bash
cd server

# 安装依赖
npm install

# 复制环境配置文件
cp .env.example .env

# 编辑 .env 文件，填写数据库、微信、支付等配置
vim .env

# 启动服务（开发环境）
npm run dev

# 启动服务（生产环境）
npm start
```

### 4. 配置商家管理后台

```bash
cd admin

# 安装依赖
npm install

# 启动开发服务器
npm run serve

# 构建生产版本
npm run build
```

### 5. 配置微信小程序

```bash
# 1. 使用微信开发者工具打开 miniprogram 目录
# 2. 配置小程序AppID
# 3. 修改 utils/api.js 中的 BASE_URL 为你的API地址
# 4. 上传代码到微信后台
```

## 🌐 部署指南

### 腾讯云一键部署

我们提供了腾讯云CVM自动化部署脚本：

```bash
# 1. 登录腾讯云CVM
ssh root@your-server-ip

# 2. 上传代码到服务器
# 可以使用Git、FTP或SCP

# 3. 运行部署脚本
cd wudaopeixun/deploy
chmod +x tencent-cloud-deploy.sh
./tencent-cloud-deploy.sh

# 4. 按照提示完成配置
```

### 手动部署步骤

详细的手动部署步骤请参考 [部署文档](docs/DEPLOYMENT.md)

### SSL证书配置（推荐）

```bash
# 安装 Certbot
apt-get install certbot python3-certbot-nginx -y

# 申请证书
certbot --nginx -d api.yourdomain.com -d admin.yourdomain.com

# 自动续期
certbot renew --dry-run
```

## 💰 商业模式

### SaaS订阅模式

作为平台开发者，您可以通过以下方式盈利：

#### 1. 按月订阅收费

| 套餐 | 月费 | 最大学员数 | 最大教练数 | 功能 |
|------|------|-----------|-----------|------|
| 基础版 | ¥299 | 100人 | 5人 | 基础功能 |
| 标准版 | ¥599 | 300人 | 15人 | 标准功能 + 数据分析 |
| 高级版 | ¥999 | 1000人 | 50人 | 全部功能 + 定制服务 |

#### 2. 欠费自动停用机制

- 每月自动生成账单
- 超过缴费期限自动暂停服务
- 商家无法使用系统，直到缴费
- 缴费后自动恢复服务

#### 3. 源代码保护

- 商家仅通过域名访问系统
- 无法获取源代码
- 所有数据存储在您的服务器
- 完全掌控系统

### 收费示例

假设您有100个商家客户：

- 50个基础版客户：50 × ¥299 = ¥14,950/月
- 30个标准版客户：30 × ¥599 = ¥17,970/月
- 20个高级版客户：20 × ¥999 = ¥19,980/月

**月收入总计：¥52,900**

**年收入总计：¥634,800**

## 📚 API文档

### 认证相关

#### 登录
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "password"
}
```

#### 微信登录
```http
POST /api/v1/auth/wechat-login
Content-Type: application/json

{
  "code": "wx_code",
  "tenantCode": "T123456"
}
```

### 课程管理

#### 获取课程列表
```http
GET /api/v1/courses?page=1&limit=10&status=published
Authorization: Bearer {token}
```

#### 创建课程
```http
POST /api/v1/courses
Authorization: Bearer {token}
Content-Type: application/json

{
  "courseName": "拉丁舞初级班",
  "danceType": "拉丁舞",
  "level": "beginner",
  "price": 1980,
  "totalClasses": 24,
  "description": "适合零基础学员..."
}
```

### 报名与支付

#### 创建报名
```http
POST /api/v1/enrollments
Authorization: Bearer {token}
Content-Type: application/json

{
  "courseId": 1,
  "classId": 5
}
```

#### 创建支付订单
```http
POST /api/v1/payment/create
Authorization: Bearer {token}
Content-Type: application/json

{
  "orderType": "enrollment",
  "relatedId": 123,
  "amount": 1980,
  "paymentMethod": "wechat"
}
```

完整API文档请参考 [API文档](docs/API.md)

## ❓ 常见问题

### Q: 如何添加新的商家？

**A:** 有两种方式：

1. **通过平台管理后台**：登录平台管理后台，进入"租户管理"，点击"创建租户"
2. **通过API**：调用 `POST /api/v1/platform/tenants` 接口

### Q: 如何设置商家为欠费状态？

**A:** 系统会自动处理：

- 每月1号自动生成账单
- 每天凌晨检查逾期账单
- 逾期自动设置为suspended状态
- 商家无法登录和使用系统

### Q: 如何集成支付？

**A:** 需要配置以下信息：

1. **微信支付**：
   - 在微信商户平台获取商户号、API密钥
   - 下载API证书
   - 配置到 `.env` 文件

2. **支付宝**：
   - 在支付宝开放平台创建应用
   - 生成应用私钥和公钥
   - 配置到 `.env` 文件

### Q: 如何自定义订阅套餐？

**A:** 在数据库的 `platform_settings` 表中修改：

```sql
UPDATE platform_settings
SET setting_value = '399'
WHERE setting_key = 'subscription_basic_fee';
```

### Q: 数据安全如何保证？

**A:** 系统采用多层安全措施：

- 数据库密码加密存储（bcrypt）
- API接口JWT认证
- HTTPS加密传输
- SQL注入防护
- XSS攻击防护
- 定期数据备份

### Q: 如何扩展系统？

**A:** 支持以下扩展方式：

- 水平扩展：增加服务器数量
- 垂直扩展：提升服务器配置
- 数据库读写分离
- Redis集群
- CDN加速

## 📞 技术支持

如有问题，请通过以下方式联系：

- **邮箱**: support@example.com
- **电话**: 400-123-4567
- **微信**: dance-training-support

## 📄 许可证

本项目为商业项目，版权所有。未经许可不得复制、修改、分发。

## 🎯 更新日志

### v1.0.0 (2024-01-15)

- ✨ 初始版本发布
- ✨ 完整的多租户SaaS架构
- ✨ 微信小程序学员端
- ✨ 商家管理后台
- ✨ 平台管理后台
- ✨ 支付集成（微信、支付宝）
- ✨ 订阅管理系统
- ✨ 自动化部署脚本

---

**祝您使用愉快！如果觉得这个系统对您有帮助，欢迎推荐给其他舞蹈培训机构。** 💃🕺
