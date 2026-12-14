# Delete a Character

- **</delete_char:{{- delete_char }}>**: Deletes a character from the database. If the character sheet message is still present on the server, it will also be removed.

# "Game Master" Dice Rolls

These commands allow game masters to roll dice for all registered players:

- **</gm dbroll:{{- gm.dbRoll}}>**: Rolls a statistics die, similar to </dbroll:{{- dbroll}}>.
- **</gm macro:{{- gm.macro}}>**: Rolls a registered die, similar to </macro:{{- macro}}>.
- **</gm calc:{{- gm.calc}}>**: Rolls a calculation die, similar to </calc:{{- calc}}>.
