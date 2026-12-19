import type { GameEngine } from "./engine";
import { defaultText, type LocalizedText } from "./localized";
import type { ConditionDef, EventCommand, EventCondition, MapEvent, TriggerDef, VariableValue } from "./types";
import type { PluginRuntime } from "../plugins/api";
import { checkKeys, fail, int, isObject, oneOf, ref, str } from "./validate";

export interface RunnerSave {
  variables: Record<string, VariableValue>;
  objective: LocalizedText;
  firedEvents: string[];
}

const TRIGGER_KINDS = ["mapStart", "turnStart", "tileVisit", "unitDeath"];
const COMMAND_TYPES = ["message", "choice", "setVariable", "addVariable", "if", "objective", "victory", "defeat", "nextChapter", "goToChapter", "promote", "giveItem", "spawn", "shake"];
const CONDITION_OPS = ["equals", "greaterThan", "lessThan"];

function loadTrigger(raw: unknown, path: string, unitIds: Set<string>): TriggerDef {
  checkKeys(raw, ["kind", "turn", "side", "x", "y", "unit"], path);
  const kind = oneOf(raw, "kind", path, TRIGGER_KINDS) as TriggerDef["kind"];
  const trigger: TriggerDef = { kind };
  if (kind === "turnStart") {
    if ("turn" in raw) trigger.turn = int(raw, "turn", path, 1, 9999);
    if ("side" in raw) trigger.side = oneOf(raw, "side", path, ["player", "enemy"]) as TriggerDef["side"];
  }
  if (kind === "tileVisit") {
    trigger.x = int(raw, "x", path, 0, 16383);
    trigger.y = int(raw, "y", path, 0, 16383);
  }
  if (kind === "unitDeath") {
    trigger.unit = ref(raw, "unit", path, unitIds, "unit");
  }
  return trigger;
}

function loadCondition(raw: unknown, path: string): ConditionDef {
  checkKeys(raw, ["variable", "op", "value"], path);
  return {
    variable: str(raw, "variable", path),
    op: oneOf(raw, "op", path, CONDITION_OPS) as ConditionDef["op"],
    value: raw["value"] as VariableValue,
  };
}

function loadEventCondition(raw: unknown, path: string, unitIds: Set<string>): EventCondition {
  if (!isObject(raw)) fail(path, `expected an object`);
  const kind = oneOf(raw, "kind", path, ["variable", "unitDead", "unitAlive", "turn"]);
  if (kind === "variable") {
    checkKeys(raw, ["kind", "variable", "op", "value"], path);
    return {
      kind,
      variable: str(raw, "variable", path),
      op: oneOf(raw, "op", path, CONDITION_OPS) as "equals" | "greaterThan" | "lessThan",
      value: raw["value"] as VariableValue,
    };
  }
  if (kind === "unitDead" || kind === "unitAlive") {
    checkKeys(raw, ["kind", "unit"], path);
    return { kind, unit: ref(raw, "unit", path, unitIds, "unit") };
  }
  checkKeys(raw, ["kind", "atLeast", "atMost"], path);
  const condition: EventCondition = { kind: "turn" };
  if ("atLeast" in raw) condition.atLeast = int(raw, "atLeast", path, 0, 9999);
  if ("atMost" in raw) condition.atMost = int(raw, "atMost", path, 0, 9999);
  if (condition.atLeast === undefined && condition.atMost === undefined) fail(path, `"turn" condition needs "atLeast" or "atMost"`);
  return condition;
}

function loadEventConditions(raw: unknown, path: string, unitIds: Set<string>): EventCondition[] {
  if (!Array.isArray(raw) || raw.length === 0) fail(path, `"conditions" must be a non-empty array`);
  return raw.map((entry, i) => loadEventCondition(entry, `${path}[${i}]`, unitIds));
}

export function evaluateEventCondition(engine: GameEngine, variables: Record<string, VariableValue>, condition: EventCondition): boolean {
  if (condition.kind === "variable") {
    return evaluateCondition(variables, { variable: condition.variable, op: condition.op, value: condition.value });
  }
  if (condition.kind === "unitDead") {
    const unit = engine.unitById(condition.unit);
    return !unit || unit.hp <= 0;
  }
  if (condition.kind === "unitAlive") {
    const unit = engine.unitById(condition.unit);
    return unit !== undefined && unit.hp > 0;
  }
  const turn = engine.turnCount;
  if (condition.atLeast !== undefined && turn < condition.atLeast) return false;
  if (condition.atMost !== undefined && turn > condition.atMost) return false;
  return true;
}

export function evaluateEventConditions(engine: GameEngine, variables: Record<string, VariableValue>, conditions: EventCondition[] | undefined): boolean {
  if (!conditions || conditions.length === 0) return true;
  return conditions.every((condition) => evaluateEventCondition(engine, variables, condition));
}

function localizedOption(value: unknown, path: string, languages: string[]): LocalizedText {
  if (typeof value === "string") {
    if (value.length === 0) fail(path, `expected a non-empty string or a language object`);
    return value;
  }
  if (!isObject(value)) fail(path, `expected a string or an object of language -> text`);
  const entries = Object.entries(value);
  if (entries.length === 0) fail(path, `must contain at least one language`);
  const out: Record<string, string> = {};
  for (const [lang, text] of entries) {
    if (!languages.includes(lang)) fail(path, `"${lang}" is not a declared language (expected one of ${languages.join(", ")})`);
    if (typeof text !== "string" || text.length === 0) fail(path, `"${lang}" must be a non-empty string`);
    out[lang] = text;
  }
  return out;
}

function loadCommands(raw: unknown, path: string, unitIds: Set<string>, customTypes: string[], languages: string[]): EventCommand[] {
  if (!Array.isArray(raw)) fail(path, `expected an array of commands`);
  return raw.map((entry, i) => loadCommand(entry, `${path}[${i}]`, unitIds, customTypes, languages));
}

function loadCommand(raw: unknown, path: string, unitIds: Set<string>, customTypes: string[], languages: string[]): EventCommand {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return loadCommandBase(raw, path, unitIds, customTypes, languages);
  }
  const copy = { ...(raw as Record<string, unknown>) };
  let when: EventCondition[] | undefined;
  if ("when" in copy) {
    when = loadEventConditions(copy["when"], `${path}: when`, unitIds);
    delete copy["when"];
  }
  const command = loadCommandBase(copy, path, unitIds, customTypes, languages);
  if (when) command.when = when;
  return command;
}

function loadCommandBase(raw: unknown, path: string, unitIds: Set<string>, customTypes: string[], languages: string[]): EventCommand {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) fail(path, "expected a command object");
  const obj = raw as Record<string, unknown>;
  const declaredType = typeof obj["type"] === "string" ? obj["type"] : "";
  if (declaredType && customTypes.includes(declaredType)) {
    return { type: "custom", customType: declaredType, args: obj } as unknown as EventCommand;
  }
  if (!COMMAND_TYPES.includes(declaredType)) {
    let best: [string, number] | null = null;
    for (const candidate of [...COMMAND_TYPES, ...customTypes]) {
      const distance = levenshteinDistance(declaredType, candidate);
      if (!best || distance < best[1]) best = [candidate, distance];
    }
    const hint = best && best[1] <= 2 ? ` - did you mean "${best[0]}"?` : "";
    fail(path, `unknown command type "${declaredType}"${hint}`);
  }
  const type = declaredType;
  if (type === "message") {
    checkKeys(obj, ["type", "text", "speaker", "position"], path);
    const command: EventCommand = { type, text: localizedOption(obj["text"], `${path}: text`, languages) };
    if ("speaker" in obj) command.speaker = ref(obj, "speaker", path, unitIds, "unit");
    if ("position" in obj) command.position = oneOf(obj, "position", path, ["top", "bottom"]) as "top" | "bottom";
    return command;
  }
  if (type === "choice") {
    checkKeys(obj, ["type", "text", "options", "variable", "speaker", "position"], path);
    const options = obj["options"];
    if (!Array.isArray(options) || options.length < 2) fail(path, `"options" must be an array of at least 2 entries`);
    const command: EventCommand = {
      type,
      text: localizedOption(obj["text"], `${path}: text`, languages),
      options: options.map((option, i) => localizedOption(option, `${path}: options[${i}]`, languages)),
      variable: str(obj, "variable", path),
    };
    if ("speaker" in obj) command.speaker = ref(obj, "speaker", path, unitIds, "unit");
    if ("position" in obj) command.position = oneOf(obj, "position", path, ["top", "bottom"]) as "top" | "bottom";
    return command;
  }
  if (type === "setVariable") {
    checkKeys(obj, ["type", "name", "value"], path);
    const value = obj["value"];
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
      fail(path, `"value" must be a string, number or boolean`);
    }
    return { type, name: str(obj, "name", path), value: value as VariableValue };
  }
  if (type === "addVariable") {
    checkKeys(obj, ["type", "name", "value"], path);
    return { type, name: str(obj, "name", path), value: int(obj, "value", path, -999999, 999999) };
  }
  if (type === "if") {
    checkKeys(obj, ["type", "condition", "then", "else"], path);
    const condition = loadCondition(obj["condition"], `${path}: condition`);
    const then = loadCommands(obj["then"], `${path}: then`, unitIds, customTypes, languages);
    const command: EventCommand = { type, condition, then };
    if ("else" in obj) command.else = loadCommands(obj["else"], `${path}: else`, unitIds, customTypes, languages);
    return command;
  }
  if (type === "promote") {
    checkKeys(obj, ["type", "unit"], path);
    return { type, unit: ref(obj, "unit", path, unitIds, "unit") };
  }
  if (type === "giveItem") {
    checkKeys(obj, ["type", "unit", "item", "uses"], path);
    const command: EventCommand = { type, unit: ref(obj, "unit", path, unitIds, "unit"), item: str(obj, "item", path) };
    if ("uses" in obj) command.uses = int(obj, "uses", path, 1, 99);
    return command;
  }
  if (type === "objective") {
    checkKeys(obj, ["type", "text"], path);
    return { type, text: localizedOption(obj["text"], `${path}: text`, languages) };
  }
  if (type === "nextChapter") {
    checkKeys(obj, ["type"], path);
    return { type: "nextChapter" };
  }
  if (type === "goToChapter") {
    checkKeys(obj, ["type", "map"], path);
    return { type, map: str(obj, "map", path) };
  }
  if (type === "spawn") {
    checkKeys(obj, ["type", "unit"], path);
    return { type, unit: ref(obj, "unit", path, unitIds, "unit") };
  }
  if (type === "shake") {
    checkKeys(obj, ["type", "duration", "strength"], path);
    const command: EventCommand = { type };
    if ("duration" in obj) command.duration = int(obj, "duration", path, 50, 5000);
    if ("strength" in obj) command.strength = int(obj, "strength", path, 1, 40);
    if (command.duration === undefined && command.strength === undefined) fail(path, `"shake" needs "duration" or "strength"`);
    return command;
  }
  return { type: type as "victory" | "defeat" };
}

function levenshteinDistance(a: string, b: string): number {
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

export function loadEvents(raw: unknown, path: string, unitIds: Set<string>, customTypes: string[] = [], languages: string[] = ["fr"]): MapEvent[] {
  if (!Array.isArray(raw)) fail(path, `expected an array of events`);
  const events = raw.map((entry, i) => {
    const eventPath = `${path}[${i}]`;
    checkKeys(entry, ["id", "trigger", "commands", "conditions"], eventPath);
    const obj = entry as Record<string, unknown>;
    const event: MapEvent = {
      id: str(obj, "id", eventPath),
      trigger: loadTrigger(obj["trigger"], `${eventPath}: trigger`, unitIds),
      commands: loadCommands(obj["commands"], `${eventPath}: commands`, unitIds, customTypes, languages),
    };
    if ("conditions" in obj) event.conditions = loadEventConditions(obj["conditions"], `${eventPath}: conditions`, unitIds);
    return event;
  });
  const seen = new Set<string>();
  for (const event of events) {
    if (seen.has(event.id)) fail(path, `duplicate event id "${event.id}"`);
    seen.add(event.id);
  }
  return events;
}

export function evaluateCondition(vars: Record<string, VariableValue>, condition: ConditionDef): boolean {
  const actual = vars[condition.variable];
  if (condition.op === "equals") return actual === condition.value;
  if (typeof actual !== "number" || typeof condition.value !== "number") return false;
  if (condition.op === "greaterThan") return actual > condition.value;
  return actual < condition.value;
}

function collectCommands(commands: EventCommand[], out: EventCommand[]): void {
  for (const command of commands) {
    out.push(command);
    if (command.type === "if") {
      collectCommands(command.then, out);
      if (command.else) collectCommands(command.else, out);
    }
  }
}

export function validateEventMapRefs(events: MapEvent[], mapIds: Set<string>, path: string): void {
  for (const event of events) {
    const commands: EventCommand[] = [];
    collectCommands(event.commands, commands);
    for (const command of commands) {
      if (command.type === "goToChapter" && !mapIds.has(command.map)) {
        fail(`${path}: event "${event.id}"`, `goToChapter references unknown map "${command.map}"`);
      }
    }
  }
}

export function triggerMatches(def: TriggerDef, trigger: TriggerDef): boolean {
  if (def.kind !== trigger.kind) return false;
  if (def.kind === "turnStart") {
    if (def.turn !== undefined && def.turn !== trigger.turn) return false;
    if (def.side !== undefined && def.side !== trigger.side) return false;
  }
  if (def.kind === "tileVisit" && (def.x !== trigger.x || def.y !== trigger.y)) return false;
  if (def.kind === "unitDeath" && def.unit !== trigger.unit) return false;
  return true;
}

export interface EventUI {
  showMessage(text: LocalizedText, portrait?: string, position?: "top" | "bottom"): Promise<void>;
  showChoice(text: LocalizedText, options: LocalizedText[], portrait?: string, position?: "top" | "bottom"): Promise<number>;
  shake?(duration: number, strength: number): void;
}

export class EventRunner {
  variables: Record<string, VariableValue> = {};
  objective: LocalizedText = "";
  private firedEvents = new Set<string>();

  constructor(
    private engine: GameEngine,
    private events: MapEvent[],
    private ui: EventUI,
    private plugins?: PluginRuntime,
  ) {}

  loadEvents(events: MapEvent[]): void {
    this.events = events;
    this.firedEvents = new Set();
    this.objective = "";
  }

  exportState(): RunnerSave {
    return {
      variables: { ...this.variables },
      objective: this.objective,
      firedEvents: [...this.firedEvents],
    };
  }

  importState(data: RunnerSave): void {
    this.variables = { ...data.variables };
    this.objective = data.objective;
    this.firedEvents = new Set(data.firedEvents);
  }

  async fire(trigger: TriggerDef): Promise<void> {
    if (this.engine.state === "victory" || this.engine.state === "defeat") return;
    for (const event of this.events) {
      if (!triggerMatches(event.trigger, trigger)) continue;
      if (this.firedEvents.has(event.id)) continue;
      if (!evaluateEventConditions(this.engine, this.variables, event.conditions)) continue;
      if (event.trigger.kind !== "turnStart" || event.trigger.turn !== undefined) {
        this.firedEvents.add(event.id);
      }
      await this.runCommands(event.commands);
    }
    await this.fireHooks(trigger);
  }

  private async fireHooks(trigger: TriggerDef): Promise<void> {
    if (!this.plugins) return;
    const handlers = this.plugins.hooks.get(trigger.kind) ?? [];
    const payload: Record<string, unknown> = { kind: trigger.kind };
    if (trigger.turn !== undefined) payload.turn = trigger.turn;
    if (trigger.side !== undefined) payload.side = trigger.side;
    if (trigger.x !== undefined) payload.x = trigger.x;
    if (trigger.y !== undefined) payload.y = trigger.y;
    if (trigger.unit !== undefined) payload.unit = trigger.unit;
    for (const handler of handlers) {
      await handler(payload);
    }
  }

  private portraitOf(speaker: string | undefined): string | undefined {
    if (!speaker) return undefined;
    const unit = this.engine.unitById(speaker);
    if (!unit) return undefined;
    return this.engine.classOf(unit.classId).portrait;
  }

  private async runCommands(commands: EventCommand[]): Promise<void> {
    for (const command of commands) {
      if (!evaluateEventConditions(this.engine, this.variables, command.when)) continue;
      if (command.type === "message") {
        await this.ui.showMessage(command.text, this.portraitOf(command.speaker), command.position);
      } else if (command.type === "choice") {
        const index = await this.ui.showChoice(command.text, command.options, this.portraitOf(command.speaker), command.position);
        this.variables[command.variable] = defaultText(command.options[index]);
      } else if (command.type === "setVariable") {
        this.variables[command.name] = command.value;
      } else if (command.type === "addVariable") {
        const current = this.variables[command.name];
        this.variables[command.name] = (typeof current === "number" ? current : 0) + command.value;
      } else if (command.type === "if") {
        const branch = evaluateCondition(this.variables, command.condition) ? command.then : command.else;
        if (branch) await this.runCommands(branch);
      } else if (command.type === "objective") {
        this.objective = command.text;
      } else if (command.type === "promote") {
        this.engine.promote(command.unit);
      } else if (command.type === "giveItem") {
        this.engine.giveItem(command.unit, command.item, command.uses);
      } else if (command.type === "victory") {
        this.engine.state = "victory";
      } else if (command.type === "defeat") {
        this.engine.state = "defeat";
      } else if (command.type === "nextChapter") {
        this.engine.state = "chapterComplete";
      } else if (command.type === "goToChapter") {
        this.engine.goToChapter(command.map);
      } else if (command.type === "spawn") {
        this.engine.spawnUnit(command.unit);
      } else if (command.type === "shake") {
        this.ui.shake?.(command.duration ?? 400, command.strength ?? 8);
      } else if (command.type === "custom") {
        const handler = this.plugins?.commands.get(command.customType);
        if (!handler) throw new Error(`no plugin handles command "${command.customType}"`);
        const { type: _type, customType: _customType, args } = command;
        await handler(args);
      }
      if (this.engine.state === "victory" || this.engine.state === "defeat") return;
    }
  }
}
