#!/bin/bash

# 舞蹈培训SaaS系统 - 腾讯云部署脚本
# 适用于腾讯云CVM（云服务器）

echo "=========================================="
echo "舞蹈培训SaaS系统 - 腾讯云自动化部署"
echo "=========================================="

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 配置变量
SERVER_DIR="/var/www/dance-training-saas"
DB_NAME="dance_training_saas"
DB_USER="dance_user"
DB_PASSWORD="YourSecurePassword123!"

# 检查是否为root用户
if [ "$EUID" -ne 0 ]; then
  echo -e "${RED}请使用root权限运行此脚本${NC}"
  exit 1
fi

# 1. 更新系统
echo -e "${GREEN}[1/10] 更新系统包...${NC}"
apt-get update -y
apt-get upgrade -y

# 2. 安装MySQL
echo -e "${GREEN}[2/10] 安装MySQL...${NC}"
apt-get install mysql-server -y
systemctl start mysql
systemctl enable mysql

# 配置MySQL
mysql -e "CREATE DATABASE IF NOT EXISTS ${DB_NAME} DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';"
mysql -e "GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost';"
mysql -e "FLUSH PRIVILEGES;"

echo -e "${GREEN}MySQL安装和配置完成${NC}"

# 3. 安装Node.js
echo -e "${GREEN}[3/10] 安装Node.js 18.x...${NC}"
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

echo "Node.js 版本: $(node --version)"
echo "npm 版本: $(npm --version)"

# 4. 安装PM2
echo -e "${GREEN}[4/10] 安装PM2...${NC}"
npm install -g pm2

# 5. 安装Nginx
echo -e "${GREEN}[5/10] 安装Nginx...${NC}"
apt-get install nginx -y
systemctl start nginx
systemctl enable nginx

# 6. 创建项目目录
echo -e "${GREEN}[6/10] 创建项目目录...${NC}"
mkdir -p ${SERVER_DIR}
cd ${SERVER_DIR}

# 7. 克隆或复制代码（这里假设代码已上传到服务器）
echo -e "${GREEN}[7/10] 准备代码...${NC}"
# 如果使用Git
# git clone your-repository-url .
# 或者从当前目录复制
echo "请手动上传代码到 ${SERVER_DIR}"

# 8. 安装后端依赖并配置
echo -e "${GREEN}[8/10] 安装后端依赖...${NC}"
cd ${SERVER_DIR}/server
npm install --production

# 创建环境配置文件
cat > .env << EOF
NODE_ENV=production
PORT=3000
API_VERSION=v1

DB_HOST=localhost
DB_PORT=3306
DB_USER=${DB_USER}
DB_PASSWORD=${DB_PASSWORD}
DB_NAME=${DB_NAME}

JWT_SECRET=$(openssl rand -base64 32)
JWT_EXPIRES_IN=7d

# 请配置以下微信和支付相关信息
WECHAT_APPID=your_wechat_appid
WECHAT_SECRET=your_wechat_secret

WECHAT_PAY_MCHID=your_mch_id
WECHAT_PAY_API_KEY=your_api_key
WECHAT_PAY_NOTIFY_URL=https://yourdomain.com/api/v1/payment/wechat/notify

ALIPAY_APPID=your_alipay_appid
ALIPAY_PRIVATE_KEY=your_private_key
ALIPAY_PUBLIC_KEY=alipay_public_key
ALIPAY_NOTIFY_URL=https://yourdomain.com/api/v1/payment/alipay/notify

COS_SECRET_ID=your_secret_id
COS_SECRET_KEY=your_secret_key
COS_REGION=ap-guangzhou
COS_BUCKET=your-bucket-name

REDIS_HOST=127.0.0.1
REDIS_PORT=6379

PLATFORM_ADMIN_PASSWORD=Admin@123456
EOF

echo -e "${YELLOW}请编辑 ${SERVER_DIR}/server/.env 文件，填写微信、支付宝等配置信息${NC}"

# 导入数据库结构
echo -e "${GREEN}导入数据库结构...${NC}"
mysql -u${DB_USER} -p${DB_PASSWORD} ${DB_NAME} < ${SERVER_DIR}/database/schema.sql

# 9. 配置PM2启动后端
echo -e "${GREEN}[9/10] 配置PM2...${NC}"
cat > ${SERVER_DIR}/server/ecosystem.config.js << EOF
module.exports = {
  apps: [{
    name: 'dance-training-api',
    script: './src/app.js',
    instances: 2,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production'
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss'
  }]
};
EOF

# 创建日志目录
mkdir -p ${SERVER_DIR}/server/logs

# 启动后端服务
pm2 start ${SERVER_DIR}/server/ecosystem.config.js
pm2 save
pm2 startup

# 10. 配置Nginx
echo -e "${GREEN}[10/10] 配置Nginx...${NC}"
cat > /etc/nginx/sites-available/dance-training << 'EOF'
# API服务器
server {
    listen 80;
    server_name api.yourdomain.com;

    client_max_body_size 10M;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
}

# 商家管理后台
server {
    listen 80;
    server_name admin.yourdomain.com;

    root /var/www/dance-training-saas/admin/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}

# 平台管理后台
server {
    listen 80;
    server_name platform.yourdomain.com;

    root /var/www/dance-training-saas/platform/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
EOF

# 启用站点
ln -sf /etc/nginx/sites-available/dance-training /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

# 测试Nginx配置
nginx -t

# 重启Nginx
systemctl restart nginx

# 11. 安装SSL证书（可选，使用Let's Encrypt）
echo -e "${YELLOW}如需启用HTTPS，请运行以下命令安装SSL证书:${NC}"
echo "apt-get install certbot python3-certbot-nginx -y"
echo "certbot --nginx -d api.yourdomain.com -d admin.yourdomain.com -d platform.yourdomain.com"

# 12. 配置防火墙
echo -e "${GREEN}配置防火墙...${NC}"
ufw allow 22
ufw allow 80
ufw allow 443
ufw --force enable

echo ""
echo -e "${GREEN}=========================================="
echo "部署完成！"
echo "==========================================${NC}"
echo ""
echo "API地址: http://api.yourdomain.com"
echo "商家后台: http://admin.yourdomain.com"
echo "平台后台: http://platform.yourdomain.com"
echo ""
echo -e "${YELLOW}重要提示:${NC}"
echo "1. 请修改 ${SERVER_DIR}/server/.env 文件，配置微信、支付等信息"
echo "2. 请修改Nginx配置中的域名为您的实际域名"
echo "3. 建议安装SSL证书启用HTTPS"
echo "4. 数据库初始管理员账号: admin / Admin@123456（请及时修改）"
echo ""
echo "查看后端日志: pm2 logs dance-training-api"
echo "重启后端: pm2 restart dance-training-api"
echo ""
