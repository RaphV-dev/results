# Results

Les matchs à venir et les résultats de mes équipes : foot, rugby, volley, F1 et esport.
Site : https://raphv-dev.github.io/results/

## Mise en ligne

1. **Settings > Pages > Source** : choisir **GitHub Actions**.
2. **Settings > Secrets and variables > Actions > New repository secret**, une fois par clé :

| Secret | Où créer la clé (gratuit) | Sert à |
|---|---|---|
| `FOOTBALL_DATA_KEY` | https://www.football-data.org/client/register | Foot |
| `HIGHLIGHTLY_KEY` | https://highlightly.net | Rugby, volley, Ligue des nations |
| `PANDASCORE_TOKEN` | https://www.pandascore.co | Esport |

3. **Actions > Publier le site > Run workflow** (cocher la case pour relire aussi le rugby et le volley).

La F1 n'a pas besoin de clé.

## Fonctionnement

GitHub Actions lit les API deux fois par heure et publie le site avec un fichier `matches.json`. Les clés restent dans les secrets.
Highlightly est limité à 100 requêtes par jour : lecture complète trois fois par jour, plus les matchs en cours.
Le détail par équipe est dans le journal de l'étape « Récupérer les matchs ».

GitHub met en pause les tâches planifiées d'un repo public après 60 jours sans commit. Il suffit de les réactiver dans l'onglet Actions.

## Changer les équipes

Tout est dans `server/config.js`.

## En local

```
npm run install-all
cp server/.env.example server/.env   # puis coller les clés
npm run dev
npm test --prefix server
```
