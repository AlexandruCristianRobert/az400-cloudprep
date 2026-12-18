import React from 'react'
import {ChevronRight} from 'lucide-react'
import {useApp} from '../shared'

export const solvedCount=(state,sim)=>sim.levels.filter((_,i)=>state.simulations?.[sim.id]?.[i]?.solved).length

export function SimulationLink({sim}) {
  const {state}=useApp()
  return <a className="line cp-sim-link" href={'#/practice/'+sim.id}>
    <img width="80" height="45" loading="lazy" src={'./practice/'+sim.id+'.webp'} alt=""/>
    <span>{sim.title}<small>Simulation · {solvedCount(state,sim)} of {sim.levels.length} solved</small></span>
    <ChevronRight/>
  </a>
}
