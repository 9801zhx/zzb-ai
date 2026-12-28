import {unzipSync} from './fflate.mjs'
import {start} from './runtime.mjs'
const repository="9801zhx/zzb-ai"
try{
  if(!repository)throw Error('未配置 GitHub 仓库。请发布者填写 mcp/package.json 的 githubRepository 后重新构建。')
  await start(repository,unzipSync,process.argv[1])
}catch(error){console.error(error.message);process.exitCode=1}
