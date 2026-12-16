import type { GameEngine } from "./engine";
import type { ConditionDef, EventCommand, MapEvent, TriggerDef, VariableValue } from "./types";
import type { PluginRuntime } from "../plugins/api";
import { checkKeys, fail, int, oneOf, ref, str } from "./validate";

export interface RunnerSave {
  variables: Record<string, VariableValue>;
  objective: string;
  firedEvents: string[];
}

const TRIGGER_KINDS = ["mapStart", "turnStart", "tileVisit", "unitDeath"];
const COMMAND_TYPES = ["message", "choice", "setVariable", "addVariable", "if", "objective", "victory", "defeat", "nextChapter", "promote", "giveItem"];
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

function loadCommands(raw: unknown, path: string, unitIds: Set<string>, customTypes: string[]): EventCommand[] {
  if (!Array.isArray(raw)) fail(path, `expected an array of commands`);
  return raw.map((entry, i) => loadCommand(entry, `${path}[${i}]`, unitIds, customTypes));
}

function loadCommand(raw: unknown, path: string, unitIds: Set<string>, customTypes: string[]): EventCommand {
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
    checkKeys(obj, ["type", "text", "speaker"], path);
    const command: EventCommand = { type, text: str(obj, "text", path) };
    if ("speaker" in obj) command.speaker = ref(obj, "speaker", path, unitIds, "unit");
    return command;
  }
  if (type === "choice") {
    checkKeys(obj, ["type", "text", "options", "variable", "speaker"], path);
    const options = obj["options"];
    if (!Array.isArray(options) || options.length < 2) fail(path, `"options" must be an array of at least 2 strings`);
    options.forEach((option, i) => {
      if (typeof option !== "string" || option.length === 0) fail(path, `"options"[${i}] must be a non-empty string`);
    });
    const command: EventCommand = {
      type,
      text: str(obj, "text", path),
      options: options as string[],
      variable: str(obj, "variable", path),
    };
    if ("speaker" in obj) command.speaker = ref(obj, "speaker", path, unitIds, "unit");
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
    const then = loadCommands(obj["then"], `${path}: then`, unitIds, customTypes);
    const command: EventCommand = { type, condition, then };
    if ("else" in obj) command.else = loadCommands(obj["else"], `${path}: else`, unitIds, customTypes);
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
    return { type, text: str(obj, "text", path) };
  }
  if (type === "nextChapter") {
    checkKeys(obj, ["type"], path);
    return { type: "nextChapter" };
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

export function loadEvents(raw: unknown, path: string, unitIds: Set<string>, customTypes: string[] = []): MapEvent[] {
  if (!Array.isArray(raw)) fail(path, `expected an array of events`);
  const events = raw.map((entry, i) => {
    const eventPath = `${path}[${i}]`;
    checkKeys(entry, ["id", "trigger", "commands"], eventPath);
    const obj = entry as Record<string, unknown>;
    return {
      id: str(obj, "id", eventPath),
      trigger: loadTrigger(obj["trigger"], `${eventPath}: trigger`, unitIds),
      commands: loadCommands(obj["commands"], `${eventPath}: commands`, unitIds, customTypes),
    };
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
  showMessage(text: string, portrait?: string): Promise<void>;
  showChoice(text: string, options: string[], portrait?: string): Promise<number>;
}

export class EventRunner {
  variables: Record<string, VariableValue> = {};
  objective = "";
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
      if (command.type === "message") {
        await this.ui.showMessage(command.text, this.portraitOf(command.speaker));
      } else if (command.type === "choice") {
        const index = await this.ui.showChoice(command.text, command.options, this.portraitOf(command.speaker));
        this.variables[command.variable] = command.options[index];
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
