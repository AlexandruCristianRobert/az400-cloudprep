/** A single audio element keeps consecutive clips in the same playback session. */
export function createNarrator({say,report}) {
  const player = new Audio()
  const base = new URL('./voice/', document.baseURI).href
  let worker, objectURL, serial = 0

  function release() {
    if(objectURL) URL.revokeObjectURL(objectURL)
    objectURL = null
  }

  function cancel() {
    serial++
    player.onended = player.onerror = null
    player.pause()
    player.removeAttribute('src')
    player.load()
    release()
    if(worker) {
      worker.onmessage = worker.onerror = null
      worker.postMessage(null)
    }
  }

  function play({clips,quiz}, rate) {
    const id = ++serial
    const queue = [...clips]
    let playing = false
    let done = !quiz
    let waiting = 'Preparing quiz narration…'

    function failed(error) {
      if(serial!==id) return
      console.warn('Narrator playback failed',error)
      cancel()
      say(false)
      report(error?.name==='NotAllowedError' ? 'Tap play again to allow audio.' :
        'Couldn’t load the video narrator. Check your connection and try again.')
    }

    function next() {
      if(serial!==id || playing) return
      release()
      if(!queue.length) {
        if(done) {
          say(false)
          report('')
        } else report(waiting)
        return
      }
      const source=queue.shift()
      if(typeof source==='string') player.src=base+source+'.mp3'
      else {
        objectURL=URL.createObjectURL(source)
        player.src=objectURL
      }
      playing=true
      report('')
      player.playbackRate=rate
      player.play().catch(failed)
    }
    player.onerror=()=>failed(player.error)
    player.onended=()=>{playing=false;next()}
    say(true)
    next()
    if(!quiz) return
    try {
      worker ??= new Worker(new URL('./quiz-speech.worker.js',import.meta.url),{type:'module'})
      worker.onerror=event=>{
        worker.terminate()
        worker=null
        failed(event.message)
      }
      worker.onmessage=({data})=>{
        if(id!==serial || (data.job!=null && data.job!==id)) return
        if(data.error) return failed(data.error)
        if(data.status) waiting=data.status
        if(data.source) queue.push(data.source)
        if(data.done) done=true
        next()
      }
      worker.postMessage({...quiz,base,key:id})
    } catch (error) { failed(error) }
  }
  return {play,cancel,dispose(){cancel();worker?.terminate()}}
}
