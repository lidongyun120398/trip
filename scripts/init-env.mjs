import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const generate = () => randomBytes(32).toString('hex');
const password = generate();
const template = readFileSync('.env.example', 'utf8')
  .replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD=' + password)
  .replace('REPLACE_WITH_POSTGRES_PASSWORD', password)
  .replace('JWT_SECRET=', 'JWT_SECRET=' + generate())
  .replace('ADMIN_PASSWORD=', 'ADMIN_PASSWORD=' + generate());
writeFileSync('.env', template, { flag: 'wx', mode: 0o600 });
console.log('已生成 .env，请在首次初始化前确认管理员邮箱、密码和公开访问地址。');
