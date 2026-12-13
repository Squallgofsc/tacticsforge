import type { VariableValue } from "../core/types";

export type PluginTrigger = "mapStart" | "turnStart" | "tileVisit" | "unitDeath";
export type HookHandler = (payload: Record<string, unknown>) => void;
export type CommandHandler = (args: Record<string, unknown>) => void | Promise<void>;

export interface PluginRuntime {
  hooks: Map<PluginTrigger, HookHandler[]>;
  commands: Map<string, CommandHandler>;
}

export interface PluginApi {
  variables: Record<string, VariableValue>;
  registerCommand(type: string, handler: CommandHandler): void;
  on(trigger: PluginTrigger, handler: HookHandler): void;
  log(...args: unknown[]): void;
}

export function createPluginRuntime(): PluginRuntime {
  return { hooks: new Map(), commands: new Map() };
}

export function runPlugins(
  sources: string[],
  runtime: PluginRuntime,
  variables: Record<string, VariableValue>,
): string[] {
  const errors: string[] = [];
  sources.forEach((code, index) => {
    const api: PluginApi = {
      variables,
      registerCommand(type: string, handler: CommandHandler): void {
        if (typeof type !== "string" || type.length === 0) throw new Error("registerCommand: type must be a non-empty string");
        runtime.commands.set(type, handler);
      },
      on(trigger: PluginTrigger, handler: HookHandler): void {
        const list = runtime.hooks.get(trigger) ?? [];
        list.push(handler);
        runtime.hooks.set(trigger, list);
      },
      log: (...args: unknown[]): void => {
        console.log(`[plugin ${index}]`, ...args);
      },
    };
    try {
      new Function("api", `"use strict";\n${code}`)(api);
    } catch (error) {
      errors.push(`plugin ${index}: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  return errors;
}
