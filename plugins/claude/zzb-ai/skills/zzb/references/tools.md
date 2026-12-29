# 至尊宝可用工具

按本次构建的功能清单生成。以客户端实际提供的工具和参数为准。

- zzb_collect　首选采集入口。用 request 描述目标，也可传链接、平台加关键词、商品号、店铺号、抖音作品号或报表 key。自动定位详情、列表、评价、素材、榜单或拼多多商家后台。登录或注册至尊宝账号后免费采集。遇 needsLogin 请用户在官网完成登录后重试原请求，勿索取账号凭据。只返回网页已加载的数据和链接，保持站内顺序。遇 needsChoice 再补充信息。
- zzb_find_page　只核对目标，返回匹配链接或待选项，不打开新页面。已有明确采集目标时直接调用 zzb_collect。
- zzb_catalog　查已接入的站点、搜索入口和报表。filter 可填中文名称、域名或英文代码。
- zzb_status　检查至尊宝运行环境，不启动浏览器。browserReady 表示浏览器可用。account.lastCheck 是本次会话上次确认的至尊宝登录状态，unknown 表示尚未确认。登录或注册后免费使用。
- zzb_prepare_browser　仅在用户同意下载 Chromium 时调用。下载到本机 Playwright 缓存，会占用数百 MB。已安装时跳过。
- zzb_open_page　用户希望登录或注册至尊宝时，传 zzb_status 返回的 account.loginUrl。也可打开支持的 HTTPS 目标页供本人登录、验证或选择作品。完成后重试原采集。普通采集无需先调用此工具。
- zzb_close　关闭专用浏览器。CDP 模式只断开连接，保留已有 Chrome。
