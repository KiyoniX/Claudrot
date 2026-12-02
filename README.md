# Rail Rush : un mini runner pour Claude Code

Un petit jeu de course sans fin à 3 voies, jouable dans un panneau de Claude Code pendant que Claude bosse. Esquive les trains, saute les barrières, glisse sous les poutres et ramasse des pièces. La vitesse augmente au fil de la partie.

## Installation

Dans un terminal, à l'invite de Claude Code :

```
/plugin install rail-rush --marketplace KiyoniX/Claude_Surfers
```

Réponds `y` pour ajouter le marketplace, puis valide la portée (user) avec Entrée.

Depuis un shell :

```
claude plugin install rail-rush --marketplace KiyoniX/Claude_Surfers
```

Dans l'appli desktop, où `/plugin` ne marche pas : clique sur + à côté de la zone de saisie, puis Plugins, Add marketplace avec `KiyoniX/Claude_Surfers`, puis Add plugin.

## Jouer

Tape `/rush` pour ouvrir ou fermer le panneau, puis Espace pour lancer une partie.

| Touche | Action |
|---|---|
| ← → / Q D / A D | changer de voie |
| ↑ / Z / W / Espace | sauter |
| ↓ / S | glisser |
| P | pause |
| R | recommencer |
| Échap | fermer le panneau |

- Train rouge `▛█▜` : change de voie.
- Barrière orange `╤═╤` : saute.
- Poutre bleue `▀▀▀` : glisse.
- Pièce `◆` : +10 points.
- Sauter une barrière ou glisser sous une poutre : +25 points.

Si les touches ne répondent pas, clique sur le panneau (ou `ctrl+x tab`) pour lui donner le clavier.
