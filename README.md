# Claudrot : des mini-jeux dans Claude Code

Des petits jeux jouables dans un panneau de Claude Code, pendant que Claude bosse. Chacun s'installe à part.

| Jeu | Commande | Principe |
|---|---|---|
| Rail Rush | `/rush` | runner sans fin à 3 voies : esquive, saute, glisse |
| Beat Lanes | `/beat` | jeu de rythme à 4 voies : tape les flèches sur la ligne |
| Pluie de mots | `/rain` | des mots-clés tombent : tape-les avant qu'ils touchent le sol |

## Installation

Dans un terminal, à l'invite de Claude Code :

```
/plugin install rail-rush --marketplace KiyoniX/Claudrot
/plugin install beat-lanes --marketplace KiyoniX/Claudrot
/plugin install word-rain --marketplace KiyoniX/Claudrot
```

La première fois, réponds `y` pour ajouter le marketplace, puis valide la portée (user) avec Entrée.

Depuis un shell :

```
claude plugin install rail-rush --marketplace KiyoniX/Claudrot
claude plugin install beat-lanes --marketplace KiyoniX/Claudrot
claude plugin install word-rain --marketplace KiyoniX/Claudrot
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

## Pluie de mots (`/rain`)

Choisis ton langage dans le menu (↑↓ puis Entrée, ou son chiffre) : JavaScript, TypeScript, Python, Rust, Go, C, Java, PHP, SQL ou Lua. Ses mots-clés tombent : tape-les avant qu'ils touchent le sol.

- Le mot visé est en blanc, les lettres déjà tapées en vert. Si deux mots commencent pareil, c'est le plus bas qui est visé.
- 10 points par lettre. Le combo multiplie : ×2 à partir de 5 mots d'affilée, jusqu'à ×4.
- 5 cœurs : chaque mot qui touche le sol en coûte un. Ça accélère tous les 8 mots.
- Majuscules et minuscules comptent pareil. Un record par langage.

| Touche | Action |
|---|---|
| ⌫ | effacer la dernière lettre |
| Entrée | vider la saisie (en fin de partie : retour au menu) |
| Espace | pause (en fin de partie : rejouer) |
