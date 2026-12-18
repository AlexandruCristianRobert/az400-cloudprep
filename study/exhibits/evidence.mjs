export {chart, code, flow, table} from '../../practice/author.mjs'

// Zero-based indices count content rows, excluding the table header.
export const highlight = (exhibit, ...focus) => ({...exhibit, focus})
