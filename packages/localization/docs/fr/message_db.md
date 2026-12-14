# Supprimer un personnage

- **</delete_char:{{- delete_char }}>** : Supprime un personnage de la base de données. Si le message de la feuille de personnage est encore présent sur le serveur, il sera également supprimé.

# Lancers de dés « maître de jeu »

Ces commandes permettent aux maîtres de jeu de lancer des dés pour tous les joueurs enregistrés :

- **</gm dbroll:{{- gm.dbRoll}}>** : Lance un dé de statistiques, similaire à </dbroll:{{- dbroll}}>.
- **</gm macro:{{- gm.macro}}>** : Lance un dé enregistré, similaire à </macro:{{- macro}}>.
- **</gm calc:{{- gm.calc}}>** : Lance un dé de calcul, similaire à </calc:{{- calc}}>.
