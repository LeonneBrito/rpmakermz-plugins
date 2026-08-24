# RPG Maker MZ Plugins

A collection of standalone RPG Maker MZ plugins by Takki.

## Installation

1. Download the desired `.js` file from this repository.
2. Copy it into your project's `js/plugins/` folder.
3. Open RPG Maker MZ, go to **Tools > Plugin Manager**, and add the plugin.
4. Configure its parameters as needed and save your project.

## Plugins

### Takki_BattleSkipToggle

Adds a toggle button to speed up/skip battle animations, action movement and log waits.

Adds a hotkey (and optional plugin command) that toggles a "fast battle" mode: while active, action animations, battler movement and the battle log's message waits all run at a configurable multiplied speed, so battles are much faster to get through.

**How it differs from holding OK/Shift:** RPG Maker MZ already fast-forwards message waits by 3x while you hold OK or Shift, but it does not speed up animation effects or battler movement, and it requires holding the key the whole time. This plugin adds a real toggle (press once, stays on) and also speeds up animation effects and movement, using the configured Speed Multiplier.

**Notes**
- Damage popups are intentionally left at normal speed so numbers stay readable even with skip mode on.
- If "Persist Per Save" is on, the toggle state is stored with the save file and restored automatically. Otherwise it resets to the default state at the start of every battle.

**Parameters**

| Parameter | Description | Default |
|---|---|---|
| Toggle Key | Keyboard key that toggles fast battle mode on/off (TAB, Q, E, R, C, X, Z) | TAB |
| Speed Multiplier | How many times faster animations, movement and log waits run while active (2-20) | 4 |
| Default On | Whether fast battle mode starts enabled by default | false |
| Persist Per Save | If true, the toggle state is saved with the game and remembered; if false, resets every battle | true |
| Show Indicator | Show a small on-screen indicator while fast battle mode is active | true |
| Indicator Text | Text shown by the indicator while active | `>> FAST BATTLE` |

**Plugin Commands**

- **Set Fast Battle Mode** — Forces fast battle mode on or off from an event (`enabled`: true/false).

### Takki_QuickSaveSlot

Quick save/load to a dedicated slot via hotkey, without opening the save menu.

Adds a hotkey to instantly save/load the game to a single, dedicated save slot, without opening the Save/Load menu.

**Notes**
- The quick save slot is separate from the player's normal save files and from the autosave slot, so it will never overwrite them.
- Quick Save/Load only work on the map screen (not in menus, battle, or during events/messages), to avoid corrupting game state.
- Saving respects the normal save-disabled condition (e.g. plugins or events that call `$gameSystem.disableSave()`).

**Parameters**

| Parameter | Description | Default |
|---|---|---|
| Save Slot ID | Internal slot ID used for the quick save. Keep this higher than your max save file count so it never collides with them (1-999) | 99 |
| Quick Save Key | Keyboard key that triggers a quick save (F5-F10) | F5 |
| Quick Load Key | Keyboard key that triggers a quick load (F5-F10) | F9 |
| Enable Switch | If set, Quick Save/Load only work while this switch is ON. Leave at 0 to always allow them | 0 |
| Play Sound | Play the standard save/load sound effect when quick saving/loading | true |
| Show Toast Message | Show a small on-screen message confirming the quick save/load | true |
| Save Toast Text | Message shown after a successful quick save | Quick Save complete |
| Load Toast Text | Message shown after a successful quick load | Quick Load complete |
| Failure Toast Text | Message shown when quick save/load cannot be performed | Quick Save/Load unavailable |
| Toast Duration | How long the toast message stays on screen, in frames (60 = 1 second) | 90 |

**Plugin Commands**

- **Quick Save** — Saves the game to the dedicated quick save slot.
- **Quick Load** — Loads the game from the dedicated quick save slot.

## License

No license specified. Contact the author for usage terms.
