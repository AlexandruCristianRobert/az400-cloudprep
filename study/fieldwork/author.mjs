export { chart, code, flow, table } from '../../practice/author.mjs'

// Keep each action beside its consequence so edits can't detach the answer key.
export const retry = (text, feedback) => ({ text, feedback })
export const solve = (text, feedback) => ({ text, feedback, solves: true })

export function step(title, task, hint, exhibit, ...actions) {
  if (actions.filter(action => action.solves).length !== 1) {
    throw new Error(`Expected one solution for "${title}"`)
  }
  const correct = actions.findIndex(action => action.solves)
  const choices = actions.map(({ text, feedback }) => ({ text, feedback }))
  return { title, task, hint, exhibit, choices, correct, success: choices[correct].feedback }
}
