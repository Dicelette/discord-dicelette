## Notations prises en charge par Dicelette :

- **Lancers de dés basiques** : Effectuez des lancers de dés standard en utilisant le format `XdY`, où `X` est le nombre de dés et `Y` est le nombre de faces. Exemple : `2d6` lance deux dés à 6 faces.
- **[Groupes de dés](<https://dice-roller.github.io/documentation/guide/notation/group-rolls.html>)** : Regroupez plusieurs lancers de dés pour des scénarios complexes. Exemple : `(1d6, 2d8)`.
- **[Modificateurs](<https://dice-roller.github.io/documentation/guide/notation/modifiers.html>)** : Appliquez des opérations mathématiques aux lancers de dés, comme ajouter ou soustraire des valeurs. Exemple : `1d20+5`.
- **[Commentaires](<https://dice-roller.github.io/documentation/guide/notation/roll-descriptions.html>)** : Ajoutez des descriptions à vos lancers pour plus de clarté. Exemple : `1d6 // Dégâts d'attaque`.
- **[Mathématiques](<https://dice-roller.github.io/documentation/guide/notation/maths.html>)** : Effectuez des calculs avancés en utilisant des lancers de dés. Exemple : `(1d6+2)*3`.
- **[Lancers multiples](<https://www.dicelette.app/docs/introduction/expression#lancers-en-masse-bulk-rolls>)** : Lancez plusieurs dés simultanément en utilisant le format `[nombre de dés]#[dé]`. Exemple : `2#d6` lance deux dés à 6 faces.
- **[Lancers partagés](<https://www.dicelette.app/docs/introduction/expression#jets-uniques-partag%C3%A9s-r%C3%A9utilisation-de-r%C3%A9sultats>)** : Réutilisez le résultat d'un lancer précédent dans des calculs ultérieurs. Exemple : `1d6;&+10`.
- **[Critique par dé](<https://www.dicelette.app/docs/introduction/expression#succ%C3%A8s-et-%C3%A9checs-critiques>)** : Spécifiez des conditions de critique pour les lancers de dés. Exemple : `1d20{cs:>=10}>=20` signifie que le lancer est un critique si le résultat est supérieur ou égal à 10.
