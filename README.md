# 城市旅行攻略

Next.js + TypeScript 前端、NestJS + TypeScript 后端、Prisma、PostgreSQL 16。网页通过同源的 `/api` 访问服务端，静态原型保留在 `docs/prototypes/`，不是正式版入口。

## 本机预览

打开 [旅行地图](http://localhost:3000/)，点击福建南部亮起的漳州，或直接打开 [漳州攻略](http://localhost:3000/guides/zhangzhou)。请用 localhost，写入请求的来源须与 `WEB_ORIGIN` 一致。

本机已初始化。管理员邮箱和初始密码在项目根目录 `.env` 中的 `ADMIN_EMAIL`、`ADMIN_PASSWORD`。请保管好此文件，不要发给受邀者、提交到仓库或复用到生产环境。

本机 PostgreSQL 只监听回环地址，没有安装系统服务。预览数据在 `.local-check/db`，照片在 `apps/api/uploads`。重启电脑后，如数据库未启动，可在项目根目录运行：

```powershell
.\.local-check\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe -D .local-check/db -l .local-check/postgres.log -o "-h 127.0.0.1 -p 5432" start
npm run dev
```

停止前后端后，用同一路径下的 `pg_ctl.exe -D .local-check/db stop -m fast` 停库。不要同时启动占用相同端口的多个实例。预览库和 Docker 卷互相独立，不会自动同步；正式迁移前请备份数据库和照片。

## 邀请与管理

1. 无需登录即可查看清单、筛选、查看评分和体验。初始只收录漳州 105 家、45 类、251 次网络独立提及（分篇 38、4、209）。全部从待考虑开始，区县可空，不推测地址。
2. 管理员登录后，在「攻略管理 → 用户权限」填写对方邮箱，生成并私下分享一次性邀请码和 [接受邀请页面](http://localhost:3000/guides/zhangzhou#invite) 的地址。上线后请用真实域名替换 localhost。邀请码 7 天有效，仅生成时可见，不自动发邮件；丢失时先撤销再生成。
3. 对方填写邀请码、公开昵称和密码，之后使用受邀邮箱登录。每人对同一事项保留一份 1–5 星评分，可附评价和身份标签。管理员可删除反馈、发布多条实地体验。发布体验将事项标记为已体验，不改变网络统计。
4. 管理员可新增、编辑事项，调整共享状态，上传或移除照片。支持 JPG、PNG、WebP，单张最多 8 MB、4000 万像素。住宿、景点、交通有内容后才向游客展示。
5. 协作编辑需同时打开全局开关并逐人授予可编辑。关掉开关暂停全部授权，再打开会恢复原授权；永久撤销请改为可写或可读。权限、照片、删除反馈和记录实地体验仅限管理员。登录有效期 2 小时，退出会让该账号现有会话失效。

## 新环境部署

使用 Docker Engine、Docker Compose v2+。新环境首次可用 Node.js 22.16+ 在项目根目录执行 `npm run env:init` 自动生成独立随机密钥和密码，无需先装 npm 依赖，不覆盖已有 `.env`。也可按 `.env.example` 手动配置，数据库密码使用足够长的随机十六进制字符串，JWT 密钥使用至少 32 个随机字节。

首次建库前设置自己的 `ADMIN_EMAIL`、`ADMIN_PASSWORD`（12–128 位），保存到密码管理器。公网部署将 `WEB_ORIGIN` 设为完整 HTTPS 来源（协议、域名、可选端口，不含路径），并设 `COOKIE_SECURE=true`。本地 HTTP 预览保留默认值。

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail 80 api
```

启动顺序：数据库健康检查、迁移、初始化、API 健康检查、网页。仅网页绑定宿主机 `127.0.0.1:3000`。用同机 Nginx 或 Caddy 将 HTTPS 域名代理到此地址，保留原始 Origin，上传限制至少 10 MB；无需公开 3001 或 5432。访问 `/api/health` 应返回 `{"ok":true}`。重复初始化不会覆盖已有管理员、人工编辑或重复导入；修改环境变量不会重置已有密码。

## 新工作区开发

需要 Node.js 22.16+、npm 和 PostgreSQL。以下覆盖配置只用于开发，将数据库端口绑定到回环地址。如已有 PostgreSQL，可跳过 Docker 命令并修改 `DATABASE_URL` 指向对应空库。

```sh
npm ci
npm run env:init
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --wait db
npm run db:setup
npm run dev
```

- `npm run db:setup` 生成 Prisma 客户端、执行迁移、校验并导入数据。
- `npm run typecheck` 检查两端类型；`npm run build` 同步静态资源并执行生产构建。Next.js 构建时的 `API_ORIGIN` 默认指向本机 3001，Compose 内为 `http://api:3001`。
- `scripts/sync-data.mjs` 从已确认的原型提取数据和静态资源，不要直接编辑生成目录。攻略按省、市、可选区县存储；首版精细几何只含漳州及其 11 个区县。增加城市需同时准备市域边界和攻略数据。

## Docker 备份

数据库和照片分别保存在 `travel-guide-db`、`travel-guide-photos` 命名卷。维护前暂停写入，备份到安全的异机位置，另行保管环境配置。普通停机使用 `docker compose down`，不要加 `-v`。

```sh
docker compose exec -T db pg_dump -U travel -d travel_guide -Fc -f /tmp/travel.dump
docker compose cp db:/tmp/travel.dump ./travel.dump
docker compose cp api:/app/apps/api/uploads ./photos-backup
```

恢复时先在独立空库用 `pg_restore` 导入转储，再恢复照片原文件名和目录写权限。核对店铺数量、账号及照片后再切换流量。
