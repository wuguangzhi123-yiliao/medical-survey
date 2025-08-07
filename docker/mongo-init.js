// MongoDB 初始化脚本
// 创建应用数据库和用户

// 切换到 medical-survey 数据库
db = db.getSiblingDB('medical-survey');

// 创建应用用户
db.createUser({
  user: 'app_user',
  pwd: 'app_password',
  roles: [
    {
      role: 'readWrite',
      db: 'medical-survey'
    }
  ]
});

// 创建集合和索引
db.createCollection('surveys');
db.createCollection('photos');
db.createCollection('users');

// 为 surveys 集合创建索引
db.surveys.createIndex({ "createdAt": 1 });
db.surveys.createIndex({ "patientId": 1 });
db.surveys.createIndex({ "status": 1 });

// 为 photos 集合创建索引
db.photos.createIndex({ "surveyId": 1 });
db.photos.createIndex({ "createdAt": 1 });

// 为 users 集合创建索引
db.users.createIndex({ "email": 1 }, { unique: true });
db.users.createIndex({ "username": 1 }, { unique: true });

print('数据库初始化完成');
