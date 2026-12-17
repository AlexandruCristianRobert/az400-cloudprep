import {createHash} from 'node:crypto'
import {readFile, writeFile} from 'node:fs/promises'

// The Pages artifact includes the model, while a checkout stays lightweight.
const name = 'kokoro-v1.0.int8.onnx'
const path = new URL('../public/voice/'+name, import.meta.url)
const expected = '6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb'
const hash = data => createHash('sha256').update(data).digest('hex')
const local = await readFile(path).catch(e=>{ if(e.code!=='ENOENT') throw e })
if (!local || hash(local)!==expected) {
  console.log('Fetching the quiz narrator model (92 MB)…')
  const response = await fetch('https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'+name)
  if (!response.ok) throw new Error('Quiz voice download failed ('+response.status+')')
  const data = new Uint8Array(await response.arrayBuffer())
  if (hash(data)!==expected) throw new Error('Unexpected quiz voice model digest')
  await writeFile(path,data)
}
