import type { GameEngine } from "./engine";
import type { ConditionDef, EventCommand, MapEvent, TriggerDef, VariableValue } from "./types";
import { checkKeys, fail, int, oneOf, ref, str } from "./validate";

const TRIGGER_KINDS = ["mapStart", "turnStart", "tileVisit", "unitDeath"];
const COMMAND_TYPES = ["message", "choice", "setVariable", "addVariable", "if", "objective", "victory", "defeat"];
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

function loadCommands(raw: unknown, path: string, unitIds: Set<string>): EventCommand[] {
  if (!Array.isArray(raw)) fail(path, `expected an array of commands`);
  return raw.map((entry, i) => loadCommand(entry, `${path}[${i}]`, unitIds));
}

function loadCommand(raw: unknown, path: string, unitIds: Set<string>): EventCommand {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) fail(path, "expected a command object");
  const obj = raw as Record<string, unknown>;
  if (typeof obj["type"] !== "string" || !COMMAND_TYPES.includes(obj["type"])) {
    let best: [string, number] | null = null;
    for (const candidate of COMMAND_TYPES) {
      const distance = levenshteinDistance(String(obj["type"] ?? ""), candidate);
      if (!best || distance < best[1]) best = [candidate, distance];
    }
    const hint = best && best[1] <= 2 ? ` - did you mean "${best[0]}"?` : "";
    fail(path, `unknown command type "${String(obj["type"] ?? "")}"${hint}`);
  }
  const type = obj["type"] as string;
  if (type === "message") {
    checkKeys(obj, ["type", "text"], path);
    return { type, text: str(obj, "text", path) };
  }
  if (type === "choice") {
    checkKeys(obj, ["type", "text", "options", "variable"], path);
    const options = obj["options"];
    if (!Array.isArray(options) || options.length < 2) fail(path, `"options" must be an array of at least 2 strings`);
    options.forEach((option, i) => {
      if (typeof option !== "string" || option.length === 0) fail(path, `"options"[${i}] must be a non-empty string`);
    });
    return { type, text: str(obj, "text", path), options: options as string[], variable: str(obj, "variable", path) };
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
    const then = loadCommands(obj["then"], `${path}: then`, unitIds);
    const command: EventCommand = { type, condition, then };
    if ("else" in obj) command.else = loadCommands(obj["else"], `${path}: else`, unitIds);
    return command;
  }
  if (type === "objective") {
    checkKeys(obj, ["type", "text"], path);
    return { type, text: str(obj, "text", path) };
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

export function loadEvents(raw: unknown, path: string, unitIds: Set<string>): MapEvent[] {
  if (!Array.isArray(raw)) fail(path, `expected an array of events`);
  const events = raw.map((entry, i) => {
    const eventPath = `${path}[${i}]`;
    checkKeys(entry, ["id", "trigger", "commands"], eventPath);
    const obj = entry as Record<string, unknown>;
    return {
      id: str(obj, "id", eventPath),
      trigger: loadTrigger(obj["trigger"], `${eventPath}: trigger`, unitIds),
      commands: loadCommands(obj["commands"], `${eventPath}: commands`, unitIds),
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
  showMessage(text: string): Promise<void>;
  showChoice(text: string, options: string[]): Promise<number>;
}

export class EventRunner {
  variables: Record<string, VariableValue> = {};
  objective = "";
  private firedEvents = new Set<string>();

  constructor(
    private engine: GameEngine,
    private events: MapEvent[],
    private ui: EventUI,
  ) {}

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
  }

  private async runCommands(commands: EventCommand[]): Promise<void> {
    for (const command of commands) {
      if (command.type === "message") {
        await this.ui.showMessage(command.text);
      } else if (command.type === "choice") {
        const index = await this.ui.showChoice(command.text, command.options);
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
      } else if (command.type === "victory") {
        this.engine.state = "victory";
      } else if (command.type === "defeat") {
        this.engine.state = "defeat";
      }
      if (this.engine.state === "victory" || this.engine.state === "defeat") return;
    }
  }
}
