export type Locale = "fr" | "en";

const LOCALE_KEY = "tacticsforge-locale";

type Dict = Record<string, string>;

const fr: Dict = {
  "status.turn": "Tour {n}",
  "status.select": "Sélectionnez une unité",
  "status.selected": "Sélection : {name} ({hp} PV) — cases vertes : déplacement, cibles en rouge : attaquables",
  "status.enemy": "Phase ennemie…",
  "status.victory": "Victoire !",
  "status.defeat": "Défaite…",
  "btn.wait": "Attendre",
  "btn.endTurn": "Fin du tour",
  "btn.save": "Sauvegarder",
  "btn.load": "Charger",
  "btn.saveAuto": "Sauvegarde : auto",
  "btn.saveManual": "Sauvegarde : manuelle",
  "btn.language": "Langue des textes du jeu",
  "menu.attack": "Attaque",
  "menu.items": "Objets",
  "menu.skill": "Compétence",
  "menu.cancel": "Annuler",
  "skill.confirm": "Utiliser {name} ?",
  "dialog.ok": "OK",
  "inv.title": "Objets de {name}",
  "inv.empty": "Aucun objet.",
  "inv.use": "Utiliser",
  "inv.close": "Fermer",
  "inv.uses": "({n} utilisation)",
  "inv.usesPlural": "({n} utilisations)",
  "info.name": "{name} — {class} (niveau {level})",
  "info.stats": "PV {hp}/{max} | Attaque {atk} | Défense {def}",
  "info.xpTotal": "XP total gagné : {n}",
  "info.xpNext": "Prochain niveau : {xp}/100 (reste {rest} XP)",
  "info.maxLevel": "Niveau maximum atteint",
  "objective.label": "Objectif : {text}",
  "objective.rout": "Vaincre tous les ennemis",
  "objective.boss": "Vaincre {name}",
  "objective.survive": "Survivre {n} tours",
  "objective.defend": "Protéger l'objectif pendant {n} tours",
  "objective.escape": "Placer l'unité désignée sur la case d'extraction",
  "prep.title": "Préparation de bataille",
  "prep.points": "Points : {n}",
  "prep.unit": "{name} — {class} niveau {level} — Objets : {items}",
  "prep.buy": "Acheter",
  "prep.start": "Commencer le combat",
  "prep.fog": "Brouillard de guerre",
  "prep.noShop": "Boutique : aucun objet disponible.",
  "result.title": "Carte terminée !",
  "result.points": "Points gagnés : +{n}",
  "result.xp": "{name} : +{n} XP",
  "credits.title": "Crédits",
  "alert.saveLocked": "La sauvegarde n'est possible que pendant la phase joueur.",
  "levelup.text": "{name} passe niveau {level} (+{gains})",
  "chapter.title": "Chapitre {n} — {name}",
  "victory.title": "Victoire !",
  "victory.text": "La campagne « {title} » est terminée.",
  "victory.turn": "Chapitre terminé au tour {n}",
  "victory.survivors": "Survivants : {names}",
  "victory.replay": "Recommencer",
  "victory.titleScreen": "Revenir à l'écran titre",
  "victory.quit": "Quitter le jeu",
  "title.start": "Nouvelle partie",
  "title.continue": "Continuer",
  "title.fog": "Brouillard de guerre",
  "prompt.autosave": "Une sauvegarde automatique a été trouvée. Reprendre la partie ?",
  "prompt.resume": "Reprendre",
  "prompt.new": "Nouvelle partie",
  "alert.wrongGame": "Cette sauvegarde correspond au jeu « {found} », pas à « {expected} ».",
  "alert.invalidSave": "Sauvegarde invalide : {message}",
  "btn.surrender": "Abandonner",
  "confirm.surrender": "Confirmer l'abandon ?",
  "btn.editor": "Éditeur",
  "boot.error": "Le jeu n'a pas pu démarrer.",
  "boot.reload": "Recharger",
};

const en: Dict = {
  "status.turn": "Turn {n}",
  "status.select": "Select a unit",
  "status.selected": "Selected: {name} ({hp} HP) — green tiles: move, red targets: attackable",
  "status.enemy": "Enemy phase…",
  "status.victory": "Victory!",
  "status.defeat": "Defeat…",
  "btn.wait": "Wait",
  "btn.endTurn": "End turn",
  "btn.save": "Save",
  "btn.load": "Load",
  "btn.saveAuto": "Autosave: on",
  "btn.saveManual": "Autosave: off",
  "btn.language": "Game text language",
  "menu.attack": "Attack",
  "menu.items": "Items",
  "menu.skill": "Skill",
  "menu.cancel": "Cancel",
  "skill.confirm": "Use {name}?",
  "dialog.ok": "OK",
  "inv.title": "{name}'s items",
  "inv.empty": "No items.",
  "inv.use": "Use",
  "inv.close": "Close",
  "inv.uses": "({n} use)",
  "inv.usesPlural": "({n} uses)",
  "info.name": "{name} — {class} (level {level})",
  "info.stats": "HP {hp}/{max} | Attack {atk} | Defense {def}",
  "info.xpTotal": "Total XP earned: {n}",
  "info.xpNext": "Next level: {xp}/100 ({rest} XP to go)",
  "info.maxLevel": "Maximum level reached",
  "objective.label": "Objective: {text}",
  "objective.rout": "Defeat all enemies",
  "objective.boss": "Defeat {name}",
  "objective.survive": "Survive {n} turns",
  "objective.defend": "Protect the target for {n} turns",
  "objective.escape": "Move the designated unit onto the escape tile",
  "prep.title": "Battle preparation",
  "prep.points": "Points: {n}",
  "prep.unit": "{name} — {class} level {level} — Items: {items}",
  "prep.buy": "Buy",
  "prep.start": "Start battle",
  "prep.fog": "Fog of war",
  "prep.noShop": "Shop: no items available.",
  "result.title": "Map clear!",
  "result.points": "Points earned: +{n}",
  "result.xp": "{name}: +{n} XP",
  "credits.title": "Credits",
  "alert.saveLocked": "Saving is only possible during the player phase.",
  "levelup.text": "{name} reaches level {level} (+{gains})",
  "chapter.title": "Chapter {n} — {name}",
  "victory.title": "Victory!",
  "victory.text": "The campaign “{title}” is complete.",
  "victory.turn": "Chapter completed on turn {n}",
  "victory.survivors": "Survivors: {names}",
  "victory.replay": "Restart",
  "victory.titleScreen": "Back to title screen",
  "victory.quit": "Quit game",
  "title.start": "New game",
  "title.continue": "Continue",
  "title.fog": "Fog of war",
  "prompt.autosave": "An autosave was found. Resume the game?",
  "prompt.resume": "Resume",
  "prompt.new": "New game",
  "alert.wrongGame": "This save belongs to the game “{found}”, not “{expected}”.",
  "alert.invalidSave": "Invalid save: {message}",
  "btn.surrender": "Surrender",
  "confirm.surrender": "Confirm surrender?",
  "btn.editor": "Editor",
  "boot.error": "The game failed to start.",
  "boot.reload": "Reload",
};

const dictionaries: Record<Locale, Dict> = { fr, en };

let locale: Locale = "fr";
let overrides: Dict = {};
let gameStrings: Partial<Record<Locale, Dict>> | undefined;

function storedLocale(): Locale | null {
  try {
    const value = window.localStorage.getItem(LOCALE_KEY);
    return value === "fr" || value === "en" ? value : null;
  } catch {
    return null;
  }
}

function browserLocale(): Locale {
  try {
    const language = window.navigator.language?.toLowerCase() ?? "";
    return language.startsWith("fr") ? "fr" : "en";
  } catch {
    return "en";
  }
}

export function getLocale(): Locale {
  return locale;
}

export function configureI18n(options: { locale?: Locale; strings?: Partial<Record<Locale, Dict>> }): void {
  gameStrings = options.strings;
  locale = options.locale ?? storedLocale() ?? browserLocale();
  overrides = { ...(gameStrings?.[locale] ?? {}) };
}

export function switchLocale(next: Locale): void {
  locale = next;
  try {
    window.localStorage.setItem(LOCALE_KEY, next);
  } catch {}
  overrides = { ...(gameStrings?.[next] ?? {}) };
}

export function t(key: string, params?: Record<string, string | number>): string {
  const raw = overrides[key] ?? dictionaries[locale][key] ?? dictionaries.fr[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
