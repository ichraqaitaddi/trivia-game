# 🎯 Trivia – Jeu de questions-réponses en temps réel

**Projet AtelierServices Web – EPSI Bachelor 3**

> Membres du binôme : *(à compléter)*

---

## 📋 Description

Application web de quiz multijoueur en temps réel. Plusieurs joueurs rejoignent une session via un code unique, répondent aux questions simultanément et voient le classement se mettre à jour en direct.

---

## 🚀 Installation

### Prérequis
- Node.js ≥ 18
- npm

### Étapes

```bash
# 1. Cloner le dépôt
git clone https://github.com/VOTRE_PSEUDO/trivia-game.git
cd trivia-game

# 2. Installer les dépendances
npm install

# 3. Lancer le serveur
npm start
```

L'application sera accessible sur **http://localhost:3000**

> La base de données SQLite (`trivia.db`) est créée automatiquement au premier démarrage avec 20 questions de démonstration.

### Mode développement (rechargement automatique)

```bash
npm run dev
```

---

## 🎮 Fonctionnalités

### Serveur (Node.js + Socket.IO)
- Serveur TCP/IP via Socket.IO
- Base de données **SQLite** avec `better-sqlite3`
- Création de session avec **code unique**
- Génération de questions aléatoires au démarrage
- Boucle de jeu complète avec calcul du score
- Gestion du classement en temps réel

### Client (HTML/CSS/JS vanilla)
- **Créer une partie** : choix du nombre de questions et durée du chrono
- **Rejoindre une partie** : saisie du code + pseudo
- **Lobby** : affichage des joueurs, lancement par le créateur
- **Boucle de jeu** : question, 4 propositions, chronomètre animé
- **Classement en direct** mis à jour après chaque réponse
- **Page de fin** avec podium et lien retour

### Calcul du score

| Délai de réponse | Points |
|---|---|
| Dans la 1ère moitié du chrono | **10 points** |
| Dans la 2ème moitié | **5 points** |
| Mauvaise réponse | **0 point** |

---

## 🗂 Structure du projet

```
trivia-game/
├── server/
│   ├── index.js           # Serveur Express + Socket.IO + logique de jeu
│   ├── database.js        # Init SQLite + questions de seed
│   └── sessionManager.js  # Gestion des sessions en mémoire
├── client/
│   └── public/
│       └── index.html     # Application client (SPA)
├── package.json
└── README.md
```

---

## 🗄 Schéma base de données

Table `questions` :

| Champ | Type | Description |
|---|---|---|
| `id` | INTEGER | Clé primaire |
| `question` | TEXT | Texte de la question |
| `reponse1` | TEXT | Proposition 1 |
| `reponse2` | TEXT | Proposition 2 |
| `reponse3` | TEXT | Proposition 3 |
| `reponse4` | TEXT | Proposition 4 |
| `bonne_reponse` | INTEGER | Indice de la bonne réponse (1–4) |

---

## ⚙️ Variables d'environnement

| Variable | Défaut | Description |
|---|---|---|
| `PORT` | `3000` | Port du serveur |

---

## ➕ Ajouter des questions

Connectez-vous à la base avec un client SQLite et insérez des lignes :

```sql
INSERT INTO questions (question, reponse1, reponse2, reponse3, reponse4, bonne_reponse)
VALUES ('Ma question ?', 'Réponse A', 'Réponse B', 'Réponse C', 'Bonne réponse', 4);
```
