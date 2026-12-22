import { useEffect, useMemo, useRef, useState } from "react";
import { DuelEngine, type ResponseOption } from "./game/duelEngine";
import { buildDeck } from "./game/decks";
import {
  cpuPickAttack,
  cpuPickResponse,
  cpuPlayMainPhase,
  nextPosition,
} from "./game/cpuAI";
import {
  PHASE_LABELS,
  type CardDef,
  type FieldMonster,
  type FieldSpell,
  type PlayerState,
} from "./game/boardModel";
import { effectiveAtk, effectiveDef, tributesRequired } from "./game/tcgCoreRules";

type Selection =
  | { kind: "hand"; index: number }
  | { kind: "monster"; index: number }
  | null;

type View = "menu" | "duel";

interface ResponseModal {
  window: "attack" | "summon";
  options: ResponseOption[];
}

function CardImage({ card, faceDown }: { card: CardDef; faceDown?: boolean }) {
  if (faceDown) {
    return <div className="card card-back">?</div>;
  }
  if (!card.image) {
    // Tokens and other image-less cards get a styled fallback.
    return (
      <div className="card token-card">
        <div className="card-name">{card.name}</div>
      </div>
    );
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
  fieldSpell,
  reveal,
}: {
  slot: FieldMonster;
  onClick?: () => void;
  highlight?: boolean;
  fieldSpell: CardDef | null;
  reveal: boolean;
}) {
  const baseAtk = slot.card.atk ?? 0;
  const baseDef = slot.card.def ?? 0;
  const effAtk = effectiveAtk(slot.card, fieldSpell);
  const effDef = effectiveDef(slot.card, fieldSpell);
  const boosted = effAtk > baseAtk || effDef > baseDef;

  let stats: string;
  if (slot.faceDown) {
    stats = reveal ? `DEF ${slot.card.def ?? "?"}` : "?";
  } else {
    stats = `${effAtk}/${effDef}`;
  }

  return (
    <div
      className={`zone monster-zone ${slot.position === "DEF" ? "def" : "atk"} ${
        slot.faceDown ? "facedown" : ""
      } ${highlight ? "hl" : ""}`}
      onClick={onClick}
    >
      <CardImage card={slot.card} faceDown={slot.faceDown} />
      <div className={`monster-stats ${boosted && !slot.faceDown ? "buff" : ""}`}>
        {stats}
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
    return (
      <div
        className={`zone spell-zone ${highlight ? "hl" : ""}`}
        onClick={onClick}
      />
    );
  }
  return (
    <div
      className={`zone spell-zone ${slot.faceDown ? "facedown" : ""} ${
        highlight ? "hl" : ""
      }`}
      onClick={onClick}
    >
      <CardImage card={slot.card} faceDown={slot.faceDown} />
    </div>
  );
}

function PlayerBoard({
  player,
  isOpponent,
  onMonsterClick,
  onSpellClick,
  onHandClick,
  selectedHand,
  attackMode,
  eligibleOwn,
}: {
  player: PlayerState;
  isOpponent: boolean;
  onMonsterClick?: (i: number) => void;
  onSpellClick?: (i: number) => void;
  onHandClick?: (i: number) => void;
  selectedHand?: number | null;
  attackMode: boolean;
  eligibleOwn?: Set<number>;
}) {
  const fieldSpellCard = player.fieldSpell?.card ?? null;
  return (
    <div className={`board ${isOpponent ? "opponent" : "self"}`}>
      <div className="row info-row">
        <span className="lp">LP {player.lifePoints}</span>
        <span className="deck-count">Deck {player.deck.length}</span>
        <span className="gy-count">GY {player.graveyard.length}</span>
        <span className="name">{player.name}</span>
      </div>

      <div className="row monster-row">
        {player.monsters.map((m, i) =>
          m ? (
            <MonsterSlot
              key={i}
              slot={m}
              fieldSpell={fieldSpellCard}
              reveal={!isOpponent}
              highlight={
                isOpponent
                  ? attackMode
                  : !!eligibleOwn?.has(i)
              }
              onClick={() => onMonsterClick?.(i)}
            />
          ) : (
            <div
              key={i}
              className={`zone monster-zone ${
                isOpponent && attackMode ? "hl" : ""
              }`}
              onClick={() => onMonsterClick?.(i)}
            />
          )
        )}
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
  const [modal, setModal] = useState<ResponseModal | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const refresh = () => setTick((t) => t + 1);

  // --- CPU driver scheduling ---------------------------------------
  const genRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const stepRef = useRef<(() => void) | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  const later = (ms: number, fn: () => void) => {
    const gen = genRef.current;
    const t = window.setTimeout(() => {
      if (gen === genRef.current) fn();
    }, ms);
    timersRef.current.push(t);
  };

  const cancelTimers = () => {
    genRef.current += 1;
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    stepRef.current = null;
  };

  useEffect(
    () => () => {
      genRef.current += 1;
      timersRef.current.forEach((t) => clearTimeout(t));
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    },
    []
  );

  const showHint = (msg: string) => {
    setHint(msg);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setHint(null), 3200);
  };

  const s = engine.state;
  const myTurn = s.currentPlayer === 0 && s.winner === null;

  const clearSelection = () => {
    setSelection(null);
    setAttackMode(false);
  };

  // --- Duel lifecycle ------------------------------------------------
  const startDuel = () => {
    cancelTimers();
    engine.newDuel({
      playerName: "You",
      opponentName: "CPU",
      playerDeck: buildDeck(40, 0),
      opponentDeck: buildDeck(40, 1),
      seed: Math.floor(Math.random() * 1e9),
    });
    // Player goes first: skip DP and SP so the duel starts in Main Phase 1.
    engine.nextPhase();
    engine.nextPhase();
    setSelection(null);
    setAttackMode(false);
    setModal(null);
    setView("duel");
    refresh();
  };

  const continueDuel = () => {
    cancelTimers();
    if (!engine.load()) return;
    setSelection(null);
    setAttackMode(false);
    setModal(null);
    setView("duel");
    refresh();
    const st = engine.state;
    if (st.winner !== null) return;
    if (st.currentPlayer === 1) {
      driveCpu();
    } else {
      // Resume a saved duel that was still in DP/SP.
      let g = 0;
      while (
        engine.state.currentPlayer === 0 &&
        (engine.state.phase === "DP" || engine.state.phase === "SP") &&
        engine.state.winner === null &&
        g++ < 6
      ) {
        engine.nextPhase();
      }
      refresh();
    }
  };

  const quitToMenu = () => {
    cancelTimers();
    setModal(null);
    clearSelection();
    setView("menu");
    refresh();
  };

  // --- CPU turn driver ------------------------------------------------
  const resumeDriver = (ms: number) =>
    later(ms, () => {
      if (engine.state.winner !== null) return;
      if (
        engine.state.currentPlayer === 1 &&
        engine.state.phase === "MP1" &&
        engine.windowOpen === false
      ) {
        // Summon-response modal closed during the CPU Main Phase → Battle.
        engine.nextPhase();
        refresh();
        later(450, () => stepRef.current?.());
        return;
      }
      stepRef.current?.();
    });

  const driveCpu = () => {
    if (engine.state.winner !== null) return;
    if (engine.state.currentPlayer !== 1) return;
    if (stepRef.current) return; // already running

    const step = () => {
      stepRef.current = step;
      const st = engine.state;
      if (st.winner !== null) return;
      if (engine.windowOpen) return; // the response modal owns the flow
      const cur = st.currentPlayer;
      const phase = st.phase;

      if (cur === 1) {
        if (phase === "DP" || phase === "SP") {
          engine.nextPhase();
          refresh();
          later(450, step);
          return;
        }
        if (phase === "MP1") {
          cpuPlayMainPhase(engine);
          refresh();
          const opts = engine.availableResponses(0);
          if (engine.windowOpen && opts.length > 0) {
            setModal({ window: "summon", options: opts });
            return;
          }
          if (engine.windowOpen) engine.closeResponseWindow();
          later(700, () => {
            if (engine.state.winner !== null) return;
            if (engine.state.currentPlayer !== 1) return;
            engine.nextPhase(); // → Battle Phase
            refresh();
            later(450, step);
          });
          return;
        }
        if (phase === "BP") {
          const atk = cpuPickAttack(engine);
          if (!atk) {
            engine.nextPhase(); // → Main Phase 2
            refresh();
            later(500, step);
            return;
          }
          engine.declareAttack(1, atk.zone, atk.target);
          refresh();
          const opts = engine.availableResponses(0);
          if (opts.length > 0) {
            setModal({ window: "attack", options: opts });
            return;
          }
          engine.resolveAttack();
          refresh();
          if (engine.state.winner !== null) return;
          later(950, step);
          return;
        }
        if (phase === "MP2") {
          engine.nextPhase(); // → End Phase
          refresh();
          later(450, step);
          return;
        }
        if (phase === "EP") {
          engine.nextPhase(); // → player's Draw Phase
          refresh();
          later(550, step);
          return;
        }
        return;
      }

      // Player's turn: auto-advance Draw/Standby, then hand over control.
      if (phase === "DP" || phase === "SP") {
        engine.nextPhase();
        refresh();
        later(400, step);
        return;
      }
      stepRef.current = null; // Main Phase 1 — the human plays now
    };

    stepRef.current = step;
    step();
  };

  // --- Player actions -------------------------------------------------
  const onHandClick = (index: number) => {
    if (!myTurn || modal || engine.windowOpen) return;
    setAttackMode(false);
    setSelection({ kind: "hand", index });
    refresh();
  };

  const summonSelected = (mode: "summon" | "set") => {
    if (selection?.kind !== "hand") return;
    const idx = selection.index;
    const card = s.players[0].hand[idx];
    if (!card) {
      clearSelection();
      return;
    }

    let ok = false;
    if (card.type === "Monster") {
      ok = engine.summon(0, idx, mode);
      if (!ok) {
        const own = s.players[0].monsters.filter((m) => m !== null).length;
        const need = tributesRequired(card.level);
        if (s.normalSummoned) showHint("You already Normal Summoned this turn.");
        else if (own < need)
          showHint(`You need ${need} Tribute monster(s) first.`);
        else if (s.players[0].monsters.every((m) => m !== null))
          showHint("Your Monster Zones are full.");
        else showHint("Cannot summon right now.");
      }
    } else {
      ok = engine.setSpellTrap(0, idx);
      if (!ok) showHint("No free Spell/Trap Zone.");
    }

    clearSelection();

    // The CPU may respond to our summon with a trap (auto-decided).
    if (engine.windowOpen && engine.state.responseWindow === "summon") {
      const opts = engine.availableResponses(1);
      if (opts.length > 0) {
        const pick = cpuPickResponse(engine, 1);
        if (pick !== null) engine.activateResponse(1, pick);
      }
      engine.closeResponseWindow();
    }
    refresh();
  };

  const activateSelectedFromHand = () => {
    if (selection?.kind !== "hand") return;
    const idx = selection.index;
    const ok = engine.activateFromHand(0, idx);
    if (!ok) showHint("No valid target for that card.");
    clearSelection();
    refresh();
  };

  const onMyMonsterClick = (zone: number) => {
    if (!myTurn || modal || engine.windowOpen) return;
    const m = s.players[0].monsters[zone];
    if (!m) return;

    if (s.phase === "BP") {
      if (!engine.eligibleAttackers(0).includes(zone)) {
        if (m.faceDown) showHint("Face-down monsters cannot attack.");
        else if (m.hasAttacked) showHint("This monster already attacked.");
        else if (m.positionChanged)
          showHint("This monster changed position this turn.");
        else if (m.position === "DEF")
          showHint("Only Attack-position monsters can attack.");
        return;
      }
      setAttackMode(true);
      setSelection({ kind: "monster", index: zone });
      refresh();
      return;
    }

    if (s.phase === "MP1" || s.phase === "MP2") {
      setAttackMode(false);
      setSelection({ kind: "monster", index: zone });
      refresh();
    }
  };

  const changeSelectedPosition = () => {
    if (selection?.kind !== "monster") return;
    const m = s.players[0].monsters[selection.index];
    if (!m) return;
    const to = nextPosition(m);
    const ok = engine.changePosition(0, selection.index, to);
    if (!ok) showHint("This monster cannot change position right now.");
    clearSelection();
    refresh();
  };

  const doAttack = (target: number) => {
    if (selection?.kind !== "monster") return;
    const az = selection.index;
    const ok = engine.declareAttack(0, az, target);
    if (!ok) {
      showHint("Cannot attack with that monster.");
      clearSelection();
      refresh();
      return;
    }

    // CPU trap response (auto-decided, applied before damage resolves).
    const opts = engine.availableResponses(1);
    if (opts.length > 0) {
      const pick = cpuPickResponse(engine, 1);
      if (pick !== null) engine.activateResponse(1, pick);
    }
    engine.resolveAttack();
    clearSelection();
    refresh();
  };

  const onOppMonsterClick = (zone: number) => {
    if (!attackMode || selection?.kind !== "monster") return;
    const om = s.players[1].monsters[zone];
    if (om) {
      doAttack(zone);
      return;
    }
    const anyMonster = s.players[1].monsters.some((m) => m !== null);
    if (!anyMonster) doAttack(-1); // empty zone on an empty field = direct
  };

  const activateBackrow = (zone: number) => {
    if (!myTurn || modal || engine.windowOpen) return;
    const fs = s.players[0].spells[zone];
    if (!fs) return;
    if (!fs.faceDown) {
      showHint(`${fs.card.name} is already face-up.`);
      return;
    }
    const ok = engine.activateSet(0, zone);
    if (!ok) {
      if (fs.card.type === "Trap" && fs.card.id !== "call-of-the-haunted") {
        showHint(
          `${fs.card.name} can only be activated when your opponent attacks or summons.`
        );
      } else {
        showHint(`Cannot activate ${fs.card.name} right now.`);
      }
    }
    refresh();
  };

  const nextPhaseClick = () => {
    if (!myTurn || modal || engine.windowOpen) return;
    if (!engine.nextPhase()) return;
    clearSelection();
    refresh();
    if (engine.state.currentPlayer === 1) {
      driveCpu();
      return;
    }
    // Safety: auto-advance the player's own DP/SP (e.g. loaded saves).
    let g = 0;
    while (
      engine.state.currentPlayer === 0 &&
      (engine.state.phase === "DP" || engine.state.phase === "SP") &&
      engine.state.winner === null &&
      g++ < 6
    ) {
      engine.nextPhase();
    }
    refresh();
  };

  // --- Response modal --------------------------------------------------
  const respondToModal = (zone: number) => {
    if (!modal) return;
    const kind = modal.window;
    engine.activateResponse(0, zone);
    setModal(null);
    refresh();
    if (kind === "attack") {
      engine.resolveAttack();
      refresh();
      if (engine.state.winner === null) resumeDriver(900);
    } else {
      resumeDriver(700);
    }
  };

  const skipModal = () => {
    if (!modal) return;
    const kind = modal.window;
    engine.closeResponseWindow();
    setModal(null);
    refresh();
    if (kind === "attack") {
      engine.resolveAttack();
      refresh();
      if (engine.state.winner === null) resumeDriver(900);
    } else {
      resumeDriver(700);
    }
  };

  // --- Views ------------------------------------------------------------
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
          device. 51 official cards · real battle rules · trap windows · CPU
          opponent.
        </p>
      </div>
    );
  }

  const sel =
    selection?.kind === "hand" ? s.players[0].hand[selection.index] : null;
  const myMonster =
    selection?.kind === "monster"
      ? s.players[0].monsters[selection.index]
      : null;

  const eligibleOwn =
    myTurn && s.phase === "BP" && !modal
      ? new Set(engine.eligibleAttackers(0))
      : new Set<number>();

  const oppFieldEmpty = s.players[1].monsters.every((m) => m === null);

  // Hand-selection legality helpers.
  let canSummonNow = false;
  let summonBlockReason = "";
  if (sel && selection?.kind === "hand" && sel.type === "Monster" && myTurn) {
    const own = s.players[0].monsters.filter((m) => m !== null).length;
    const need = tributesRequired(sel.level);
    const zoneFree = s.players[0].monsters.some((m) => m === null);
    if (s.normalSummoned) summonBlockReason = "Summon already used this turn";
    else if (!zoneFree && need === 0) summonBlockReason = "Monster Zones full";
    else if (own < need) summonBlockReason = `Needs ${need} Tribute(s)`;
    else canSummonNow = true;
  }

  // Position-change legality for the selected own monster.
  let canChangePos = false;
  let changePosLabel = "";
  if (
    myMonster &&
    selection?.kind === "monster" &&
    myTurn &&
    (s.phase === "MP1" || s.phase === "MP2")
  ) {
    const m = myMonster;
    const to = nextPosition(m);
    if (!m.positionChanged) {
      if (m.faceDown && m.summonedThisTurn) {
        /* set this turn — no flip yet */
      } else if (m.specialSummoned && m.summonedThisTurn) {
        /* special summoned this turn — locked */
      } else if (m.position === to && !m.faceDown) {
        /* already there */
      } else {
        canChangePos = true;
        changePosLabel = m.faceDown
          ? "Flip Summon"
          : to === "DEF"
            ? "Change to DEF"
            : "Change to ATK";
      }
    }
  }

  return (
    <div className="app duel">
      <div className="topbar">
        <span className="phase">
          {PHASE_LABELS[s.phase]} · Turn {s.turn}
        </span>
        <span className="turn-of">
          {s.players[s.currentPlayer].name}'s turn
        </span>
        {s.attackLocked && <span className="lock-badge">⚔ no attack</span>}
        <button
          className="sm-btn"
          onClick={nextPhaseClick}
          disabled={!myTurn || !!modal || engine.windowOpen}
        >
          Next Phase
        </button>
        <button className="sm-btn danger" onClick={quitToMenu}>
          Menu
        </button>
      </div>

      <PlayerBoard
        player={s.players[1]}
        isOpponent
        attackMode={attackMode}
        onMonsterClick={onOppMonsterClick}
      />

      <PlayerBoard
        player={s.players[0]}
        isOpponent={false}
        attackMode={attackMode}
        eligibleOwn={eligibleOwn}
        onMonsterClick={onMyMonsterClick}
        onSpellClick={activateBackrow}
        onHandClick={onHandClick}
        selectedHand={selection?.kind === "hand" ? selection.index : null}
      />

      {selection?.kind === "hand" && sel && (
        <div className="action-bar">
          <div className="sel-info">
            <span className="sel-name">{sel.name}</span>
            <span className="sel-desc">{sel.description}</span>
          </div>
          {sel.type === "Monster" ? (
            <>
              <button disabled={!canSummonNow} onClick={() => summonSelected("summon")}>
                Summon
              </button>
              <button disabled={!canSummonNow} onClick={() => summonSelected("set")}>
                Set
              </button>
              {summonBlockReason && (
                <span className="hint-inline">{summonBlockReason}</span>
              )}
            </>
          ) : sel.type === "Spell" ? (
            <>
              <button onClick={activateSelectedFromHand}>Activate</button>
              <button onClick={() => summonSelected("set")}>Set</button>
            </>
          ) : (
            <button onClick={() => summonSelected("set")}>Set</button>
          )}
          <button className="ghost" onClick={clearSelection}>
            Cancel
          </button>
        </div>
      )}

      {selection?.kind === "monster" && myMonster && !attackMode && (
        <div className="action-bar">
          <div className="sel-info">
            <span className="sel-name">
              {myMonster.faceDown ? "Face-down Monster" : myMonster.card.name}
            </span>
            {!myMonster.faceDown && (
              <span className="sel-desc">{myMonster.card.description}</span>
            )}
          </div>
          {canChangePos && (
            <button onClick={changeSelectedPosition}>{changePosLabel}</button>
          )}
          <button className="ghost" onClick={clearSelection}>
            Cancel
          </button>
        </div>
      )}

      {attackMode && selection?.kind === "monster" && (
        <div className="action-bar">
          <span className="sel-name">
            Select an opponent monster to attack
            {oppFieldEmpty ? " — or attack directly" : ""}
          </span>
          {oppFieldEmpty && (
            <button onClick={() => doAttack(-1)}>Direct Attack</button>
          )}
          <button className="ghost" onClick={clearSelection}>
            Cancel
          </button>
        </div>
      )}

      {s.winner !== null && (
        <div className="winner-banner">
          {s.players[s.winner].name} wins!{" "}
          <button onClick={startDuel}>New Duel</button>
          <button className="ghost" onClick={quitToMenu}>
            Menu
          </button>
        </div>
      )}

      <div className="log">
        {s.log.slice(0, 8).map((line, i) => (
          <div key={i} className="log-line">
            {line}
          </div>
        ))}
      </div>

      {hint && <div className="hint-toast">{hint}</div>}

      {modal && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>⚠️ Trap Response</h3>
            <p>
              {modal.window === "attack"
                ? "Your opponent declared an attack!"
                : "Your opponent summoned a monster!"}
            </p>
            <div className="modal-options">
              {modal.options.map((o) => (
                <button
                  key={o.zone}
                  className="modal-opt"
                  onClick={() => respondToModal(o.zone)}
                >
                  <strong>{o.card.name}</strong>
                  <span>{o.card.description}</span>
                </button>
              ))}
            </div>
            <button className="modal-skip" onClick={skipModal}>
              Continue without activating
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
