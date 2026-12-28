import {fileURLToPath} from 'node:url'
import * as bridge from '@deepseek-ai/dsh-mcp-client'
export const name='zzb-ai'
export const inject=bridge.inject
export function apply(ctx){return ctx.plugin(bridge,{serverName:'zzb',transport:'stdio',command:process.execPath,
args:[fileURLToPath(new URL('./start.mjs',import.meta.url))],env:{ZZB_CLIENT:'dsh'},toolCallTimeoutMs:330000})}
