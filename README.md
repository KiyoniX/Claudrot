# Claudrot : des mini-jeux dans Claude Code

Des petits jeux jouables dans un panneau de Claude Code, pendant que Claude bosse. Chacun s'installe à part.

| Jeu | Commande | Principe |
|---|---|---|
| Rail Rush | `/rush` | runner sans fin à 3 voies : esquive, saute, glisse |
| Beat Lanes | `/beat` | jeu de rythme à 4 voies : tape les flèches sur la ligne |

## Installation

Dans un terminal, à l'invite de Claude Code :

```
/plugin install rail-rush --marketplace KiyoniX/Claudrot
/plugin install beat-lanes --marketplace KiyoniX/Claudrot
```

La première fois, réponds `y` pour ajouter le marketplace, puis valide la portée (user) avec Entrée.

Depuis un shell :

```
claude plugin install rail-rush --marketplace KiyoniX/Claudrot
claude plugin install beat-lanes --marketplace KiyoniX/Claudrot
```

Dans l'appli desktop, où `/plugin` ne marche pas : clique sur + à côté de la zone de saisie, puis Plugins, Add marketplace avec `KiyoniX/Claudrot`, puis Add plugin.

Si les touches ne répondent pas dans un jeu, clique sur son panneau (ou `ctrl+x tab`) pour lui donner le clavier. `Échap` ferme le panneau.

## Rail Rush (`/rush`)

Espace pour lancer une partie. La vitesse augmente au fil de la partie.

| Touche | Action |
|---|---|
| ← → / Q D / A D | changer de voie |
| ↑ / Z / W / Espace | sauter |
| ↓ / S | glisser |
| P | pause |
| R | recommencer |

- Train rouge `▛█▜` : change de voie.
- Barrière orange `╤═╤` : saute.
- Poutre bleue `▀▀▀` : glisse.
- Pièce `◆` : +10 points.
- Sauter une barrière ou glisser sous une poutre : +25 points.

## Beat Lanes (`/beat`)

Des flèches descendent dans 4 voies : tape la bonne touche quand une flèche passe sur la ligne. Espace pour lancer, mettre en pause ou reprendre.

| Touche | Voie |
|---|---|
| D ou ← | `◄` |
| F ou ↓ | `▼` |
| J ou ↑ | `▲` |
| K ou → | `►` |

- **PARFAIT** (≤ 45 ms) : 300 points, **BIEN** (≤ 90 ms) : 200, **OK** (≤ 150 ms) : 100.
- Le combo multiplie les points : ×2 à partir de 10 notes d'affilée, jusqu'à ×4.
- Une note ratée enlève 8 de vie, une note touchée en rend 2. Partie finie quand la vie est vide.
- Le tempo monte de 100 à 170 BPM. Pas de son : le rythme est visuel.
