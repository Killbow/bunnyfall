// @ts-check
// BUNNYFALL: the machine's actions for quest files (src/quests/compile.js writes the lines they read): stages,
// objectives, choices, shared moments, endings, and the `when` triggers on them. Their state is `quest.qs`, saved
// and restored with the quest.

import { ActionTemplate } from '../systems/quest/actions.js';
import { Symbol as QuestSymbol } from '../systems/quest/symbol.js';
import { stageTask, watchTask, endingTask } from './compile.js';
import { OBJECTIVE_KINDS, ENDINGS, MOMENT_VALUE_MAX } from './questLaw.js';
import { momentKnown, setMoment } from './moments.js';
import { qsOf } from './questState.js';
import { noteObjectiveDone } from './partyCredit.js';
import { t } from '../ui/textManager.js';
import './fixedPlaces.js';

export { freshQs, qsOf, readQs, writeQs } from './questState.js';

const sym = (/** @type {string} */ s) => new QuestSymbol(s);

/**
 * Moves a quest to a stage, or to its ending. Objectives start afresh; the stage's own task starts.
 * @param {any} quest
 * @param {string} to
 */
export function enterStage(quest, to) {
  const qs = qsOf(quest);
  if (ENDINGS.includes(to)) { quest.startTask(sym(endingTask(to))); return; }
  if (qs.stage && qs.stage !== to) quest.clearTask(sym(stageTask(qs.stage)));
  else if (qs.stage === to) {
    // Entering the stage the quest is already in starts it over (a guide's "try again" reply): clearing the task
    // rearms its finished actions, and dropping prevTriggered lets them initialise as on a first entry. Without this
    // the task stayed triggered with every action complete, so the reply did nothing.
    const again = quest.getTask(sym(stageTask(to)));
    if (again) { again.clear(); again.prevTriggered = false; }
  }
  qs.stage = to;
  qs.objectives = {};
  quest.startTask(sym(stageTask(to)));
}

const ID = '[a-z][a-z0-9-]*';
const SYM = '[a-zA-Z0-9_.]+';

export class QsStage extends ActionTemplate {
  static typeName = 'QsStage';
  get saveShape() { return [['target']]; }
  constructor(parentQuest) { super(parentQuest); this.target = ''; }
  get pattern() { return new RegExp(`^\\s*stage (?<id>${ID})\\s*$`); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new QsStage(parentQuest);
    a.target = m.groups.id;
    return a;
  }
  update(_caller) {
    this.setComplete();
    enterStage(this.parentQuest, this.target);
  }
}

export class QsObjective extends ActionTemplate {
  static typeName = 'QsObjective';
  get saveShape() { return [['id'], ['kind'], ['ref'], ['n']]; }
  constructor(parentQuest) { super(parentQuest); this.id = ''; this.kind = ''; this.ref = ''; this.n = 1; }
  get pattern() { return new RegExp(`^\\s*objective (?<id>${ID}) (?<kind>${OBJECTIVE_KINDS.join('|')}) (?<ref>\\S+)(?: (?<n>\\d+))?\\s*$`); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new QsObjective(parentQuest);
    a.id = m.groups.id; a.kind = m.groups.kind; a.ref = m.groups.ref; a.n = m.groups.n ? Number(m.groups.n) : 1;
    return a;
  }
  // Never completes: it looks every tick while its stage task runs, and a reached state latches.
  update(_caller) {
    const quest = this.parentQuest;
    const qs = qsOf(quest);
    if (!qs.stage) return;
    if (!(this.id in qs.objectives)) qs.objectives[this.id] = 'open';
    if (qs.objectives[this.id] !== 'open') return;
    if (!quest.getTask(sym(watchTask(qs.stage, this.id)))?.getTriggerValue()) return;
    qs.objectives[this.id] = this.kind === 'protect' ? 'failed' : 'done';
    if (this.kind !== 'protect') noteObjectiveDone(quest, qs.stage, this.id);
  }
}

export class QsChoose extends ActionTemplate {
  static typeName = 'QsChoose';
  get saveShape() { return [['branch'], ['value']]; }
  constructor(parentQuest) { super(parentQuest); this.branch = ''; this.value = ''; }
  get pattern() { return new RegExp(`^\\s*choose (?<b>${ID}) (?<v>[a-z0-9-]+)\\s*$`); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new QsChoose(parentQuest);
    a.branch = m.groups.b; a.value = m.groups.v;
    return a;
  }
  update(_caller) {
    qsOf(this.parentQuest).choices[this.branch] = this.value;
    this.setComplete();
  }
}

export class QsEnding extends ActionTemplate {
  static typeName = 'QsEnding';
  get saveShape() { return [['ending']]; }
  constructor(parentQuest) { super(parentQuest); this.ending = ''; this.allowRearm = false; }
  get pattern() { return /^\s*ending (?<e>success|failure)\s*$/; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new QsEnding(parentQuest);
    a.ending = m.groups.e;
    return a;
  }
  update(_caller) {
    const quest = this.parentQuest;
    const qs = qsOf(quest);
    if (!qs.ending) qs.ending = this.ending;
    if (this.ending === 'success') quest.questSuccess = true;
    this.setComplete();
  }
}

// Sets a shared moment. The first one stands: if another player set it first, the quest goes to `else` instead.
// A resend after a load is safe, since the service answers `set` again to the claimant who holds the moment.
export class QsMoment extends ActionTemplate {
  static typeName = 'QsMoment';
  get saveShape() { return [['key'], ['value'], ['otherwise']]; }
  constructor(parentQuest) { super(parentQuest); this.key = ''; this.value = ''; this.otherwise = ''; this.allowRearm = false; this.sent = false; }
  get pattern() { return new RegExp(`^\\s*moment (?<key>[a-z0-9-]+(?:\\.[a-z0-9-]+){1,3})(?: (?<value>[^\\s]{1,${MOMENT_VALUE_MAX}}))? else (?<else>${ID})\\s*$`); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new QsMoment(parentQuest);
    a.key = m.groups.key; a.value = (m.groups.value ?? '').replace(/_/g, ' '); a.otherwise = m.groups.else;
    return a;
  }
  update(_caller) {
    if (this.sent) return;
    this.sent = true;
    const quest = this.parentQuest;
    Promise.resolve(setMoment(this.key, this.value || null, quest)).then((r) => {
      if (this.isComplete) return;
      if (!r) { this.sent = false; return; }
      this.setComplete();
      if (r.set === false) enterStage(quest, this.otherwise);
    }, () => { this.sent = false; });
  }
}

// A fixed name (the cast's `name`), set as the quest starts and before anyone shows it: a person's name is drawn once,
// when the machine sets them up, and kept in the save from then on. A named building place goes by its name in the
// quest's own words too (`_home_` in a message, its "Where is" topic, the quest log), as it does on its door.
export class QsName extends ActionTemplate {
  static typeName = 'QsName';
  get saveShape() { return [['target'], ['name'], ['kind']]; }
  constructor(parentQuest) { super(parentQuest); this.target = ''; this.name = ''; this.kind = 'npc'; }
  get pattern() { return new RegExp(`^\\s*name (?<kind>npc|place) (?<sym>_${SYM}_) (?<name>[A-Za-z][A-Za-z' .-]*[A-Za-z.])\\s*$`); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new QsName(parentQuest);
    a.target = m.groups.sym; a.name = m.groups.name; a.kind = m.groups.kind;
    return a;
  }
  update(_caller) {
    if (this.kind === 'place') {
      const sd = this.parentQuest.getPlace?.(sym(this.target))?.siteDetails;
      // The key is fileTextKey(slug, 'place', sym), the one the door's plaque reads (src/quests/fileSites.js).
      if (sd) sd.buildingName = t(`QF.${this.parentQuest.questName}.place.${this.target}`, this.name);
    } else {
      const person = this.parentQuest.getPerson(sym(this.target));
      if (person) person.displayName = this.name;
    }
    this.setComplete();
  }
}

// Triggers. Forms: `when choice <b> is <v>`, `when choice <b> set`, `when [not] moment <key>`, `when talked <person>`,
// `when act <kind> <n>`, and any of those (or `done <obj...>`, `task <symbol>`) after `when stage <id> `, which holds
// only while that stage is the current one.
const COND = `(?:done(?: ${ID})*|choice ${ID} (?:is [a-z0-9-]+|set)|(?:not )?moment [a-z0-9.-]+|talked ${SYM}|act [a-z][a-z0-9-]* \\d+|task ${SYM})`;
export class QsWhen extends ActionTemplate {
  static typeName = 'QsWhen';
  get saveShape() { return [['stage'], ['cond'], ['from']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.stage = '';
    this.cond = '';
    /** @type {number|null} */
    this.from = null;
  }
  get pattern() { return new RegExp(`^\\s*when (?:stage (?<stage>${ID}) )?(?<cond>${COND})\\s*$`); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    // A bare `when done` or `when task` is the classic WhenTask's; only a stage may say them.
    if (!m.groups.stage && /^(done|task)\b/.test(m.groups.cond)) return null;
    const a = new QsWhen(parentQuest);
    a.stage = m.groups.stage ?? ''; a.cond = m.groups.cond;
    return a;
  }
  test(source) {
    const m = super.test(source);
    return m && (m.groups.stage || !/^(done|task)\b/.test(m.groups.cond)) ? m : null;
  }
  checkTrigger(_caller) {
    const quest = this.parentQuest;
    const qs = qsOf(quest);
    if (this.stage && qs.stage !== this.stage) return false;
    const w = this.cond.split(' ');
    switch (w[0]) {
      case 'done': return w.length > 1 && w.slice(1).every((id) => qs.objectives[id] === 'done');
      case 'choice': return w[2] === 'set' ? qs.choices[w[1]] != null : qs.choices[w[1]] === w[3];
      case 'not': return momentKnown(w[2]) === false;
      case 'moment': return momentKnown(w[1]) === true;
      case 'talked': return qs.talked.includes(w[1]);
      case 'act': {
        const heard = qs.acts[w[1]] ?? 0;
        if (this.from == null) this.from = heard;
        return heard - this.from >= Number(w[2]);
      }
      case 'task': return !!quest.getTask(sym(w[1]))?.getTriggerValue();
      default: return false;
    }
  }
}

export const questActionTemplates = () => [new QsStage(null), new QsObjective(null), new QsChoose(null), new QsEnding(null),
  new QsMoment(null), new QsWhen(null), new QsName(null)];

// Ahead of Daggerfall's own templates, whose unanchored patterns (`when <task>`) would read these lines first.
/** @param {{ actionTemplates: any[] }} machine */
export function installQuestActions(machine) {
  machine.actionTemplates.unshift(...questActionTemplates());
}

/**
 * An act the world says (src/systems/questlines/qlActs.js) counts for every running quest file that holds state.
 * @param {Iterable<any>} quests
 * @param {string} kind
 * @param {number} n
 */
export function hearQuestAct(quests, kind, n) {
  for (const q of quests) {
    if (!q?.qs || q.questComplete) continue;
    q.qs.acts[kind] = (q.qs.acts[kind] ?? 0) + n;
  }
}
