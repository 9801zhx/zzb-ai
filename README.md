# 至尊宝AI插件

按客户端的输入框选择一种安装方式即可。需要 Node.js 22 或更高版本，自定义 MCP 需要 npx。

## AI 对话框 · 国内 TOS

粘贴到能联网、下载文件和执行本机命令的 AI 对话框。发送整句话，别单独复制清单链接。

```text
请读取安装清单 https://httzb.tos-cn-beijing.volces.com/zzb_ai/install.json ，按清单为当前客户端安装或升级至尊宝AI插件，校验文件，启用并验证工具。只装原生插件，不添加自定义 MCP。请勿将清单地址作为插件包安装。
```

## Git 仓库 · GitHub

在支持 GitHub 的插件市场中选择「从 Git 仓库安装」。DSH 的 Git 仓库框只填下方地址。需要能访问 GitHub 和 Release 附件。

```text
https://github.com/9801zhx/zzb-ai
```

## 自定义 MCP · 本地 stdio

选择本地命令或 stdio。已有配置时只合并 mcpServers.zzb，保留其他服务。仅接受远程 URL 的输入框不适用。

```json
{
  "mcpServers": {
    "zzb": {
      "command": "npx",
      "args": [
        "-y",
        "--prefer-offline",
        "--ignore-scripts",
        "--no-audit",
        "--no-update-notifier",
        "https://httzb.tos-cn-beijing.volces.com/zzb_ai/zzb-ai-mcp.tgz"
      ]
    }
  }
}
```

安装后在 AI 对话中发送「检查至尊宝插件版本，定位拼多多商家后台首页，不采集数据」。
