import { useMemo, useState } from "react";
import { DuelEngine } from "./game/duelEngine";
import { buildDeck } from "./game/decks";
import {
  PHASE_LABELS,
  type CardDef,
  type FieldMonster,
  type FieldSpell,
  type PlayerState,
} from "./game/boardModel";

type Selection =
  | { kind: "hand"; index: number }
  | { kind: "monster"; index: number }
  | null;

type View = "menu" | "duel";

function CardImage({ card, faceDown }: { card: CardDef; faceDown?: boolean }) {
  if (faceDown) {
    return <div className="card card-back">?</div>;
  }
  return (
    <div className="card">
      <img
        src={card.image}
        alt={card.name}
        loading="lazy"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
      <div className="card-name">{card.name}</div>
    </div>
  );
}

function MonsterSlot({
  slot,
  onClick,
  highlight,
}: {
  slot: FieldMonster | null;
  onClick?: () => void;
  highlight?: boolean;
}) {
  if (!slot) {
    return <div className={`zone monster-zone ${highlight ? "hl" : ""}`} onClick={onClick} />;
  }
  return (
    <div
      className={`zone monster-zone ${slot.position === "DEF" ? "def" : "atk"} ${
        slot.faceDown ? "facedown" : ""
      } ${highlight ? "hl" : ""}`}
      onClick={onClick}
    >
      <CardImage card={slot.card} faceDown={slot.faceDown} />
      <div className="monster-stats">
        {slot.card.atk ?? "?"}/{slot.card.def ?? "?"}
      </div>
    </div>
  );
}

function SpellSlot({
  slot,
  onClick,
  highlight,
}: {
  slot: FieldSpell | null;
  onClick?: () => void;
  highlight?: boolean;
}) {
  if (!slot) {
    return <div className={`zone spell-zone ${highlight ? "hl" : ""}`} onClick={onClick} />;
  }
  return (
    <div
      className={`zone spell-zone ${slot.faceDown ? "facedown" : ""} ${highlight ? "hl" : ""}`}
      onClick={onClick}
    >
      <CardImage card={slot.card} faceDown={slot.faceDown} />
    </div>
  );
}

function PlayerBoard({
  player,
  isOpponent,
  currentPlayer,
  onMonsterClick,
  onSpellClick,
  onHandClick,
  selectedHand,
  attackMode,
}: {
  player: PlayerState;
  isOpponent: boolean;
  currentPlayer: 0 | 1;
  onMonsterClick?: (i: number) => void;
  onSpellClick?: (i: number) => void;
  onHandClick?: (i: number) => void;
  selectedHand?: number | null;
  attackMode: boolean;
}) {
  return (
    <div className={`board ${isOpponent ? "opponent" : "self"}`}>
      <div className="row info-row">
        <span className="lp">LP {player.lifePoints}</span>
        <span className="deck-count">Deck {player.deck.length}</span>
        <span className="gy-count">GY {player.graveyard.length}</span>
        <span className="name">{player.name}</span>
      </div>

      <div className="row monster-row">
        {player.monsters.map((m, i) => (
          <MonsterSlot
            key={i}
            slot={m}
            highlight={attackMode && isOpponent && !!m && !m.faceDown}
            onClick={() => onMonsterClick?.(i)}
          />
        ))}
      </div>

      <div className="row spell-row">
        {player.spells.map((sp, i) => (
          <SpellSlot key={i} slot={sp} onClick={() => onSpellClick?.(i)} />
        ))}
        <div className="field-spell">
          {player.fieldSpell ? (
            <SpellSlot slot={player.fieldSpell} />
          ) : (
            <div className="zone field-zone" />
          )}
        </div>
      </div>

      {!isOpponent && (
        <div className="row hand-row">
          {player.hand.map((c, i) => (
            <div
              key={i}
              className={`hand-card selectable ${
                selectedHand === i ? "selected" : ""
              }`}
              onClick={() => onHandClick?.(i)}
            >
              <CardImage card={c} />
            </div>
          ))}
        </div>
      )}

      {isOpponent && (
        <div className="row hand-row">
          {player.hand.map((_c, i) => (
            <div key={i} className="hand-card">
              <div className="card card-back">?</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function App() {
  const engine = useMemo(() => new DuelEngine(), []);
  const [view, setView] = useState<View>("menu");
  const [, setTick] = useState(0);
  const [selection, setSelection] = useState<Selection>(null);
  const [attackMode, setAttackMode] = useState(false);
  const refresh = () => setTick((t) => t + 1);

  const s = engine.state;

  const startDuel = () => {
    engine.newDuel({
      playerName: "You",
      opponentName: "CPU",
      playerDeck: buildDeck(40),
      opponentDeck: buildDeck(40),
      seed: Math.floor(Math.random() * 1e9),
    });
    setSelection(null);
    setAttackMode(false);
    setView("duel");
    refresh();
  };

  const continueDuel = () => {
    if (engine.load()) {
      setView("duel");
      refresh();
    }
  };

  const newDuel = () => {
    engine.clearSave();
    setView("menu");
    setSelection(null);
    setAttackMode(false);
    refresh();
  };

  const onHandClick = (index: number) => {
    if (s.currentPlayer !== 0 || s.winner !== null) return;
    setAttackMode(false);
    setSelection({ kind: "hand", index });
    refresh();
  };

  const summonSelected = (mode: "summon" | "set") => {
    if (selection?.kind !== "hand") return;
    const card = s.players[0].hand[selection.index];
    if (!card) return;
    if (card.type === "Monster") engine.summon(0, selection.index, mode);
    else engine.setSpellTrap(0, selection.index);
    setSelection(null);
    refresh();
  };

  const activateSpell = (zone: number) => {
    engine.activateSpellTrap(0, zone);
    refresh();
  };

  const onMyMonsterClick = (zone: number) => {
    if (s.currentPlayer !== 0 || s.phase !== "BP" || s.winner !== null) return;
    const m = s.players[0].monsters[zone];
    if (!m || m.faceDown || m.hasAttacked) return;
    setSelection({ kind: "monster", index: zone });
    setAttackMode(true);
    refresh();
  };

  const onOppMonsterClick = (zone: number) => {
    if (selection?.kind === "monster" && attackMode) {
      engine.attack(0, selection.index, zone);
      setSelection(null);
      setAttackMode(false);
      refresh();
    }
  };

  const nextPhase = () => {
    engine.nextPhase();
    setSelection(null);
    setAttackMode(false);
    refresh();
  };

  if (view === "menu") {
    return (
      <div className="app menu">
        <h1>Yu-Gi-Oh! Duel Master</h1>
        <p className="subtitle">Offline Edition</p>
        <button className="big-btn" onClick={startDuel}>
          New Duel
        </button>
        {engine.hasSave() && (
          <button className="big-btn secondary" onClick={continueDuel}>
            Continue Saved Duel
          </button>
        )}
        <p className="note">
          No server, no login, no database. Your duel is saved locally on this
          device.
        </p>
      </div>
    );
  }

  const sel =
    selection?.kind === "hand" ? s.players[0].hand[selection.index] : null;

  return (
    <div className="app duel">
      <div className="topbar">
        <span className="phase">
          {PHASE_LABELS[s.phase]} · Turn {s.turn}
        </span>
        <span className="turn-of">
          {s.players[s.currentPlayer].name}'s turn
        </span>
        <button className="sm-btn" onClick={nextPhase}>
          Next Phase
        </button>
        <button className="sm-btn danger" onClick={newDuel}>
          Quit
        </button>
      </div>

      <PlayerBoard
        player={s.players[1]}
        isOpponent
        currentPlayer={s.currentPlayer}
        attackMode={attackMode}
        onMonsterClick={onOppMonsterClick}
      />

      <PlayerBoard
        player={s.players[0]}
        isOpponent={false}
        currentPlayer={s.currentPlayer}
        attackMode={attackMode}
        onMonsterClick={onMyMonsterClick}
        onSpellClick={activateSpell}
        onHandClick={onHandClick}
        selectedHand={
          selection?.kind === "hand" ? selection.index : null
        }
      />

      {selection?.kind === "hand" && sel && (
        <div className="action-bar">
          <span className="sel-name">{sel.name}</span>
          {sel.type === "Monster" ? (
            <>
              <button onClick={() => summonSelected("summon")}>Summon</button>
              <button onClick={() => summonSelected("set")}>Set</button>
            </>
          ) : (
            <button onClick={() => summonSelected("set")}>Set</button>
          )}
          <button onClick={() => setSelection(null)}>Cancel</button>
        </div>
      )}

      {attackMode && (
        <div className="action-bar">
          <span className="sel-name">Select an opponent monster to attack</span>
          <button onClick={() => { setAttackMode(false); setSelection(null); }}>
            Cancel
          </button>
        </div>
      )}

      {s.winner !== null && (
        <div className="winner-banner">
          {s.players[s.winner].name} wins! <button onClick={newDuel}>New Duel</button>
        </div>
      )}

      <div className="log">
        {s.log.slice(0, 8).map((line, i) => (
          <div key={i} className="log-line">
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}
