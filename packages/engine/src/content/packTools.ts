// Pack checking for build tools (`npm run pack:check`, issue #3). Importing
// this registers the shared base content first (catalog.ts), so a pack is
// checked against the same ids the app knows: the base content plus its own.
import './catalog'

export { checkPack, layoutOf } from '../engine/packCheck'
export { layoutProblems, PACK_FORMAT } from '../engine/packFormat'
