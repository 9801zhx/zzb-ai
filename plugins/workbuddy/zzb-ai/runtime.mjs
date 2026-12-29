// 只从配置的公开仓库读取 GitHub Release。更新失败时留在上次验证通过的版本。
import {existsSync,mkdirSync,readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {compare,digest,download,entry,installArchive,versionPattern,zip} from './archive.mjs'

export function repositoryName(value){
  const repo=value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/i,'')
  if(!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/[a-z0-9_][a-z0-9_.-]{0,99}$/i.test(repo)||repo.endsWith('.'))
    throw Error('请指定公开 GitHub 仓库，格式为 账号/仓库名。')
  return repo
}

export async function resolveServer(repository,unzipSync,{home=homedir(),request=fetch}={}){
  const repo=repositoryName(repository)
  const url='https://github.com/'+repo+'/releases/latest/download/'
  const cache=join(home,'.zzb-ai','github',digest(repo.toLowerCase()).slice(0,16))
  mkdirSync(cache,{recursive:true})
  const installed=readdirSync(cache,{withFileTypes:true}).filter(d=>d.isDirectory()&&versionPattern.test(d.name)&&
    existsSync(join(cache,d.name,entry))&&existsSync(join(cache,d.name,'.zzb-sha256')))
    .map(d=>d.name).sort(compare).at(-1)
  const current=installed&&join(cache,installed)
  try{
    const sums=await download(url+'SHA256SUMS.txt',65536,current?3500:15000,request,{github:true,retry:!current})
    const hash=sums.toString('utf8').match(/^([a-f0-9]{64})  local-stdio\.zip\r?$/m)?.[1]
    if(!hash)throw Error('GitHub Release 中缺少运行包校验值')
    if(current&&readFileSync(join(current,'.zzb-sha256'),'utf8')===hash)return join(current,entry)
    const bytes=await download(url+zip,32*1024*1024,30000,request,{github:true,retry:!current})
    return installArchive({bytes,hash,cache,unzipSync,installed})
  }catch(error){
    if(!current)throw Error('至尊宝AI插件首次安装失败，请检查 GitHub Release 和网络。'+error.message)
    console.error('至尊宝AI插件暂用 '+installed+'。'+error.message)
    return join(current,entry)
  }
}

export async function start(repository,unzipSync){
  const server=await resolveServer(repository,unzipSync)
  await import(pathToFileURL(server).href)
}
