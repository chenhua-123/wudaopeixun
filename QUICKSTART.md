# 快速启动指南

本指南将帮助您在10分钟内启动舞蹈培训SaaS系统的开发环境。

## 前置要求

确保您的系统已安装以下软件：

- ✅ Node.js 14.0+ ([下载](https://nodejs.org/))
- ✅ MySQL 8.0+ ([下载](https://dev.mysql.com/downloads/))
- ✅ Git ([下载](https://git-scm.com/))
- ✅ 微信开发者工具 ([下载](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html))

## 第一步：克隆项目

```bash
# 克隆项目（如果您有Git仓库）
git clone your-repository-url
cd wudaopeixun

# 或者直接使用当前目录
cd /path/to/wudaopeixun
```

## 第二步：创建数据库

```bash
# 1. 登录MySQL
mysql -u root -p

# 2. 创建数据库
CREATE DATABASE dance_training_saas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 3. 退出MySQL
EXIT;

# 4. 导入数据库结构
mysql -u root -p dance_training_saas < database/schema.sql
```

## 第三步：配置后端

```bash
# 1. 进入后端目录
cd server

# 2. 安装依赖
npm install

# 3. 复制环境配置文件
cp .env.example .env

# 4. 编辑配置文件（最小配置）
# 使用您喜欢的编辑器打开 .env
# vim .env  或  nano .env  或  code .env
```

**修改以下配置**：

```env
# 数据库配置（必填）
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password    # ⚠️ 改成您的MySQL密码
DB_NAME=dance_training_saas

# JWT密钥（必填，生成随机字符串）
JWT_SECRET=your_random_jwt_secret_key_at_least_32_chars

# 微信配置（暂时可以留空，后续配置）
WECHAT_APPID=
WECHAT_SECRET=

# 支付配置（暂时可以留空，后续配置）
WECHAT_PAY_MCHID=
WECHAT_PAY_API_KEY=
```

**快速生成JWT密钥**：

```bash
# Linux/Mac
openssl rand -base64 32

# Windows PowerShell
[Convert]::ToBase64String((1..32|%{Get-Random -Max 256}))
```

## 第四步：启动后端

```bash
# 在 server 目录下
npm run dev
```

**看到以下输出说明启动成功**：

```
✓ 数据库连接成功
🚀 舞蹈培训SaaS服务已启动
端口: 3000
API: http://localhost:3000/api/v1
```

## 第五步：测试API

打开浏览器访问：

```
http://localhost:3000/api/v1/health
```

应该看到：

```json
{
  "success": true,
  "message": "服务运行正常",
  "timestamp": "2024-01-15T10:00:00.000Z"
}
```

## 第六步：启动商家管理后台

**新开一个终端窗口**：

```bash
# 1. 进入管理后台目录
cd admin

# 2. 安装依赖
npm install

# 3. 启动开发服务器
npm run serve
```

**看到以下输出**：

```
App running at:
- Local:   http://localhost:8080/
- Network: http://192.168.1.100:8080/
```

## 第七步：登录管理后台

1. 打开浏览器访问：`http://localhost:8080/`

2. 使用默认管理员账号登录：
   - 用户名：`admin`
   - 密码：`Admin@123456`

**⚠️ 重要：首次登录后请立即修改密码！**

## 第八步：配置微信小程序（可选）

### 1. 修改API地址

编辑 `miniprogram/utils/api.js`：

```javascript
const BASE_URL = 'http://localhost:3000/api/v1';
```

### 2. 打开微信开发者工具

1. 打开微信开发者工具
2. 导入项目
3. 选择 `miniprogram` 目录
4. 填写AppID（测试号也可以）
5. 点击"导入"

### 3. 设置商家代码

小程序首次启动会提示输入商家代码，输入：`T123456`（测试用）

## 第九步：创建测试商家

### 方式一：通过API创建

```bash
curl -X POST http://localhost:3000/api/v1/platform/tenants \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "companyName": "测试舞蹈培训机构",
    "contactPerson": "张三",
    "contactPhone": "13800138000",
    "email": "test@example.com",
    "subscriptionPlan": "basic"
  }'
```

### 方式二：直接在数据库创建

```sql
INSERT INTO tenants (
  tenant_code, company_name, contact_person, contact_phone,
  subscription_plan, subscription_status, subscription_start_date, subscription_end_date,
  monthly_fee, max_students
) VALUES (
  'T123456', '测试舞蹈培训机构', '张三', '13800138000',
  'basic', 'active', NOW(), DATE_ADD(NOW(), INTERVAL 1 MONTH),
  299.00, 100
);

-- 创建商家管理员账号
INSERT INTO users (
  tenant_id, username, password, real_name, phone, role, status
) VALUES (
  1, 'merchant001', '$2b$10$YourHashedPasswordHere', '张三', '13800138000', 'tenant_admin', 'active'
);
```

## 第十步：测试完整流程

### 1. 商家后台操作

1. 登录商家后台
2. 创建课程
3. 添加教练
4. 创建班级
5. 查看报名

### 2. 小程序操作

1. 打开小程序
2. 授权登录
3. 浏览课程
4. 报名课程
5. 查看我的报名

## 常见问题

### Q1: 数据库连接失败

**错误**：`✗ 数据库连接失败: ER_ACCESS_DENIED_ERROR`

**解决**：
```bash
# 检查MySQL是否运行
sudo systemctl status mysql

# 检查用户名密码是否正确
mysql -u root -p

# 授予权限
GRANT ALL PRIVILEGES ON dance_training_saas.* TO 'root'@'localhost';
FLUSH PRIVILEGES;
```

### Q2: 端口被占用

**错误**：`Error: listen EADDRINUSE: address already in use :::3000`

**解决**：
```bash
# 查找占用端口的进程
lsof -i :3000

# 杀死进程
kill -9 <PID>

# 或者修改端口
# 在 .env 中修改 PORT=3001
```

### Q3: npm install 失败

**错误**：网络超时或依赖安装失败

**解决**：
```bash
# 使用淘宝镜像
npm config set registry https://registry.npmmirror.com

# 清除缓存重试
npm cache clean --force
npm install
```

### Q4: 小程序无法连接API

**原因**：小程序开发工具默认不允许访问localhost

**解决**：
1. 微信开发者工具 → 右上角"详情"
2. 勾选"不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书"

### Q5: 登录后台报错

**错误**：`登录失败，请检查用户名和密码`

**解决**：
```sql
-- 重置管理员密码
-- 密码: Admin@123456 的bcrypt哈希值
UPDATE users
SET password = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'
WHERE username = 'admin';
```

## 下一步

现在您已经成功启动了系统！接下来可以：

1. 📖 阅读 [完整文档](README.md)
2. 🔧 查看 [配置指南](docs/CONFIGURATION.md)
3. 🚀 学习 [部署指南](docs/DEPLOYMENT.md)
4. 💰 了解 [商业模式](README.md#商业模式)

## 获取帮助

遇到问题？

- 查看日志：`pm2 logs` 或 `server/logs/`
- 阅读 [常见问题](README.md#常见问题)
- 联系技术支持：support@example.com

---

**祝您使用愉快！** 🎉
