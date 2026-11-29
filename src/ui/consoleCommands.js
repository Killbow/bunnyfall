import { getBool } from '../platform/settings.js';

export function makeConsoleCommand(name, description, usage, callback) {
  return Object.freeze({
    name,
    description: String(description ?? '').trim() === '' ? 'No description provided' : description,
    usage: String(usage ?? '').trim() === '' ? 'No usage information provided' : usage,
    callback,
  });
}

export class NoSuchCommandError extends Error {
  constructor(message, command) {
    super(message);
    this.name = 'NoSuchCommandError';
    this.command = command;
  }
}

const database = new Map();

export function registerCommand(name, a, b, c) {
  const [description, usage, callback] = typeof a === 'function'
    ? [b ?? '', c ?? '', a]
    : [a ?? '', b ?? '', c];
  const key = String(name).toLowerCase();
  const existing = database.get(key);
  database.set(key, {
    key: existing ? existing.key : name,
    command: makeConsoleCommand(name, description, usage, callback),
    present: existing?.present ?? null,
  });
}

export function gateConsoleCommand(name, present) {
  const e = database.get(String(name).toLowerCase());
  if (e) e.present = typeof present === 'function' ? present : null;
}
const isPresent = (e) => !!e && (e.present == null || !!e.present());

export function consoleCommands() {
  return [...database.values()]
    .filter(isPresent)
    .sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0))
    .map((e) => e.command);
}

export const hasConsoleCommand = (name) => isPresent(database.get(String(name).toLowerCase()));

export function getConsoleCommand(name) {
  if (hasConsoleCommand(name)) return database.get(String(name).toLowerCase()).command;
  const command = String(name).toUpperCase();
  throw new NoSuchCommandError(`Command ${command} not found.`, command);
}

export function tryGetConsoleCommand(name) {
  try { return getConsoleCommand(name); } catch (e) {
    if (e instanceof NoSuchCommandError) return null;
    throw e;
  }
}

export function executeConsoleCommand(name, args = []) {
  let command;
  try { command = getConsoleCommand(name); } catch (e) {
    if (e instanceof NoSuchCommandError) return e.message;
    throw e;
  }
  return command.callback(args);
}

const logListeners = new Set();
export function onConsoleLog(fn) { logListeners.add(fn); return () => logListeners.delete(fn); }
export function consoleLog(line) {
  console.log(line);
  for (const fn of logListeners) fn(line);
}

export const HELP_COMMAND = Object.freeze({
  name: 'HELP',
  description: 'Display the list of available commands or details about a specific command.',
  usage: 'HELP [command]',
  execute: (args = []) => (args.length === 0 ? displayAvailableCommands() : displayCommandDetails(args[0])),
});

function displayAvailableCommands() {
  let commandList = '<b>Available Commands</b>\n';
  for (const command of consoleCommands()) commandList += `    <b>${command.name}</b> - ${command.description}\n`;
  commandList += "To display details about a specific command, type 'HELP' followed by the command name.";
  return commandList;
}

function displayCommandDetails(commandName) {
  try {
    const command = getConsoleCommand(commandName);
    return `<b>${command.name} Command</b>\n    <b>Description:</b> ${command.description}\n    <b>Usage:</b> ${command.usage}`;
  } catch (e) {
    if (!(e instanceof NoSuchCommandError)) throw e;
    return `Cannot find help information about ${e.command}. Are you sure it is a valid command?`;
  }
}

registerCommand(HELP_COMMAND.name, HELP_COMMAND.description, HELP_COMMAND.usage, HELP_COMMAND.execute);

export class ConsoleInputHistory {
  constructor(maxCapacity = 20) {
    this.inputHistory = [];
    this.maxCapacity = maxCapacity;
    this.currentInput = 0;
    this.isNavigating = false;
  }

  navigate(up) {
    const down = !up;
    if (!this.isNavigating) this.isNavigating = (up && this.inputHistory.length > 0) || (down && this.currentInput > 0);
    else if (up) this.currentInput++;
    if (down) this.currentInput--;
    this.currentInput = clamp(this.currentInput, 0, this.inputHistory.length - 1);
    return this.isNavigating ? this.inputHistory[this.currentInput] : '';
  }

  addNewInputEntry(input) {
    this.isNavigating = false;
    if (this.inputHistory.length > 0 && equalsIgnoreCase(input, this.inputHistory[0])) return;
    if (this.inputHistory.length === this.maxCapacity) this.inputHistory.splice(this.maxCapacity - 1, 1);
    this.inputHistory.unshift(input);
    if (this.currentInput === this.maxCapacity - 1) this.currentInput = 0;
    else this.currentInput = clamp(this.currentInput + 1, 0, this.inputHistory.length - 1);
    if (!equalsIgnoreCase(input, this.inputHistory[this.currentInput])) this.currentInput = 0;
  }

  clear() {
    this.inputHistory.length = 0;
    this.currentInput = 0;
    this.isNavigating = false;
  }
}

const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
const equalsIgnoreCase = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

export const consoleInputHistory = new ConsoleInputHistory();

export function executeConsoleLine(input) {
  const parts = String(input).split(' ');
  const command = parts[0];
  const args = parts.slice(1);
  consoleLog(`> ${input}`);
  const answer = executeConsoleCommand(command, args);
  consoleLog(answer);
  consoleInputHistory.addNewInputEntry(input);
  return answer;
}

export function installConsoleProbe(target = globalThis) {
  if (!target) return null;
  const door = (line) => (getBool('Enhancements', 'LypyL_GameConsole')
    ? executeConsoleLine(line)
    : 'the developer console is disabled (Enhancements/LypyL_GameConsole)');
  target.__console = door;
  return door;
}
