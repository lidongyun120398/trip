# 漳州旅行攻略静态原型

无需安装依赖或启动后端。打开 `zhangzhou-guide-prototype.html` 即可预览；也可运行：

```powershell
py -m http.server 4173 --directory F:\trip\docs\prototypes
```

打开 http://127.0.0.1:4173/zhangzhou-guide-prototype.html。地图按层级展示地名：首页弱化省市边界；点击省份放大查看城市，再放大漳州查看区县。亮起的漳州区域可直接打开攻略。

移除左下角重复入口，身份切换仅保留攻略页右上角：访客和普通用户只读，受邀用户仅可评分，管理员记录实地体验；不提供出发前建议。主题切换有墨迹晕染动效，并遵循系统“减少动态效果”设置。

地图、账户、权限、行程状态、留言和评分仅在当前页面演示，不连接登录或后端；刷新后重置。评分及实地体验均为演示数据。

标题字使用 Noto Sans SC 字体子集；字体文件及 SIL Open Font License 见 `assets/fonts/`。
