# 至尊宝可用工具

按本次构建的功能清单生成。以客户端实际提供的工具和参数为准。

- zzb_collect　首选采集入口。传 request 原话、链接、平台加关键词、商品号、店铺号、抖音作品号或报表 key。自动定位详情、列表、评价、素材、榜单或拼多多商家后台。遇 needsLogin 立即展示 https://tool.zzbtool.com/index.html?#/home/personalCenter 即使已弹窗。请本人在插件打开的官网窗口登录或注册后免费使用，随后重试原请求。只返回网页已加载的数据和链接，保持站内顺序。遇 needsChoice 再补充信息。
- zzb_find_page　只核对目标，返回匹配链接或待选项，不打开新页面。已有明确采集目标时直接调用 zzb_collect。
- zzb_catalog　查已接入的站点、搜索入口和报表。filter 可填中文名称、域名或英文代码。
- zzb_status　默认不启动浏览器。account.lastCheck 是上次结果，unknown 不代表未登录，saved 只代表本机存有授权。refresh=true 静默复核已有授权。用户确认登录后直接重试原请求。
- zzb_prepare_browser　仅在用户同意下载 Chromium 时调用。下载到本机 Playwright 缓存，会占用数百 MB。已安装时跳过。
- zzb_open_page　登录注册只传 https://tool.zzbtool.com/index.html?#/home/personalCenter 并在本条回复展示完整链接。请本人在插件打开的官网窗口完成，其他浏览器不会自动同步。也可打开支持的目标页。普通采集直接调 zzb_collect。
- zzb_close　关闭专用浏览器及登录窗口，默认保留本机授权。仅本人明确要求退出至尊宝AI账号时传 logout=true，清除同一系统用户的共享授权，不退出电商平台。CDP 只断开连接。
