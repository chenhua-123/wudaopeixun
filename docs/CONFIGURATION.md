# 系统配置指南

本文档详细说明如何配置舞蹈培训SaaS系统的各个组件。

## 目录

- [后端配置](#后端配置)
- [微信支付配置](#微信支付配置)
- [支付宝配置](#支付宝配置)
- [腾讯云COS配置](#腾讯云cos配置)
- [微信小程序配置](#微信小程序配置)
- [前端配置](#前端配置)

## 后端配置

### 1. 环境变量配置

复制 `server/.env.example` 为 `server/.env`，并根据实际情况修改：

```bash
cd server
cp .env.example .env
vim .env
```

### 2. 数据库配置

```env
# 数据库连接配置
DB_HOST=localhost              # 数据库主机地址
DB_PORT=3306                   # 数据库端口
DB_USER=root                   # 数据库用户名
DB_PASSWORD=your_password      # 数据库密码
DB_NAME=dance_training_saas    # 数据库名称
```

**测试数据库连接**：

```bash
mysql -h localhost -u root -p -e "SELECT 1"
```

### 3. JWT配置

```env
# JWT密钥配置（请使用强随机字符串）
JWT_SECRET=your_jwt_secret_key_change_in_production
JWT_EXPIRES_IN=7d              # Token过期时间
```

**生成安全的JWT密钥**：

```bash
# Linux/Mac
openssl rand -base64 32

# Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 4. 服务配置

```env
NODE_ENV=production            # 运行环境: development/production
PORT=3000                      # API服务端口
API_VERSION=v1                 # API版本
```

## 微信支付配置

### 1. 获取配置信息

登录 [微信商户平台](https://pay.weixin.qq.com/)：

1. **获取商户号（MCHID）**：
   - 账户中心 → 商户信息 → 商户号

2. **获取API密钥（APIv2密钥）**：
   - 账户中心 → API安全 → 设置APIv2密钥

3. **下载API证书**：
   - 账户中心 → API安全 → 申请API证书
   - 下载证书文件（apiclient_cert.pem 和 apiclient_key.pem）

### 2. 配置环境变量

```env
# 微信小程序配置
WECHAT_APPID=wx1234567890abcdef        # 小程序AppID
WECHAT_SECRET=your_wechat_secret       # 小程序Secret

# 微信支付配置
WECHAT_PAY_MCHID=1234567890            # 商户号
WECHAT_PAY_API_KEY=your_api_key        # API密钥(32位)
WECHAT_PAY_API_V3_KEY=your_v3_key      # APIv3密钥(32位)
WECHAT_PAY_CERT_PATH=./certs/apiclient_cert.pem
WECHAT_PAY_KEY_PATH=./certs/apiclient_key.pem
WECHAT_PAY_NOTIFY_URL=https://yourdomain.com/api/v1/payment/wechat/notify
```

### 3. 放置证书文件

```bash
mkdir -p server/certs
# 将下载的证书文件复制到 server/certs 目录
cp /path/to/apiclient_cert.pem server/certs/
cp /path/to/apiclient_key.pem server/certs/
chmod 600 server/certs/*
```

### 4. 配置支付回调域名

在微信商户平台配置支付授权目录：

```
产品中心 → 开发配置 → 支付配置 → 添加
https://yourdomain.com/api/v1/payment/
```

## 支付宝配置

### 1. 创建应用

登录 [支付宝开放平台](https://open.alipay.com/)：

1. 控制台 → 创建应用
2. 选择"小程序应用"或"网页/移动应用"
3. 填写应用信息并提交审核

### 2. 生成密钥

**方式一：使用支付宝密钥生成工具**

1. 下载 [密钥生成工具](https://opendocs.alipay.com/common/02khjo)
2. 运行工具生成RSA2(SHA256)密钥
3. 复制应用私钥和应用公钥

**方式二：使用OpenSSL生成**

```bash
# 生成私钥
openssl genrsa -out app_private_key.pem 2048

# 生成公钥
openssl rsa -in app_private_key.pem -pubout -out app_public_key.pem

# 转换为PKCS8格式（支付宝要求）
openssl pkcs8 -topk8 -inform PEM -in app_private_key.pem -outform PEM -nocrypt -out app_private_key_pkcs8.pem
```

### 3. 配置环境变量

```env
# 支付宝配置
ALIPAY_APPID=2021001234567890          # 应用AppID
ALIPAY_PRIVATE_KEY=MIIEvQIBADANBgkq... # 应用私钥(PKCS8格式)
ALIPAY_PUBLIC_KEY=MIIBIjANBgkqhki...   # 支付宝公钥
ALIPAY_NOTIFY_URL=https://yourdomain.com/api/v1/payment/alipay/notify
```

**注意**：
- `ALIPAY_PRIVATE_KEY` 是应用私钥
- `ALIPAY_PUBLIC_KEY` 是支付宝公钥（不是应用公钥）
- 支付宝公钥需要在开放平台上传应用公钥后获取

### 4. 配置支付回调地址

在支付宝开放平台配置：

```
应用详情 → 功能列表 → 手机网站支付 → 设置
授权回调地址: https://yourdomain.com/api/v1/payment/alipay/notify
```

## 腾讯云COS配置

### 1. 创建存储桶

登录 [腾讯云COS控制台](https://console.cloud.tencent.com/cos)：

1. 创建存储桶
2. 选择所属地域（建议选择服务器同地域）
3. 设置访问权限为"公有读私有写"

### 2. 获取密钥

访问 [访问密钥管理](https://console.cloud.tencent.com/cam/capi)：

1. 新建密钥
2. 记录 SecretId 和 SecretKey

### 3. 配置环境变量

```env
# 腾讯云COS配置
COS_SECRET_ID=AKIDxxxxxxxxxxxxxxx      # SecretId
COS_SECRET_KEY=xxxxxxxxxxxxxxxx        # SecretKey
COS_REGION=ap-guangzhou                # 地域
COS_BUCKET=your-bucket-1234567890      # 存储桶名称
```

### 4. 配置CORS（跨域）

在COS控制台 → 存储桶 → 安全管理 → 跨域访问CORS设置：

```json
{
  "AllowedOrigins": ["https://yourdomain.com"],
  "AllowedMethods": ["GET", "POST", "PUT", "DELETE", "HEAD"],
  "AllowedHeaders": ["*"],
  "ExposeHeaders": ["ETag"],
  "MaxAgeSeconds": 3600
}
```

## 微信小程序配置

### 1. 注册小程序

1. 访问 [微信公众平台](https://mp.weixin.qq.com/)
2. 注册小程序账号
3. 完成认证（企业认证）

### 2. 获取AppID和Secret

小程序管理后台 → 开发 → 开发管理 → 开发设置：

- AppID (小程序ID)
- AppSecret (小程序密钥)

### 3. 配置服务器域名

小程序管理后台 → 开发 → 开发管理 → 开发设置 → 服务器域名：

```
request合法域名: https://api.yourdomain.com
uploadFile合法域名: https://api.yourdomain.com
downloadFile合法域名: https://cos.ap-guangzhou.myqcloud.com
```

### 4. 配置支付

小程序管理后台 → 微信支付：

1. 绑定微信商户号
2. 配置支付目录

### 5. 修改小程序配置

编辑 `miniprogram/utils/api.js`：

```javascript
const BASE_URL = 'https://api.yourdomain.com/api/v1';
```

## 前端配置

### 1. 商家管理后台

创建 `admin/.env.production`：

```env
VUE_APP_API_BASE_URL=https://api.yourdomain.com/api/v1
VUE_APP_TITLE=舞蹈培训管理系统
```

### 2. 平台管理后台

创建 `platform/.env.production`：

```env
VUE_APP_API_BASE_URL=https://api.yourdomain.com/api/v1
VUE_APP_TITLE=舞蹈培训平台管理
```

### 3. 构建生产版本

```bash
# 商家后台
cd admin
npm run build

# 平台后台
cd platform
npm run build
```

## 订阅套餐配置

### 修改套餐价格

在数据库中修改：

```sql
-- 修改基础版价格
UPDATE platform_settings
SET setting_value = '399'
WHERE setting_key = 'subscription_basic_fee';

-- 修改标准版价格
UPDATE platform_settings
SET setting_value = '699'
WHERE setting_key = 'subscription_standard_fee';

-- 修改高级版价格
UPDATE platform_settings
SET setting_value = '1299'
WHERE setting_key = 'subscription_premium_fee';
```

### 修改套餐学员数限制

```sql
-- 修改基础版学员数限制
UPDATE platform_settings
SET setting_value = '200'
WHERE setting_key = 'subscription_basic_max_students';
```

## 定时任务配置

系统使用 node-cron 进行定时任务调度，配置文件：`server/src/jobs/subscription-jobs.js`

### 修改执行时间

```javascript
// 每月1号凌晨1点生成账单
cron.schedule('0 1 1 * *', async () => {
  // ...
});

// 每天凌晨2点检查逾期
cron.schedule('0 2 * * *', async () => {
  // ...
});
```

## 邮件通知配置（可选）

如需开启邮件通知功能，安装并配置 nodemailer：

```bash
npm install nodemailer
```

在 `.env` 添加：

```env
# 邮件配置
SMTP_HOST=smtp.example.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=noreply@example.com
SMTP_PASSWORD=your_email_password
SMTP_FROM=舞蹈培训系统 <noreply@example.com>
```

## Redis配置（可选）

用于缓存和Session管理：

```env
# Redis配置
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
```

## 日志配置

日志存储路径：

```
server/logs/
├── err.log      # 错误日志
└── out.log      # 输出日志
```

可在 `server/src/app.js` 中配置日志级别和格式。

## 安全配置建议

### 1. 强密码策略

- 数据库密码至少16位
- 包含大小写字母、数字、特殊字符
- 定期更换密码

### 2. 防火墙配置

```bash
# 只开放必要端口
ufw allow 22    # SSH
ufw allow 80    # HTTP
ufw allow 443   # HTTPS
ufw enable
```

### 3. SSL证书

强烈建议使用HTTPS：

```bash
# 使用Let's Encrypt免费证书
certbot --nginx -d api.yourdomain.com
```

### 4. API限流

可在 `server/src/middleware/` 添加限流中间件防止恶意请求。

## 故障排查

### 1. 数据库连接失败

检查：
- MySQL服务是否启动
- 数据库配置是否正确
- 防火墙是否允许连接

```bash
# 测试连接
mysql -h localhost -u root -p -e "SELECT 1"
```

### 2. 支付回调失败

检查：
- 回调URL是否正确配置
- 服务器是否可以从外网访问
- 签名验证是否正确

查看日志：
```bash
pm2 logs dance-training-api
```

### 3. 小程序无法登录

检查：
- 小程序AppID和Secret是否正确
- 服务器域名是否配置
- API地址是否正确

## 总结

完成以上配置后，系统即可正常运行。如有问题，请查看日志文件或联系技术支持。
