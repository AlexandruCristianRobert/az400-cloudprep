import collaboration from './collaboration.mjs'
import build from './build.mjs'
import release from './release.mjs'
import operations from './operations.mjs'

export default {
  ...collaboration,
  ...build,
  ...release,
  ...operations
}
