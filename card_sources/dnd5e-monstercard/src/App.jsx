import React, { useState, useEffect, useMemo, useRef } from 'react'
import './App.css'
import { useGlobalProperty } from '../hooks/useGlobalProperty'
import { MonsterHeader }  from './components/MonsterHeader'
import { AttributesPanel } from './components/AttributesPanel'
import { CombatStats }     from './components/CombatStats'
import { DefensesPanel }   from './components/DefensesPanel'
import { TraitsPanel }     from './components/TraitsPanel'
import { ActionsPanel }    from './components/ActionsPanel'
import { RollModeSwitch }  from './components/RollModeSwitch'
import { withRollMode }    from '../../dnd5e-nordvikcard/src/rollMode'

function App({ Api }) {
  const [gameId, setGameId] = useState(null)

  useEffect(() => {
    const fetchGameId = async () => {
      const id = await Api.ClientMediator.sendCommandAsync('Game', 'GetGameId')
      setGameId(id ?? 'fallback')
    }
    fetchGameId()
  }, [Api])

  if (!gameId) return <div className="monster_loading">Loading…</div>
  return <AppInner Api={Api} gameId={gameId} />
}

function AppInner({ Api: cardApi, gameId }) {
  // Every roll goes through this Api: it adds advantage or disadvantage to the next d20 roll,
  // and marks it as a monster's (5E Settings can hide those from players).
  const [rollMode, setRollMode] = useState('normal')
  const rollModeRef = useRef(rollMode)
  rollModeRef.current = rollMode
  const Api = useMemo(() => withRollMode(cardApi, () => rollModeRef.current, () => setRollMode('normal'), { monster: 'true' }), [cardApi])

  const [configRaw] = useGlobalProperty([Api, 'dnd5e_config', null, gameId])

  let config = null
  if (configRaw) {
    try {
      config = typeof configRaw === 'string' ? JSON.parse(configRaw) : configRaw
    } catch { /* use null fallback */ }
  }

  return (
    <div className="dnd5e_card monster_card">
      <RollModeSwitch mode={rollMode} setMode={setRollMode} />
      <MonsterHeader Api={Api} />
      <AttributesPanel Api={Api} config={config} />
      <div className="monster_mid_row">
        <CombatStats Api={Api} />
        <DefensesPanel Api={Api} />
      </div>
      <TraitsPanel Api={Api} />
      <ActionsPanel Api={Api} />
    </div>
  )
}

export default App
