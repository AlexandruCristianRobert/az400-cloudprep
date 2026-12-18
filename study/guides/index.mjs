import processes from './processes.mjs'
import source from './source.mjs'
import build from './build.mjs'
import yaml from './yaml.mjs'
import release from './release.mjs'
import infrastructure from './infrastructure.mjs'
import security from './security.mjs'
import monitoring from './monitoring.mjs'

export default {
  ...processes,
  ...source,
  ...build,
  ...yaml,
  ...release,
  ...infrastructure,
  ...security,
  ...monitoring
}
